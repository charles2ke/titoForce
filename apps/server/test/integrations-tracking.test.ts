import type { FieldDef, SendEmailResult, TimelineItem } from '@titoforce/shared';
import type { FastifyInstance } from 'fastify';
import PostalMime from 'postal-mime';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { findLinks, TRACKING_PIXEL, trackEmail } from '../src/integrations/tracking.ts';
import type { Services } from '../src/services.ts';
import { createTestServices, principal } from './helpers.ts';
import { type ApiClient, FakeMailServer, INTEGRATION_ENV, signIn } from './integration-fakes.ts';

let s: Services;
let app: FastifyInstance;
const mail = new FakeMailServer();
const as: Record<string, ApiClient> = {};
let ann: string;

beforeAll(async () => {
  s = await createTestServices({ env: INTEGRATION_ENV, mailTransport: mail.transport, imapFactory: mail.imap });
  app = await buildApp(s);
  for (const key of ['admin', 'james']) as[key] = await signIn(app, key);
  ann = (await s.records.create(await principal(s, 'james'), 'contact', { first_name: 'Ann', last_name: 'Customer', email: 'ann@customer.example' })).id;
});
afterAll(async () => {
  await app?.close();
  await s?.close();
});

async function send(body: string, extra: Record<string, unknown> = {}): Promise<SendEmailResult> {
  const res = await as.james!('POST', '/api/email/send', { recordId: ann, to: ['ann@customer.example'], subject: 'Hello', body, ...extra });
  expect(res.statusCode).toBe(201);
  return res.json();
}
const lastSent = () => PostalMime.parse(mail.sent.at(-1)!.raw);
const text = (value: string | undefined) => (value ?? '').replace(/\r\n/g, '\n').trim();
/** Requests of the recipient's mail program or browser: no session. */
const visit = (url: string, remoteAddress = '127.0.0.1', method: 'GET' | 'HEAD' = 'GET') => app.inject({ method, url, remoteAddress });

const message = async (activityId: string) =>
  (await s.db.get<{ id: string; tracking_token: string | null }>('SELECT id, tracking_token FROM email_messages WHERE activity_id = ?', [activityId]))!;
const opens = (messageId: string) =>
  s.db.get<{ open_count: number; first_opened_at: string | null; last_opened_at: string | null }>(
    'SELECT open_count, first_opened_at, last_opened_at FROM email_messages WHERE id = ?',
    [messageId],
  );
const links = (messageId: string) =>
  s.db.all<{ id: string; url: string; click_count: number }>('SELECT id, url, click_count FROM email_links WHERE message_id = ? ORDER BY position', [messageId]);

async function timelineItem(activityId: string): Promise<TimelineItem> {
  const res = await as.james!('GET', `/api/records/contact/${ann}/timeline`);
  return (res.json().items as TimelineItem[]).find((i) => i.recordId === activityId)!;
}

describe('email tracking', () => {
  it('is off until an administrator turns it on', async () => {
    expect((await as.james!('GET', '/api/integrations/status')).json().emailTracking).toBe(false);
    const result = await send('See https://example.com/');
    expect(result.tracked).toBe(false);
    const parsed = await lastSent();
    expect([parsed.html, text(parsed.text)]).toEqual([undefined, 'See https://example.com/']);
    expect((await message(result.activityId)).tracking_token).toBeNull();
    expect(await links((await message(result.activityId)).id)).toEqual([]);
    expect((await timelineItem(result.activityId)).email!.tracking).toBeNull();

    expect((await as.james!('PUT', '/api/integrations/settings', { emailTracking: true })).statusCode).toBe(403);
    const res = await as.admin!('PUT', '/api/integrations/settings', { emailTracking: true });
    expect([res.statusCode, res.json().emailTracking]).toEqual([200, true]);
    expect((await as.james!('GET', '/api/integrations/status')).json().emailTracking).toBe(true);
  });

  it('sends an HTML version whose image counts opens and whose links count clicks', async () => {
    const body = 'Hi Ann <3,\nprices: https://example.com/pricing?a=1&b=2.\n  (docs: https://example.com/wiki/Foo_(bar)) and https://example.com/pricing?a=1&b=2!';
    const result = await send(body);
    expect(result.tracked).toBe(true);
    expect(mail.sent.at(-1)!.raw.toString()).toMatch(/^Content-Type: multipart\/alternative;/m);
    const parsed = await lastSent();
    expect(text(parsed.text)).toBe(body);
    const msg = await message(result.activityId);
    const stored = await links(msg.id);
    expect(stored.map((l) => l.url)).toEqual(['https://example.com/pricing?a=1&b=2', 'https://example.com/wiki/Foo_(bar)', 'https://example.com/pricing?a=1&b=2']);
    expect([...parsed.html!.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]])).toEqual(
      stored.map((l) => [`https://crm.example.com/api/t/c/${l.id}`, l.url.replaceAll('&', '&amp;')]),
    );
    expect(parsed.html).toContain('Hi Ann &lt;3,<br>\nprices: <a ');
    expect(parsed.html).toContain('</a>.<br>\n&nbsp;&nbsp;(docs: <a ');
    expect(parsed.html).toContain(`<img src="https://crm.example.com/api/t/o/${msg.tracking_token}" width="1" height="1" alt=""`);

    const pixel = await visit(`/api/t/o/${msg.tracking_token}`);
    expect(pixel.statusCode).toBe(200);
    expect(pixel.headers).toMatchObject({ 'content-type': 'image/gif', 'cache-control': 'no-store, no-cache, must-revalidate, max-age=0', pragma: 'no-cache' });
    expect(pixel.rawPayload.equals(TRACKING_PIXEL)).toBe(true);
    const first = (await opens(msg.id))!;
    await visit(`/api/t/o/${msg.tracking_token}`);
    expect(await opens(msg.id)).toMatchObject({ open_count: 2, first_opened_at: first.first_opened_at });
    // Unknown tokens get the same image.
    const unknown = await visit('/api/t/o/AAAAAAAAAAAAAAAAAAAAAAAA');
    expect([unknown.statusCode, unknown.headers['content-type'], unknown.rawPayload.equals(TRACKING_PIXEL)]).toEqual([200, 'image/gif', true]);

    for (const link of [stored[0]!, stored[2]!, stored[1]!]) {
      const res = await visit(`/api/t/c/${link.id}`);
      expect([res.statusCode, res.headers.location]).toEqual([302, link.url]);
      expect(res.headers).toMatchObject({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
    }
    const missing = await visit('/api/t/c/AAAAAAAAAAAAAAAAAAAAAAAA');
    expect([missing.statusCode, missing.headers['content-type'], missing.body]).toEqual([404, 'text/plain; charset=utf-8', 'This link does not exist.']);

    // The timeline adds up the clicks of links to the same URL.
    const counted = (await opens(msg.id))!;
    expect((await timelineItem(result.activityId)).email!.tracking).toEqual({
      opens: 2,
      firstOpenedAt: counted.first_opened_at,
      lastOpenedAt: counted.last_opened_at,
      clicks: 3,
      links: [
        { url: 'https://example.com/pricing?a=1&b=2', clicks: 2, lastClickedAt: expect.any(String) },
        { url: 'https://example.com/wiki/Foo_(bar)', clicks: 1, lastClickedAt: expect.any(String) },
      ],
    });
  });

  it('counts a click as an open when the mail program blocked the image', async () => {
    const msg = await message((await send('Book a call: https://example.com/book')).activityId);
    const [link] = await links(msg.id);
    await visit(`/api/t/c/${link!.id}`);
    await visit(`/api/t/c/${link!.id}`);
    // HEAD requests (link checkers) are answered but not counted.
    expect((await visit(`/api/t/c/${link!.id}`, undefined, 'HEAD')).statusCode).toBe(302);
    expect(await opens(msg.id)).toMatchObject({ open_count: 1 });
    expect((await links(msg.id))[0]!.click_count).toBe(2);
  });

  it('still answers requests over the rate limit, without counting them', async () => {
    const msg = await message((await send('https://example.com/limited')).activityId);
    const [link] = await links(msg.id);
    const ip = '203.0.113.7';
    for (let i = 0; i < 120; i++) await visit(`/api/t/o/${msg.tracking_token}`, ip);
    expect(await opens(msg.id)).toMatchObject({ open_count: 120 });

    const pixel = await visit(`/api/t/o/${msg.tracking_token}`, ip);
    expect([pixel.statusCode, pixel.rawPayload.equals(TRACKING_PIXEL)]).toEqual([200, true]);
    const click = await visit(`/api/t/c/${link!.id}`, ip);
    expect([click.statusCode, click.headers.location]).toEqual([302, 'https://example.com/limited']);
    expect(await opens(msg.id)).toMatchObject({ open_count: 120 });
    expect((await links(msg.id))[0]!.click_count).toBe(0);

    await visit(`/api/t/c/${link!.id}`, '203.0.113.8');
    expect((await links(msg.id))[0]!.click_count).toBe(1);
  });

  it('does not track emails sent with track: false, or only logged', async () => {
    const untracked = await send('https://example.com/a', { track: false });
    expect(untracked.tracked).toBe(false);
    expect((await lastSent()).html).toBeUndefined();
    expect((await message(untracked.activityId)).tracking_token).toBeNull();

    const sent = mail.sent.length;
    const logged = await send('https://example.com/b', { logOnly: true });
    expect(logged).toMatchObject({ status: 'logged', via: 'log', tracked: false });
    expect(mail.sent.length).toBe(sent);
    expect((await message(logged.activityId)).tracking_token).toBeNull();
  });

  it('keeps the links of a deleted email working, but forgets and stops counting its opens and clicks', async () => {
    const result = await send('Slides: https://example.com/slides');
    const msg = await message(result.activityId);
    const [link] = await links(msg.id);
    await visit(`/api/t/o/${msg.tracking_token}`);
    await visit(`/api/t/c/${link!.id}`);
    expect(await opens(msg.id)).toMatchObject({ open_count: 1 });

    expect((await as.james!('DELETE', `/api/records/activity/${result.activityId}`)).statusCode).toBe(200);
    const cleared = { open_count: 0, first_opened_at: null, last_opened_at: null };
    const clicks = () => s.db.all('SELECT url, click_count, first_clicked_at, last_clicked_at FROM email_links WHERE message_id = ?', [msg.id]);
    const forgotten = [{ url: 'https://example.com/slides', click_count: 0, first_clicked_at: null, last_clicked_at: null }];
    expect(await opens(msg.id)).toEqual(cleared);
    expect(await clicks()).toEqual(forgotten);

    const res = await visit(`/api/t/c/${link!.id}`);
    expect([res.statusCode, res.headers.location]).toEqual([302, 'https://example.com/slides']);
    expect((await visit(`/api/t/o/${msg.tracking_token}`)).statusCode).toBe(200);
    expect(await opens(msg.id)).toEqual(cleared);
    expect(await clicks()).toEqual(forgotten);
  });

  it('keeps the links of an email that was sent but could not be logged', async () => {
    await s.metadata.addField('activity', { apiName: 'region_code', label: 'Region code', type: 'text', required: true } as FieldDef);
    try {
      const res = await as.james!('POST', '/api/email/send', { recordId: ann, to: ['ann@customer.example'], subject: 'Map', body: 'https://example.com/map' });
      expect([res.statusCode, res.json().error.code]).toEqual([500, 'email_not_logged']);
    } finally {
      await s.metadata.deleteField('activity', 'region_code');
    }
    const token = /\/api\/t\/c\/([\w-]+)"/.exec((await lastSent()).html!)![1]!;
    expect(await s.db.get('SELECT m.activity_id, m.subject FROM email_links l JOIN email_messages m ON m.id = l.message_id WHERE l.id = ?', [token])).toEqual({
      activity_id: null,
      subject: 'Map',
    });
    const res = await visit(`/api/t/c/${token}`);
    expect([res.statusCode, res.headers.location]).toEqual([302, 'https://example.com/map']);
    expect(await s.db.get('SELECT click_count FROM email_links WHERE id = ?', [token])).toEqual({ click_count: 0 });
  });
});

describe('tracked links', () => {
  const urls = (value: string) => findLinks(value).map((l) => l.url);

  it('leave out the punctuation and brackets around URLs', () => {
    expect(urls('See https://example.com/a. Then https://example.com/b, or https://example.com/c?! Also https://example.com/d;')).toEqual([
      'https://example.com/a',
      'https://example.com/b',
      'https://example.com/c',
      'https://example.com/d',
    ]);
    expect(urls('(https://en.wikipedia.org/wiki/Foo_(bar)) [https://example.com/x] {https://example.com/y}')).toEqual([
      'https://en.wikipedia.org/wiki/Foo_(bar)',
      'https://example.com/x',
      'https://example.com/y',
    ]);
    expect(urls(`"https://example.com/q" 'https://example.com/r' <https://example.com/s>, HTTP://Example.com/T…`)).toEqual([
      'https://example.com/q',
      'https://example.com/r',
      'https://example.com/s',
      'HTTP://Example.com/T',
    ]);
    expect(urls('ftp://example.com javascript:alert(1) mailto:ann@example.com xhttps://example.com https:// http://:80/')).toEqual([]);
  });

  it('are at most 50 per email, and the text is escaped', () => {
    const body = `${Array.from({ length: 51 }, (_, i) => `https://example.com/${i}`).join('\n')}\n<b>"Tom" & 'Jerry'</b>`;
    const tracked = trackEmail(body, 'https://crm.example.com/org/acme');
    expect(tracked.links).toHaveLength(50);
    expect(tracked.links.at(-1)).toMatchObject({ position: 49, url: 'https://example.com/49' });
    expect(tracked.html).toContain(`<a href="https://crm.example.com/org/acme/api/t/c/${tracked.links[0]!.id}">https://example.com/0</a><br>`);
    expect(tracked.html).toContain('<a href="https://example.com/50">https://example.com/50</a><br>\n&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;</div>');
    expect(tracked.html).toContain(`<img src="https://crm.example.com/org/acme/api/t/o/${tracked.token}"`);
    expect(new Set([tracked.token, ...tracked.links.map((l) => l.id)]).size).toBe(51);
  });
});
