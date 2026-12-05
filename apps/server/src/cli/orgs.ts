import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { loadConfig, loadDotEnv } from '../config.ts';
import { openDatabase } from '../db/database.ts';
import { migrateControl } from '../tenancy/control.ts';
import { OperatorStore } from '../tenancy/operators.ts';
import { Platform } from '../tenancy/platform.ts';
import { AppError } from '../util.ts';

const USAGE = `Manage organizations; each one has its own database.

  npm run orgs -- list
  npm run orgs -- create <id> --name "Acme Inc" --admin-email ada@acme.example [--admin-name "Ada Lovelace"]
                             [--admin-password <password>] [--demo [--sample-logins]]
  npm run orgs -- suspend <id>
  npm run orgs -- resume <id>
  npm run orgs -- delete <id> --yes

<id> is what people type on the sign-in page (or the subdomain with TITO_BASE_DOMAIN).
A running server picks up changes within a few seconds.

Operators do the same in the operator console, <TITO_PUBLIC_URL>/operator. Manage their accounts with:

  npm run orgs -- operators list
  npm run orgs -- operators add <email> [--name "Grace Hopper"] [--password <password>]
  npm run orgs -- operators password <email> [--password <password>]
  npm run orgs -- operators remove <email>

Without --password a password is generated and printed once. Operator passwords have at least 12 characters;
setting a new one, or removing the operator, signs them out.`;

loadDotEnv();
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string' },
    'admin-email': { type: 'string' },
    'admin-name': { type: 'string' },
    'admin-password': { type: 'string' },
    demo: { type: 'boolean' },
    'sample-logins': { type: 'boolean' },
    password: { type: 'string' },
    yes: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  },
});
const [command, slug, operatorEmail] = positionals;
if (values.help || !command) {
  console.log(USAGE);
  process.exit(command ? 0 : 1);
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const config = loadConfig();

function printTable(header: string[], rows: string[][]): void {
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  for (const row of [header, ...rows]) console.log(row.map((cell, i) => cell.padEnd(widths[i]!)).join('  ').trimEnd());
}

/** `operators list|add|password|remove`: the accounts of the operator console. */
async function operatorsCommand(operators: OperatorStore, sub: string | undefined, email: string | undefined): Promise<void> {
  if (sub === 'list') {
    const list = await operators.list();
    if (!list.length) console.log('There are no operators yet. Add one with: npm run orgs -- operators add <email>');
    else printTable(['EMAIL', 'NAME', 'ADDED', 'LAST SIGN-IN'], list.map((o) => [o.email, o.name, o.createdAt.slice(0, 10), o.lastLoginAt?.slice(0, 16).replace('T', ' ') ?? '—']));
    return;
  }
  if (sub !== 'add' && sub !== 'password' && sub !== 'remove') fail(`Unknown operators command "${sub ?? ''}".\n\n${USAGE}`);
  if (!email) fail(`Missing the operator's email.\n\n${USAGE}`);
  if (sub === 'remove') {
    const operator = await operators.remove(email);
    console.log(`Removed operator ${operator.email}.`);
    return;
  }
  const password = values.password ?? randomBytes(18).toString('base64url');
  const shown = values.password ? '' : `\n  password: ${password}\n  Store it now; it will not be shown again.`;
  if (sub === 'add') {
    const operator = await operators.add({ email, name: values.name ?? email.split('@')[0]!, password });
    console.log(`Added operator ${operator.name} <${operator.email}>, who signs in at ${config.publicUrl ?? `http://localhost:${config.port}`}/operator.${shown}`);
  } else {
    const operator = await operators.setPassword(email, password);
    console.log(`Changed the password of ${operator.email} and ended their sessions.${shown}`);
  }
}

async function organizationCommand(platform: Platform): Promise<void> {
  async function find(id: string | undefined) {
    if (!id) fail(`Missing organization ID.\n\n${USAGE}`);
    return (await platform.tenantBySlug(id)) ?? fail(`There is no organization "${id}".`);
  }
  switch (command) {
    case 'list': {
      const tenants = await platform.listTenants();
      const rows = tenants.map((t) => {
        const info = platform.info(t);
        return [t.slug, t.name, t.kind === 'sandbox' ? `sandbox (${t.sandboxType}) of ${info.parentSlug}` : 'production', t.status, t.createdAt.slice(0, 10)];
      });
      printTable(['ID', 'NAME', 'KIND', 'STATUS', 'CREATED'], rows);
      break;
    }
    case 'create': {
      if (!slug) fail(`Missing organization ID.\n\n${USAGE}`);
      const email = values['admin-email'] ?? fail('--admin-email is required.');
      const generated = !values['admin-password'];
      const password = values['admin-password'] ?? randomBytes(12).toString('base64url');
      const { tenant } = await platform.createOrganization(
        {
          slug,
          name: values.name ?? slug,
          admin: { email, password, name: values['admin-name'] ?? 'Administrator' },
          demo: !!values.demo,
          sampleLogins: !!values['sample-logins'],
        },
        (msg) => console.log(msg),
      );
      console.log(`Created organization "${tenant.name}" (ID: ${tenant.slug}).`);
      console.log(`  administrator: ${email}${generated ? `\n  password:      ${password}\n  Store it now; it will not be shown again.` : ''}`);
      break;
    }
    case 'suspend':
    case 'resume': {
      const tenant = await platform.setSuspended(await find(slug), command === 'suspend');
      console.log(`${tenant.name} (${tenant.slug}) is now ${tenant.status}.`);
      break;
    }
    case 'delete': {
      const tenant = await find(slug);
      if (!values.yes) fail(`This permanently deletes "${tenant.name}", its sandboxes and all their data. Re-run with --yes to confirm.`);
      await platform.deleteOrganization(tenant);
      console.log(`Deleted ${tenant.name} (${tenant.slug}).`);
      break;
    }
    default:
      fail(`Unknown command "${command}".\n\n${USAGE}`);
  }
}

try {
  if (command === 'operators') {
    const db = openDatabase(config.databaseUrl);
    try {
      await migrateControl(db);
      await operatorsCommand(new OperatorStore(db), slug, operatorEmail);
    } finally {
      await db.close();
    }
  } else {
    const platform = await Platform.open(config);
    try {
      await organizationCommand(platform);
    } finally {
      await platform.close();
    }
  }
} catch (err) {
  if (err instanceof AppError) fail(err.message);
  throw err;
}
