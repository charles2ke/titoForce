import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { assertSetup } from '../platform/principal.ts';
import { downloadContentType } from '../integrations/attachments.ts';
import { errorMessage, stateOrganization } from '../integrations/oauth.ts';
import type { WebhookParams } from '../integrations/telephony.ts';
import type { IntegrationService } from '../integrations/index.ts';
import type { Services } from '../services.ts';
import type { Platform } from '../tenancy/platform.ts';
import { organizationBaseUrl } from '../tenancy/urls.ts';
import { AppError, badRequest, conflict, forbidden, notFound } from '../util.ts';
import { auth, inOrganization, params, parse, principalOf, query, tenantOf } from './http.ts';
import * as schemas from './schemas.ts';

const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response/>';

/** RFC 6266 Content-Disposition with an ASCII fallback and the UTF-8 file name. */
export function attachmentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(fileName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

const userIdOf = (req: FastifyRequest): string => {
  const a = auth(req);
  if (a.principal.type !== 'user') throw forbidden('Only users can manage integrations');
  return a.user.id;
};

const formBody = (body: unknown): WebhookParams => (body && typeof body === 'object' && !Array.isArray(body) ? { ...(body as WebhookParams) } : {});

/** Email, calendars, calls and files. */
export function integrationRoutes(app: FastifyInstance, s: Services, platform: Platform): void {
  // Each organization has its own integrations: look them up per request.
  const integrations = (): IntegrationService => s.integrations;
  const maxBytes = platform.config.integrations.attachmentMaxBytes;
  const uploadLimit = Math.ceil((maxBytes * 4) / 3) + 64 * 1024;
  const sendLimit = Math.ceil((Math.max(maxBytes, 20 * 1024 * 1024) * 4) / 3) + 1024 * 1024;

  // ---------- status ----------

  app.get('/api/integrations/status', async (req) => integrations().status(principalOf(req)));

  app.get('/api/integrations/admin', async (req) => {
    assertSetup(principalOf(req));
    return integrations().adminStatus();
  });

  app.put('/api/integrations/phone', async (req) => {
    const userId = userIdOf(req);
    const raw = parse(schemas.phone, req.body).phone?.trim() || null;
    const phone = raw ? integrations().telephony.e164(raw) : null;
    if (raw && !phone) throw badRequest('Enter your number in international format, e.g. +1 415 555 0100');
    return s.users.setPhone(userId, phone);
  });

  // ---------- connected accounts ----------

  app.get('/api/integrations/accounts', async (req) => (await integrations().accounts.list(userIdOf(req))).map((a) => integrations().accounts.toDTO(a)));

  app.patch('/api/integrations/accounts/:id', async (req) => {
    const userId = userIdOf(req);
    const patch = parse(schemas.updateAccount, req.body);
    const account = await integrations().accounts.update(userId, params(req).id!, patch);
    if (patch.syncEmail || patch.syncCalendar) integrations().enqueueSync(account.id);
    return integrations().accounts.toDTO(account);
  });

  app.delete('/api/integrations/accounts/:id', async (req) => {
    await integrations().accounts.remove(userIdOf(req), params(req).id!);
    return { ok: true };
  });

  app.post('/api/integrations/accounts/:id/sync', async (req) => {
    const account = await integrations().accounts.own(userIdOf(req), params(req).id!);
    const result = await integrations().syncAccount(account.id);
    if (!result) throw conflict('This account is already syncing');
    return { account: integrations().accounts.toDTO((await integrations().accounts.get(account.id))!), result };
  });

  app.post('/api/integrations/imap', async (req, reply) => {
    const body = parse(schemas.imapAccount, req.body);
    if (!body.password) throw badRequest('Enter the mailbox password');
    const account = await integrations().mail.connectImap(userIdOf(req), body);
    integrations().enqueueSync(account.id);
    reply.code(201);
    return integrations().accounts.toDTO(account);
  });

  app.put('/api/integrations/imap/:id', async (req) => {
    const account = await integrations().mail.updateImap(userIdOf(req), params(req).id!, parse(schemas.imapAccount, req.body));
    integrations().enqueueSync(account.id);
    return integrations().accounts.toDTO(account);
  });

  app.post('/api/integrations/ics', async (req, reply) => {
    const account = await integrations().calendar.connectIcs(userIdOf(req), parse(schemas.icsAccount, req.body));
    integrations().enqueueSync(account.id);
    reply.code(201);
    return integrations().accounts.toDTO(account);
  });

  // ---------- Google and Microsoft sign-in ----------

  app.post('/api/integrations/oauth/:provider/start', async (req) => {
    const provider = params(req).provider;
    if (provider !== 'google' && provider !== 'microsoft') throw notFound('Unknown provider');
    return { url: await integrations().accounts.startOAuth(userIdOf(req), provider, tenantOf(req).id) };
  });

  // The provider sends the browser back here; the outcome is shown on the Settings page.
  app.get('/api/integrations/oauth/:provider/callback', { config: { public: true } }, async (req, reply) => {
    const provider = params(req).provider;
    if (provider !== 'google' && provider !== 'microsoft') throw notFound('Unknown provider');
    const q = query(req);
    // Providers return every organization's sign-ins to the server's address: pass them on to the one that started it.
    const started = q.state ? stateOrganization(q.state) : null;
    if (started && started !== tenantOf(req).id) {
      const target = await platform.tenantById(started);
      if (target) {
        const base = platform.config.baseDomain ? organizationBaseUrl(platform.config.integrations.serverUrl, target, platform.config.baseDomain) : `/org/${target.slug}`;
        return reply.redirect(`${base}${req.url}`);
      }
    }
    const back = (key: 'connected' | 'integrationError', value: string) =>
      reply.redirect(inOrganization(req, `/settings?${new URLSearchParams({ [key]: value.split(/\r?\n/)[0]!.trim().slice(0, 300) })}`));
    if (!req.auth || req.auth.principal.type !== 'user') return back('integrationError', 'Your session has expired. Sign in and connect the account again.');
    if (q.error) return back('integrationError', q.error === 'access_denied' ? 'Access was not granted.' : q.error_description || q.error);
    if (!q.code || !q.state) return back('integrationError', 'The sign-in response was incomplete. Please try again.');
    try {
      const account = await integrations().accounts.finishOAuth(req.auth.user.id, provider, q.code, q.state);
      integrations().enqueueSync(account.id);
      return back('connected', account.label);
    } catch (err) {
      req.log.warn({ err }, 'OAuth sign-in failed');
      return back('integrationError', errorMessage(err));
    }
  });

  // ---------- calendar ----------

  app.post('/api/meetings', async (req, reply) => {
    const result = await integrations().calendar.createMeeting(principalOf(req), parse(schemas.meeting, req.body));
    reply.code(201);
    return result;
  });

  app.post('/api/integrations/calendar-feed', async (req) => integrations().calendar.createFeed(userIdOf(req)));

  app.delete('/api/integrations/calendar-feed', async (req) => {
    await integrations().calendar.deleteFeed(userIdOf(req));
    return { ok: true };
  });

  // Calendar apps subscribe to this link; the token in it is the only credential.
  app.get('/api/calendar/feed/:file', { config: { public: true } }, async (req, reply) => {
    const file = params(req).file ?? '';
    const ics = await integrations().calendar.feed(file.replace(/\.ics$/i, ''));
    if (ics === undefined) throw notFound('Calendar not found');
    return reply.header('content-type', 'text/calendar; charset=utf-8').header('content-disposition', 'inline; filename="titoforce.ics"').send(ics);
  });

  // ---------- email ----------

  app.post('/api/email/send', { bodyLimit: sendLimit }, async (req, reply) => {
    const result = await integrations().mail.send(principalOf(req), parse(schemas.sendEmail, req.body));
    reply.code(201);
    return result;
  });

  // ---------- files ----------

  app.get('/api/records/:object/:id/attachments', async (req) => {
    const { object, id } = params(req);
    return integrations().attachments.list(principalOf(req), object!, id!);
  });

  app.post('/api/records/:object/:id/attachments', { bodyLimit: uploadLimit }, async (req, reply) => {
    const { object, id } = params(req);
    const file = await integrations().attachments.upload(principalOf(req), object!, id!, parse(schemas.uploadFile, req.body));
    reply.code(201);
    return file;
  });

  app.get('/api/attachments/:id', async (req, reply) => {
    const file = await integrations().attachments.read(principalOf(req), params(req).id!);
    return reply
      .header('content-type', downloadContentType(file.contentType))
      .header('content-disposition', attachmentDisposition(file.fileName))
      .header('content-length', file.data.length)
      .send(file.data);
  });

  app.delete('/api/attachments/:id', async (req) => {
    await integrations().attachments.delete(principalOf(req), params(req).id!);
    return { ok: true };
  });

  // ---------- calls ----------

  app.post('/api/calls', async (req, reply) => {
    const state = await integrations().telephony.start(principalOf(req), parse(schemas.startCall, req.body));
    reply.code(201);
    return state;
  });

  app.post('/api/calls/log', async (req, reply) => {
    const state = await integrations().telephony.log(principalOf(req), parse(schemas.logCall, req.body));
    reply.code(201);
    return state;
  });

  app.get('/api/calls/:id', async (req) => integrations().telephony.get(principalOf(req), params(req).id!));

  // ---------- text messages ----------

  app.post('/api/sms', async (req, reply) => {
    const result = await integrations().sms.send(principalOf(req), parse(schemas.sendSms, req.body));
    reply.code(201);
    return result;
  });

  // ---------- telephony webhooks ----------

  const xmlReply = (reply: FastifyReply, body: string | void) => reply.header('content-type', 'text/xml; charset=utf-8').send(body ?? EMPTY_TWIML);
  const header = (req: FastifyRequest, name: string): string | undefined => {
    const value = req.headers[name];
    return Array.isArray(value) ? value[0] : value;
  };
  const invalidSignature = () => new AppError(403, 'invalid_signature', 'The request signature is not valid');
  const smsHook = (path: string) => path === 'sms' || path === 'sms-status';

  // Twilio: form posts signed with the auth token (HMAC of the URL and the fields).
  const twilio = (path: string, handle: (q: Record<string, string | undefined>, body: WebhookParams) => Promise<string | void>) =>
    app.post(`/api/telephony/twilio/${path}`, { config: { webhook: true }, bodyLimit: 64 * 1024 }, async (req, reply: FastifyReply) => {
      const { telephony, sms } = integrations();
      if (!telephony.accepts('twilio') || (smsHook(path) && !sms.accepts('twilio'))) throw notFound('Not found');
      const body = formBody(req.body);
      if (!telephony.verifyTwilio(req.url, body, header(req, 'x-twilio-signature'))) throw invalidSignature();
      return xmlReply(reply, await handle(query(req), body));
    });

  twilio('voice', (_q, body) => integrations().telephony.voice('twilio', body));
  twilio('bridge', (q, body) => integrations().telephony.bridge('twilio', q.call, body));
  twilio('dial-status', (q, body) => integrations().telephony.dialStatus('twilio', q.call, body));
  twilio('status', (q, body) => integrations().telephony.status('twilio', q.call, q.leg, body));
  twilio('sms', (_q, body) =>
    integrations().sms.receive('twilio', { messageId: body.MessageSid, from: body.From, to: body.To, text: body.Body, media: Number(body.NumMedia) || 0 }),
  );
  twilio('sms-status', (q, body) => integrations().sms.twilioStatus(q.sms, body));

  // Telnyx: TeXML form posts and messaging JSON events, signed with Telnyx's Ed25519 key (`timestamp|body`, not the URL).
  const telnyx = (path: string, handle: (q: Record<string, string | undefined>, body: unknown) => Promise<string | void>) =>
    app.post(`/api/telephony/telnyx/${path}`, { config: { webhook: true }, bodyLimit: 64 * 1024 }, async (req, reply: FastifyReply) => {
      const { telephony, sms } = integrations();
      if (!telephony.accepts('telnyx') || (smsHook(path) && !sms.accepts('telnyx'))) throw notFound('Not found');
      if (!telephony.verifyTelnyx(req.rawBody ?? '', header(req, 'telnyx-timestamp'), header(req, 'telnyx-signature-ed25519'))) throw invalidSignature();
      return xmlReply(reply, await handle(query(req), req.body));
    });

  telnyx('voice', (_q, body) => integrations().telephony.voice('telnyx', formBody(body)));
  telnyx('bridge', (q, body) => integrations().telephony.bridge('telnyx', q.call, formBody(body)));
  telnyx('dial-status', (q, body) => integrations().telephony.dialStatus('telnyx', q.call, formBody(body)));
  telnyx('status', (q, body) => integrations().telephony.status('telnyx', q.call, q.leg, formBody(body)));
  telnyx('sms', (q, body) => integrations().sms.telnyxEvent(q.sms, body));
}
