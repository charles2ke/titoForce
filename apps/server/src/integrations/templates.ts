import {
  type CrmRecord,
  type EmailTemplateDTO,
  type EmailTemplateInput,
  ExpressionError,
  expressionIdentifiers,
  type RenderedEmailTemplate,
  renderTemplate,
  stringify,
} from '@titoforce/shared';
import type { Db } from '../db/database.ts';
import { normalizeEmail, readableMatch } from '../platform/contact-points.ts';
import type { MetadataService } from '../platform/metadata.ts';
import { assertSetup, type Principal } from '../platform/principal.ts';
import { type RecordService, toFlat } from '../platform/records.ts';
import type { UserService } from '../platform/users.ts';
import { AppError, badRequest, forbidden, newId, notFound, nowIso, truncate } from '../util.ts';

const MAX_NAME = 120;
const MAX_SUBJECT = 255;
const MAX_BODY = 100_000;
/** What placeholders can refer to (see `context`). */
const ROOTS = ['record', 'related', 'owner', 'user', 'recipient'];
/** Objects whose records are people an email is addressed to. */
const PEOPLE = ['contact', 'lead'];

interface TemplateRow {
  id: string;
  name: string;
  object_api_name: string | null;
  subject: string;
  body: string;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
}

const COLUMNS = 'id, name, object_api_name, subject, body, owner_id, created_at, updated_at';

export interface EmailTemplateDeps {
  db: Db;
  metadata: MetadataService;
  records: RecordService;
  users: UserService;
}

const invalidTemplate = (message: string) => new AppError(400, 'invalid_template', message);

/** Every `{{ … }}` placeholder must be a valid expression about the values a rendered template has. */
function checkPlaceholders(value: string, where: string): void {
  for (const m of value.matchAll(/\{\{([\s\S]+?)\}\}/g)) {
    const shown = truncate(m[0], 80);
    let names: string[];
    try {
      names = expressionIdentifiers(m[1]!.trim());
    } catch (err) {
      throw invalidTemplate(`Invalid placeholder "${shown}" in the ${where}: ${(err as Error).message}`);
    }
    const unknown = names.find((n) => !ROOTS.includes(n.split('.')[0]!));
    if (unknown) throw invalidTemplate(`Unknown name "${unknown}" in the placeholder "${shown}" (${where}): use record, related, owner, user or recipient`);
  }
}

const cleanSubject = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, MAX_SUBJECT);

/** Personal and organization email templates, filled in with a record's fields when an email is written. */
export class EmailTemplateService {
  private d: EmailTemplateDeps;

  constructor(deps: EmailTemplateDeps) {
    this.d = deps;
  }

  /** Organization templates and the user's own, optionally only those for one object (plus those for any record). */
  async list(principal: Principal, object?: string | null): Promise<EmailTemplateDTO[]> {
    const userId = this.userOf(principal);
    const rows = await this.d.db.all<TemplateRow>(
      `SELECT ${COLUMNS} FROM email_templates WHERE (owner_id IS NULL OR owner_id = ?)${object ? ' AND (object_api_name IS NULL OR object_api_name = ?)' : ''}`,
      object ? [userId, object] : [userId],
    );
    const shared = (r: TemplateRow) => (r.owner_id === null ? 0 : 1);
    rows.sort((a, b) => shared(a) - shared(b) || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
    return rows.map((r) => this.toDTO(principal, r));
  }

  async create(principal: Principal, input: EmailTemplateInput): Promise<EmailTemplateDTO> {
    const userId = this.userOf(principal);
    if (input.shared) assertSetup(principal);
    const fields = this.validate(input, null);
    const now = nowIso();
    const row: TemplateRow = { id: newId('etp'), ...fields, owner_id: input.shared ? null : userId, created_at: now, updated_at: now };
    await this.d.db.run(
      'INSERT INTO email_templates (id, name, object_api_name, subject, body, owner_id, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [row.id, row.name, row.object_api_name, row.subject, row.body, row.owner_id, userId, now, now],
    );
    return this.toDTO(principal, row);
  }

  /** Replaces a template's name, subject, body and object (kept when omitted). Whether it is shared cannot change. */
  async update(principal: Principal, id: string, input: EmailTemplateInput): Promise<EmailTemplateDTO> {
    const current = await this.editable(principal, id);
    if (input.shared !== undefined && input.shared !== (current.owner_id === null)) {
      throw badRequest('A personal template cannot become an organization template or the other way round: create a new template instead');
    }
    const row: TemplateRow = { ...current, ...this.validate(input, current.object_api_name), updated_at: nowIso() };
    await this.d.db.run('UPDATE email_templates SET name = ?, object_api_name = ?, subject = ?, body = ?, updated_at = ? WHERE id = ?', [
      row.name,
      row.object_api_name,
      row.subject,
      row.body,
      row.updated_at,
      id,
    ]);
    return this.toDTO(principal, row);
  }

  async delete(principal: Principal, id: string): Promise<void> {
    await this.editable(principal, id);
    await this.d.db.run('DELETE FROM email_templates WHERE id = ?', [id]);
  }

  /** A template the user may write an email with (for `SendEmailRequest.templateId`). */
  async usable(principal: Principal, id: string): Promise<EmailTemplateDTO> {
    const row = await this.find(principal, id);
    if (!row) throw badRequest('The email template does not exist (anymore)');
    return this.toDTO(principal, row);
  }

  /** The template filled in for a record, as the user sees it (fields hidden from the user stay empty). */
  async render(principal: Principal, id: string, recordId: string, to?: string | null): Promise<RenderedEmailTemplate> {
    const template = await this.find(principal, id);
    if (!template) throw notFound('Email template not found');
    const record = await this.d.records.get(principal, null, recordId);
    if (template.object_api_name && template.object_api_name !== record.object) {
      const label = this.d.metadata.get(template.object_api_name)?.label ?? template.object_api_name;
      throw badRequest(`This template is for ${label} records`);
    }
    const ctx = await this.context(principal, record, to);
    try {
      return { subject: cleanSubject(stringify(renderTemplate(template.subject, ctx))), body: stringify(renderTemplate(template.body, ctx)) };
    } catch (err) {
      if (err instanceof ExpressionError) throw invalidTemplate(`The template could not be filled in: ${err.message}`);
      throw err;
    }
  }

  /**
   * Values placeholders can use: `record` (the record's fields), `related.<lookup field>` (the records and users it
   * refers to), `owner` (the record owner), `user` (the sender) and `recipient` (the contact or lead the email goes to).
   */
  private async context(principal: Principal, record: CrmRecord, to: string | null | undefined): Promise<Record<string, unknown>> {
    const related: Record<string, unknown> = {};
    for (const f of this.d.metadata.get(record.object)?.fields ?? []) {
      const value = record.fields[f.apiName];
      if (typeof value !== 'string' || !value) continue;
      if (f.type === 'lookup') {
        const rec = await this.readable(principal, value);
        if (rec) related[f.apiName] = toFlat(rec);
      } else if (f.type === 'user') {
        const u = await this.d.users.getUser(value);
        if (u) related[f.apiName] = { id: u.id, name: u.name, email: u.email };
      }
    }
    const owner = record.ownerId ? await this.d.users.getUser(record.ownerId) : undefined;
    const user = principal.userId ? await this.d.users.getUser(principal.userId) : undefined;
    return {
      record: toFlat(record),
      related,
      owner: owner ? { id: owner.id, name: owner.name, email: owner.email } : null,
      user: user ? { id: user.id, name: user.name, email: user.email, phone: user.phone ?? null, title: user.title } : { id: principal.userId, name: principal.name },
      recipient: await this.recipient(principal, record, to),
    };
  }

  /** The readable contact or lead with the address, else the record when it is a contact or lead, else just the address. */
  private async recipient(principal: Principal, record: CrmRecord, to: string | null | undefined): Promise<Record<string, unknown> | null> {
    const address = normalizeEmail(to);
    if (address) {
      const match = await readableMatch(this.d.db, this.d.records, principal, 'email', [address]);
      if (match && PEOPLE.includes(match.object)) {
        const rec = match.recordId === record.id ? record : await this.readable(principal, match.recordId);
        if (rec) return toFlat(rec);
      }
    }
    if (PEOPLE.includes(record.object)) return toFlat(record);
    return address ? { email: address } : null;
  }

  private async readable(principal: Principal, id: string): Promise<CrmRecord | undefined> {
    try {
      return await this.d.records.get(principal, null, id);
    } catch (err) {
      if (err instanceof AppError && err.status === 404) return undefined;
      throw err;
    }
  }

  private userOf(principal: Principal): string {
    if (principal.type !== 'user' || !principal.userId) throw forbidden('Only users can use email templates');
    return principal.userId;
  }

  private async find(principal: Principal, id: string): Promise<TemplateRow | undefined> {
    const userId = this.userOf(principal);
    return this.d.db.get<TemplateRow>(`SELECT ${COLUMNS} FROM email_templates WHERE id = ? AND (owner_id IS NULL OR owner_id = ?)`, [id, userId]);
  }

  /** A template the user may change: their own, or an organization template with Setup access. */
  private async editable(principal: Principal, id: string): Promise<TemplateRow> {
    const row = await this.find(principal, id);
    if (!row) throw notFound('Email template not found');
    if (row.owner_id === null) assertSetup(principal);
    return row;
  }

  private validate(input: EmailTemplateInput, currentObject: string | null): Pick<TemplateRow, 'name' | 'object_api_name' | 'subject' | 'body'> {
    const name = (input.name ?? '').trim();
    if (!name) throw badRequest('Name is required');
    if (name.length > MAX_NAME) throw badRequest(`The name can be at most ${MAX_NAME} characters`);
    const subject = (input.subject ?? '').trim();
    if (!subject) throw badRequest('Subject is required');
    if (subject.length > MAX_SUBJECT) throw badRequest(`The subject can be at most ${MAX_SUBJECT} characters`);
    const body = (input.body ?? '').replace(/\r\n?/g, '\n');
    if (body.length > MAX_BODY) throw badRequest(`The message can be at most ${MAX_BODY.toLocaleString('en-US')} characters`);
    const object = input.object === undefined ? currentObject : input.object?.trim() || null;
    if (object && object !== currentObject && !this.d.metadata.get(object)) throw badRequest(`Unknown object "${truncate(object, 64)}"`);
    checkPlaceholders(subject, 'subject');
    checkPlaceholders(body, 'message');
    return { name, object_api_name: object, subject, body };
  }

  private toDTO(principal: Principal, r: TemplateRow): EmailTemplateDTO {
    const shared = r.owner_id === null;
    return {
      id: r.id,
      name: r.name,
      object: r.object_api_name,
      subject: r.subject,
      body: r.body,
      shared,
      ownerId: r.owner_id,
      canEdit: !shared || !principal.permissions || principal.permissions.setup,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }
}
