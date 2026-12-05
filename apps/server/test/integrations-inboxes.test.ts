import type { InboxConversationDTO, InboxConversationDetail, TimelineItem } from '@titoforce/shared';
import type { FastifyInstance } from 'fastify';
import PostalMime from 'postal-mime';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import type { Services } from '../src/services.ts';
import { createTestServices, principal } from './helpers.ts';
import { type ApiClient, FakeMailServer, INTEGRATION_ENV, rfc822, signIn } from './integration-fakes.ts';

let s: Services;
let app: FastifyInstance;
const mail = new FakeMailServer();
const as: Record<string, ApiClient> = {};
const ids: Record<string, string> = {};

const SUPPORT = 'support@titoforce.example';
const JAMES = 'james@titoforce.example';
const HOUR = 3_600_000;
const server = { imapHost: '127.0.0.1', imapPort: 1143, imapSecure: false, smtpHost: '127.0.0.1', smtpPort: 2525, smtpSecure: false };
let supportAccount: string;
let jamesAccount: string;
let inboxId: string;

beforeAll(async () => {
  s = await createTestServices({ env: INTEGRATION_ENV, mailTransport: mail.transport, imapFactory: mail.imap });
  app = await buildApp(s);
  for (const key of ['admin', 'james', 'priya', 'sofia', 'noah']) {
    as[key] = await signIn(app, key);
    ids[key] = (await principal(s, key)).userId!;
  }
  mail.addUser(SUPPORT, 'support-pw');
  mail.addUser(JAMES, 'james-pw');
});
afterAll(async () => {
  await app?.close();
  await s?.close();
});

async function syncInbox() {
  s.integrations.enqueueSync(supportAccount);
  await s.jobs.drain();
}
async function conversations(who: string, q = ''): Promise<InboxConversationDTO[]> {
  const res = await as[who]!('GET', `/api/inbox/conversations${q}`);
  expect(res.statusCode).toBe(200);
  return res.json();
}
async function conversation(who: string, id: string): Promise<InboxConversationDetail> {
  const res = await as[who]!('GET', `/api/inbox/conversations/${id}`);
  expect(res.statusCode).toBe(200);
  return res.json();
}
const bySubject = (list: InboxConversationDTO[], subject: string) => list.find((c) => c.subject === subject)!;
const notifications = async (key: string) => (await s.notifications.list(ids[key]!)).items.map((n) => [n.title, n.body, n.link]);

describe('shared inboxes', () => {
  it('turns an administrator’s mailbox into a shared inbox, checking who can own it', async () => {
    // Before the inbox existed: Zoe was answered, Max is still waiting.
    const now = Date.now();
    await mail.deliver(SUPPORT, 'INBOX', rfc822({ from: 'Zoe Client <zoe@client.example>', to: SUPPORT, subject: 'Printer on fire', messageId: '<zoe-1@client.example>', date: new Date(now - 3 * HOUR) }));
    await mail.deliver(SUPPORT, 'Sent', rfc822({ from: `Support <${SUPPORT}>`, to: 'zoe@client.example', subject: 'Re: Printer on fire', messageId: '<support-1@titoforce.example>', inReplyTo: '<zoe-1@client.example>', date: new Date(now - 2 * HOUR) }));
    await mail.deliver(SUPPORT, 'INBOX', rfc822({ from: 'Max Buyer <max@buyer.example>', to: SUPPORT, subject: 'Need a quote', messageId: '<max-1@buyer.example>', text: 'For 20 seats', date: new Date(now - HOUR) }));

    const connected = await as.admin!('POST', '/api/integrations/imap', { address: SUPPORT, password: 'support-pw', ...server, unmatched: 'ignore' });
    expect(connected.statusCode).toBe(201);
    supportAccount = connected.json().id;
    await s.jobs.drain();
    // As a personal mailbox, mail from unknown senders was not logged.
    expect(await s.db.get('SELECT COUNT(*) AS n FROM email_messages')).toEqual({ n: 0 });

    const base = { name: 'Support', accountId: supportAccount, ownerId: ids.sofia, unmatched: 'case', memberIds: [ids.james, ids.noah] };
    const cases: [string, object, number, string][] = [
      ['james', {}, 403, 'Administrator access is required'],
      ['admin', { name: '   ' }, 400, 'Name is required'],
      ['admin', { ownerId: ids.james }, 400, 'James Chen cannot create cases, so email from unknown senders could not be logged. Choose another owner.'],
      ['admin', { ownerId: ids.noah, unmatched: 'lead' }, 400, 'Noah Williams cannot create leads, so email from unknown senders could not be logged. Choose another owner.'],
      ['admin', { memberIds: [ids.james, 'usr_missing'] }, 400, 'Members must be active users'],
    ];
    for (const [who, patch, status, message] of cases) {
      const res = await as[who]!('POST', '/api/setup/inboxes', { ...base, ...patch });
      expect([res.statusCode, res.json().error?.message], message).toEqual([status, message]);
    }

    // Only mailboxes that can send become inboxes, and only the administrator's own.
    mail.addUser('alerts@titoforce.example', 'alerts-pw');
    const readOnly = await as.admin!('POST', '/api/integrations/imap', { address: 'alerts@titoforce.example', password: 'alerts-pw', imapHost: '127.0.0.1', imapPort: 1143, imapSecure: false });
    const noSend = await as.admin!('POST', '/api/setup/inboxes', { ...base, accountId: readOnly.json().id });
    expect([noSend.statusCode, noSend.json().error.message]).toEqual([400, 'alerts@titoforce.example must be able to both read and send email to become a shared inbox']);
    const james = await as.james!('POST', '/api/integrations/imap', { address: JAMES, password: 'james-pw', ...server });
    jamesAccount = james.json().id;
    await s.jobs.drain();
    expect((await as.admin!('POST', '/api/setup/inboxes', { ...base, accountId: jamesAccount })).statusCode).toBe(404);

    const res = await as.admin!('POST', '/api/setup/inboxes', { ...base, name: '  Support ' });
    expect(res.statusCode).toBe(201);
    inboxId = res.json().id;
    expect(res.json()).toMatchObject({
      name: 'Support',
      address: SUPPORT,
      accountId: supportAccount,
      provider: 'imap',
      status: 'active',
      owner: { id: ids.sofia, name: 'Sofia Rossi', active: true },
      unmatched: 'case',
      members: [
        { id: ids.james, name: 'James Chen' },
        { id: ids.noah, name: 'Noah Williams' },
      ],
    });

    // The mailbox now belongs to the owner, and is only a sender when chosen.
    expect((await as.admin!('GET', '/api/integrations/accounts')).json().map((a: { id: string }) => a.id)).not.toContain(supportAccount);
    expect((await as.sofia!('GET', '/api/integrations/accounts')).json()).toMatchObject([{ id: supportAccount, inbox: { id: inboxId, name: 'Support' }, settings: { syncEmail: true, unmatched: 'case' } }]);
    const ref = { id: inboxId, name: 'Support', address: SUPPORT, accountId: supportAccount };
    for (const who of ['sofia', 'james', 'noah']) expect((await as[who]!('GET', '/api/integrations/status')).json().inboxes, who).toEqual([ref]);
    expect((await as.priya!('GET', '/api/integrations/status')).json().inboxes).toEqual([]);
    expect((await as.sofia!('GET', '/api/integrations/status')).json().email).toMatchObject({ mode: 'relay' });
  });

  it('reads the recent mail again and groups it into conversations', async () => {
    await s.jobs.drain();
    const list = await conversations('james');
    expect(list.map((c) => [c.subject, c.status, c.messageCount, c.lastDirection, c.counterpart, c.record?.object])).toEqual([
      ['Need a quote', 'open', 1, 'inbound', 'max@buyer.example', 'case'],
      // Answered before the inbox existed.
      ['Printer on fire', 'done', 2, 'outbound', 'zoe@client.example', 'case'],
    ]);
    expect((await conversations('james', '?status=open')).map((c) => c.subject)).toEqual(['Need a quote']);
    expect((await conversations('james', `?inboxId=${inboxId}&assignee=none`)).length).toBe(2);
    expect((await conversations('james', `?before=${encodeURIComponent(list[0]!.lastMessageAt)}`)).map((c) => c.subject)).toEqual(['Printer on fire']);

    // Unknown senders became cases owned by the inbox owner.
    const zoe = await conversation('james', bySubject(list, 'Printer on fire').id);
    expect(zoe.messages.map((m) => [m.direction, m.from, m.subject])).toEqual([
      ['inbound', 'zoe@client.example', 'Printer on fire'],
      ['outbound', SUPPORT, 'Re: Printer on fire'],
    ]);
    const caseRecord = await s.records.get(await principal(s, 'sofia'), 'case', zoe.record!.id);
    expect(caseRecord.ownerId).toBe(ids.sofia);

    // Members who can't read the record see the email but not what it is logged on.
    expect((await conversations('noah')).map((c) => [c.subject, c.record])).toEqual([
      ['Need a quote', null],
      ['Printer on fire', null],
    ]);
    expect((await conversation('noah', zoe.id)).messages).toHaveLength(2);
    // The owner and the members can be assigned.
    expect(zoe.assignees.map((u) => u.name)).toEqual(['James Chen', 'Noah Williams', 'Sofia Rossi']);
    expect(await conversations('priya')).toEqual([]);
    expect((await as.priya!('GET', `/api/inbox/conversations/${zoe.id}`)).statusCode).toBe(404);

    const setup = await as.admin!('GET', '/api/setup/inboxes');
    expect(setup.json()).toMatchObject([{ id: inboxId, openConversations: 1 }]);
    expect((await as.james!('GET', '/api/setup/inboxes')).statusCode).toBe(403);
  });

  it('pages through conversations that share a time without skipping any', async () => {
    const at = new Date(Date.now() + HOUR).toISOString();
    const tied = Array.from({ length: 101 }, (_, i) => `cnv_tie${String(i).padStart(3, '0')}`);
    await s.db.transaction(async (tx) => {
      for (const id of tied) {
        await tx.run(
          `INSERT INTO inbox_conversations (id, inbox_id, thread_key, subject, status, last_direction, last_message_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'open', 'inbound', ?, ?, ?)`,
          [id, inboxId, `<${id}@tie.example>`, `Tie ${id}`, at, at, at],
        );
      }
    });
    try {
      const first = await conversations('james');
      expect(first.map((c) => c.id)).toEqual(tied.slice(0, 100));
      const end = first[99]!;
      const next = await conversations('james', `?before=${encodeURIComponent(end.lastMessageAt)}&beforeId=${end.id}`);
      expect(next.map((c) => c.subject)).toEqual(['Tie cnv_tie100', 'Need a quote', 'Printer on fire']);
    } finally {
      await s.db.run('DELETE FROM inbox_conversations WHERE id IN (' + tied.map(() => '?').join(', ') + ')', tied);
    }
  });

  it('assigns conversations to members and tells them', async () => {
    const max = bySubject(await conversations('james'), 'Need a quote');
    const outsider = await as.james!('PATCH', `/api/inbox/conversations/${max.id}`, { assigneeId: ids.priya });
    expect([outsider.statusCode, outsider.json().error.message]).toEqual([400, 'Conversations can only be assigned to members of the inbox']);

    const res = await as.james!('PATCH', `/api/inbox/conversations/${max.id}`, { assigneeId: ids.sofia });
    expect(res.json()).toMatchObject({ assignee: { id: ids.sofia, name: 'Sofia Rossi' }, status: 'open' });
    expect(await notifications('sofia')).toContainEqual(['James Chen assigned you a conversation', 'Need a quote', `/inbox/${max.id}`]);
    expect((await conversations('sofia', '?assignee=me')).map((c) => c.subject)).toEqual(['Need a quote']);
  });

  it('replies from the inbox address, in the thread, and logs the reply on the record', async () => {
    const max = bySubject(await conversations('james'), 'Need a quote');
    const denied = await as.noah!('POST', `/api/inbox/conversations/${max.id}/reply`, { body: 'Hi' });
    expect([denied.statusCode, denied.json().error.message]).toEqual([403, "You can't see the record this conversation is logged on, so you can't reply from the CRM"]);
    expect((await as.priya!('POST', `/api/inbox/conversations/${max.id}/reply`, { body: 'Hi' })).statusCode).toBe(404);
    // Only members send from the inbox's mailbox.
    const caseId = max.record!.id;
    const direct = await as.priya!('POST', '/api/email/send', { recordId: caseId, to: ['max@buyer.example'], subject: 'Hi', body: 'Hi', accountId: supportAccount });
    expect([direct.statusCode, direct.json().error.message]).toEqual([404, 'Account not found']);

    const res = await as.james!('POST', `/api/inbox/conversations/${max.id}/reply`, { body: 'Here is your quote.', done: true });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ status: 'sent', via: 'account', from: SUPPORT });
    const sent = mail.sent.at(-1)!;
    expect(sent.options).toMatchObject({ host: '127.0.0.1', port: 2525, auth: { user: SUPPORT } });
    expect(sent.to).toEqual(['max@buyer.example']);
    const parsed = await PostalMime.parse(sent.raw);
    expect(parsed).toMatchObject({ subject: 'Re: Need a quote', inReplyTo: '<max-1@buyer.example>' });
    expect(parsed.from).toMatchObject({ name: 'James Chen', address: SUPPORT });

    const after = await conversation('james', max.id);
    expect(after).toMatchObject({ status: 'done', messageCount: 2, lastDirection: 'outbound', assignee: { id: ids.sofia } });
    const timeline: TimelineItem[] = (await as.james!('GET', `/api/records/case/${caseId}/timeline`)).json().items;
    const reply = timeline.find((i) => i.email?.subject === 'Re: Need a quote')!;
    expect(reply.email).toMatchObject({ direction: 'outbound', from: SUPPORT, inbox: { id: inboxId, name: 'Support', address: SUPPORT, accountId: supportAccount } });

    // The copy in the Sent folder is recognised; the customer's answer reopens the conversation for its assignee.
    expect(mail.folder(SUPPORT, 'Sent').messages).toHaveLength(2);
    await mail.deliver(SUPPORT, 'INBOX', rfc822({ from: 'Max Buyer <max@buyer.example>', to: SUPPORT, subject: 'Re: Need a quote', messageId: '<max-2@buyer.example>', inReplyTo: parsed.messageId, date: new Date(Date.now() + 60_000) }));
    await syncInbox();
    expect(await conversation('james', max.id)).toMatchObject({ status: 'open', messageCount: 3, lastDirection: 'inbound' });
    expect(await notifications('sofia')).toContainEqual(['New email from Max Buyer', 'Need a quote', `/inbox/${max.id}`]);
  });

  it('adds email another mailbox logged first, and treats mail from colleagues as the team’s', async () => {
    const ann = await s.records.create(await principal(s, 'james'), 'contact', { first_name: 'Ann', last_name: 'Customer', email: 'ann@customer.example' });
    const raw = rfc822({ from: 'Ann Customer <ann@customer.example>', to: JAMES, cc: SUPPORT, subject: 'Contract question', messageId: '<ann-1@customer.example>' });
    await mail.deliver(JAMES, 'INBOX', raw);
    await mail.deliver(SUPPORT, 'INBOX', raw);
    s.integrations.enqueueSync(jamesAccount);
    await s.jobs.drain();
    await syncInbox();
    const list = await conversations('james');
    const contract = bySubject(list, 'Contract question');
    expect(contract).toMatchObject({ status: 'open', messageCount: 1, record: { id: ann.id, object: 'contact', name: 'Ann Customer' } });
    // Logged once, by James's mailbox.
    expect(await s.db.all('SELECT account_id FROM email_messages WHERE message_id = ?', ['<ann-1@customer.example>'])).toEqual([{ account_id: jamesAccount }]);

    // James answers from his own mailbox with the inbox in copy: that is not a new message from the customer.
    await mail.deliver(SUPPORT, 'INBOX', rfc822({ from: `James Chen <${JAMES}>`, to: 'ann@customer.example', cc: SUPPORT, subject: 'Re: Contract question', messageId: '<james-1@titoforce.example>', inReplyTo: '<ann-1@customer.example>', date: new Date(Date.now() + 120_000) }));
    await syncInbox();
    expect(await conversation('james', contract.id)).toMatchObject({ status: 'open', messageCount: 2, lastDirection: 'outbound' });

    // Any message can claim another's Message-ID: email the inbox's mailbox did not take part in stays out of the inbox.
    await mail.deliver(JAMES, 'INBOX', rfc822({ from: 'Ann Customer <ann@customer.example>', to: JAMES, subject: 'Private terms', messageId: '<ann-2@customer.example>' }));
    s.integrations.enqueueSync(jamesAccount);
    await s.jobs.drain();
    expect(await s.db.all('SELECT account_id FROM email_messages WHERE message_id = ?', ['<ann-2@customer.example>'])).toEqual([{ account_id: jamesAccount }]);
    await mail.deliver(SUPPORT, 'INBOX', rfc822({ from: 'Mallory <mallory@attacker.example>', to: SUPPORT, subject: 'Hello', messageId: '<ann-2@customer.example>' }));
    await syncInbox();
    const linked = 'SELECT im.conversation_id FROM inbox_messages im JOIN email_messages e ON e.id = im.message_id WHERE e.message_id = ?';
    expect(await s.db.all(linked, ['<ann-2@customer.example>'])).toEqual([]);
  });

  it('keeps the mailbox settings in Setup while it is an inbox', async () => {
    const off = await as.sofia!('PATCH', `/api/integrations/accounts/${supportAccount}`, { syncEmail: false });
    expect([off.statusCode, off.json().error.message]).toEqual([409, 'This mailbox is the shared inbox "Support": change it in Setup › Shared inboxes']);
    const removed = await as.sofia!('DELETE', `/api/integrations/accounts/${supportAccount}`);
    expect([removed.statusCode, removed.json().error.message]).toEqual([409, 'This mailbox is the shared inbox "Support": delete the inbox in Setup › Shared inboxes first']);
    expect((await as.sofia!('PATCH', `/api/integrations/accounts/${supportAccount}`, { label: 'Support desk' })).json()).toMatchObject({ label: 'Support desk' });
  });

  it('drops deleted emails from their conversation', async () => {
    const contract = bySubject(await conversations('james'), 'Contract question');
    const detail = await conversation('james', contract.id);
    await s.records.delete(await principal(s, 'admin'), 'activity', detail.messages[1]!.activityId);
    expect(await conversation('james', contract.id)).toMatchObject({ messageCount: 1, lastDirection: 'inbound' });
    await s.records.delete(await principal(s, 'admin'), 'activity', detail.messages[0]!.activityId);
    expect((await as.james!('GET', `/api/inbox/conversations/${contract.id}`)).statusCode).toBe(404);
  });

  it('updates members, returning conversations of people who left to the team', async () => {
    const zoe = bySubject(await conversations('sofia'), 'Printer on fire');
    await as.sofia!('PATCH', `/api/inbox/conversations/${zoe.id}`, { assigneeId: ids.james });
    expect(await notifications('james')).toContainEqual(['Sofia Rossi assigned you a conversation', 'Printer on fire', `/inbox/${zoe.id}`]);

    const res = await as.admin!('PUT', `/api/setup/inboxes/${inboxId}`, { name: 'Customer Support', ownerId: ids.sofia, unmatched: 'case', memberIds: [ids.noah] });
    expect(res.json()).toMatchObject({ name: 'Customer Support', members: [{ id: ids.noah }] });
    expect((await conversation('sofia', zoe.id)).assignee).toBeNull();
    expect(await conversations('james')).toEqual([]);
    expect((await as.james!('GET', '/api/integrations/status')).json().inboxes).toEqual([]);
  });

  it('deletes the inbox and gives the mailbox back to its owner', async () => {
    const zoe = bySubject(await conversations('sofia'), 'Printer on fire');
    expect((await as.admin!('DELETE', `/api/setup/inboxes/${inboxId}`)).json()).toEqual({ ok: true });
    expect(await s.db.get('SELECT COUNT(*) AS n FROM inbox_conversations')).toEqual({ n: 0 });
    expect((await as.sofia!('GET', '/api/integrations/accounts')).json()).toMatchObject([{ id: supportAccount, inbox: null, settings: { unmatched: 'ignore' } }]);
    expect((await as.sofia!('GET', '/api/integrations/status')).json().inboxes).toEqual([]);
    // The emails stay on their records.
    const timeline: TimelineItem[] = (await as.sofia!('GET', `/api/records/case/${zoe.record!.id}/timeline`)).json().items;
    expect(timeline.filter((i) => i.email).map((i) => [i.email!.subject, i.email!.inbox])).toEqual([
      ['Re: Printer on fire', null],
      ['Printer on fire', null],
    ]);
    expect((await as.sofia!('PATCH', `/api/integrations/accounts/${supportAccount}`, { syncEmail: false })).statusCode).toBe(200);
  });

  it('reads the mail again with the inbox’s rules when the mailbox was syncing as the inbox was created', async () => {
    const SALES = 'sales@titoforce.example';
    mail.addUser(SALES, 'sales-pw');
    await mail.deliver(SALES, 'INBOX', rfc822({ from: 'Rita Prospect <rita@prospect.example>', to: SALES, subject: 'Pricing for 50 seats', messageId: '<rita-1@prospect.example>' }));
    let listed!: () => void;
    let release: () => void = () => {};
    const syncing = new Promise<void>((resolve) => (listed = resolve));
    mail.beforeList = () => {
      listed();
      return new Promise<void>((resolve) => (release = resolve));
    };
    try {
      const connected = await as.admin!('POST', '/api/integrations/imap', { address: SALES, password: 'sales-pw', ...server, unmatched: 'ignore' });
      expect(connected.statusCode).toBe(201);
      // The first sync, as a personal mailbox that ignores unknown senders, is under way.
      await syncing;
      mail.beforeList = null;
      const created = await as.admin!('POST', '/api/setup/inboxes', { name: 'Sales', accountId: connected.json().id, ownerId: ids.admin, unmatched: 'lead', memberIds: [] });
      expect(created.statusCode).toBe(201);
      release();
      await s.jobs.drain();
      const list = await conversations('admin', `?inboxId=${created.json().id}`);
      expect(list.map((c) => [c.subject, c.record?.object, c.record?.name])).toEqual([['Pricing for 50 seats', 'lead', 'Rita Prospect']]);
      expect((await as.admin!('DELETE', `/api/setup/inboxes/${created.json().id}`)).statusCode).toBe(200);
    } finally {
      mail.beforeList = null;
      release();
    }
  });
});
