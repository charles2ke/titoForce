import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { FileStorageBackend } from '@titoforce/shared';
import { loadConfig, loadDotEnv, resolveFileStorage } from '../config.ts';
import { type Db, isPostgresUrl, openDatabase, toBuffer } from '../db/database.ts';
import { migrate } from '../db/schema.ts';
import { sha256 } from '../integrations/crypto.ts';
import { S3Client, type S3StorageConfig } from '../integrations/storage.ts';
import { migrateControl, type TenantRow, toTenant } from '../tenancy/control.ts';
import { DEFAULT_TENANT_ID, isMemoryUrl, tenantDatabaseUrl } from '../tenancy/locator.ts';

const USAGE = `Move stored files between the database and S3 object storage.

  npm run files -- migrate --to s3 [--org <id>] [--batch <n>]
  npm run files -- migrate --to database [--org <id>] [--batch <n>]

--to s3        uploads the files kept in the database to the bucket configured with TITO_S3_* and removes them
               from the database. Set TITO_FILE_STORAGE=s3 (for the server too) first, so new files go to the bucket.
--to database  copies the files in the bucket back into the database and deletes them from the bucket (TITO_S3_*
               must still be set). Run it, switch the server to TITO_FILE_STORAGE=database, then run it again for
               the files uploaded meanwhile.

Every organization and sandbox is migrated, unless --org names one. With --to database, sandboxes go first, as
Full copy sandboxes use production's files in the bucket: --org includes the organization's sandboxes, and an
organization waits while one of its sandboxes is being created or refreshed (if one starts meanwhile, the command
stops: run it again once the sandbox is ready). Each file is moved in its own transaction: the command can be
interrupted and run again, and the server can keep running.`;

export interface MigrateFilesOptions {
  to: FileStorageBackend;
  storage: S3StorageConfig;
  /** The organization owning the database: its objects are stored under `<prefix><tenantId>/`. */
  tenantId: string;
  fetchImpl?: typeof fetch;
  /** Files read per query (default 100). */
  batchSize?: number;
  log?: (message: string) => void;
  /**
   * --to database: asked before moving each file, and again before deleting its object. Answering true stops the
   * migration, e.g. when a sandbox copy of the organization started meanwhile: it may use the objects, so the file
   * just moved goes back to its object.
   */
  objectsInUse?: () => Promise<boolean>;
}

export interface MigrateFilesResult {
  /** Files to move when the migration started. */
  total: number;
  moved: number;
  /** Files whose contents could not be found (no database contents or no object); they are left as they are. */
  missing: number;
  /** Files whose object does not match the checksum recorded on upload (--to database); they are left in the bucket. */
  corrupt: number;
  /** objectsInUse answered true: the files left were not moved. */
  stopped: boolean;
}

interface FileRow {
  id: string;
  record_id: string;
  content_type: string;
  sha256: string;
  storage_key: string | null;
}

/**
 * Moves the files of one organization's database to `to`. Each file is copied first, then switched over in a
 * transaction, so its row always points to a copy of it and an interrupted run can simply be repeated. Storage errors
 * are thrown (files moved so far stay moved).
 */
export async function migrateFiles(db: Db, opts: MigrateFilesOptions): Promise<MigrateFilesResult> {
  const log = opts.log ?? ((message: string) => console.log(message));
  const s3 = new S3Client(opts.storage, opts.fetchImpl);
  const ownPrefix = `${opts.storage.prefix}${opts.tenantId}/`;
  const from = opts.to === 's3' ? 'database' : 's3';
  const batchSize = opts.batchSize ?? 100;
  const count = await db.get<{ n: number | string }>('SELECT COUNT(*) AS n FROM attachments WHERE storage = ?', [from]);
  const result: MigrateFilesResult = { total: Number(count?.n ?? 0), moved: 0, missing: 0, corrupt: 0, stopped: false };

  async function toS3(row: FileRow): Promise<void> {
    const content = await db.get<{ data: unknown }>('SELECT data FROM attachment_contents WHERE attachment_id = ?', [row.id]);
    if (!content) {
      result.missing++;
      log(`  file ${row.id} has no contents in the database; left as it is`);
      return;
    }
    const key = `${ownPrefix}${row.record_id}/${row.id}`;
    await s3.putObject(key, toBuffer(content.data), row.content_type);
    const moved = await db.transaction(async (tx) => {
      const { changes } = await tx.run(`UPDATE attachments SET storage = 's3', storage_key = ? WHERE id = ? AND storage = 'database'`, [key, row.id]);
      if (changes) await tx.run('DELETE FROM attachment_contents WHERE attachment_id = ?', [row.id]);
      return changes > 0;
    });
    if (moved) result.moved++;
    else if (!(await db.get('SELECT id FROM attachments WHERE storage_key = ?', [key]))) await s3.deleteObject(key); // deleted meanwhile
  }

  async function toDatabase(row: FileRow): Promise<void> {
    const key = row.storage_key;
    const data = key ? await s3.getObject(key) : null;
    if (!key || !data) {
      result.missing++;
      log(`  file ${row.id} is not in the bucket (${key ?? 'no key'}); left as it is`);
      return;
    }
    if (sha256(data) !== row.sha256) {
      result.corrupt++;
      log(`  file ${row.id} (${key}) does not match its checksum; left in the bucket`);
      return;
    }
    const moved = await db.transaction(async (tx) => {
      const { changes } = await tx.run(`UPDATE attachments SET storage = 'database', storage_key = NULL WHERE id = ? AND storage = 's3' AND storage_key = ?`, [
        row.id,
        key,
      ]);
      if (changes) {
        await tx.run('DELETE FROM attachment_contents WHERE attachment_id = ?', [row.id]);
        await tx.run('INSERT INTO attachment_contents (attachment_id, data) VALUES (?, ?)', [row.id, data]);
      }
      return changes > 0;
    });
    if (!moved) return;
    // Objects of other organizations (production files referenced by a sandbox copy) stay.
    const own = key.startsWith(ownPrefix);
    // Asked after the move: a sandbox copy that starts later reads the file from the database. One that started before
    // may use the object, so the file goes back to it, to be moved after the sandboxes.
    if (own && (await opts.objectsInUse?.())) {
      await db.transaction(async (tx) => {
        const { changes } = await tx.run(
          `UPDATE attachments SET storage = 's3', storage_key = ? WHERE id = ? AND storage = 'database' AND storage_key IS NULL`,
          [key, row.id],
        );
        if (changes) await tx.run('DELETE FROM attachment_contents WHERE attachment_id = ?', [row.id]);
      });
      result.stopped = true;
      log(`  file ${row.id} was left in the bucket, as a sandbox copied meanwhile may use it`);
      return;
    }
    result.moved++;
    if (!own) return;
    try {
      await s3.deleteObject(key);
    } catch (err) {
      log(`  file ${row.id} was moved, but deleting ${key} from the bucket failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  let after = '';
  let processed = 0;
  while (!result.stopped) {
    const rows = await db.all<FileRow>(
      'SELECT id, record_id, content_type, sha256, storage_key FROM attachments WHERE storage = ? AND id > ? ORDER BY id LIMIT ?',
      [from, after, batchSize],
    );
    if (!rows.length) break;
    for (const row of rows) {
      if (opts.to === 'database' && (await opts.objectsInUse?.())) {
        result.stopped = true;
        break;
      }
      after = row.id;
      if (opts.to === 's3') await toS3(row);
      else await toDatabase(row);
      processed++;
      if (result.stopped) break;
    }
    log(`  ${processed} of ${result.total} file(s) processed`);
  }
  return result;
}

/** An organization or sandbox, as registered in the control database. */
export interface Organization {
  id: string;
  slug: string;
  status: string;
  generation: number;
  /** The production organization of a sandbox. */
  parentId: string | null;
}

export interface MigrateOrganizationsOptions {
  to: FileStorageBackend;
  storage: S3StorageConfig;
  /** The slug or ID of the only organization to migrate (with --to database, together with its sandboxes). */
  org?: string;
  batchSize?: number;
  fetchImpl?: typeof fetch;
  log?: (message: string) => void;
  /** Opens an organization's database, or answers null when it has none. */
  open: (org: Organization) => Promise<{ db: Db; close(): Promise<void> } | null>;
}

const BEING_COPIED = new Set(['provisioning', 'refreshing']);

async function listOrganizations(control: Db, parentId?: string): Promise<Organization[]> {
  const rows =
    parentId === undefined
      ? await control.all<TenantRow>('SELECT * FROM platform_tenants')
      : await control.all<TenantRow>('SELECT * FROM platform_tenants WHERE parent_id = ?', [parentId]);
  return rows.map(toTenant).map((t) => ({ id: t.id, slug: t.slug, status: t.status, generation: t.generation, parentId: t.parentId }));
}

/**
 * Whether a sandbox of `org` started being copied since `orgs` was read. Its copy may then use the organization's
 * objects: a copy starts by marking the sandbox, then reads production, so it sees every file moved before the mark.
 */
function sandboxCopiedSince(control: Db, org: Organization, orgs: Organization[]): () => Promise<boolean> {
  const generations = new Map(orgs.filter((o) => o.parentId === org.id).map((o) => [o.id, o.generation]));
  return async () =>
    (await listOrganizations(control, org.id)).some((s) => s.status !== 'failed' && (BEING_COPIED.has(s.status) || generations.get(s.id) !== s.generation));
}

/**
 * Moves the files of every organization and sandbox, or of `opts.org`, to `opts.to`. With --to database, sandboxes go
 * first: Full copy sandboxes use production's objects, which production deletes once its own files are moved. So
 * production waits while one of its sandboxes is being copied or could not be migrated. `complete` is false when
 * files were left where they are (see the log).
 */
export async function migrateOrganizations(control: Db, opts: MigrateOrganizationsOptions): Promise<{ moved: number; complete: boolean }> {
  const log = opts.log ?? ((message: string) => console.log(message));
  const warn = opts.log ?? ((message: string) => console.error(message));
  const orgs = await listOrganizations(control);
  if (!orgs.some((o) => o.id === DEFAULT_TENANT_ID)) orgs.push({ id: DEFAULT_TENANT_ID, slug: DEFAULT_TENANT_ID, status: 'active', generation: 0, parentId: null });
  let selected = orgs;
  if (opts.org) {
    const named = orgs.find((o) => o.slug === opts.org || o.id === opts.org);
    if (!named) throw new Error(`There is no organization "${opts.org}".`);
    selected = orgs.filter((o) => o === named || (opts.to === 'database' && o.parentId === named.id));
  }
  selected.sort((a, b) => Number(!!b.parentId) - Number(!!a.parentId) || a.slug.localeCompare(b.slug));

  const { storage } = opts;
  const where = `bucket ${storage.bucket}${storage.endpoint ? ` at ${storage.endpoint}` : ''}${storage.prefix ? `, prefix ${storage.prefix}` : ''}`;
  log(opts.to === 's3' ? `Moving files from the database to S3 (${where}).` : `Moving files from S3 (${where}) to the database.`);
  // Production organizations that must keep their objects for now, and why.
  const waiting = new Map<string, string>();
  const hold = (sandbox: Organization, reason: string) => {
    if (opts.to === 'database' && sandbox.parentId && !waiting.has(sandbox.parentId)) waiting.set(sandbox.parentId, reason);
  };
  let moved = 0;
  let complete = true;
  for (const org of selected) {
    if (org.status === 'failed') {
      // A failed creation leaves no database (a failed refresh keeps the sandbox active).
      log(`${org.slug}: skipped (failed)`);
      continue;
    }
    if (BEING_COPIED.has(org.status)) {
      log(`${org.slug}: skipped (${org.status})`);
      complete = false;
      hold(org, `its sandbox ${org.slug} is being copied`);
      continue;
    }
    const reason = waiting.get(org.id);
    if (reason) {
      log(`${org.slug}: skipped, as ${reason} (sandboxes may use the organization's files in the bucket)`);
      complete = false;
      continue;
    }
    let handle: { db: Db; close(): Promise<void> } | null = null;
    try {
      handle = await opts.open(org);
      if (!handle) {
        log(`${org.slug}: skipped (database not found)`);
        continue;
      }
      await migrate(handle.db);
      log(`${org.slug}:`);
      const r = await migrateFiles(handle.db, {
        to: opts.to,
        storage,
        tenantId: org.id,
        batchSize: opts.batchSize,
        fetchImpl: opts.fetchImpl,
        log,
        objectsInUse: opts.to === 'database' && !org.parentId ? sandboxCopiedSince(control, org, orgs) : undefined,
      });
      moved += r.moved;
      const problems = [r.missing && `${r.missing} missing`, r.corrupt && `${r.corrupt} not matching their checksum`].filter(Boolean);
      log(`  moved ${r.moved} file(s)${problems.length ? `; left ${problems.join(', ')}` : ''}`);
      if (r.stopped) log('  stopped: a sandbox was created or refreshed meanwhile, and may use the files left in the bucket');
      if (problems.length || r.stopped) complete = false;
    } catch (err) {
      warn(`  failed: ${err instanceof Error ? err.message : String(err)}`);
      complete = false;
      hold(org, `the files of its sandbox ${org.slug} could not be moved`);
    } finally {
      await handle?.close();
    }
  }
  log(`Moved ${moved} file(s).${complete ? '' : ' Some files were not moved (see above); run the command again once fixed.'}`);
  return { moved, complete };
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main(): Promise<void> {
  loadDotEnv();
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { to: { type: 'string' }, org: { type: 'string' }, batch: { type: 'string' }, help: { type: 'boolean', short: 'h' } },
  });
  if (values.help || positionals[0] !== 'migrate' || positionals.length > 1) {
    console.log(USAGE);
    process.exit(values.help ? 0 : 1);
  }
  const to = values.to;
  if (to !== 's3' && to !== 'database') fail(`--to must be s3 or database.\n\n${USAGE}`);
  const batchSize = Number(values.batch ?? 100);
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 1000) fail('--batch must be a number from 1 to 1000.');

  const config = loadConfig();
  let storage: S3StorageConfig;
  if (config.integrations.fileStorage.backend === 's3') storage = config.integrations.fileStorage;
  else if (to === 's3') fail('Set TITO_FILE_STORAGE=s3 and the TITO_S3_* settings first (for the server too, so new files go to the bucket).');
  else {
    try {
      storage = resolveFileStorage({ ...process.env, TITO_FILE_STORAGE: 's3' }) as S3StorageConfig;
    } catch (err) {
      fail(`The files are read from the bucket configured with TITO_S3_*: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  if (isMemoryUrl(config.databaseUrl)) {
    console.log('In-memory database: nothing to migrate.');
    return;
  }
  const sqliteFile = (url: string) => url.replace(/^sqlite:/, '');
  if (!isPostgresUrl(config.databaseUrl) && !existsSync(sqliteFile(config.databaseUrl))) {
    console.log(`There is no database at ${sqliteFile(config.databaseUrl)} yet: nothing to migrate.`);
    return;
  }

  const control = openDatabase(config.databaseUrl);
  try {
    await migrate(control);
    await migrateControl(control);
    const { complete } = await migrateOrganizations(control, {
      to,
      storage,
      org: values.org,
      batchSize,
      open: async (org) => {
        if (org.id === DEFAULT_TENANT_ID) return { db: control, close: async () => {} };
        const url = tenantDatabaseUrl(config, org.id, org.generation);
        if (!isPostgresUrl(url) && !existsSync(sqliteFile(url))) return null;
        const db = openDatabase(url);
        return { db, close: () => db.close() };
      },
    });
    process.exitCode = complete ? 0 : 1;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  } finally {
    await control.close();
  }
}

if (import.meta.main) await main();
