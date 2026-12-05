import type { AttachmentDTO, AttachmentRef, CrmRecord } from '@titoforce/shared';
import type { FileStorageConfig } from '../config.ts';
import { type Db, toBuffer } from '../db/database.ts';
import type { EventBus, JobQueue } from '../platform/events.ts';
import { objectPermission, type Principal } from '../platform/principal.ts';
import type { RecordService } from '../platform/records.ts';
import { AppError, badRequest, chunk, forbidden, newId, notFound, nowIso, placeholders } from '../util.ts';
import { sha256 } from './crypto.ts';
import { S3Client } from './storage.ts';

interface AttachmentRow {
  id: string;
  record_id: string;
  file_name: string;
  content_type: string;
  size: number;
  source: string;
  created_by: string | null;
  created_by_name?: string | null;
  created_at: string;
  /** 'database' (attachment_contents) or 's3' (the object storage_key). */
  storage?: string;
  storage_key?: string | null;
}

export interface FileContent {
  fileName: string;
  contentType: string;
  data: Buffer;
}

/** Files uploaded by `AttachmentService.stage`, waiting for their rows. */
export interface StagedFiles {
  recordId: string;
  source: 'upload' | 'email';
  createdBy: string | null;
  createdAt: string;
  items: { id: string; fileName: string; contentType: string; data: Buffer; key: string | null }[];
}

/** Where new files go, and what deleting records cleans up. */
export interface FileStorageOptions {
  config: FileStorageConfig;
  /** Object keys start with the organization id, so organizations (and their sandboxes) never share or delete each other's objects. */
  tenantId: string;
  fetchImpl?: typeof fetch;
  /** With S3 storage, the objects of deleted records are deleted in the background. */
  events?: EventBus;
  jobs?: JobQueue;
}

/** Objects younger than this are never swept: their upload may be part of a transaction that has not committed yet. */
const SWEEP_MIN_AGE_MS = 60 * 60_000;
const SWEEP_FIRST_DELAY_MS = 5 * 60_000;
const SWEEP_INTERVAL_MS = 24 * 60 * 60_000;
/** When each organization's objects were last swept: organizations reopened after idling are not swept again the same day. */
const lastSweeps = new Map<string, number>();

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

const CONTENT_TYPE_RE = /^[\w.+-]+\/[\w.+-]+$/;
/** Types a browser could execute or render as a page; always downloaded as opaque bytes. */
const ACTIVE_TYPES = new Set(['text/html', 'application/xhtml+xml', 'image/svg+xml', 'text/xml', 'application/xml', 'text/javascript', 'application/javascript']);

export function safeContentType(value: unknown): string {
  const t = typeof value === 'string' ? (value.split(';')[0] ?? '').trim().toLowerCase() : '';
  return t.length <= 100 && CONTENT_TYPE_RE.test(t) ? t : 'application/octet-stream';
}

/** Content type to serve a stored file with (active content is never served under its own type). */
export const downloadContentType = (stored: string): string => (ACTIVE_TYPES.has(stored) ? 'application/octet-stream' : stored);

export function safeFileName(value: unknown): string {
  const name = String(value ?? '').replace(/[\u0000-\u001f\u007f/\\]+/g, '_').replace(/^[.\s]+/, '').trim();
  if (!name) return 'file';
  if (name.length <= 200) return name;
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 && name.length - dot <= 16 ? name.slice(dot) : '';
  return name.slice(0, 200 - ext.length) + ext;
}

const toRef = (r: AttachmentRow): AttachmentRef => ({ id: r.id, fileName: r.file_name, contentType: r.content_type, size: Number(r.size) });

/**
 * Files attached to records (including activities such as logged emails). Their contents are kept in the database, or
 * in an S3 bucket when S3 storage is configured; files stay where they were stored (see `npm run files` to move them).
 */
export class AttachmentService {
  private db: Db;
  private records: RecordService;
  readonly maxBytes: number;
  private s3: S3Client | null = null;
  /** This organization's objects; keys elsewhere (production files referenced by a sandbox's copied rows) are never deleted. */
  private ownPrefix = '';
  private jobs: JobQueue | null;
  private deletedRecords = new Set<string>();
  private cleaning = false;
  private sweeping = false;
  private sweepTimer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(db: Db, records: RecordService, maxBytes: number, storage?: FileStorageOptions) {
    this.db = db;
    this.records = records;
    this.maxBytes = maxBytes;
    this.jobs = storage?.jobs ?? null;
    if (storage?.config.backend === 's3') {
      this.s3 = new S3Client(storage.config, storage.fetchImpl);
      this.ownPrefix = `${storage.config.prefix}${storage.tenantId}/`;
      storage.events?.on(async (e) => {
        if (e.type === 'deleted') this.forgetRecord(e.record.id);
      });
    }
  }

  /** Readable activity ids (and names) related to a record. */
  private async activitiesOf(principal: Principal, recordId: string): Promise<Map<string, string>> {
    if (objectPermission(principal, 'activity').read === 'none') return new Map();
    const res = await this.records.query(principal, 'activity', {
      filters: { match: 'all', rules: [{ field: 'related_to', op: 'eq', value: recordId }] },
      pageSize: 500,
    });
    return new Map(res.records.map((r) => [r.id, r.name]));
  }

  /** Files on a record and on its activities, newest first. */
  async list(principal: Principal, object: string, id: string): Promise<AttachmentDTO[]> {
    await this.records.get(principal, object, id);
    const activities = await this.activitiesOf(principal, id);
    const out: AttachmentDTO[] = [];
    for (const part of chunk([id, ...activities.keys()], 300)) {
      const rows = await this.db.all<AttachmentRow>(
        `SELECT a.id, a.record_id, a.file_name, a.content_type, a.size, a.source, a.created_by, a.created_at, u.name AS created_by_name
         FROM attachments a LEFT JOIN users u ON u.id = a.created_by WHERE a.record_id IN (${placeholders(part.length)})`,
        part,
      );
      for (const r of rows) {
        out.push({
          ...toRef(r),
          recordId: r.record_id,
          source: r.source === 'email' ? 'email' : 'upload',
          createdBy: r.created_by,
          createdByName: r.created_by_name ?? null,
          createdAt: r.created_at,
          activity: r.record_id === id ? null : { id: r.record_id, name: activities.get(r.record_id) ?? '' },
        });
      }
    }
    return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  }

  /** Attachment references per record id (for timelines). Callers must already have checked read access to the records. */
  async refsFor(recordIds: string[]): Promise<Map<string, AttachmentRef[]>> {
    const out = new Map<string, AttachmentRef[]>();
    for (const part of chunk(recordIds, 300)) {
      const rows = await this.db.all<AttachmentRow>(
        `SELECT id, record_id, file_name, content_type, size, source, created_by, created_at FROM attachments WHERE record_id IN (${placeholders(part.length)}) ORDER BY created_at`,
        part,
      );
      for (const r of rows) out.set(r.record_id, [...(out.get(r.record_id) ?? []), toRef(r)]);
    }
    return out;
  }

  /** Decodes a base64 upload (a data: URL prefix is accepted) and checks the size limit. */
  decode(base64: string): Buffer {
    const clean = base64.replace(/^data:[^,]*;base64,/, '').replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) throw badRequest('The file data must be base64 encoded');
    if (Math.floor((clean.length * 3) / 4) > this.maxBytes + 3) throw this.tooLarge();
    const data = Buffer.from(clean, 'base64');
    if (!data.length) throw badRequest('The file is empty');
    if (data.length > this.maxBytes) throw this.tooLarge();
    return data;
  }

  private tooLarge() {
    return badRequest(`Files can be at most ${Math.round((this.maxBytes / 1024 / 1024) * 10) / 10} MB`);
  }

  async upload(principal: Principal, object: string, id: string, file: { fileName: string; contentType?: string | null; data: string }): Promise<AttachmentDTO> {
    const rec = await this.records.get(principal, object, id);
    if (!rec.access?.edit) throw forbidden(`You cannot edit this ${rec.object} record`);
    const data = this.decode(file.data);
    const [ref] = await this.store(this.db, rec.id, [{ fileName: file.fileName, contentType: file.contentType ?? '', data }], 'upload', principal.userId);
    return { ...ref!, recordId: rec.id, source: 'upload', createdBy: principal.userId, createdByName: principal.name, activity: null };
  }

  /**
   * Stores files on a record (the caller has checked access). Inside a transaction, use `stage`, `save` and `discard`
   * instead, so uploads to object storage don't hold the transaction open.
   */
  async store(db: Db, recordId: string, files: FileContent[], source: 'upload' | 'email', createdBy: string | null): Promise<(AttachmentRef & { createdAt: string })[]> {
    const staged = await this.stage(recordId, files, source, createdBy);
    try {
      return await this.save(db, staged);
    } catch (err) {
      // No rows were written (with a transaction handle, the caller's transaction fails as well).
      await this.discardObjects(staged.items.flatMap((i) => (i.key ? [i.key] : [])), 'files that could not be saved');
      throw err;
    }
  }

  /**
   * Uploads files to object storage (nothing with database storage) before `save` writes their rows. If the rows are
   * not saved, `discard` deletes the objects; ones it misses (e.g. after a crash) are left to the sweep.
   */
  async stage(recordId: string, files: FileContent[], source: 'upload' | 'email', createdBy: string | null): Promise<StagedFiles> {
    const items = files.map((f) => {
      const id = newId('att');
      const key = this.s3 ? `${this.ownPrefix}${recordId}/${id}` : null;
      return { id, fileName: safeFileName(f.fileName), contentType: safeContentType(f.contentType), data: f.data, key };
    });
    const uploaded: string[] = [];
    try {
      for (const item of items) {
        if (!item.key) continue;
        await this.s3!.putObject(item.key, item.data, item.contentType);
        uploaded.push(item.key);
      }
    } catch (err) {
      await this.discardObjects(uploaded, 'files that could not be saved');
      throw err;
    }
    return { recordId, source, createdBy, createdAt: nowIso(), items };
  }

  /** Writes the rows of staged files. Pass a transaction handle to write inside it. */
  async save(db: Db, staged: StagedFiles): Promise<(AttachmentRef & { createdAt: string })[]> {
    // Inside a transaction handle, this joins the caller's transaction (never use this.db there: SQLite would deadlock).
    await db.transaction(async (tx) => {
      for (const item of staged.items) {
        const storage = item.key ? 's3' : 'database';
        await tx.run(
          'INSERT INTO attachments (id, record_id, file_name, content_type, size, sha256, source, created_by, created_at, storage, storage_key) ' +
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [item.id, staged.recordId, item.fileName, item.contentType, item.data.length, sha256(item.data), staged.source, staged.createdBy, staged.createdAt, storage, item.key],
        );
        if (!item.key) await tx.run('INSERT INTO attachment_contents (attachment_id, data) VALUES (?, ?)', [item.id, item.data]);
      }
    });
    return staged.items.map((i) => ({ id: i.id, fileName: i.fileName, contentType: i.contentType, size: i.data.length, createdAt: staged.createdAt }));
  }

  /**
   * Deletes the objects of staged files whose rows were not saved; objects that rows reference are kept (the save may
   * have committed before the caller failed). Call it outside transactions. Never throws.
   */
  async discard(staged: StagedFiles): Promise<void> {
    const keys = staged.items.flatMap((i) => (i.key ? [i.key] : []));
    if (!keys.length) return;
    try {
      await this.discardObjects(await this.unreferenced(keys), 'files that could not be saved');
    } catch (err) {
      console.warn(`[attachments] deleting files that could not be saved from S3 failed (the daily sweep retries): ${errorText(err)}`);
    }
  }

  private async findReadable(principal: Principal, id: string): Promise<{ row: AttachmentRow; record: CrmRecord }> {
    const row = await this.db.get<AttachmentRow>(
      'SELECT id, record_id, file_name, content_type, size, source, created_by, created_at, storage, storage_key FROM attachments WHERE id = ?',
      [id],
    );
    if (!row) throw notFound('File not found');
    try {
      return { row, record: await this.records.get(principal, null, row.record_id) };
    } catch {
      throw notFound('File not found');
    }
  }

  /** File contents, if the principal can read the record the file is attached to. */
  async read(principal: Principal, id: string): Promise<FileContent & { id: string; size: number }> {
    const { row } = await this.findReadable(principal, id);
    return { id: row.id, fileName: row.file_name, contentType: row.content_type, size: Number(row.size), data: await this.contents(row) };
  }

  private async contents(row: AttachmentRow): Promise<Buffer> {
    if ((row.storage ?? 'database') === 'database') {
      const content = await this.db.get<{ data: unknown }>('SELECT data FROM attachment_contents WHERE attachment_id = ?', [row.id]);
      if (!content) throw notFound('File not found');
      return toBuffer(content.data);
    }
    if (row.storage !== 's3' || !this.s3) {
      const message = 'This file is kept in S3 object storage, which is not configured on this server (TITO_FILE_STORAGE=s3)';
      throw new AppError(503, 'file_storage_unavailable', message);
    }
    const data = row.storage_key ? await this.s3.getObject(row.storage_key) : null;
    if (!data) throw notFound('File not found');
    return data;
  }

  async delete(principal: Principal, id: string): Promise<void> {
    const { row, record } = await this.findReadable(principal, id);
    if (!record.access?.edit) throw forbidden(`You cannot edit this ${record.object} record`);
    await this.db.run('DELETE FROM attachments WHERE id = ?', [id]);
    if (row.storage !== 's3' || !row.storage_key) return;
    if (this.s3) await this.discardObjects([row.storage_key], `file ${id}`);
    else console.warn(`[attachments] file ${id} was deleted, but its object ${row.storage_key} stays in S3: S3 storage is not configured`);
  }

  // ---------- S3 object maintenance ----------

  /** Deletes objects of this organization (never others), logging failures: the sweep deletes what is left. Never throws. */
  private async discardObjects(keys: string[], what: string): Promise<void> {
    const own = keys.filter((k) => k.startsWith(this.ownPrefix));
    if (!this.s3 || !own.length) return;
    try {
      await this.s3.deleteObjects(own);
    } catch (err) {
      console.warn(`[attachments] deleting ${what} from S3 failed (the daily sweep retries): ${errorText(err)}`);
    }
  }

  /** Deleted records take their attachment rows with them (cascade); their objects are deleted in the background. */
  private forgetRecord(recordId: string): void {
    if (!/^[\w-]+$/.test(recordId)) return;
    this.deletedRecords.add(recordId);
    if (this.cleaning) return;
    this.cleaning = true;
    const run = async () => {
      try {
        while (this.deletedRecords.size && !this.stopped) {
          const [id] = this.deletedRecords;
          this.deletedRecords.delete(id!);
          const prefix = `${this.ownPrefix}${id}/`;
          for await (const objects of this.s3!.listAll(prefix)) {
            await this.s3!.deleteObjects(await this.unreferenced(objects.map((o) => o.key).filter((k) => k.startsWith(prefix))));
          }
        }
      } catch (err) {
        console.warn(`[attachments] deleting files of deleted records from S3 failed (the daily sweep retries): ${errorText(err)}`);
        this.deletedRecords.clear();
      } finally {
        this.cleaning = false;
      }
    };
    if (this.jobs) this.jobs.enqueue('delete-record-files', run);
    else void run();
  }

  /**
   * The keys no file uses. A file in the database keeps the object named after it (keys end with the file ID), as
   * `npm run files -- migrate --to database` deletes that object only once no sandbox copy can use it. Files in the
   * bucket count by key alone: a refreshed sandbox's files have the IDs of its earlier objects. One query per chunk, so
   * a file being moved is seen on one side or the other.
   */
  private async unreferenced(keys: string[]): Promise<string[]> {
    const out: string[] = [];
    for (const part of chunk(keys, 300)) {
      const ids = part.map((k) => k.slice(k.lastIndexOf('/') + 1));
      const rows = await this.db.all<{ id: string; storage: string; storage_key: string | null }>(
        `SELECT id, storage, storage_key FROM attachments
         WHERE storage_key IN (${placeholders(part.length)}) OR (storage = 'database' AND id IN (${placeholders(ids.length)}))`,
        [...part, ...ids],
      );
      const used = new Set(rows.map((r) => r.storage_key));
      const inDatabase = new Set(rows.filter((r) => r.storage === 'database').map((r) => r.id));
      out.push(...part.filter((k, i) => !used.has(k) && !inDatabase.has(ids[i]!)));
    }
    return out;
  }

  /**
   * Deletes this organization's objects that are left without a file and older than an hour: leftovers of rolled
   * back transactions, failed deletions, records deleted without events, and earlier generations of a sandbox.
   */
  async sweep(now = Date.now()): Promise<{ checked: number; deleted: number }> {
    const result = { checked: 0, deleted: 0 };
    if (!this.s3 || this.sweeping) return result;
    this.sweeping = true;
    try {
      for await (const objects of this.s3.listAll(this.ownPrefix)) {
        const old = objects.filter((o) => o.key.startsWith(this.ownPrefix) && o.lastModified.getTime() < now - SWEEP_MIN_AGE_MS);
        const orphans = await this.unreferenced(old.map((o) => o.key));
        await this.s3.deleteObjects(orphans);
        result.checked += objects.length;
        result.deleted += orphans.length;
        if (this.stopped) break;
      }
    } finally {
      this.sweeping = false;
    }
    return result;
  }

  /** Sweeps (S3 storage only) a few minutes after the server starts, then daily, until `stopSweeps`. */
  startSweeps(): void {
    if (!this.s3 || this.sweepTimer) return;
    this.stopped = false;
    const schedule = (delay: number) => {
      this.sweepTimer = setTimeout(() => {
        schedule(SWEEP_INTERVAL_MS);
        if (this.jobs) this.jobs.enqueue('file-storage-sweep', () => this.scheduledSweep());
        else void this.scheduledSweep();
      }, delay);
      this.sweepTimer.unref();
    };
    schedule(SWEEP_FIRST_DELAY_MS);
  }

  /** Stops scheduled sweeps; a running sweep or cleanup stops after its current page. */
  stopSweeps(): void {
    if (this.sweepTimer) clearTimeout(this.sweepTimer);
    this.sweepTimer = null;
    this.stopped = true;
  }

  private async scheduledSweep(): Promise<void> {
    const id = `${this.s3!.config.endpoint ?? 'aws'}|${this.s3!.config.bucket}|${this.ownPrefix}`;
    if (Date.now() - (lastSweeps.get(id) ?? 0) < SWEEP_INTERVAL_MS / 2) return;
    try {
      const { deleted } = await this.sweep();
      if (!this.stopped) lastSweeps.set(id, Date.now());
      if (deleted) console.log(`[attachments] deleted ${deleted} unused file(s) under ${this.ownPrefix} from S3`);
    } catch (err) {
      console.warn(`[attachments] sweeping unused files from S3 failed: ${errorText(err)}`);
    }
  }
}

/**
 * Deletes every object of a deleted organization (after its database was dropped). Best effort: never throws, and
 * logs failures (the objects then stay in the bucket under the organization's prefix).
 */
export async function deleteOrganizationFiles(config: FileStorageConfig, tenantId: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  if (config.backend !== 's3' || !/^[a-z0-9]+$/.test(tenantId)) return;
  const prefix = `${config.prefix}${tenantId}/`;
  let deleted = 0;
  try {
    const s3 = new S3Client(config, fetchImpl);
    for await (const objects of s3.listAll(prefix)) {
      const keys = objects.map((o) => o.key).filter((k) => k.startsWith(prefix));
      await s3.deleteObjects(keys);
      deleted += keys.length;
    }
    if (deleted) console.log(`[attachments] deleted ${deleted} file(s) of organization ${tenantId} from S3`);
  } catch (err) {
    console.warn(`[attachments] deleting the files of organization ${tenantId} from S3 failed; objects under ${prefix} may remain: ${errorText(err)}`);
  }
}
