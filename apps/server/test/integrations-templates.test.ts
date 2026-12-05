import type { EmailTemplateDTO } from '@titoforce/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import type { Services } from '../src/services.ts';
import { createTestServices, demoUser, principal } from './helpers.ts';
import { type ApiClient, FakeMailServer, INTEGRATION_ENV, signIn } from './integration-fakes.ts';

let s: Services;
let app: FastifyInstance;
const mail = new FakeMailServer();
const as: Record<string, ApiClient> = {};

beforeAll(async () => {
  s = await createTestServices({ env: INTEGRATION_ENV, mailTransport: mail.transport, imapFactory: mail.imap });
  app = await buildApp(s);
  for (const key of ['admin', 'james', 'priya', 'noah']) as[key] = await signIn(app, key);
});
afterAll(async () => {
  await app?.close();
  await s?.close();
});

async function create(who: string, input: Record<string, unknown>): Promise<EmailTemplateDTO> {
  const res = await as[who]!('POST', '/api/email-templates', input);
  expect(res.statusCode).toBe(201);
  return res.json();
}
const list = async (who: string, query = ''): Promise<EmailTemplateDTO[]> => (await as[who]!('GET', `/api/email-templates${query}`)).json();
const error = async (res: Promise<{ statusCode: number; json(): { error: { code: string; message: string } } }>) => {
  const r = await res;
  return [r.statusCode, r.json().error.code, r.json().error.message];
};

describe('email templates', () => {
  it('keeps personal templates to their owner and leaves organization templates to administrators', async () => {
    const james = await demoUser(s, 'james');
    const mine = await create('james', { name: ' Follow-up ', object: 'contact', subject: 'Following up', body: 'Hi {{ record.first_name }}' });
    expect(mine).toMatchObject({ name: 'Follow-up', object: 'contact', shared: false, ownerId: james.id, canEdit: true });
    expect((await as.james!('POST', '/api/email-templates', { name: 'Everyone', subject: 'Hi', body: '', shared: true })).statusCode).toBe(403);
    const org = await create('admin', { name: 'Welcome', subject: 'Welcome', body: 'Welcome aboard', shared: true });
    expect(org).toMatchObject({ object: null, shared: true, ownerId: null, canEdit: true });

    // Organization templates come first; everyone sees them, but only administrators change them.
    expect((await list('james')).map((t) => [t.name, t.canEdit])).toEqual([
      ['Welcome', false],
      ['Follow-up', true],
    ]);
    expect((await list('priya')).map((t) => t.name)).toEqual(['Welcome']);
    expect((await as.priya!('PUT', `/api/email-templates/${mine.id}`, { name: 'Mine now', subject: 'x', body: '' })).statusCode).toBe(404);
    expect((await as.priya!('DELETE', `/api/email-templates/${mine.id}`)).statusCode).toBe(404);
    expect((await as.james!('PUT', `/api/email-templates/${org.id}`, { name: 'Hijacked', subject: 'x', body: '' })).statusCode).toBe(403);
    expect((await as.james!('DELETE', `/api/email-templates/${org.id}`)).statusCode).toBe(403);
    expect(await error(as.james!('PUT', `/api/email-templates/${mine.id}`, { name: 'Follow-up', subject: 'x', body: '', shared: true }))).toEqual([
      400,
      'bad_request',
      'A personal template cannot become an organization template or the other way round: create a new template instead',
    ]);

    // The object is kept when an update leaves it out.
    const updated = (await as.james!('PUT', `/api/email-templates/${mine.id}`, { name: 'Check-in', subject: 'Checking in', body: 'Hello' })).json();
    expect(updated).toMatchObject({ id: mine.id, name: 'Check-in', object: 'contact', subject: 'Checking in', body: 'Hello', shared: false });
    expect((await as.admin!('PUT', `/api/email-templates/${org.id}`, { name: 'Welcome!', subject: 'Welcome', body: 'Hi', shared: true })).json().name).toBe('Welcome!');

    expect((await as.james!('DELETE', `/api/email-templates/${mine.id}`)).json()).toEqual({ ok: true });
    expect((await as.admin!('DELETE', `/api/email-templates/${org.id}`)).json()).toEqual({ ok: true });
    expect(await list('james')).toEqual([]);
  });

  it('lists the templates for an object together with those for any record', async () => {
    for (const [name, object] of [
      ['b contact', 'contact'],
      ['A any', null],
      ['c opportunity', 'opportunity'],
    ] as const) {
      await create('priya', { name, object, subject: name, body: '' });
    }
    expect((await list('priya', '?object=contact')).map((t) => t.name)).toEqual(['A any', 'b contact']);
    expect((await list('priya')).map((t) => t.name)).toEqual(['A any', 'b contact', 'c opportunity']);
    expect(await list('james', '?object=contact')).toEqual([]);
  });

  it('rejects invalid templates', async () => {
    const valid = { name: 'Valid', subject: 'Subject', body: 'Body' };
    const post = (input: Record<string, unknown>) => error(as.james!('POST', '/api/email-templates', { ...valid, ...input }));
    expect(await post({ name: '   ' })).toEqual([400, 'bad_request', 'Name is required']);
    expect(await post({ name: 'n'.repeat(121) })).toEqual([400, 'bad_request', 'The name can be at most 120 characters']);
    expect(await post({ subject: 's'.repeat(256) })).toEqual([400, 'bad_request', 'The subject can be at most 255 characters']);
    expect(await post({ body: 'b'.repeat(100_001) })).toEqual([400, 'bad_request', 'The message can be at most 100,000 characters']);
    expect(await post({ object: 'spaceship' })).toEqual([400, 'bad_request', 'Unknown object "spaceship"']);
    expect(await post({ subject: 'Hi {{ record.first_name + }}' })).toEqual([
      400,
      'invalid_template',
      'Invalid placeholder "{{ record.first_name + }}" in the subject: Unexpected end of expression',
    ]);
    expect(await post({ body: 'Dear {{ contact.first_name }}' })).toEqual([
      400,
      'invalid_template',
      'Unknown name "contact.first_name" in the placeholder "{{ contact.first_name }}" (message): use record, related, owner, user or recipient',
    ]);
    expect((await post({ body: '{{ SHOUT(record.name) }}' }))[1]).toBe('invalid_template');
    expect(await list('james')).toEqual([]);
  });

  it('fills in the record, its owner, the sender and the recipient as the user sees them', async () => {
    const priya = await principal(s, 'priya');
    const globex = await s.records.create(priya, 'account', { name: 'Globex' });
    const ann = await s.records.create(priya, 'contact', { first_name: 'Ann', last_name: 'Lee', title: 'CFO', account: globex.id, email: 'ann@globex.example' });
    await s.records.create(priya, 'lead', { first_name: 'Bob', last_name: 'Buyer', company: 'Buyers', email: 'bob@buyer.example', status: 'New' });
    const template = await create('admin', {
      name: 'Intro',
      shared: true,
      subject: 'Hello   {{ record.first_name }}\nfrom {{ user.name }}',
      body: [
        'Dear {{ recipient.first_name }} <{{ recipient.email }}>,',
        '{{ record.first_name }} ({{ record.title }}) at {{ related.account.name }}{{ record.mobile }}.',
        'Owner: {{ owner.name }} <{{ owner.email }}>',
        '{{ user.name }}, {{ user.title }} <{{ user.email }}>',
      ].join('\n'),
    });
    const render = (who: string, recordId: string, to?: string) => as[who]!('POST', `/api/email-templates/${template.id}/render`, { recordId, to });

    expect((await render('james', ann.id)).json()).toEqual({
      subject: 'Hello Ann from James Chen',
      body: [
        'Dear Ann <ann@globex.example>,',
        'Ann (CFO) at Globex.',
        'Owner: Priya Patel <priya@titoforce.example>',
        'James Chen, Account Executive <james@titoforce.example>',
      ].join('\n'),
    });
    // The recipient is the contact or lead with the address; else the record itself when it is a person; else the address.
    expect((await render('james', ann.id, 'Bob@Buyer.example')).json().body).toMatch(/^Dear Bob <bob@buyer\.example>,\n/);
    expect((await render('james', ann.id, 'nobody@else.example')).json().body).toMatch(/^Dear Ann <ann@globex\.example>,\n/);
    expect((await render('james', globex.id, 'Nobody@Else.example')).json().body).toMatch(/^Dear  <nobody@else\.example>,\n \(\) at \.\n/);
    expect((await render('james', globex.id)).json().body).toMatch(/^Dear  <>,\n/);

    // Fields hidden from the user's role stay empty, also on related records.
    const rep = (await s.users.getRole('sales_rep'))!;
    await s.users.upsertRole({ ...rep, permissions: { ...rep.permissions, fields: { contact: { title: 'none', account: 'none' } } } });
    try {
      expect((await render('james', ann.id)).json().body.split('\n')[1]).toBe('Ann () at .');
      expect((await render('admin', ann.id)).json().body.split('\n')[1]).toBe('Ann (CFO) at Globex.');
    } finally {
      await s.users.upsertRole(rep);
    }

    // Records the user cannot read are not found, whatever the template.
    expect((await render('noah', ann.id)).statusCode).toBe(404);
  });

  it('only fills in templates for their own object, and only templates the user can see', async () => {
    const james = await principal(s, 'james');
    const contact = await s.records.create(james, 'contact', { first_name: 'Cy', last_name: 'Clark', email: 'cy@clark.example' });
    const account = await s.records.create(james, 'account', { name: 'Clark Co' });
    const template = await create('james', { name: 'For contacts', object: 'contact', subject: 'Hi {{ record.first_name }}', body: '' });
    expect((await as.james!('POST', `/api/email-templates/${template.id}/render`, { recordId: contact.id })).json()).toEqual({ subject: 'Hi Cy', body: '' });
    expect(await error(as.james!('POST', `/api/email-templates/${template.id}/render`, { recordId: account.id }))).toEqual([
      400,
      'bad_request',
      'This template is for Contact records',
    ]);
    expect((await as.priya!('POST', `/api/email-templates/${template.id}/render`, { recordId: contact.id })).statusCode).toBe(404);
  });

  it('remembers the template an email was written with', async () => {
    const contact = await s.records.create(await principal(s, 'james'), 'contact', { last_name: 'Dee', email: 'dee@customer.example' });
    const template = await create('james', { name: 'Quote', subject: 'Your quote', body: 'Attached.' });
    const email = { recordId: contact.id, to: ['dee@customer.example'], subject: 'Your quote', body: 'Attached.' };
    const res = await as.james!('POST', '/api/email/send', { ...email, templateId: template.id });
    expect(res.statusCode).toBe(201);
    expect(await s.db.get('SELECT template_id FROM email_messages WHERE activity_id = ?', [res.json().activityId])).toEqual({ template_id: template.id });

    // Another user's personal template cannot be used.
    const sent = mail.sent.length;
    expect(await error(as.priya!('POST', '/api/email/send', { ...email, templateId: template.id }))).toEqual([
      400,
      'bad_request',
      'The email template does not exist (anymore)',
    ]);
    expect(mail.sent.length).toBe(sent);
  });
});
