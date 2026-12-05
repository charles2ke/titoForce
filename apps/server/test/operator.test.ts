import type { OrganizationInfo } from '@titoforce/shared';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';
import { DEFAULT_TENANT_ID } from '../src/tenancy/locator.ts';
import { OPERATOR_SESSION_TTL_MS } from '../src/tenancy/operators.ts';
import type { Platform } from '../src/tenancy/platform.ts';
import { createTestPlatform, createTestServices } from './helpers.ts';

const JSON_HEADERS = { 'content-type': 'application/json' };
const OPERATOR = { email: 'olive@ops.test', name: 'Olive Operator', password: 'operator-password' };

let platform: Platform;
let app: FastifyInstance;
/** Session cookie of OPERATOR. */
let operator: string;

function cookieOf(res: LightMyRequestResponse, prefix: string): string {
  const c = res.cookies.find((x) => x.name.startsWith(prefix));
  if (!c) throw new Error(`No ${prefix} cookie (status ${res.statusCode}: ${res.body})`);
  return `${c.name}=${c.value}`;
}

const get = (url: string, headers: Record<string, string> = {}) => app.inject({ url, headers });
const send = (method: 'POST' | 'DELETE', url: string, headers: Record<string, string> = {}, payload: unknown = {}) =>
  app.inject({ method, url, headers: { ...JSON_HEADERS, ...headers }, payload: JSON.stringify(payload) });

const login = (email: string, password: string, remoteAddress?: string) =>
  app.inject({ method: 'POST', url: '/api/operator/login', headers: JSON_HEADERS, payload: JSON.stringify({ email, password }), remoteAddress });

async function signIn(email = OPERATOR.email, password = OPERATOR.password): Promise<string> {
  const res = await login(email, password);
  expect(res.statusCode, res.body).toBe(200);
  return cookieOf(res, 'tf_operator');
}

/** Signs in to an organization, as its people do. */
const orgLogin = (org: string, email: string, password: string) =>
  app.inject({ method: 'POST', url: '/api/auth/login', headers: { ...JSON_HEADERS, 'x-tito-org': org }, payload: JSON.stringify({ email, password }) });

type Listed = OrganizationInfo & { isDefault: boolean; error: string | null };

async function organizations(): Promise<Listed[]> {
  const res = await get('/api/operator/organizations', { cookie: operator });
  expect(res.statusCode, res.body).toBe(200);
  return res.json().organizations;
}

async function organization(slug: string): Promise<Listed> {
  const org = (await organizations()).find((o) => o.slug === slug);
  if (!org) throw new Error(`No organization ${slug}`);
  return org;
}

beforeAll(async () => {
  platform = await createTestPlatform({ env: { TITO_BASE_DOMAIN: 'crm.test' } });
  app = await buildApp(platform);
  await platform.operators!.add(OPERATOR);
  operator = await signIn();
});
afterAll(async () => {
  await app?.close();
  await platform?.close();
});

describe('operator sign-in', () => {
  it('requires an operator session: an organization administrator’s session does not open the console', async () => {
    const requests = [
      get('/api/operator/session'),
      get('/api/operator/organizations'),
      send('POST', '/api/operator/organizations', {}, { organization: 'nope', name: 'Nope', adminEmail: 'a@nope.test' }),
      send('POST', `/api/operator/organizations/${DEFAULT_TENANT_ID}/resume`),
      send('DELETE', `/api/operator/organizations/${DEFAULT_TENANT_ID}`),
    ];
    for (const res of await Promise.all(requests)) {
      expect(res.statusCode, res.body).toBe(401);
      expect(res.json().error.code).toBe('unauthenticated');
    }
    const admin = await orgLogin('default', 'admin@titoforce.example', 'titoforce');
    expect(admin.statusCode, admin.body).toBe(200);
    expect((await get('/api/operator/organizations', { cookie: cookieOf(admin, 'tf_session') })).statusCode).toBe(401);
  });

  it('signs operators in with a cookie that only the operator API receives, and out again', async () => {
    expect((await login(OPERATOR.email, 'wrong-password')).json().error.code).toBe('invalid_credentials');
    expect((await login('nobody@ops.test', OPERATOR.password)).json().error.code).toBe('invalid_credentials');

    const res = await login(' Olive@Ops.test ', OPERATOR.password);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().operator).toMatchObject({ email: OPERATOR.email, name: OPERATOR.name });
    expect(res.json().operator.lastLoginAt).toBeTruthy();
    expect(res.json().operator).not.toHaveProperty('passwordHash');
    const c = res.cookies.find((x) => x.name === 'tf_operator')!;
    expect(c).toMatchObject({ path: '/api/operator', httpOnly: true, sameSite: 'Strict' });
    const cookie = `${c.name}=${c.value}`;
    expect((await get('/api/operator/session', { cookie })).json().operator.email).toBe(OPERATOR.email);

    const out = await send('POST', '/api/operator/logout', { cookie });
    expect(out.statusCode, out.body).toBe(200);
    expect(out.cookies.find((x) => x.name === 'tf_operator')).toMatchObject({ value: '', path: '/api/operator' });
    expect((await get('/api/operator/session', { cookie })).statusCode).toBe(401);
    // The operator's other sessions continue.
    expect((await get('/api/operator/session', { cookie: operator })).statusCode).toBe(200);
  });

  it('ends sessions after 12 hours', async () => {
    const { token } = await platform.operators!.login(OPERATOR.email, OPERATOR.password);
    expect(await platform.operators!.resolveSession(token)).toMatchObject({ email: OPERATOR.email });
    vi.setSystemTime(Date.now() + OPERATOR_SESSION_TTL_MS + 1000);
    try {
      expect(await platform.operators!.resolveSession(token)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops sign-ins to an account after 10 failures, and from an address after 20', async () => {
    await platform.operators!.add({ email: 'lockout@ops.test', name: 'Lockout', password: 'lockout-password' });
    for (let i = 0; i < 10; i++) expect((await login('lockout@ops.test', 'wrong-password', '203.0.113.1')).statusCode).toBe(401);
    const locked = await login('lockout@ops.test', 'lockout-password', '203.0.113.2');
    expect(locked.statusCode).toBe(429);
    expect(locked.json().error.code).toBe('rate_limited');

    for (let i = 0; i < 20; i++) expect((await login(`guess${i}@ops.test`, 'wrong-password', '203.0.113.3')).statusCode).toBe(401);
    expect((await login(OPERATOR.email, OPERATOR.password, '203.0.113.3')).statusCode).toBe(429);
    expect((await login(OPERATOR.email, OPERATOR.password, '203.0.113.4')).statusCode).toBe(200);
  });
});

describe('organizations', () => {
  it('lists every organization with the base domain', async () => {
    const res = await get('/api/operator/organizations', { cookie: operator });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({
      baseDomain: 'crm.test',
      organizations: [{ id: DEFAULT_TENANT_ID, slug: 'default', kind: 'production', status: 'active', isDefault: true }],
    });
  });

  it('creates an organization whose administrator signs in with a generated password', async () => {
    const res = await send('POST', '/api/operator/organizations', { cookie: operator }, { organization: 'Globex', name: 'Globex Corp', adminEmail: 'Hank@Globex.test' });
    expect(res.statusCode, res.body).toBe(201);
    const body = res.json();
    expect(body.organization).toMatchObject({ slug: 'globex', name: 'Globex Corp', kind: 'production', status: 'active', isDefault: false });
    expect(body.adminEmail).toBe('hank@globex.test');
    expect(body.adminPassword).toMatch(/^[\w-]{16}$/);

    const admin = await orgLogin('globex', 'hank@globex.test', body.adminPassword);
    expect(admin.statusCode, admin.body).toBe(200);
    expect(admin.json().user).toMatchObject({ name: 'Administrator', roleId: 'admin' });
    expect((await organizations()).map((o) => o.slug)).toEqual(['default', 'globex']);
  });

  it('keeps a password the operator chose, and rejects invalid requests', async () => {
    const res = await send('POST', '/api/operator/organizations', { cookie: operator }, {
      organization: 'initech',
      name: 'Initech',
      adminEmail: 'bill@initech.test',
      adminName: 'Bill Lumbergh',
      adminPassword: 'tps-reports',
    });
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json().adminPassword).toBeNull();
    const admin = await orgLogin('initech', 'bill@initech.test', 'tps-reports');
    expect(admin.statusCode, admin.body).toBe(200);
    expect(admin.json().user.name).toBe('Bill Lumbergh');

    const invalid: [Record<string, string>, number][] = [
      [{ organization: 'umbrella', name: 'Umbrella', adminEmail: 'al@umbrella.test', adminPassword: 'short' }, 400],
      [{ organization: 'umbrella', name: 'Umbrella', adminEmail: 'not-an-email' }, 400],
      [{ organization: 'umbrella', name: 'Umbrella', adminEmail: 'al@umbrella..test' }, 400],
      [{ organization: 'operator', name: 'Operators', adminEmail: 'al@umbrella.test' }, 400],
      [{ organization: 'initech', name: 'Initech again', adminEmail: 'al@umbrella.test' }, 409],
    ];
    for (const [payload, status] of invalid) {
      const rejected = await send('POST', '/api/operator/organizations', { cookie: operator }, payload);
      expect(rejected.statusCode, rejected.body).toBe(status);
    }
    expect((await organizations()).map((o) => o.slug)).toEqual(['default', 'globex', 'initech']);
  });

  it('suspends and resumes an organization, which stays manageable while suspended', async () => {
    const initech = await organization('initech');
    const admin = { cookie: cookieOf(await orgLogin('initech', 'bill@initech.test', 'tps-reports'), 'tf_session'), 'x-tito-org': 'initech' };
    expect((await get('/api/auth/session', admin)).statusCode).toBe(200);

    const suspended = await send('POST', `/api/operator/organizations/${initech.id}/suspend`, { cookie: operator });
    expect(suspended.statusCode, suspended.body).toBe(200);
    expect(suspended.json()).toMatchObject({ slug: 'initech', status: 'suspended' });
    const blocked = await get('/api/auth/session', admin);
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().error.code).toBe('organization_suspended');
    expect((await organization('initech')).status).toBe('suspended');
    expect((await send('POST', `/api/operator/organizations/${initech.id}/suspend`, { cookie: operator })).statusCode).toBe(409);

    const resumed = await send('POST', `/api/operator/organizations/${initech.id}/resume`, { cookie: operator });
    expect(resumed.statusCode, resumed.body).toBe(200);
    expect(resumed.json()).toMatchObject({ slug: 'initech', status: 'active' });
    expect((await get('/api/auth/session', admin)).statusCode).toBe(200);
    expect((await send('POST', `/api/operator/organizations/${initech.id}/resume`, { cookie: operator })).statusCode).toBe(409);
  });

  it('never suspends or deletes the default organization', async () => {
    expect((await send('POST', `/api/operator/organizations/${DEFAULT_TENANT_ID}/suspend`, { cookie: operator })).statusCode).toBe(400);
    expect((await send('DELETE', `/api/operator/organizations/${DEFAULT_TENANT_ID}`, { cookie: operator })).statusCode).toBe(400);
    expect((await organization('default')).status).toBe('active');
    expect((await send('POST', '/api/operator/organizations/org_unknown/suspend', { cookie: operator })).statusCode).toBe(404);
  });

  it('deletes an organization together with its sandboxes', async () => {
    const globex = await organization('globex');
    const sandbox = await platform.createSandbox((await platform.tenantById(globex.id))!, { name: 'dev', type: 'developer' }, 'test');
    await platform.idle();
    expect(await organization('globex--dev')).toMatchObject({ id: sandbox.id, kind: 'sandbox', sandboxType: 'developer', parentId: globex.id, status: 'active' });

    const res = await send('DELETE', `/api/operator/organizations/${globex.id}`, { cookie: operator });
    expect(res.statusCode, res.body).toBe(200);
    expect((await organizations()).map((o) => o.slug)).toEqual(['default', 'initech']);
    expect((await orgLogin('globex', 'hank@globex.test', 'anything')).json().error.code).toBe('organization_not_found');
    expect((await send('DELETE', `/api/operator/organizations/${globex.id}`, { cookie: operator })).statusCode).toBe(404);
  });
});

describe('operator accounts', () => {
  it('signs an operator out everywhere when their password changes or they are removed', async () => {
    const store = platform.operators!;
    await store.add({ email: 'temp@ops.test', name: 'Temp', password: 'temporary-password' });
    const first = await signIn('temp@ops.test', 'temporary-password');
    await store.setPassword('TEMP@ops.test', 'another-password');
    expect((await get('/api/operator/session', { cookie: first })).statusCode).toBe(401);
    expect((await login('temp@ops.test', 'temporary-password')).statusCode).toBe(401);

    const second = await signIn('temp@ops.test', 'another-password');
    await store.remove('temp@ops.test');
    expect((await get('/api/operator/session', { cookie: second })).statusCode).toBe(401);
    expect((await login('temp@ops.test', 'another-password')).statusCode).toBe(401);
    expect((await get('/api/operator/session', { cookie: operator })).statusCode).toBe(200);
  });

  it('rejects a login whose verified password was changed before session creation', async () => {
    const store = platform.operators!;
    const db = (await platform.servicesFor(platform.defaultTenant())).db;
    await store.add({ email: 'race@ops.test', name: 'Race', password: 'original-password' });
    const existing = await store.login('race@ops.test', 'original-password');
    let resume!: () => void;
    let entered!: () => void;
    const paused = new Promise<void>((resolve) => (entered = resolve));
    const gate = new Promise<void>((resolve) => (resume = resolve));
    const transaction = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (fn, opts) => {
      entered();
      await gate;
      return transaction(fn, opts);
    });
    const pending = store.login('race@ops.test', 'original-password');
    try {
      await paused;
      await store.setPassword('race@ops.test', 'replacement-password');
    } finally {
      resume();
      spy.mockRestore();
    }
    await expect(pending).rejects.toMatchObject({ status: 401, code: 'invalid_credentials' });
    expect(await store.resolveSession(existing.token)).toBeNull();
    const fresh = await store.login('race@ops.test', 'replacement-password');
    expect(await store.resolveSession(fresh.token)).toMatchObject({ email: 'race@ops.test' });
    await store.remove('race@ops.test');
  });

  it('revokes a session when a password change follows its creation', async () => {
    const store = platform.operators!;
    const db = (await platform.servicesFor(platform.defaultTenant())).db;
    await store.add({ email: 'race@ops.test', name: 'Race', password: 'original-password' });
    let resume!: () => void;
    let entered!: () => void;
    const paused = new Promise<void>((resolve) => (entered = resolve));
    const gate = new Promise<void>((resolve) => (resume = resolve));
    const transaction = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce((fn, opts) =>
      transaction(async (tx) => {
        const run = tx.run.bind(tx);
        vi.spyOn(tx, 'run').mockImplementationOnce(async (sql, params) => {
          const result = await run(sql, params);
          entered();
          await gate;
          return result;
        });
        return fn(tx);
      }, opts),
    );
    const pending = store.login('race@ops.test', 'original-password');
    let change!: Promise<unknown>;
    try {
      await paused;
      change = store.setPassword('race@ops.test', 'replacement-password');
    } finally {
      resume();
      spy.mockRestore();
    }
    const session = await pending;
    await change;
    expect(await store.resolveSession(session.token)).toBeNull();
    expect(await store.resolveSession((await store.login('race@ops.test', 'replacement-password')).token)).toMatchObject({ email: 'race@ops.test' });
    await store.remove('race@ops.test');
  });

  it('validates new operators', async () => {
    const store = platform.operators!;
    await expect(store.add({ ...OPERATOR, email: 'OLIVE@ops.test' })).rejects.toMatchObject({ status: 409 });
    await expect(store.add({ email: 'short@ops.test', name: 'Short', password: 'too-short' })).rejects.toMatchObject({ status: 400 });
    await expect(store.add({ email: 'not-an-email', name: 'Nobody', password: 'long-enough-password' })).rejects.toMatchObject({ status: 400 });
    await expect(store.setPassword(OPERATOR.email, 'too-short')).rejects.toMatchObject({ status: 400 });
    await expect(store.remove('nobody@ops.test')).rejects.toMatchObject({ status: 404 });
    expect((await store.list()).map((o) => o.email)).toEqual(['lockout@ops.test', OPERATOR.email]);
  });
});

it('has no operator console on a server without organizations', async () => {
  const services = await createTestServices();
  const single = await buildApp(services);
  try {
    const res = await single.inject({ method: 'POST', url: '/api/operator/login', headers: JSON_HEADERS, payload: JSON.stringify({ email: OPERATOR.email, password: OPERATOR.password }) });
    expect(res.statusCode, res.body).toBe(404);
    expect((await single.inject({ url: '/api/operator/organizations' })).statusCode).toBe(404);
  } finally {
    await single.close();
    await services.close();
  }
});
