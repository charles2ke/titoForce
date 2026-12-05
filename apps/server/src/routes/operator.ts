import { randomBytes } from 'node:crypto';
import type { OperatorCreateOrganizationResult, OperatorInfo, OperatorOrganization, OperatorOrganizationList, OperatorSession } from '@titoforce/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Tenant } from '../tenancy/control.ts';
import { DEFAULT_TENANT_ID } from '../tenancy/locator.ts';
import { OPERATOR_SESSION_TTL_MS, type OperatorStore } from '../tenancy/operators.ts';
import type { Platform } from '../tenancy/platform.ts';
import { AppError, badRequest, notFound } from '../util.ts';
import { AttemptLimiter } from './auth.ts';
import { params, parse } from './http.ts';
import * as schemas from './schemas.ts';

export const OPERATOR_COOKIE = 'tf_operator';
const COOKIE_PATH = '/api/operator';
// Domain labels exclude dots, so unlike /^[^\s@]+@[^\s@]+\.[^\s@]+$/ this can't backtrack polynomially.
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

/**
 * API of the operator console (/operator in the web app), where operators list, create, suspend, resume and delete
 * organizations as with `npm run orgs`. These routes belong to no organization: they skip organization resolution (so
 * suspended organizations stay manageable) and authenticate with the operator's own session cookie.
 */
export function operatorRoutes(app: FastifyInstance, platform: Platform): void {
  const config = platform.config;
  const route = { config: { operator: true } };
  // As for organization sign-ins, failures count per account and per client IP, but fewer are allowed.
  const accountFailures = new AttemptLimiter(10, 15 * 60_000);
  const ipFailures = new AttemptLimiter(20, 15 * 60_000);
  const tooMany = () => new AppError(429, 'rate_limited', 'Too many failed attempts. Please wait 15 minutes and try again.');

  function store(): OperatorStore {
    if (!platform.operators) throw notFound('The operator console is not available on this server');
    return platform.operators;
  }

  async function signedIn(req: FastifyRequest): Promise<OperatorInfo> {
    const operators = store();
    const token = req.cookies[OPERATOR_COOKIE];
    const operator = token ? await operators.resolveSession(token) : null;
    if (!operator) throw new AppError(401, 'unauthenticated', 'Please sign in as an operator');
    return operator;
  }

  async function organizationOf(req: FastifyRequest): Promise<Tenant> {
    const tenant = await platform.tenantById(params(req).id!);
    if (!tenant) throw notFound('Organization not found');
    return tenant;
  }

  const describe = (t: Tenant): OperatorOrganization => ({ ...platform.info(t), error: t.error, isDefault: t.id === DEFAULT_TENANT_ID });

  app.get('/api/operator/session', route, async (req): Promise<OperatorSession> => ({ operator: await signedIn(req) }));

  app.post('/api/operator/login', route, async (req, reply): Promise<OperatorSession> => {
    const operators = store();
    const body = parse(schemas.operatorLogin, req.body);
    const accountKey = body.email.trim().toLowerCase();
    if (!accountFailures.reserve(accountKey)) throw tooMany();
    if (!ipFailures.reserve(req.ip)) {
      accountFailures.finish(accountKey, false);
      throw tooMany();
    }
    let session: Awaited<ReturnType<OperatorStore['login']>>;
    try {
      session = await operators.login(body.email, body.password);
    } catch (err) {
      const failed = err instanceof AppError && err.code === 'invalid_credentials';
      accountFailures.finish(accountKey, failed);
      ipFailures.finish(req.ip, failed);
      throw err;
    }
    accountFailures.finish(accountKey, false, true);
    ipFailures.finish(req.ip, false);
    // Strict and limited to the operator API: the cookie never goes along with cross-site requests or organization requests.
    reply.setCookie(OPERATOR_COOKIE, session.token, {
      path: COOKIE_PATH,
      httpOnly: true,
      sameSite: 'strict',
      secure: config.secureCookies,
      maxAge: OPERATOR_SESSION_TTL_MS / 1000,
    });
    req.log.info({ operator: session.operator.email }, 'operator signed in');
    return { operator: session.operator };
  });

  app.post('/api/operator/logout', route, async (req, reply) => {
    const token = req.cookies[OPERATOR_COOKIE];
    if (token) await store().logout(token);
    reply.clearCookie(OPERATOR_COOKIE, { path: COOKIE_PATH });
    return { ok: true };
  });

  app.get('/api/operator/organizations', route, async (req): Promise<OperatorOrganizationList> => {
    await signedIn(req);
    return { organizations: (await platform.listTenants()).map(describe), baseDomain: config.baseDomain };
  });

  // Creating and seeding the database takes a few seconds (longer with demo data); the organization is ready when this returns.
  app.post('/api/operator/organizations', route, async (req, reply): Promise<OperatorCreateOrganizationResult> => {
    const operator = await signedIn(req);
    const body = parse(schemas.operatorCreateOrganization, req.body);
    const adminEmail = body.adminEmail.toLowerCase();
    // Length first: createUser checks the address again with a pattern that is slow on long input.
    if (adminEmail.length > 254 || !EMAIL_RE.test(adminEmail)) throw badRequest("Enter the administrator's email address");
    if (body.adminPassword && body.adminPassword.length < 8) throw badRequest('Password must be at least 8 characters');
    const adminPassword = body.adminPassword || randomBytes(12).toString('base64url');
    const { tenant } = await platform.createOrganization(
      {
        slug: body.organization,
        name: body.name,
        admin: { email: adminEmail, password: adminPassword, name: body.adminName || 'Administrator' },
        demo: !!body.demo,
        sampleLogins: !!body.demo && !!body.sampleLogins,
      },
      (msg) => req.log.info(msg),
    );
    req.log.info({ operator: operator.email, organization: tenant.slug }, 'operator created an organization');
    reply.code(201);
    return { organization: describe(tenant), adminEmail, adminPassword: body.adminPassword ? null : adminPassword };
  });

  for (const action of ['suspend', 'resume'] as const) {
    app.post(`/api/operator/organizations/:id/${action}`, route, async (req): Promise<OperatorOrganization> => {
      const operator = await signedIn(req);
      const tenant = await platform.setSuspended(await organizationOf(req), action === 'suspend');
      req.log.info({ operator: operator.email, organization: tenant.slug }, `operator ${action === 'suspend' ? 'suspended' : 'resumed'} an organization`);
      return describe(tenant);
    });
  }

  // Also deletes the organization's sandboxes, and every database involved.
  app.delete('/api/operator/organizations/:id', route, async (req) => {
    const operator = await signedIn(req);
    const tenant = await organizationOf(req);
    await platform.deleteOrganization(tenant);
    req.log.info({ operator: operator.email, organization: tenant.slug }, 'operator deleted an organization');
    return { ok: true };
  });
}
