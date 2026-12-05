import type { FastifyInstance, FastifyRequest } from 'fastify';
import { TRACKING_PIXEL } from '../integrations/tracking.ts';
import { assertSetup } from '../platform/principal.ts';
import type { Services } from '../services.ts';
import { RateLimiter } from '../util.ts';
import { params, parse, principalOf, query } from './http.ts';
import * as schemas from './schemas.ts';

/** Email templates, and open and click tracking of sent emails. */
export function emailToolRoutes(app: FastifyInstance, s: Services): void {
  // ---------- templates ----------

  app.get('/api/email-templates', async (req) => s.integrations.templates.list(principalOf(req), query(req).object?.trim() || null));

  app.post('/api/email-templates', async (req, reply) => {
    const template = await s.integrations.templates.create(principalOf(req), parse(schemas.emailTemplate, req.body));
    reply.code(201);
    return template;
  });

  app.put('/api/email-templates/:id', async (req) => s.integrations.templates.update(principalOf(req), params(req).id!, parse(schemas.emailTemplate, req.body)));

  app.delete('/api/email-templates/:id', async (req) => {
    await s.integrations.templates.delete(principalOf(req), params(req).id!);
    return { ok: true };
  });

  app.post('/api/email-templates/:id/render', async (req) => {
    const input = parse(schemas.renderEmailTemplate, req.body);
    return s.integrations.templates.render(principalOf(req), params(req).id!, input.recordId, input.to);
  });

  // ---------- tracking ----------

  app.put('/api/integrations/settings', async (req) => {
    assertSetup(principalOf(req));
    const input = parse(schemas.integrationSettings, req.body);
    if (input.emailTracking !== undefined) await s.integrations.tracking.setEnabled(input.emailTracking);
    return s.integrations.adminStatus();
  });

  // Mail programs and browsers of recipients load these URLs without a session. Over the limit (e.g. a scanner going
  // through the links), the image and the redirects are still served, but not counted.
  const counting = new RateLimiter(120, 60_000);
  const counts = (req: FastifyRequest) => req.method === 'GET' && counting.hit(req.ip);

  app.get(
    '/api/t/o/:token',
    {
      config: { public: true },
      onSend: async (_req, reply, payload) => {
        reply.header('cache-control', 'no-store, no-cache, must-revalidate, max-age=0').header('pragma', 'no-cache');
        return payload;
      },
    },
    async (req, reply) => {
      // Unknown tokens get the same image, so the answer tells nothing about them.
      if (counts(req)) await s.integrations.tracking.open(params(req).token ?? '').catch((err: unknown) => req.log.error(err));
      return reply.type('image/gif').send(TRACKING_PIXEL);
    },
  );

  app.get(
    '/api/t/c/:token',
    {
      config: { public: true },
      onSend: async (_req, reply, payload) => {
        reply.header('cache-control', 'no-store').header('referrer-policy', 'no-referrer');
        return payload;
      },
    },
    async (req, reply) => {
      const link = await s.integrations.tracking.link(params(req).token ?? '');
      if (!link) return reply.code(404).type('text/plain; charset=utf-8').send('This link does not exist.');
      if (counts(req)) await s.integrations.tracking.click(link).catch((err: unknown) => req.log.error(err));
      return reply.redirect(link.url);
    },
  );
}
