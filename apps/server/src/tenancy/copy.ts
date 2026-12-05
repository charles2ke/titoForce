import type { SandboxType } from '@titoforce/shared';
import type { Db, Row, SqlParam } from '../db/database.ts';
import { TABLES } from '../db/schema.ts';

type Table = (typeof TABLES)[number];

/**
 * Never copied: sign-in state, and each user's connected mailboxes and calendars (with their credentials) and calendar
 * feed links, so a sandbox neither syncs nor publishes anyone's mail or calendar. Shared inboxes are mailboxes too.
 */
type NotCopied =
  | 'sessions'
  | 'auth_challenges'
  | 'connected_accounts'
  | 'oauth_states'
  | 'calendar_feeds'
  | 'shared_inboxes'
  | 'shared_inbox_members'
  | 'inbox_conversations'
  | 'inbox_messages'
  | 'schema_migrations';

/**
 * What a sandbox copies from its production organization. Developer sandboxes get configuration (and the users, with
 * their second factors and single sign-on identities, so people sign in as in production); full sandboxes also get
 * every record with its history, files, emails, calls and meetings.
 */
export const SANDBOX_COPY: Record<Exclude<Table, NotCopied>, 'config' | 'data'> = {
  roles: 'config',
  users: 'config',
  user_mfa: 'config',
  sso_providers: 'config',
  user_identities: 'config',
  sharing_rules: 'config',
  objects: 'config',
  fields: 'config',
  records: 'data',
  lead_conversion_claims: 'data',
  record_history: 'data',
  list_views: 'config',
  apps: 'config',
  automations: 'config',
  automation_runs: 'data',
  approval_processes: 'config',
  approval_requests: 'data',
  agents: 'config',
  agent_runs: 'data',
  agent_actions: 'data',
  conversations: 'data',
  reports: 'config',
  dashboards: 'config',
  notifications: 'data',
  settings: 'config',
  attachments: 'data',
  attachment_contents: 'data',
  contact_points: 'data',
  email_messages: 'data',
  calls: 'data',
  calendar_events: 'data',
  page_layouts: 'config',
  translations: 'config',
  sms_messages: 'data',
  sms_opt_outs: 'data',
  email_templates: 'config',
  email_links: 'data',
};

/** Primary-key order used to page through each table (default "id"). */
const ORDER: Partial<Record<Table, string>> = {
  user_mfa: 'user_id',
  user_identities: 'provider_id, subject',
  attachment_contents: 'attachment_id',
  contact_points: 'record_id, field',
  objects: 'api_name',
  fields: 'object_api_name, api_name',
  lead_conversion_claims: 'lead_id',
  settings: 'key',
  translations: 'locale, key',
  sms_opt_outs: 'phone',
};

const BATCH = 200;
/** File contents are copied a few at a time. */
const BATCHES: Partial<Record<Table, number>> = { attachment_contents: 4 };

/** JSON columns come back from PostgreSQL as objects; binary columns as bytes; everything else is a plain value. */
export const toParam = (v: unknown): SqlParam =>
  v !== null && typeof v === 'object' && !(v instanceof Uint8Array) ? JSON.stringify(v) : (v as SqlParam);

async function insertRows(db: Db, table: string, rows: Row[]): Promise<void> {
  const columns = Object.keys(rows[0]!);
  const tuple = `(${columns.map(() => '?').join(', ')})`;
  const params = rows.flatMap((row) => columns.map((c) => toParam(row[c])));
  await db.run(`INSERT INTO ${table} (${columns.join(', ')}) VALUES ${rows.map(() => tuple).join(', ')}`, params);
}

export function sandboxTables(type: SandboxType): Table[] {
  return TABLES.filter((t): t is keyof typeof SANDBOX_COPY & Table => t in SANDBOX_COPY && (type === 'full' || SANDBOX_COPY[t as keyof typeof SANDBOX_COPY] === 'config'));
}

/**
 * Copies an organization into an empty, migrated database, reading the source in one consistent snapshot.
 * (On SQLite the snapshot holds the source database's lock, so production waits while a sandbox is copied.)
 */
export async function copyOrganization(source: Db, target: Db, type: SandboxType): Promise<{ rows: number }> {
  let rows = 0;
  await source.transaction(
    (src) =>
      target.transaction(async (dst) => {
        for (const table of sandboxTables(type)) {
          const order = ORDER[table] ?? 'id';
          const size = BATCHES[table] ?? BATCH;
          for (let offset = 0; ; offset += size) {
            const batch = await src.all<Row>(`SELECT * FROM ${table} ORDER BY ${order} LIMIT ? OFFSET ?`, [size, offset]);
            if (batch.length) await insertRows(dst, table, batch);
            rows += batch.length;
            if (batch.length < size) break;
          }
        }
      }),
    { snapshot: true },
  );
  return { rows };
}
