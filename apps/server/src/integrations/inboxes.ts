import type {
  ConversationQuery,
  ConversationUpdate,
  CreateSharedInboxRequest,
  InboxConversationDetail,
  InboxConversationDTO,
  InboxMessageDTO,
  InboxReplyRequest,
  IntegrationProvider,
  SendEmailRequest,
  SendEmailResult,
  SharedInboxDTO,
  SharedInboxInput,
  SharedInboxRef,
} from '@titoforce/shared';
import { type Db, parseJson, type SqlParam } from '../db/database.ts';
import type { NotificationService } from '../platform/notifications.ts';
import { assertSetup, objectPermission, type Principal } from '../platform/principal.ts';
import type { RecordService } from '../platform/records.ts';
import type { UserService } from '../platform/users.ts';
import { badRequest, chunk, conflict, forbidden, newId, notFound, nowIso, placeholders, truncate } from '../util.ts';
import type { Account, AccountService, StoredSettings } from './accounts.ts';
import type { AttachmentService } from './attachments.ts';

const MAX_MEMBERS = 200;
const PAGE_SIZE = 100;

/** The shared inbox a mailbox belongs to. */
export interface AccountInbox {
  id: string;
  name: string;
  createdAt: string;
}

/** An email logged from (or sent through) a shared inbox's mailbox. */
export interface InboxMessage {
  /** email_messages.id */
  emailId: string;
  threadKey: string;
  inReplyTo: string | null;
  direction: 'inbound' | 'outbound';
  subject: string;
  from: { address: string; name: string | null };
  to: string[];
  cc: string[];
  sentAt: string;
  /** The record the email activity is logged on. */
  recordId: string | null;
}

/** Someone to tell about a new message, once the transaction that added it has committed. */
export interface InboxNotice {
  userId: string;
  conversationId: string;
  subject: string;
  from: string;
}

export interface InboxDeps {
  db: Db;
  records: RecordService;
  users: UserService;
  accounts: AccountService;
  attachments: AttachmentService;
  notifications: NotificationService;
  sendEmail: (principal: Principal, input: SendEmailRequest) => Promise<SendEmailResult>;
}

interface InboxRow {
  id: string;
  account_id: string;
  name: string;
  owner_id: string;
  owner_name: string;
  owner_active: number | boolean;
  created_at: string;
  provider: string;
  address: string | null;
  settings: unknown;
  status: string;
  last_sync_at: string | null;
  last_error: string | null;
}

interface ConversationRow {
  id: string;
  inbox_id: string;
  inbox_name: string;
  account_id: string;
  thread_key: string;
  subject: string;
  counterpart: string | null;
  counterpart_name: string | null;
  record_id: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  status: string;
  message_count: number;
  last_direction: string;
  last_message_at: string;
}

const INBOX_SELECT = `SELECT i.id, i.account_id, i.name, i.owner_id, u.name AS owner_name, u.active AS owner_active, i.created_at,
    a.provider, a.address, a.settings, a.status, a.last_sync_at, a.last_error
  FROM shared_inboxes i JOIN connected_accounts a ON a.id = i.account_id JOIN users u ON u.id = i.owner_id`;

const CONVERSATION_SELECT = `SELECT c.id, c.inbox_id, i.name AS inbox_name, i.account_id, c.thread_key, c.subject, c.counterpart, c.counterpart_name,
    c.record_id, c.assignee_id, au.name AS assignee_name, c.status, c.message_count, c.last_direction, c.last_message_at
  FROM inbox_conversations c JOIN shared_inboxes i ON i.id = c.inbox_id LEFT JOIN users au ON au.id = c.assignee_id`;

/** Whether the user works in the inbox: its owner or one of its members. */
const MEMBER_OF = '(i.owner_id = ? OR EXISTS (SELECT 1 FROM shared_inbox_members m WHERE m.inbox_id = i.id AND m.user_id = ?))';

const UNMATCHED_LABEL = { lead: 'leads', case: 'cases' } as const;

/**
 * Shared inboxes: a mailbox the whole team works in. Its mail is logged like any synced mailbox (as its owner), and is
 * grouped into conversations that members assign, answer and mark done.
 */
export class InboxService {
  private d: InboxDeps;

  constructor(deps: InboxDeps) {
    this.d = deps;
  }

  // ---------- inboxes (Setup) ----------

  async list(principal: Principal): Promise<SharedInboxDTO[]> {
    assertSetup(principal);
    const rows = await this.d.db.all<InboxRow>(`${INBOX_SELECT} ORDER BY i.name`);
    return this.toDTOs(rows);
  }

  async get(principal: Principal, id: string): Promise<SharedInboxDTO> {
    assertSetup(principal);
    const row = await this.d.db.get<InboxRow>(`${INBOX_SELECT} WHERE i.id = ?`, [id]);
    if (!row) throw notFound('Shared inbox not found');
    return (await this.toDTOs([row]))[0]!;
  }

  /** Turns one of the administrator's own mailboxes into a shared inbox. Its recent mail is read again with the inbox's rules. */
  async create(principal: Principal, input: CreateSharedInboxRequest): Promise<SharedInboxDTO> {
    assertSetup(principal);
    if (principal.type !== 'user' || !principal.userId) throw forbidden('Only users can set up shared inboxes');
    const account = await this.d.accounts.own(principal.userId, input.accountId);
    if (account.inbox) throw conflict(`${account.label} is already the shared inbox "${account.inbox.name}"`);
    const caps = this.d.accounts.capabilities(account);
    if (!caps.syncEmail || !caps.sendEmail) throw badRequest(`${account.label} must be able to both read and send email to become a shared inbox`);
    const clean = await this.validate(input);
    const id = newId('inb');
    const now = nowIso();
    // Mail is read again from the start of the sync window, so messages skipped as a personal mailbox are now logged.
    const { imap: _imap, gmail: _gmail, graph: _graph, mailSyncedAt: _syncedAt, ...rest } = account.syncState;
    const settings: StoredSettings = { ...account.settings, syncEmail: true, syncCalendar: false, unmatched: clean.unmatched };
    await this.d.db.transaction(async (tx) => {
      await this.assertNameFree(tx, clean.name);
      await tx.run('INSERT INTO shared_inboxes (id, account_id, name, owner_id, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
        id,
        account.id,
        clean.name,
        clean.ownerId,
        principal.userId,
        now,
        now,
      ]);
      await this.setMembers(tx, id, clean.memberIds);
      await tx.run('UPDATE connected_accounts SET user_id = ?, settings = ?, sync_state = ?, updated_at = ? WHERE id = ?', [
        clean.ownerId,
        JSON.stringify(settings),
        JSON.stringify(rest),
        now,
        account.id,
      ]);
    });
    return this.get(principal, id);
  }

  async update(principal: Principal, id: string, input: SharedInboxInput): Promise<SharedInboxDTO> {
    assertSetup(principal);
    const current = await this.d.db.get<{ account_id: string }>('SELECT account_id FROM shared_inboxes WHERE id = ?', [id]);
    if (!current) throw notFound('Shared inbox not found');
    const clean = await this.validate(input);
    const account = (await this.d.accounts.get(current.account_id))!;
    const now = nowIso();
    await this.d.db.transaction(async (tx) => {
      await this.assertNameFree(tx, clean.name, id);
      await tx.run('UPDATE shared_inboxes SET name = ?, owner_id = ?, updated_at = ? WHERE id = ?', [clean.name, clean.ownerId, now, id]);
      await this.setMembers(tx, id, clean.memberIds);
      // The owner's sign-in keeps working: credentials belong to the mailbox, not to the user.
      await tx.run('UPDATE connected_accounts SET user_id = ?, settings = ?, updated_at = ? WHERE id = ?', [
        clean.ownerId,
        JSON.stringify({ ...account.settings, syncEmail: true, unmatched: clean.unmatched }),
        now,
        account.id,
      ]);
      // Assignees who left the inbox give their conversations back to the team.
      await tx.run(
        `UPDATE inbox_conversations SET assignee_id = NULL, updated_at = ? WHERE inbox_id = ? AND assignee_id IS NOT NULL AND assignee_id <> ?
           AND assignee_id NOT IN (SELECT user_id FROM shared_inbox_members WHERE inbox_id = ?)`,
        [now, id, clean.ownerId, id],
      );
    });
    return this.get(principal, id);
  }

  /**
   * Deletes the inbox and its conversations; logged emails stay on their records. The mailbox goes back to the owner
   * as a personal mailbox (in their settings, where it can be disconnected), and no longer creates leads or cases.
   */
  async remove(principal: Principal, id: string): Promise<void> {
    assertSetup(principal);
    const row = await this.d.db.get<{ account_id: string }>('SELECT account_id FROM shared_inboxes WHERE id = ?', [id]);
    if (!row) throw notFound('Shared inbox not found');
    const account = await this.d.accounts.get(row.account_id);
    await this.d.db.transaction(async (tx) => {
      await tx.run('DELETE FROM shared_inboxes WHERE id = ?', [id]);
      if (account) {
        await tx.run('UPDATE connected_accounts SET settings = ?, updated_at = ? WHERE id = ?', [JSON.stringify({ ...account.settings, unmatched: 'ignore' }), nowIso(), account.id]);
      }
    });
  }

  private async validate(input: SharedInboxInput): Promise<SharedInboxInput> {
    const name = (input.name ?? '').replace(/\s+/g, ' ').trim();
    if (!name) throw badRequest('Name is required');
    if (name.length > 80) throw badRequest('The name can be at most 80 characters');
    if (input.unmatched !== 'lead' && input.unmatched !== 'case') throw badRequest('Choose whether unknown senders become leads or cases');
    const owner = await this.d.users.getUser(input.ownerId);
    if (!owner || !owner.active || owner.isAgent) throw badRequest('The owner must be an active user');
    // Without these permissions the inbox's mail would silently not be logged.
    const p = await this.d.users.principalForUser(owner.id);
    if (!objectPermission(p, 'activity').create) throw badRequest(`${owner.name} cannot create activities, so the inbox's email could not be logged. Choose another owner.`);
    if (!objectPermission(p, input.unmatched).create) {
      throw badRequest(`${owner.name} cannot create ${UNMATCHED_LABEL[input.unmatched]}, so email from unknown senders could not be logged. Choose another owner.`);
    }
    const memberIds = [...new Set(input.memberIds ?? [])].filter((m) => m !== owner.id);
    if (memberIds.length > MAX_MEMBERS) throw badRequest(`An inbox can have at most ${MAX_MEMBERS} members`);
    for (const part of chunk(memberIds, 300)) {
      const rows = await this.d.db.all<{ id: string }>(`SELECT id FROM users WHERE active = 1 AND is_agent = 0 AND id IN (${placeholders(part.length)})`, part);
      if (rows.length !== part.length) throw badRequest('Members must be active users');
    }
    return { name, ownerId: owner.id, unmatched: input.unmatched, memberIds };
  }

  private async assertNameFree(db: Db, name: string, except?: string): Promise<void> {
    const taken = await db.get('SELECT 1 FROM shared_inboxes WHERE LOWER(name) = ? AND id <> ?', [name.toLowerCase(), except ?? '']);
    if (taken) throw conflict(`A shared inbox named "${name}" already exists`);
  }

  private async setMembers(db: Db, id: string, userIds: string[]): Promise<void> {
    await db.run('DELETE FROM shared_inbox_members WHERE inbox_id = ?', [id]);
    for (const userId of userIds) await db.run('INSERT INTO shared_inbox_members (inbox_id, user_id) VALUES (?, ?)', [id, userId]);
  }

  private async toDTOs(rows: InboxRow[]): Promise<SharedInboxDTO[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const marks = placeholders(ids.length);
    const members = await this.d.db.all<{ inbox_id: string; id: string; name: string }>(
      `SELECT m.inbox_id, u.id, u.name FROM shared_inbox_members m JOIN users u ON u.id = m.user_id WHERE m.inbox_id IN (${marks}) ORDER BY u.name`,
      ids,
    );
    const open = await this.d.db.all<{ inbox_id: string; n: number }>(
      `SELECT inbox_id, COUNT(*) AS n FROM inbox_conversations WHERE status = 'open' AND inbox_id IN (${marks}) GROUP BY inbox_id`,
      ids,
    );
    return rows.map((r) => {
      const unmatched = parseJson<StoredSettings>(r.settings, { syncEmail: true, syncCalendar: false, unmatched: 'lead' }).unmatched;
      return {
        id: r.id,
        name: r.name,
        address: r.address,
        accountId: r.account_id,
        provider: r.provider as IntegrationProvider,
        status: r.status === 'error' ? 'error' : 'active',
        lastSyncAt: r.last_sync_at,
        lastError: r.last_error,
        owner: { id: r.owner_id, name: r.owner_name, active: !!Number(r.owner_active) },
        unmatched: unmatched === 'case' ? 'case' : 'lead',
        members: members.filter((m) => m.inbox_id === r.id).map((m) => ({ id: m.id, name: m.name })),
        openConversations: Number(open.find((o) => o.inbox_id === r.id)?.n ?? 0),
        createdAt: r.created_at,
      };
    });
  }

  // ---------- membership ----------

  /** The inboxes the user works in. */
  async refsFor(userId: string): Promise<SharedInboxRef[]> {
    const rows = await this.d.db.all<{ id: string; name: string; address: string | null; account_id: string }>(
      `SELECT i.id, i.name, a.address, i.account_id FROM shared_inboxes i JOIN connected_accounts a ON a.id = i.account_id WHERE ${MEMBER_OF} ORDER BY i.name`,
      [userId, userId],
    );
    return rows.map((r) => ({ id: r.id, name: r.name, address: r.address, accountId: r.account_id }));
  }

  /** The inboxes of these mailboxes, by account id. */
  async refsByAccount(accountIds: string[]): Promise<Map<string, SharedInboxRef>> {
    const out = new Map<string, SharedInboxRef>();
    for (const part of chunk([...new Set(accountIds)], 300)) {
      const rows = await this.d.db.all<{ id: string; name: string; address: string | null; account_id: string }>(
        `SELECT i.id, i.name, a.address, i.account_id FROM shared_inboxes i JOIN connected_accounts a ON a.id = i.account_id WHERE i.account_id IN (${placeholders(part.length)})`,
        part,
      );
      for (const r of rows) out.set(r.account_id, { id: r.id, name: r.name, address: r.address, accountId: r.account_id });
    }
    return out;
  }

  async isMember(inboxId: string, userId: string): Promise<boolean> {
    return !!(await this.d.db.get(`SELECT 1 FROM shared_inboxes i WHERE i.id = ? AND ${MEMBER_OF}`, [inboxId, userId, userId]));
  }

  private userOf(principal: Principal): string {
    if (principal.type !== 'user' || !principal.userId) throw forbidden('Only users can work in shared inboxes');
    return principal.userId;
  }

  // ---------- conversations ----------

  /**
   * Adds a logged email to its conversation (in the transaction that logged it). Conversations open when the customer
   * writes; replies leave them as they are. Mail from before the inbox existed only opens conversations still waiting for an answer.
   */
  async record(db: Db, inbox: AccountInbox, m: InboxMessage): Promise<InboxNotice | null> {
    type Current = { id: string; status: string; assignee_id: string | null; last_direction: string; last_message_at: string; subject: string };
    const columns = 'c.id, c.status, c.assignee_id, c.last_direction, c.last_message_at, c.subject';
    const byThread = () => db.get<Current>(`SELECT ${columns} FROM inbox_conversations c WHERE c.inbox_id = ? AND c.thread_key = ?`, [inbox.id, m.threadKey]);
    let conversation = await byThread();
    if (!conversation && m.inReplyTo) {
      // A provider may have given an earlier message another Message-ID: follow the reply instead.
      conversation = await db.get<Current>(
        `SELECT ${columns} FROM inbox_messages im JOIN email_messages e ON e.id = im.message_id JOIN inbox_conversations c ON c.id = im.conversation_id
         WHERE c.inbox_id = ? AND e.message_id = ?`,
        [inbox.id, m.inReplyTo],
      );
    }
    const inbound = m.direction === 'inbound';
    const counterpart = inbound ? m.from : { address: [...m.to, ...m.cc].find((a) => a !== m.from.address) ?? null, name: null };
    const now = nowIso();
    if (!conversation) {
      await db.run(
        `INSERT INTO inbox_conversations (id, inbox_id, thread_key, subject, counterpart, counterpart_name, record_id, assignee_id, status, message_count,
           last_direction, last_message_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, 0, ?, ?, ?, ?)
         ON CONFLICT (inbox_id, thread_key) DO NOTHING`,
        [newId('cnv'), inbox.id, m.threadKey, m.subject, counterpart.address, counterpart.name, m.recordId, inbound ? 'open' : 'done', m.direction, m.sentAt, now, now],
      );
      conversation = (await byThread())!;
    }
    const { changes } = await db.run('INSERT INTO inbox_messages (conversation_id, message_id) VALUES (?, ?) ON CONFLICT (conversation_id, message_id) DO NOTHING', [
      conversation.id,
      m.emailId,
    ]);
    if (!changes) return null;
    // Messages can arrive out of order (a first sync reads newest first on some providers).
    const latest = m.sentAt >= conversation.last_message_at;
    let status = conversation.status;
    if (latest && inbound) status = 'open';
    else if (latest && m.sentAt < inbox.createdAt) status = 'done';
    await db.run(
      `UPDATE inbox_conversations SET message_count = message_count + 1, status = ?, record_id = COALESCE(?, record_id),
         counterpart = COALESCE(counterpart, ?), counterpart_name = COALESCE(counterpart_name, ?), last_direction = ?, last_message_at = ?, updated_at = ?
       WHERE id = ?`,
      [
        status,
        latest ? m.recordId : null,
        counterpart.address,
        counterpart.name,
        latest ? m.direction : conversation.last_direction,
        latest ? m.sentAt : conversation.last_message_at,
        now,
        conversation.id,
      ],
    );
    if (!latest || !inbound || !conversation.assignee_id) return null;
    return { userId: conversation.assignee_id, conversationId: conversation.id, subject: conversation.subject, from: m.from.name || m.from.address };
  }

  /**
   * Adds an email another mailbox logged already (e.g. a colleague in copy) to the inbox's conversation. Only email the
   * inbox's mailbox took part in is added: any message can claim the Message-ID of another one.
   */
  async linkKnown(inbox: AccountInbox, mailbox: Pick<Account, 'id' | 'address'>, messageId: string): Promise<void> {
    const e = await this.d.db.get<{
      id: string;
      account_id: string | null;
      activity_id: string;
      direction: 'inbound' | 'outbound';
      message_id: string;
      thread_key: string | null;
      in_reply_to: string | null;
      subject: string;
      from_address: string;
      from_name: string | null;
      to_addresses: unknown;
      cc_addresses: unknown;
      sent_at: string;
    }>(
      `SELECT id, account_id, activity_id, direction, message_id, thread_key, in_reply_to, subject, from_address, from_name, to_addresses, cc_addresses, sent_at
       FROM email_messages WHERE message_id = ? AND activity_id IS NOT NULL`,
      [messageId],
    );
    if (!e) return;
    const to = parseJson<string[]>(e.to_addresses, []);
    const cc = parseJson<string[]>(e.cc_addresses, []);
    const address = mailbox.address?.toLowerCase();
    if (e.account_id !== mailbox.id && ![e.from_address, ...to, ...cc].some((a) => a.toLowerCase() === address)) return;
    const related = (await this.d.records.getRaw(e.activity_id))?.fields.related_to;
    const notices: InboxNotice[] = [];
    await this.d.db.transaction(async (tx) => {
      const notice = await this.record(tx, inbox, {
        emailId: e.id,
        threadKey: e.thread_key ?? e.message_id,
        inReplyTo: e.in_reply_to,
        direction: e.direction,
        subject: e.subject,
        from: { address: e.from_address, name: e.from_name },
        to,
        cc,
        sentAt: e.sent_at,
        recordId: typeof related === 'string' ? related : null,
      });
      if (notice) notices.push(notice);
    });
    await this.notify(notices);
  }

  async notify(notices: InboxNotice[]): Promise<void> {
    for (const n of notices) await this.d.notifications.notify([n.userId], `New email from ${n.from}`, n.subject, `/inbox/${n.conversationId}`);
  }

  /** Stops showing emails in conversations (their activities were deleted): `where` selects email_messages rows. */
  async forgetMessages(db: Db, where: string, params: SqlParam[] = []): Promise<void> {
    const rows = await db.all<{ conversation_id: string }>(
      `SELECT DISTINCT conversation_id FROM inbox_messages WHERE message_id IN (SELECT id FROM email_messages WHERE ${where})`,
      params,
    );
    if (!rows.length) return;
    await db.run(`DELETE FROM inbox_messages WHERE message_id IN (SELECT id FROM email_messages WHERE ${where})`, params);
    const latest = (column: string) =>
      `(SELECT e.${column} FROM inbox_messages im JOIN email_messages e ON e.id = im.message_id WHERE im.conversation_id = inbox_conversations.id ORDER BY e.sent_at DESC LIMIT 1)`;
    for (const part of chunk(
      rows.map((r) => r.conversation_id),
      300,
    )) {
      const marks = placeholders(part.length);
      await db.run(
        `UPDATE inbox_conversations SET message_count = (SELECT COUNT(*) FROM inbox_messages im WHERE im.conversation_id = inbox_conversations.id),
           last_direction = COALESCE(${latest('direction')}, last_direction), last_message_at = COALESCE(${latest('sent_at')}, last_message_at)
         WHERE id IN (${marks})`,
        part,
      );
      await db.run(`DELETE FROM inbox_conversations WHERE message_count = 0 AND id IN (${marks})`, part);
    }
  }

  async listConversations(principal: Principal, q: ConversationQuery & { before?: string | null } = {}): Promise<InboxConversationDTO[]> {
    const userId = this.userOf(principal);
    const where = [MEMBER_OF];
    const params: SqlParam[] = [userId, userId];
    if (q.inboxId) {
      where.push('c.inbox_id = ?');
      params.push(q.inboxId);
    }
    if (q.status) {
      where.push('c.status = ?');
      params.push(q.status);
    }
    if (q.assignee === 'me') {
      where.push('c.assignee_id = ?');
      params.push(userId);
    } else if (q.assignee === 'none') {
      where.push('c.assignee_id IS NULL');
    }
    if (q.before && q.beforeId) {
      // Conversations at the same time follow the last one listed by id.
      where.push('(c.last_message_at < ? OR (c.last_message_at = ? AND c.id > ?))');
      params.push(q.before, q.before, q.beforeId);
    } else if (q.before) {
      where.push('c.last_message_at < ?');
      params.push(q.before);
    }
    const rows = await this.d.db.all<ConversationRow>(`${CONVERSATION_SELECT} WHERE ${where.join(' AND ')} ORDER BY c.last_message_at DESC, c.id LIMIT ${PAGE_SIZE}`, params);
    return this.toConversations(principal, rows);
  }

  private async conversation(principal: Principal, id: string): Promise<ConversationRow> {
    const userId = this.userOf(principal);
    const row = await this.d.db.get<ConversationRow>(`${CONVERSATION_SELECT} WHERE c.id = ? AND ${MEMBER_OF}`, [id, userId, userId]);
    if (!row) throw notFound('Conversation not found');
    return row;
  }

  async getConversation(principal: Principal, id: string): Promise<InboxConversationDetail> {
    const row = await this.conversation(principal, id);
    const [dto] = await this.toConversations(principal, [row]);
    const messages = await this.d.db.all<{
      id: string;
      activity_id: string;
      direction: 'inbound' | 'outbound';
      from_address: string;
      from_name: string | null;
      to_addresses: unknown;
      cc_addresses: unknown;
      subject: string;
      text_body: string | null;
      sent_at: string;
    }>(
      `SELECT e.id, e.activity_id, e.direction, e.from_address, e.from_name, e.to_addresses, e.cc_addresses, e.subject, e.text_body, e.sent_at
       FROM inbox_messages im JOIN email_messages e ON e.id = im.message_id
       WHERE im.conversation_id = ? AND e.activity_id IS NOT NULL ORDER BY e.sent_at, e.id`,
      [id],
    );
    const files = await this.d.attachments.refsFor(messages.map((m) => m.activity_id));
    const assignees = await this.d.db.all<{ id: string; name: string }>(
      `SELECT u.id, u.name FROM users u WHERE u.active = 1
         AND (u.id = (SELECT owner_id FROM shared_inboxes WHERE id = ?) OR u.id IN (SELECT user_id FROM shared_inbox_members WHERE inbox_id = ?))
       ORDER BY u.name`,
      [row.inbox_id, row.inbox_id],
    );
    return {
      ...dto!,
      assignees,
      messages: messages.map(
        (m): InboxMessageDTO => ({
          id: m.id,
          activityId: m.activity_id,
          direction: m.direction,
          from: m.from_address,
          fromName: m.from_name,
          to: parseJson<string[]>(m.to_addresses, []),
          cc: parseJson<string[]>(m.cc_addresses, []),
          subject: m.subject,
          body: m.text_body ?? '',
          sentAt: m.sent_at,
          attachments: files.get(m.activity_id) ?? [],
        }),
      ),
    };
  }

  async updateConversation(principal: Principal, id: string, patch: ConversationUpdate): Promise<InboxConversationDetail> {
    const userId = this.userOf(principal);
    const row = await this.conversation(principal, id);
    const sets: string[] = [];
    const params: SqlParam[] = [];
    if (patch.status !== undefined) {
      if (patch.status !== 'open' && patch.status !== 'done') throw badRequest('Status must be open or done');
      sets.push('status = ?');
      params.push(patch.status);
    }
    const assignee = patch.assigneeId;
    if (assignee !== undefined) {
      if (assignee !== null && !(await this.isMember(row.inbox_id, assignee))) throw badRequest('Conversations can only be assigned to members of the inbox');
      if (assignee !== null && !(await this.d.users.getUser(assignee))?.active) throw badRequest('Conversations can only be assigned to active users');
      sets.push('assignee_id = ?');
      params.push(assignee);
    }
    if (sets.length) {
      await this.d.db.run(`UPDATE inbox_conversations SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`, [...params, nowIso(), id]);
    }
    if (assignee && assignee !== row.assignee_id && assignee !== userId) {
      const by = (await this.d.users.getUser(userId))?.name ?? 'Someone';
      await this.d.notifications.notify([assignee], `${by} assigned you a conversation`, row.subject, `/inbox/${id}`);
    }
    return this.getConversation(principal, id);
  }

  /** Answers the customer from the inbox's address; the reply is logged on the conversation's record like any email sent from the CRM. */
  async reply(principal: Principal, id: string, input: InboxReplyRequest): Promise<SendEmailResult> {
    const userId = this.userOf(principal);
    const row = await this.conversation(principal, id);
    if (!row.record_id) throw conflict("The record this conversation was logged on no longer exists, so a reply couldn't be logged");
    const last = await this.d.db.get<{ activity_id: string; direction: string; from_address: string }>(
      `SELECT e.activity_id, e.direction, e.from_address FROM inbox_messages im JOIN email_messages e ON e.id = im.message_id
       WHERE im.conversation_id = ? AND e.activity_id IS NOT NULL ORDER BY CASE WHEN e.direction = 'inbound' THEN 0 ELSE 1 END, e.sent_at DESC LIMIT 1`,
      [id],
    );
    const to = last?.direction === 'inbound' ? last.from_address : row.counterpart;
    if (!last || !to) throw conflict('There is nobody to reply to in this conversation');
    try {
      await this.d.records.get(principal, null, row.record_id);
      await this.d.records.get(principal, 'activity', last.activity_id);
    } catch {
      throw forbidden(`You can't see the record this conversation is logged on, so you can't reply from the CRM`);
    }
    const subject = /^(re|aw|sv|antw|r)\s*:/i.test(row.subject) ? row.subject : truncate(`Re: ${row.subject}`, 255);
    const result = await this.d.sendEmail(principal, {
      recordId: row.record_id,
      to: [to],
      cc: input.cc,
      subject,
      body: input.body,
      accountId: row.account_id,
      inReplyTo: last.activity_id,
      attachmentIds: input.attachmentIds,
      track: input.track,
    });
    const sets = ['updated_at = ?'];
    const params: SqlParam[] = [nowIso()];
    if (!row.assignee_id) {
      sets.push('assignee_id = ?');
      params.push(userId);
    }
    if (input.done) sets.push("status = 'done'");
    await this.d.db.run(`UPDATE inbox_conversations SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
    return result;
  }

  private async toConversations(principal: Principal, rows: ConversationRow[]): Promise<InboxConversationDTO[]> {
    const ids = [...new Set(rows.map((r) => r.record_id).filter((x): x is string => !!x))];
    // Records the user cannot read are left out rather than named.
    const records = new Map<string, { id: string; object: string; name: string }>();
    for (const part of chunk(ids, 300)) {
      const found = await this.d.db.all<{ id: string; name: string; object_api_name: string }>(
        `SELECT id, name, object_api_name FROM records WHERE id IN (${placeholders(part.length)})`,
        part,
      );
      for (const object of new Set(found.map((r) => r.object_api_name))) {
        const readable = await this.d.records.readableIds(
          principal,
          object,
          found.filter((r) => r.object_api_name === object).map((r) => r.id),
        );
        for (const r of found) if (readable.has(r.id)) records.set(r.id, { id: r.id, object: r.object_api_name, name: r.name });
      }
    }
    return rows.map((r) => ({
      id: r.id,
      inbox: { id: r.inbox_id, name: r.inbox_name },
      subject: r.subject,
      counterpart: r.counterpart,
      counterpartName: r.counterpart_name,
      status: r.status === 'done' ? 'done' : 'open',
      assignee: r.assignee_id ? { id: r.assignee_id, name: r.assignee_name ?? '' } : null,
      record: (r.record_id && records.get(r.record_id)) || null,
      messageCount: Number(r.message_count),
      lastDirection: r.last_direction === 'outbound' ? 'outbound' : 'inbound',
      lastMessageAt: r.last_message_at,
    }));
  }
}
