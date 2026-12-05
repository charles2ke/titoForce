import type { TimelineItem } from '@titoforce/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import type { Services } from '../src/services.ts';
import { createTestServices, principal } from './helpers.ts';
import { type ApiClient, b64, FakeHttp, INTEGRATION_ENV, signIn, TELNYX_ENV, telnyxPost, telnyxSignature, twilioPost } from './integration-fakes.ts';

const TWILIO_MESSAGES = /^https:\/\/api\.twilio\.com\/2010-04-01\/Accounts\/AC123\/Messages\.json$/;
const TELNYX_MESSAGES = /^https:\/\/api\.telnyx\.com\/v2\/messages$/;
const TELNYX_CALLS = new RegExp(`^https://api\\.telnyx\\.com/v2/texml/Accounts/${TELNYX_ENV.TITO_TELNYX_ACCOUNT_SID}/Calls$`);
const BASE = 'https://crm.example.com';
const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response/>';
const ANN_PHONE = '+14155550123';
const JAMES_PHONE = '+16285550100';
const TWILIO_NUMBER = INTEGRATION_ENV.TITO_TWILIO_NUMBER;
const TELNYX_NUMBER = TELNYX_ENV.TITO_TELNYX_NUMBER;

const { TITO_TWILIO_ACCOUNT_SID: _sid, TITO_TWILIO_AUTH_TOKEN: _token, TITO_TWILIO_NUMBER: _number, ...WITHOUT_TWILIO } = INTEGRATION_ENV;

interface Fixture {
  s: Services;
  app: FastifyInstance;
  james: ApiClient;
  priya: ApiClient;
  ann: string;
}

async function fixture(env: Record<string, string>, http: FakeHttp): Promise<Fixture> {
  const s = await createTestServices({ env, fetchImpl: http.fetch });
  const app = await buildApp(s);
  const james = await signIn(app, 'james');
  const priya = await signIn(app, 'priya');
  const ann = (await s.records.create(await principal(s, 'james'), 'contact', { first_name: 'Ann', last_name: 'Customer', email: 'ann@customer.example', mobile: '(415) 555-0123' })).id;
  return { s, app, james, priya, ann };
}

const errorOf = (res: { statusCode: number; json(): { error?: { code?: string; message?: string } } }) => [res.statusCode, res.json().error?.message];

async function timeline(f: Fixture, id: string): Promise<TimelineItem[]> {
  const res = await f.james('GET', `/api/records/contact/${id}/timeline`);
  expect(res.statusCode).toBe(200);
  return res.json().items;
}
const texts = async (f: Fixture, id: string) => (await timeline(f, id)).filter((i) => i.activityType === 'SMS');

async function notifications(f: Fixture, key: string) {
  return (await (await signIn(f.app, key))('GET', '/api/notifications')).json().items as { title: string; body: string | null; link: string | null }[];
}

describe('text messages through Twilio', () => {
  const http = new FakeHttp();
  let f: Fixture;
  let sids = 0;
  let twilioRefuses: { code: number; message: string } | null = null;

  beforeAll(async () => {
    http.on('POST', TWILIO_MESSAGES, () =>
      twilioRefuses
        ? Response.json({ ...twilioRefuses, more_info: `https://www.twilio.com/docs/errors/${twilioRefuses.code}`, status: 400 }, { status: 400 })
        : Response.json({ sid: `SM${++sids}`, status: 'queued' }, { status: 201 }),
    );
    f = await fixture(INTEGRATION_ENV, http);
  });
  afterAll(async () => {
    await f?.app.close();
    await f?.s.close();
  });

  const send = (body: string, client = f.james, to = '(415) 555-0123') => client('POST', '/api/sms', { recordId: f.ann, to, body });
  const statusHook = (smsId: string, form: Record<string, string>) => twilioPost(f.app, `/api/telephony/twilio/sms-status?sms=${smsId}`, { AccountSid: 'AC123', ...form });
  const inbound = (form: Record<string, string>) => twilioPost(f.app, '/api/telephony/twilio/sms', { AccountSid: 'AC123', To: TWILIO_NUMBER, NumMedia: '0', ...form });

  it('sends a text, logs it as an SMS activity and follows its delivery', async () => {
    expect((await f.james('GET', '/api/integrations/status')).json().telephony).toMatchObject({ provider: 'twilio', number: TWILIO_NUMBER, sms: true });
    const res = await send('  Hi Ann,\r\nthe quote is in your inbox.  ');
    expect(res.statusCode).toBe(201);
    const { activityId, sms } = res.json();
    expect(sms).toMatchObject({ direction: 'outbound', status: 'queued', provider: 'twilio', from: TWILIO_NUMBER, to: ANN_PHONE, error: null });

    const create = http.find('POST', TWILIO_MESSAGES).at(-1)!;
    expect(create.headers.get('authorization')).toBe(`Basic ${b64('AC123:twilio-token')}`);
    expect(Object.fromEntries(new URLSearchParams(create.body))).toEqual({
      To: ANN_PHONE,
      From: TWILIO_NUMBER,
      Body: 'Hi Ann,\nthe quote is in your inbox.',
      StatusCallback: `${BASE}/api/telephony/twilio/sms-status?sms=${sms.id}`,
    });
    expect((await timeline(f, f.ann)).find((i) => i.id === activityId)).toMatchObject({
      activityType: 'SMS',
      status: 'Completed',
      title: 'Text to Ann Customer',
      body: 'Hi Ann,\nthe quote is in your inbox.',
      sms: { id: sms.id, direction: 'outbound', status: 'queued' },
    });
    const statusOf = async () => (await timeline(f, f.ann)).find((i) => i.id === activityId)!.sms!;

    const sent = await statusHook(sms.id, { MessageSid: 'SM1', MessageStatus: 'sent' });
    expect([sent.statusCode, sent.body]).toEqual([200, EMPTY_TWIML]);
    expect((await statusOf()).status).toBe('sent');
    await statusHook(sms.id, { MessageSid: 'SM1', MessageStatus: 'delivered' });
    expect(await statusOf()).toMatchObject({ status: 'delivered', error: null });
    // Reports arrive out of order: a late "sent" does not undo "delivered".
    await statusHook(sms.id, { MessageSid: 'SM1', MessageStatus: 'sent' });
    expect((await statusOf()).status).toBe('delivered');

    // A report about another message, or one Twilio did not sign, changes nothing.
    await statusHook(sms.id, { MessageSid: 'SM999', MessageStatus: 'failed', ErrorCode: '30008' });
    expect((await twilioPost(f.app, `/api/telephony/twilio/sms-status?sms=${sms.id}`, { MessageSid: 'SM1', MessageStatus: 'failed' }, 'forged')).statusCode).toBe(403);
    expect(await statusOf()).toMatchObject({ status: 'delivered', error: null });
  });

  it('tells the sender when a text does not arrive', async () => {
    const { activityId, sms } = (await send('Are you free on Friday?')).json();
    await statusHook(sms.id, { MessageSid: `SM${sids}`, MessageStatus: 'undelivered', ErrorCode: '30007' });
    expect((await timeline(f, f.ann)).find((i) => i.id === activityId)!.sms).toMatchObject({ status: 'undelivered', error: 'The carrier filtered the message (Twilio error 30007)' });
    expect((await notifications(f, 'james'))[0]).toEqual(
      expect.objectContaining({ title: `Text to ${ANN_PHONE} not delivered`, body: 'The carrier filtered the message (Twilio error 30007)', link: `/r/${activityId}` }),
    );
  });

  it('checks the message and the number', async () => {
    expect(errorOf(await send(' \n '))).toEqual([400, 'Write a message']);
    expect(errorOf(await send('x'.repeat(1601)))).toEqual([400, 'A text message can be at most 1600 characters']);
    expect(errorOf(await send('Hello', f.james, 'call me'))).toEqual([400, '"call me" cannot receive text messages. Write it in international format, e.g. +44 7700 900123.']);
    expect((await f.james('POST', '/api/sms', { recordId: 'con_missing', to: ANN_PHONE, body: 'Hello' })).statusCode).toBe(404);
    twilioRefuses = { code: 21211, message: "The 'To' number +14155550123 is not a valid phone number." };
    try {
      const before = (await texts(f, f.ann)).length;
      expect(errorOf(await send('Hello'))).toEqual([502, "Twilio returned HTTP 400: The 'To' number +14155550123 is not a valid phone number."]);
      expect(await texts(f, f.ann)).toHaveLength(before);
    } finally {
      twilioRefuses = null;
    }
  });

  it('logs replies on the record that was texted and tells the user who texted', async () => {
    // Priya texted Ann last, so Ann's reply is for her (although James owns Ann's record).
    expect((await send('Priya here, following up.', f.priya)).statusCode).toBe(201);
    const reply = await inbound({ MessageSid: 'SMin1', From: ANN_PHONE, Body: 'Thanks, signing today!' });
    expect([reply.statusCode, reply.headers['content-type'], reply.body]).toEqual([200, 'text/xml; charset=utf-8', EMPTY_TWIML]);
    const item = (await texts(f, f.ann)).find((i) => i.title === 'Text from Ann Customer')!;
    expect(item).toMatchObject({ body: 'Thanks, signing today!', status: 'Completed', sms: { direction: 'inbound', status: 'received', from: ANN_PHONE, to: TWILIO_NUMBER } });
    expect((await notifications(f, 'priya'))[0]).toEqual(expect.objectContaining({ title: 'Text from Ann Customer', body: 'Thanks, signing today!', link: `/r/${item.id}` }));

    // Twilio retries webhooks: the same message is logged once.
    const count = (await texts(f, f.ann)).length;
    await inbound({ MessageSid: 'SMin1', From: ANN_PHONE, Body: 'Thanks, signing today!' });
    expect(await texts(f, f.ann)).toHaveLength(count);

    // Pictures are not imported, but the text says so.
    await inbound({ MessageSid: 'SMin2', From: ANN_PHONE, Body: 'Signed copy attached', NumMedia: '1' });
    expect((await texts(f, f.ann)).find((i) => i.body?.startsWith('Signed copy attached'))!.body).toBe(
      'Signed copy attached\n\n[Pictures and files sent with text messages are not imported]',
    );
  });

  it('logs texts from unknown numbers for the default owner', async () => {
    const admin = await signIn(f.app, 'admin');
    const before = (await notifications(f, 'admin')).length;
    expect((await inbound({ MessageSid: 'SMin3', From: '+12125550199', Body: 'Who is this?' })).statusCode).toBe(200);
    const [latest] = await notifications(f, 'admin');
    expect((await notifications(f, 'admin')).length).toBe(before + 1);
    expect(latest).toMatchObject({ title: 'Text from +12125550199', body: 'Who is this?' });
    const { record } = (await admin('GET', `/api/records/activity/${latest!.link!.slice(3)}`)).json();
    expect(record.fields).toMatchObject({ type: 'SMS', subject: 'Text from +12125550199' });
    expect(record.fields.related_to ?? null).toBeNull();
  });

  it('stops texting numbers that replied STOP until they reply START', async () => {
    await inbound({ MessageSid: 'SMstop', From: ANN_PHONE, Body: 'Stop.' });
    const sentBefore = http.find('POST', TWILIO_MESSAGES).length;
    const refused = await send('One more thing…');
    expect([refused.statusCode, refused.json().error.code]).toEqual([409, 'sms_opted_out']);
    expect(http.find('POST', TWILIO_MESSAGES)).toHaveLength(sentBefore);

    await inbound({ MessageSid: 'SMstart', From: ANN_PHONE, Body: 'START' });
    expect((await send('Welcome back!')).statusCode).toBe(201);

    // Twilio refuses numbers that unsubscribed through it: titoForce remembers them too.
    twilioRefuses = { code: 21610, message: 'Attempt to send to unsubscribed recipient' };
    try {
      expect((await send('Hello again')).json().error.code).toBe('sms_opted_out');
    } finally {
      twilioRefuses = null;
    }
    const count = http.find('POST', TWILIO_MESSAGES).length;
    expect((await send('Hello again')).statusCode).toBe(409);
    expect(http.find('POST', TWILIO_MESSAGES)).toHaveLength(count);
    await inbound({ MessageSid: 'SMstart2', From: ANN_PHONE, Body: 'unstop' });
    expect((await send('Hello again')).statusCode).toBe(201);
  });

  it('forgets a text when its activity is deleted, but does not log it again', async () => {
    await inbound({ MessageSid: 'SMgone', From: ANN_PHONE, Body: 'Please delete this' });
    const item = (await texts(f, f.ann)).find((i) => i.body === 'Please delete this')!;
    expect((await f.james('DELETE', `/api/records/activity/${item.id}`)).statusCode).toBe(200);
    expect(await f.s.db.get('SELECT activity_id, body, from_number, to_number FROM sms_messages WHERE id = ?', [item.sms!.id])).toEqual({
      activity_id: null,
      body: '',
      from_number: '',
      to_number: '',
    });
    await inbound({ MessageSid: 'SMgone', From: ANN_PHONE, Body: 'Please delete this' });
    expect((await texts(f, f.ann)).some((i) => i.body === 'Please delete this')).toBe(false);
  });

  it('can be turned off', async () => {
    const off = await fixture({ ...INTEGRATION_ENV, TITO_SMS: 'false' }, http);
    try {
      expect((await off.james('GET', '/api/integrations/status')).json().telephony).toMatchObject({ provider: 'twilio', sms: false });
      expect(errorOf(await off.james('POST', '/api/sms', { recordId: off.ann, to: ANN_PHONE, body: 'Hi' }))).toEqual([
        400,
        'Text messages are not set up: an administrator has to configure Twilio or Telnyx.',
      ]);
      expect((await twilioPost(off.app, '/api/telephony/twilio/sms', { MessageSid: 'SMoff', From: ANN_PHONE, Body: 'Hi' })).statusCode).toBe(404);
      // Calls still work.
      expect((await twilioPost(off.app, '/api/telephony/twilio/voice', { CallSid: 'CAoff', From: ANN_PHONE, To: TWILIO_NUMBER })).statusCode).toBe(200);
    } finally {
      await off.app.close();
      await off.s.close();
    }
  });
});

describe('Telnyx', () => {
  const http = new FakeHttp();
  let f: Fixture;
  let messages = 0;
  let telnyxRefuses: { code: string; title: string; detail: string } | null = null;

  beforeAll(async () => {
    http.on('POST', TELNYX_MESSAGES, () =>
      telnyxRefuses
        ? Response.json({ errors: [telnyxRefuses] }, { status: 400 })
        : Response.json({ data: { record_type: 'message', id: `msg-${++messages}`, to: [{ phone_number: ANN_PHONE, status: 'queued' }] } }),
    );
    http.on('POST', TELNYX_CALLS, () => Response.json({ from: TELNYX_NUMBER, to: JAMES_PHONE, status: 'queued' }));
    f = await fixture({ ...WITHOUT_TWILIO, ...TELNYX_ENV }, http);
  });
  afterAll(async () => {
    await f?.app.close();
    await f?.s.close();
  });

  const event = (type: string, payload: Record<string, unknown>) => ({ data: { event_type: type, id: crypto.randomUUID(), occurred_at: new Date().toISOString(), payload } });
  const messageHook = (smsId: string | null, body: unknown, opts?: Parameters<typeof telnyxPost>[3]) =>
    telnyxPost(f.app, `/api/telephony/telnyx/sms${smsId ? `?sms=${smsId}` : ''}`, { json: body }, opts);
  const texml = (url: string, form: Record<string, string>, opts?: Parameters<typeof telnyxPost>[3]) =>
    telnyxPost(f.app, url.replace(BASE, ''), { form: { AccountSid: TELNYX_ENV.TITO_TELNYX_ACCOUNT_SID, ...form } }, opts);

  it('sends texts and follows signed delivery reports', async () => {
    expect((await f.james('GET', '/api/integrations/status')).json().telephony).toMatchObject({ provider: 'telnyx', number: TELNYX_NUMBER, sms: true });
    const res = await f.james('POST', '/api/sms', { recordId: f.ann, to: ANN_PHONE, body: 'Hello from Telnyx' });
    expect(res.statusCode).toBe(201);
    const { activityId, sms } = res.json();
    expect(sms).toMatchObject({ provider: 'telnyx', status: 'queued', from: TELNYX_NUMBER, to: ANN_PHONE });
    const create = http.find('POST', TELNYX_MESSAGES).at(-1)!;
    expect(create.headers.get('authorization')).toBe('Bearer KEY-telnyx');
    expect(JSON.parse(create.body)).toEqual({ from: TELNYX_NUMBER, to: ANN_PHONE, text: 'Hello from Telnyx', webhook_url: `${BASE}/api/telephony/telnyx/sms?sms=${sms.id}` });
    const statusOf = async () => (await timeline(f, f.ann)).find((i) => i.id === activityId)!.sms!;

    const sent = event('message.sent', { id: 'msg-1', to: [{ phone_number: ANN_PHONE, status: 'sent' }] });
    expect((await messageHook(sms.id, sent)).statusCode).toBe(200);
    expect((await statusOf()).status).toBe('sent');

    // Telnyx signs the body only, with a timestamp: forged, altered and replayed reports are refused.
    const delivered = event('message.finalized', { id: 'msg-1', to: [{ phone_number: ANN_PHONE, status: 'delivered' }] });
    expect((await messageHook(sms.id, delivered, { signature: null })).statusCode).toBe(403);
    expect((await messageHook(sms.id, delivered, { signature: telnyxSignature('{"data":{}}', String(Math.floor(Date.now() / 1000))) })).statusCode).toBe(403);
    expect((await messageHook(sms.id, delivered, { timestamp: Math.floor(Date.now() / 1000) - 600 })).statusCode).toBe(403);
    // A genuine report about another message cannot be pointed at this one.
    const other = event('message.finalized', { id: 'msg-other', to: [{ phone_number: ANN_PHONE, status: 'delivery_failed' }] });
    expect((await messageHook(sms.id, other)).statusCode).toBe(200);
    expect((await statusOf()).status).toBe('sent');

    expect((await messageHook(sms.id, delivered)).statusCode).toBe(200);
    expect(await statusOf()).toMatchObject({ status: 'delivered', error: null });
  });

  it('reports why a text failed', async () => {
    const { activityId, sms } = (await f.james('POST', '/api/sms', { recordId: f.ann, to: ANN_PHONE, body: 'Second try' })).json();
    const failed = event('message.finalized', {
      id: `msg-${messages}`,
      to: [{ phone_number: ANN_PHONE, status: 'delivery_failed' }],
      errors: [{ code: '40008', title: 'Undeliverable', detail: 'The destination carrier rejected the message.' }],
    });
    await messageHook(sms.id, failed);
    expect((await timeline(f, f.ann)).find((i) => i.id === activityId)!.sms).toMatchObject({
      status: 'undelivered',
      error: 'The destination carrier rejected the message. (Telnyx error 40008)',
    });
  });

  it('logs received texts and honours STOP refusals', async () => {
    const received = event('message.received', {
      id: 'in-1',
      from: { phone_number: ANN_PHONE },
      to: [{ phone_number: TELNYX_NUMBER, status: 'webhook_delivered' }],
      text: 'Got it, thanks',
      media: [],
    });
    expect((await messageHook(null, received)).statusCode).toBe(200);
    expect((await messageHook(null, received)).statusCode).toBe(200);
    const replies = (await texts(f, f.ann)).filter((i) => i.title === 'Text from Ann Customer');
    expect(replies).toHaveLength(1);
    expect(replies[0]).toMatchObject({ body: 'Got it, thanks', sms: { provider: 'telnyx', direction: 'inbound', from: ANN_PHONE, to: TELNYX_NUMBER } });

    telnyxRefuses = { code: '40300', title: 'Blocked due to STOP message', detail: 'The destination number replied STOP.' };
    try {
      expect((await f.james('POST', '/api/sms', { recordId: f.ann, to: ANN_PHONE, body: 'Hello?' })).json().error.code).toBe('sms_opted_out');
    } finally {
      telnyxRefuses = null;
    }
    expect((await f.james('POST', '/api/sms', { recordId: f.ann, to: ANN_PHONE, body: 'Hello?' })).statusCode).toBe(409);
  });

  it('places calls through a TeXML application, binding the call to its first webhook', async () => {
    expect((await f.james('PUT', '/api/integrations/phone', { phone: JAMES_PHONE })).statusCode).toBe(200);
    const res = await f.james('POST', '/api/calls', { recordId: f.ann, phone: ANN_PHONE });
    expect(res.statusCode).toBe(201);
    const { call } = res.json();
    expect(call).toMatchObject({ provider: 'telnyx', status: 'queued', from: TELNYX_NUMBER, to: ANN_PHONE });
    const create = http.find('POST', TELNYX_CALLS).at(-1)!;
    expect(create.headers.get('authorization')).toBe('Bearer KEY-telnyx');
    expect(JSON.parse(create.body)).toEqual({
      ApplicationSid: TELNYX_ENV.TITO_TELNYX_APP_ID,
      To: JAMES_PHONE,
      From: TELNYX_NUMBER,
      Url: `${BASE}/api/telephony/telnyx/bridge?call=${call.id}`,
      UrlMethod: 'POST',
      StatusCallback: `${BASE}/api/telephony/telnyx/status?call=${call.id}`,
      StatusCallbackMethod: 'POST',
      StatusCallbackEvent: 'completed',
    });

    const bridge = `${BASE}/api/telephony/telnyx/bridge?call=${call.id}`;
    expect((await texml(bridge, { CallSid: 'v3:parent', CallStatus: 'in-progress' }, { signature: null })).statusCode).toBe(403);
    const gather = await texml(bridge, { CallSid: 'v3:parent', CallStatus: 'in-progress' });
    expect([gather.statusCode, gather.headers['content-type']]).toEqual([200, 'text/xml; charset=utf-8']);
    expect(gather.body).toContain('<Say>Press 1 to connect your call.</Say>');
    // The URL names the call, but only the call Telnyx reported first may use it.
    expect((await texml(bridge, { CallSid: 'v3:intruder', Digits: '1' })).body).toContain('<Hangup/>');
    const dial = await texml(bridge, { CallSid: 'v3:parent', Digits: '1' });
    expect(dial.body).toContain(`>${ANN_PHONE}</Number>`);
    expect(dial.body).toContain(`callerId="${TELNYX_NUMBER}"`);

    await texml(`${BASE}/api/telephony/telnyx/status?call=${call.id}&leg=dialed`, { CallSid: 'v3:child', ParentCallSid: 'v3:intruder', CallStatus: 'in-progress' });
    expect((await f.james('GET', `/api/calls/${call.id}`)).json().call.status).toBe('ringing');
    await texml(`${BASE}/api/telephony/telnyx/status?call=${call.id}&leg=dialed`, { CallSid: 'v3:child', ParentCallSid: 'v3:parent', CallStatus: 'in-progress' });
    expect((await f.james('GET', `/api/calls/${call.id}`)).json().call.status).toBe('in-progress');
    const end = await texml(`${BASE}/api/telephony/telnyx/dial-status?call=${call.id}`, { CallSid: 'v3:parent', DialCallStatus: 'completed', DialCallDuration: '42' });
    expect(end.body).toContain('<Hangup/>');
    const done = (await f.james('GET', `/api/calls/${call.id}`)).json();
    expect(done.call).toMatchObject({ status: 'completed', durationSeconds: 42, outcome: 'Connected' });
    expect((await timeline(f, f.ann)).find((i) => i.id === done.activityId)).toMatchObject({ activityType: 'Call', call: { provider: 'telnyx' } });
  });

  it('forwards calls to its number and refuses Twilio webhooks', async () => {
    const forward = await texml(`${BASE}/api/telephony/telnyx/voice`, { CallSid: 'v3:inbound', From: ANN_PHONE, To: TELNYX_NUMBER, CallStatus: 'ringing', Direction: 'inbound' });
    expect(forward.statusCode).toBe(200);
    expect(forward.body).toContain(`>${JAMES_PHONE}</Number>`);
    expect(forward.body).toContain('answerOnBridge="true"');
    expect((await twilioPost(f.app, '/api/telephony/twilio/voice', { CallSid: 'CA1', From: ANN_PHONE })).statusCode).toBe(404);
    expect((await twilioPost(f.app, '/api/telephony/twilio/sms', { MessageSid: 'SM1', From: ANN_PHONE, Body: 'Hi' })).statusCode).toBe(404);
  });
});
