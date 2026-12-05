import { randomBytes } from 'node:crypto';
import type { UserDTO } from '@titoforce/shared';
import { buildServices, type Services } from '../services.ts';
import { nowIso } from '../util.ts';
import { type DemoUserKey, type DemoUsers, seedDemoData } from './demo-data.ts';
import { systemPrincipal } from '../platform/principal.ts';
import { meetingFields, operationsObjects, PRODUCT_FAMILIES, standardObjects } from './objects.ts';
import { OPERATIONS, OPERATIONS_ROLES, standardRoles } from './security.ts';
import { installOperationsConfiguration, seedConfiguration } from './setup.ts';

/** Shared password of every demo login. Demo data is for evaluation only — never use it in production. */
export const DEMO_PASSWORD = 'titoforce';
export const DEMO_DOMAIN = 'titoforce.example';

export const DEMO_USERS: { key: DemoUserKey; name: string; title: string; roleId: string; color: string }[] = [
  { key: 'admin', name: 'Alex Morgan', title: 'CRM Administrator', roleId: 'admin', color: 'indigo' },
  { key: 'maria', name: 'Maria Garcia', title: 'VP of Sales', roleId: 'sales_manager', color: 'blue' },
  { key: 'james', name: 'James Chen', title: 'Account Executive', roleId: 'sales_rep', color: 'green' },
  { key: 'priya', name: 'Priya Patel', title: 'Account Executive', roleId: 'sales_rep', color: 'purple' },
  { key: 'sofia', name: 'Sofia Rossi', title: 'Support Lead', roleId: 'support_agent', color: 'teal' },
  { key: 'liam', name: "Liam O'Brien", title: 'Marketing Manager', roleId: 'marketing', color: 'pink' },
  { key: 'hannah', name: 'Hannah Kim', title: 'HR Director', roleId: 'hr_manager', color: 'orange' },
  { key: 'noah', name: 'Noah Williams', title: 'Software Engineer', roleId: 'employee', color: 'red' },
  { key: 'benjamin', name: 'Benjamin Cole', title: 'Finance Director', roleId: 'finance', color: 'yellow' },
  { key: 'mateo', name: 'Mateo Ruiz', title: 'Operations Manager', roleId: 'operations', color: 'teal' },
];

export interface DemoLogin {
  email: string;
  name: string;
  title: string;
  roleId: string;
}

export interface SeedResult {
  /** False when the database was already initialized. */
  seeded: boolean;
  demo: boolean;
  /** Set only when an admin password was generated; it is shown once in the server log. */
  generatedAdmin?: { email: string; password: string };
}

async function getSetting(s: Services, key: string): Promise<string | null> {
  return (await s.db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]))?.value ?? null;
}

async function setSetting(s: Services, key: string, value: string): Promise<void> {
  await s.db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value]);
}

/** Logins shown on the sign-in page; empty unless the demo company was seeded. */
export async function demoLogins(s: Services): Promise<DemoLogin[]> {
  if ((await getSetting(s, 'demo')) !== '1') return [];
  try {
    return JSON.parse((await getSetting(s, 'demo_logins')) ?? '[]') as DemoLogin[];
  } catch {
    return [];
  }
}

/** Overrides of the TITO_SEED_DEMO / TITO_ADMIN_* settings (used when creating additional organizations). */
export interface SeedOptions {
  demo?: boolean;
  adminEmail?: string;
  adminPassword?: string;
  adminName?: string;
  /** Demo users share the documented demo password (default); false gives them random passwords instead. */
  sampleLogins?: boolean;
}

/**
 * Initializes an empty database: standard objects, roles, users, out-of-the-box configuration and
 * (unless disabled) a fictional demo company. Does nothing when the database was already seeded.
 */
export async function seedIfNeeded(s: Services, log: (msg: string) => void = () => {}, opts: SeedOptions = {}): Promise<SeedResult> {
  if (await getSetting(s, 'seeded_at')) {
    await upgradeStandardObjects(s);
    return { seeded: false, demo: (await getSetting(s, 'demo')) === '1' };
  }
  const existing = await s.db.get<{ n: number }>('SELECT (SELECT COUNT(*) FROM roles) + (SELECT COUNT(*) FROM objects) AS n');
  if (Number(existing?.n ?? 0) > 0) {
    throw new Error('The database was only partially initialized (a previous seed failed). Run `npm run db:reset` to start over.');
  }
  const demo = opts.demo ?? s.config.seedDemo;
  log(demo ? 'Initializing database with the demo company…' : 'Initializing an empty database…');

  const objects = standardObjects();
  s.metadata.validateAll(objects);
  for (const def of objects) await s.metadata.saveObject(def);
  for (const role of standardRoles()) await s.users.upsertRole(role);

  let generatedAdmin: SeedResult['generatedAdmin'];
  const adminEmail = opts.adminEmail ?? s.config.adminEmail ?? `admin@${DEMO_DOMAIN}`;
  let adminPassword = opts.adminPassword ?? s.config.adminPassword ?? (demo ? DEMO_PASSWORD : null);
  if (!adminPassword) {
    adminPassword = randomBytes(12).toString('base64url');
    generatedAdmin = { email: adminEmail, password: adminPassword };
  }
  const logins: DemoLogin[] = [];
  const users = {} as DemoUsers;
  for (const u of DEMO_USERS) {
    if (!demo && u.key !== 'admin') continue;
    const isAdmin = u.key === 'admin';
    const email = isAdmin ? adminEmail : `${u.key}@${DEMO_DOMAIN}`;
    const password = isAdmin ? adminPassword : opts.sampleLogins === false ? randomBytes(18).toString('base64url') : DEMO_PASSWORD;
    const created: UserDTO = await s.users.createUser({
      email,
      name: isAdmin && opts.adminName ? opts.adminName : isAdmin && !demo ? 'Administrator' : u.name,
      title: u.title,
      roleId: u.roleId,
      password,
      avatarColor: u.color,
    });
    users[u.key] = created;
    if (demo && opts.sampleLogins !== false && password === DEMO_PASSWORD) logins.push({ email: created.email, name: created.name, title: u.title, roleId: u.roleId });
  }
  await s.users.createUser({ email: `ai@${DEMO_DOMAIN}`, name: 'titoForce AI', title: 'Digital worker', roleId: 'ai_agent', isAgent: true, avatarColor: 'indigo' });

  const admin = await s.users.principalForUser(users.admin.id);
  const config = await seedConfiguration(s, admin, {
    sales: (users.maria ?? users.admin).id,
    hr: (users.hannah ?? users.admin).id,
    finance: (users.benjamin ?? users.admin).id,
  });

  if (demo) {
    await seedDemoData(s, users, config.processes);
    await s.notifications.notify(
      Object.values(users).map((u) => u.id),
      'Welcome to titoForce',
      'This is a demo company with fictional data. Ask the Copilot (✨) things like "show my open opportunities" or "qualify new leads".',
      '/',
    );
    await setSetting(s, 'demo_logins', JSON.stringify(logins));
  } else {
    await s.notifications.notify([users.admin.id], 'Welcome to titoForce', 'Start in Setup to invite users, then customize objects, automations and agents.', '/setup');
  }
  await setSetting(s, 'demo', demo ? '1' : '0');
  await setSetting(s, OPERATIONS_INSTALLED, nowIso());
  await setSetting(s, SMS_ACTIVITY_TYPE, nowIso());
  await setSetting(s, 'seeded_at', nowIso());
  log(`Database ready${demo ? ' (demo company loaded)' : ''}.`);
  return { seeded: true, demo, generatedAdmin };
}

/** Adds standard fields and apps introduced after a database was seeded. Fields an administrator already created with the same name are left alone. */
export async function upgradeStandardObjects(s: Services): Promise<void> {
  await s.db.transaction(async (tx) => {
    // Lock the organization's seed marker until all upgrade changes and the installation marker commit.
    await tx.run("UPDATE settings SET value = value WHERE key = 'seeded_at'");
    const upgrade = await buildServices(s.config, tx, { tenantId: s.tenantId });
    await addMeetingFields(upgrade);
    await addSmsActivityType(upgrade);
    await installOperations(upgrade);
  });
  await s.metadata.load();
  await s.users.refreshFieldRestrictions();
  s.automations.invalidate();
}

async function addMeetingFields(s: Services): Promise<void> {
  const activity = s.metadata.get('activity');
  if (!activity) return;
  const missing = meetingFields().filter((f) => !activity.fields.some((x) => x.apiName === f.apiName));
  if (!missing.length) return;
  const fields = [...activity.fields, ...missing.map((f, i) => ({ ...f, isCustom: false, sortOrder: activity.fields.length + i }))];
  await s.metadata.saveObject({ ...activity, fields });
}

/** Setting stamped once the "SMS" activity type was added (an administrator may remove it afterwards). */
const SMS_ACTIVITY_TYPE = 'sms_activity_type_added';

/** Text messages are logged as activities of type "SMS": added after "Email" to organizations seeded before text messages existed. */
async function addSmsActivityType(s: Services): Promise<void> {
  if (!(await getSetting(s, 'seeded_at')) || (await getSetting(s, SMS_ACTIVITY_TYPE))) return;
  const activity = s.metadata.get('activity');
  const type = activity?.fields.find((f) => f.apiName === 'type' && f.type === 'picklist');
  if (activity && type && !type.options?.some((o) => o.value.toLowerCase() === 'sms')) {
    const options = [...(type.options ?? [])];
    const email = options.findIndex((o) => o.value === 'Email');
    options.splice(email < 0 ? options.length : email + 1, 0, { value: 'SMS', color: 'indigo' });
    await s.metadata.saveObject({ ...activity, fields: activity.fields.map((f) => (f === type ? { ...f, options } : f)) });
  }
  await setSetting(s, SMS_ACTIVITY_TYPE, nowIso());
}

/** Setting stamped once the Operations (ERP) app is installed. */
const OPERATIONS_INSTALLED = 'operations_installed';

/**
 * Adds the Operations (ERP) app to an organization seeded before it existed: its objects, the "Hardware" product family,
 * role permissions for the new objects, the Finance and Operations roles and the app configuration. Runs once. Nothing
 * is installed while custom objects or roles use its names (rename or delete them, then restart).
 */
async function installOperations(s: Services): Promise<void> {
  if (!(await getSetting(s, 'seeded_at')) || (await getSetting(s, OPERATIONS_INSTALLED))) return;
  const defs = operationsObjects();
  const clashes = defs.filter((d) => s.metadata.get(d.apiName)?.isCustom).map((d) => d.apiName);
  if (clashes.length) {
    console.warn(`The Operations app was not installed: custom objects already use the names ${clashes.join(', ')}.`);
    return;
  }
  const roleClashes: string[] = [];
  for (const id of OPERATIONS_ROLES) if (await s.users.getRole(id)) roleClashes.push(id);
  if (roleClashes.length) {
    console.warn(`The Operations app was not installed: existing roles already use the IDs ${roleClashes.join(', ')}.`);
    return;
  }
  s.metadata.validateAll(defs);
  for (const def of defs) {
    if (s.metadata.get(def.apiName)) continue;
    const taken = s.metadata.list().some((o) => o.keyPrefix === def.keyPrefix);
    await s.metadata.saveObject(taken ? { ...def, keyPrefix: s.metadata.uniqueKeyPrefix(def.apiName) } : def);
  }

  const product = s.metadata.get('product');
  const family = product?.fields.find((f) => f.apiName === 'family' && f.type === 'picklist');
  const newFamilies = PRODUCT_FAMILIES.filter((v) => !family?.options?.some((o) => o.value.toLowerCase() === v.toLowerCase()));
  if (product && family && newFamilies.length) {
    const options = [...(family.options ?? []), ...newFamilies.map((value) => ({ value }))];
    await s.metadata.saveObject({ ...product, fields: product.fields.map((f) => (f === family ? { ...f, options } : f)) });
  }

  for (const role of standardRoles()) {
    const existing = await s.users.getRole(role.id);
    if (!existing) {
      if (OPERATIONS_ROLES.includes(role.id)) await s.users.upsertRole(role);
      continue;
    }
    const missing = OPERATIONS.filter((o) => !existing.permissions.objects[o]);
    if (!missing.length) continue;
    const added = Object.fromEntries(missing.map((o) => [o, role.permissions.objects[o]!]));
    await s.users.upsertRole({ ...existing, permissions: { ...existing.permissions, objects: { ...existing.permissions.objects, ...added } } });
  }

  const users = (await s.users.listUsers(false)).filter((u) => u.active);
  const adminUser = users.find((u) => u.roleId === 'admin');
  const admin = adminUser ? await s.users.principalForUser(adminUser.id) : systemPrincipal('Upgrade');
  const approver = users.find((u) => u.roleId === 'finance') ?? adminUser;
  await installOperationsConfiguration(s, admin, approver?.id ?? null);
  await setSetting(s, OPERATIONS_INSTALLED, nowIso());
}
