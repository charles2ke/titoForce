import type { FastifyInstance } from 'fastify';
import type { Services } from '../services.ts';
import { params, parse, principalOf, query } from './http.ts';
import * as schemas from './schemas.ts';

/** Shared inboxes: set up in Setup, worked in by their members. */
export function inboxRoutes(app: FastifyInstance, s: Services): void {
  // ---------- Setup ----------

  app.get('/api/setup/inboxes', async (req) => s.integrations.inboxes.list(principalOf(req)));

  app.post('/api/setup/inboxes', async (req, reply) => {
    const inbox = await s.integrations.inboxes.create(principalOf(req), parse(schemas.createSharedInbox, req.body));
    // Reads the mailbox's recent mail again with the inbox's rules, after any sync that started before.
    s.integrations.enqueueSync(inbox.accountId, true);
    reply.code(201);
    return inbox;
  });

  app.put('/api/setup/inboxes/:id', async (req) => s.integrations.inboxes.update(principalOf(req), params(req).id!, parse(schemas.sharedInbox, req.body)));

  app.delete('/api/setup/inboxes/:id', async (req) => {
    await s.integrations.inboxes.remove(principalOf(req), params(req).id!);
    return { ok: true };
  });

  // ---------- conversations ----------

  app.get('/api/inbox/conversations', async (req) => s.integrations.inboxes.listConversations(principalOf(req), parse(schemas.conversationQuery, query(req))));

  app.get('/api/inbox/conversations/:id', async (req) => s.integrations.inboxes.getConversation(principalOf(req), params(req).id!));

  app.patch('/api/inbox/conversations/:id', async (req) =>
    s.integrations.inboxes.updateConversation(principalOf(req), params(req).id!, parse(schemas.conversationUpdate, req.body)),
  );

  app.post('/api/inbox/conversations/:id/reply', async (req, reply) => {
    const result = await s.integrations.inboxes.reply(principalOf(req), params(req).id!, parse(schemas.inboxReply, req.body));
    reply.code(201);
    return result;
  });
}
