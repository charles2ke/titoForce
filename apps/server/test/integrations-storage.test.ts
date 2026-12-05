import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import PostalMime from 'postal-mime';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';
import { migrateFiles, type MigrateOrganizationsOptions, migrateOrganizations } from '../src/cli/files.ts';
import { loadConfig, resolveFileStorage } from '../src/config.ts';
import type { Db, SqlParam } from '../src/db/database.ts';
import { AttachmentService } from '../src/integrations/attachments.ts';
import { sha256 } from '../src/integrations/crypto.ts';
import { bucketUrl, parseListObjects, S3Client, type S3StorageConfig, signS3Request, uriEncode } from '../src/integrations/storage.ts';
import type { Services } from '../src/services.ts';
import { Platform } from '../src/tenancy/platform.ts';
import { newId, nowIso } from '../src/util.ts';
import { createTestServices, principal } from './helpers.ts';
import { type ApiClient, b64, FakeHttp, FakeMailServer, type FakeRequest, INTEGRATION_ENV, signIn } from './integration-fakes.ts';

const S3_ENV = {
  TITO_FILE_STORAGE: 's3',
  TITO_S3_BUCKET: 'tito-files',
  TITO_S3_REGION: 'eu-west-1',
  TITO_S3_ENDPOINT: 'https://s3.storage.example',
  TITO_S3_PREFIX: 'crm',
  TITO_S3_ACCESS_KEY_ID: 'AKIDEXAMPLE',
  TITO_S3_SECRET_ACCESS_KEY: 'test-secret-key',
};
const EMPTY_SHA256 = createHash('sha256').update('').digest('hex');
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);

const s3Error = (status: number, code: string, message: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<Error><Code>${code}</Code><Message>${message}</Message><RequestId>4442587FB7D0A2F9</RequestId></Error>`, {
    status,
    headers: { 'content-type': 'application/xml' },
  });
const xml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

interface StoredObject {
  data: Buffer;
  contentType: string | null;
  lastModified: Date;
}

/** An in-memory bucket answering S3Client's path-style requests (PutObject, GetObject, DeleteObject, ListObjectsV2). */
class FakeBucket {
  objects = new Map<string, StoredObject>();
  /** Answers every request instead while set. */
  fail: ((req: FakeRequest) => Response) | null = null;
  pageSize = 1000;
  private path: string;
  /** The last key before each continuation token: like S3's, listings continue after it when objects were deleted meanwhile. */
  private tokens = new Map<string, string>();

  constructor(http: FakeHttp, url = 'https://s3.storage.example/tito-files') {
    this.path = new URL(url).pathname;
    const pattern = new RegExp(`^${url.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(/|$)`);
    for (const method of ['PUT', 'GET', 'DELETE']) http.on(method, pattern, (req) => this.handle(req));
  }

  keys(prefix: string): string[] {
    return [...this.objects.keys()].filter((k) => k.startsWith(prefix)).sort();
  }

  put(key: string, text: string, lastModified = new Date()): void {
    this.objects.set(key, { data: Buffer.from(text), contentType: 'text/plain', lastModified });
  }

  private handle(req: FakeRequest): Response {
    if (this.fail) return this.fail(req);
    const path = req.url.pathname.slice(this.path.length);
    if (!path || path === '/') {
      return req.method === 'GET' && req.url.searchParams.get('list-type') === '2' ? this.list(req.url.searchParams) : s3Error(400, 'InvalidRequest', '?');
    }
    const key = decodeURIComponent(path.slice(1));
    if (req.method === 'PUT') {
      this.objects.set(key, { data: req.raw, contentType: req.headers.get('content-type'), lastModified: new Date() });
      return new Response(null, { status: 200, headers: { etag: '"etag"' } });
    }
    if (req.method === 'DELETE') {
      this.objects.delete(key);
      return new Response(null, { status: 204 });
    }
    const object = this.objects.get(key);
    return object ? new Response(new Uint8Array(object.data)) : s3Error(404, 'NoSuchKey', 'The specified key does not exist.');
  }

  private list(params: URLSearchParams): Response {
    const keys = this.keys(params.get('prefix') ?? '');
    // Opaque tokens with characters that must be encoded in the query string.
    const given = params.get('continuation-token');
    const last = given ? this.tokens.get(given) : undefined;
    const start = last === undefined ? 0 : keys.filter((k) => k <= last).length;
    const page = keys.slice(start, start + this.pageSize);
    const next = start + this.pageSize < keys.length ? `tok+/=${start + this.pageSize}` : null;
    if (next) this.tokens.set(next, page.at(-1)!);
    const contents = page.map((key) => {
      const o = this.objects.get(key)!;
      const lastModified = o.lastModified.toISOString();
      return `<Contents><Key>${xml(key)}</Key><LastModified>${lastModified}</LastModified><ETag>&quot;etag&quot;</ETag><Size>${o.data.length}</Size></Contents>`;
    });
    const token = next ? `<NextContinuationToken>${xml(next)}</NextContinuationToken>` : '';
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Name>tito-files</Name>` +
        `<Prefix>${xml(params.get('prefix') ?? '')}</Prefix><KeyCount>${page.length}</KeyCount><MaxKeys>1000</MaxKeys><IsTruncated>${!!next}</IsTruncated>` +
        `${contents.join('')}${token}</ListBucketResult>`,
      { headers: { 'content-type': 'application/xml' } },
    );
  }
}

/** A file as stored before S3 storage existed (or by a server using the database). */
async function databaseFile(db: Db, recordId: string, text: string): Promise<string> {
  const id = newId('att');
  await db.run(
    'INSERT INTO attachments (id, record_id, file_name, content_type, size, sha256, source, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, recordId, `${text}.txt`, 'text/plain', text.length, sha256(text), 'upload', null, nowIso()],
  );
  await db.run('INSERT INTO attachment_contents (attachment_id, data) VALUES (?, ?)', [id, Buffer.from(text)]);
  return id;
}

/** A file whose content is the given object. */
async function s3File(db: Db, recordId: string, key: string, text: string): Promise<string> {
  const id = newId('att');
  await db.run(
    'INSERT INTO attachments (id, record_id, file_name, content_type, size, sha256, source, created_by, created_at, storage, storage_key) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, recordId, 'copy.txt', 'text/plain', text.length, sha256(text), 'upload', null, nowIso(), 's3', key],
  );
  return id;
}

const storageOf = (db: Db, id: string) => db.get<{ storage: string; storage_key: string | null }>('SELECT storage, storage_key FROM attachments WHERE id = ?', [id]);
const hasContents = async (db: Db, id: string) => !!(await db.get('SELECT attachment_id FROM attachment_contents WHERE attachment_id = ?', [id]));

describe('S3 file storage', () => {
  const http = new FakeHttp();
  const bucket = new FakeBucket(http);
  const mail = new FakeMailServer();
  let s: Services;
  let app: FastifyInstance;
  let james: ApiClient;
  let ann: string;

  beforeAll(async () => {
    s = await createTestServices({ env: { ...INTEGRATION_ENV, ...S3_ENV }, fetchImpl: http.fetch, mailTransport: mail.transport, imapFactory: mail.imap });
    app = await buildApp(s);
    james = await signIn(app, 'james');
    ann = (await s.records.create(await principal(s, 'james'), 'contact', { first_name: 'Ann', last_name: 'Storage', email: 'ann@storage.example' })).id;
  });
  afterAll(async () => {
    await app?.close();
    await s?.close();
  });

  async function upload(recordId: string, fileName: string, text: string): Promise<string> {
    const res = await james('POST', `/api/records/contact/${recordId}/attachments`, { fileName, contentType: 'text/plain', data: b64(text) });
    expect(res.statusCode).toBe(201);
    return res.json().id;
  }

  it('uploads files to the bucket under the organization and record, with signed requests, and serves them from there', async () => {
    const id = await upload(ann, 'notes.txt', 'Hello from S3');
    const key = `crm/default/${ann}/${id}`;
    expect(await storageOf(s.db, id)).toEqual({ storage: 's3', storage_key: key });
    expect(await hasContents(s.db, id)).toBe(false);
    expect(bucket.objects.get(key)).toMatchObject({ data: Buffer.from('Hello from S3'), contentType: 'text/plain' });

    const put = http.find('PUT', /\/tito-files\//).at(-1)!;
    expect(put.url.href).toBe(`https://s3.storage.example/tito-files/${key}`);
    const amzDate = put.headers.get('x-amz-date')!;
    expect(amzDate).toMatch(/^\d{8}T\d{6}Z$/);
    const payloadHash = createHash('sha256').update(put.raw).digest('hex');
    expect(put.headers.get('x-amz-content-sha256')).toBe(payloadHash);
    const authorization = put.headers.get('authorization')!;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
    expect(authorization).toMatch(
      new RegExp(`^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/${amzDate.slice(0, 8)}/eu-west-1/s3/aws4_request, SignedHeaders=${signedHeaders}, Signature=[0-9a-f]{64}$`),
    );
    // The signature covers the request exactly as it was sent.
    const date = new Date(amzDate.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z'));
    const credentials = { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'test-secret-key' };
    const resigned = signS3Request({ method: 'PUT', url: put.url, headers: { 'content-type': 'text/plain' }, payloadHash }, credentials, 'eu-west-1', date);
    expect(resigned.authorization).toBe(authorization);

    const res = await james('GET', `/api/attachments/${id}`);
    expect(res.statusCode).toBe(200);
    expect(res.rawPayload.toString()).toBe('Hello from S3');
    expect(http.find('GET', new RegExp(`/${id}$`)).at(-1)!.headers.get('x-amz-content-sha256')).toBe(EMPTY_SHA256);
  });

  it('keeps serving files stored in the database, and needs S3 storage for files stored there', async () => {
    const legacy = await databaseFile(s.db, ann, 'legacy');
    expect((await james('GET', `/api/attachments/${legacy}`)).rawPayload.toString()).toBe('legacy');
    const requests = http.requests.length;
    expect((await james('DELETE', `/api/attachments/${legacy}`)).statusCode).toBe(200);
    expect(http.requests.length).toBe(requests);

    const id = await upload(ann, 'cloud.txt', 'in the cloud');
    const databaseOnly = new AttachmentService(s.db, s.records, 1024);
    const james_ = await principal(s, 'james');
    await expect(databaseOnly.read(james_, id)).rejects.toMatchObject({ status: 503, code: 'file_storage_unavailable' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await databaseOnly.delete(james_, id);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('stays in S3'));
    } finally {
      warn.mockRestore();
    }
    expect(await storageOf(s.db, id)).toBeFalsy();
    expect(bucket.objects.has(`crm/default/${ann}/${id}`)).toBe(true);
  });

  it('deletes objects with their files, and answers 404 when an object is missing', async () => {
    const id = await upload(ann, 'bye.txt', 'bye');
    expect((await james('DELETE', `/api/attachments/${id}`)).statusCode).toBe(200);
    expect(bucket.objects.has(`crm/default/${ann}/${id}`)).toBe(false);

    const lost = await upload(ann, 'lost.txt', 'lost');
    bucket.objects.delete(`crm/default/${ann}/${lost}`);
    const res = await james('GET', `/api/attachments/${lost}`);
    expect(res.statusCode).toBe(404);
    expect(res.json().error.message).toBe('File not found');
  });

  it('serves sandbox copies of production files, but never deletes production objects', async () => {
    bucket.put('crm/prod1/rec_p/att_p', 'from production');
    const copy = await s3File(s.db, ann, 'crm/prod1/rec_p/att_p', 'from production');
    expect((await james('GET', `/api/attachments/${copy}`)).rawPayload.toString()).toBe('from production');
    expect((await james('DELETE', `/api/attachments/${copy}`)).statusCode).toBe(200);
    expect(bucket.objects.has('crm/prod1/rec_p/att_p')).toBe(true);
  });

  it('stores the attachments of sent emails in the bucket, and deletes the objects of deleted records and their activities', async () => {
    const bob = (await s.records.create(await principal(s, 'james'), 'contact', { first_name: 'Bob', last_name: 'Storage', email: 'bob@storage.example' })).id;
    const terms = await upload(bob, 'terms.txt', 'Terms');
    const res = await james('POST', '/api/email/send', {
      recordId: bob,
      to: ['bob@storage.example'],
      subject: 'Quote',
      body: 'Attached.',
      files: [{ fileName: 'quote.pdf', contentType: 'application/pdf', data: b64('%PDF quote') }],
      attachmentIds: [terms],
    });
    expect(res.statusCode).toBe(201);
    const activityId: string = res.json().activityId;
    const sent = await PostalMime.parse(mail.sent.at(-1)!.raw);
    expect(sent.attachments.map((a) => Buffer.from(a.content as ArrayBuffer).toString())).toEqual(['%PDF quote', 'Terms']);
    const logged = await s.db.all<{ id: string; storage: string; storage_key: string }>('SELECT id, storage, storage_key FROM attachments WHERE record_id = ?', [
      activityId,
    ]);
    expect(logged).toHaveLength(2);
    for (const row of logged) {
      expect(row).toMatchObject({ storage: 's3', storage_key: `crm/default/${activityId}/${row.id}` });
      expect(await hasContents(s.db, row.id)).toBe(false);
    }
    expect(bucket.keys(`crm/default/${activityId}/`).map((k) => bucket.objects.get(k)!.data.toString()).sort()).toEqual(['%PDF quote', 'Terms']);

    const others = bucket.keys(`crm/default/${ann}/`);
    expect((await james('DELETE', `/api/records/contact/${bob}`)).statusCode).toBe(200);
    await s.jobs.drain();
    expect(bucket.keys(`crm/default/${bob}/`)).toEqual([]);
    expect(bucket.keys(`crm/default/${activityId}/`)).toEqual([]);
    expect(bucket.keys(`crm/default/${ann}/`)).toEqual(others);
  });

  it('reports storage failures and saves nothing; objects uploaded for rows that cannot be written are deleted again', async () => {
    const before = await s.db.all('SELECT id FROM attachments ORDER BY id');
    const objects = bucket.objects.size;
    const send = () => james('POST', `/api/records/contact/${ann}/attachments`, { fileName: 'x.txt', contentType: 'text/plain', data: b64('x') });
    bucket.fail = () => s3Error(403, 'AccessDenied', 'Access Denied');
    try {
      const res = await send();
      expect(res.statusCode).toBe(502);
      expect(res.json().error).toEqual({ code: 'file_storage_error', message: 'Uploading the file to storage failed: Access Denied (AccessDenied, HTTP 403)' });
      bucket.fail = () => {
        throw new TypeError('fetch failed', { cause: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }) });
      };
      expect((await send()).json().error.message).toBe('Uploading the file to storage failed: cannot reach s3.storage.example (ECONNREFUSED)');
    } finally {
      bucket.fail = null;
    }
    expect(await s.db.all('SELECT id FROM attachments ORDER BY id')).toEqual(before);
    expect(bucket.objects.size).toBe(objects);

    const files = ['a', 'b'].map((n) => ({ fileName: `${n}.txt`, contentType: 'text/plain', data: Buffer.from(n) }));
    await expect(s.integrations.attachments.store(s.db, 'rec_missing', files, 'upload', null)).rejects.toThrow();
    expect(http.find('PUT', /\/crm\/default\/rec_missing\//)).toHaveLength(2);
    expect(bucket.keys('crm/default/rec_missing/')).toEqual([]);

    // Email files are uploaded before the activity is saved; when it can't be, they are deleted again.
    const rules = s.metadata.require('activity').validationRules ?? [];
    await s.metadata.updateObject('activity', { validationRules: [...rules, { name: 'no_blocked', condition: "subject == 'Blocked'", message: 'Blocked subject' }] });
    try {
      const puts = http.find('PUT', /\/crm\/default\/atv_/).length;
      const res = await james('POST', '/api/email/send', {
        recordId: ann,
        to: ['ann@storage.example'],
        subject: 'Blocked',
        body: 'x',
        files: [{ fileName: 'quote.pdf', contentType: 'application/pdf', data: b64('%PDF') }],
      });
      expect([res.statusCode, res.json().error.message]).toEqual([500, 'The email was sent, but it could not be logged: Blocked subject']);
      expect(http.find('PUT', /\/crm\/default\/atv_/)).toHaveLength(puts + 1);
      expect(bucket.objects.size).toBe(objects);
    } finally {
      await s.metadata.updateObject('activity', { validationRules: rules });
    }
  });

  it('sweeps objects no file uses once they are an hour old, and only those of the organization', async () => {
    const id = await upload(ann, 'kept.txt', 'kept');
    bucket.objects.get(`crm/default/${ann}/${id}`)!.lastModified = hoursAgo(5);
    // Just moved to the database by npm run files, which deletes the object once no sandbox copy can use it.
    const moving = await upload(ann, 'moving.txt', 'moving');
    await s.db.run(`UPDATE attachments SET storage = 'database', storage_key = NULL WHERE id = ?`, [moving]);
    await s.db.run('INSERT INTO attachment_contents (attachment_id, data) VALUES (?, ?)', [moving, Buffer.from('moving')]);
    bucket.objects.get(`crm/default/${ann}/${moving}`)!.lastModified = hoursAgo(5);
    bucket.put('crm/default/rec_gone/att_old1', 'orphan', hoursAgo(2));
    bucket.put('crm/default/rec_gone/att_old2', 'orphan', hoursAgo(30));
    bucket.put('crm/default/rec_gone/att_new', 'uploading', hoursAgo(0.5));
    bucket.put('crm/default0/rec_x/att_x', 'another organization', hoursAgo(48));
    bucket.put('crm/prod1/rec_x/att_x', 'another organization', hoursAgo(48));
    bucket.put('other/default/rec_x/att_x', 'another installation', hoursAgo(48));
    const start = http.requests.length;
    bucket.pageSize = 2;
    try {
      expect(await s.integrations.attachments.sweep()).toMatchObject({ deleted: 2 });
    } finally {
      bucket.pageSize = 1000;
    }
    expect(bucket.objects.has('crm/default/rec_gone/att_old1')).toBe(false);
    expect(bucket.objects.has('crm/default/rec_gone/att_old2')).toBe(false);
    for (const key of [
      `crm/default/${ann}/${id}`,
      `crm/default/${ann}/${moving}`,
      'crm/default/rec_gone/att_new',
      'crm/default0/rec_x/att_x',
      'crm/prod1/rec_x/att_x',
      'other/default/rec_x/att_x',
    ]) {
      expect(bucket.objects.has(key)).toBe(true);
    }
    const lists = http.requests.slice(start).filter((r) => r.method === 'GET' && r.url.pathname === '/tito-files');
    expect(lists.length).toBeGreaterThan(1);
    expect(lists.every((r) => r.url.searchParams.get('prefix') === 'crm/default/')).toBe(true);
    expect(lists[1]!.url.searchParams.get('continuation-token')).toBe('tok+/=2');
  });

  it('keeps the object of a file that moves to the database while the sweep checks it', async () => {
    const id = await upload(ann, 'racing.txt', 'racing');
    const key = `crm/default/${ann}/${id}`;
    bucket.objects.get(key)!.lastModified = hoursAgo(5);
    // npm run files -- migrate --to database moves the file right after the sweep's query (and puts it back in the
    // bucket if a sandbox copy started meanwhile).
    const all = s.db.all.bind(s.db);
    let moved = false;
    const spy = vi.spyOn(s.db, 'all').mockImplementation((async (sql: string, params?: SqlParam[]) => {
      const rows = await all(sql, params);
      if (!moved && sql.includes('FROM attachments')) {
        moved = true;
        await s.db.run(`UPDATE attachments SET storage = 'database', storage_key = NULL WHERE id = ?`, [id]);
        await s.db.run('INSERT INTO attachment_contents (attachment_id, data) VALUES (?, ?)', [id, Buffer.from('racing')]);
      }
      return rows;
    }) as Db['all']);
    try {
      await s.integrations.attachments.sweep();
    } finally {
      spy.mockRestore();
    }
    expect(moved).toBe(true);
    expect(bucket.objects.has(key)).toBe(true);
  });

  it('deletes the objects of deleted organizations', async () => {
    const config = loadConfig({ TITO_DATABASE_URL: 'sqlite::memory:', TITO_SEED_DEMO: 'false', TITO_ADMIN_PASSWORD: 'admin-password-1', ...S3_ENV });
    const platform = await Platform.open(config, { fetchImpl: http.fetch });
    try {
      const hank = { email: 'hank@globex.test', password: 'globex-pass-1', name: 'Hank' };
      const { tenant, services } = await platform.createOrganization({ slug: 'globex', name: 'Globex', admin: hank });
      const admin = await services.users.principalForUser((await services.users.listUsers(false))[0]!.id);
      const account = await services.records.create(admin, 'account', { name: 'Globex Corp' });
      const file = await services.integrations.attachments.upload(admin, 'account', account.id, { fileName: 'g.txt', data: b64('globex') });
      expect(bucket.objects.has(`crm/${tenant.id}/${account.id}/${file.id}`)).toBe(true);
      bucket.put(`crm/${tenant.id}0/rec_x/att_x`, 'another organization');
      await platform.deleteOrganization(tenant);
      await platform.idle();
      expect(bucket.keys(`crm/${tenant.id}/`)).toEqual([]);
      expect(bucket.objects.has(`crm/${tenant.id}0/rec_x/att_x`)).toBe(true);
    } finally {
      await platform.close();
    }
  });

  it('moves files between the database and the bucket (npm run files -- migrate)', async () => {
    const plain = await createTestServices({ env: INTEGRATION_ENV });
    try {
      const storage = resolveFileStorage({ ...S3_ENV, TITO_S3_PREFIX: 'cli' }) as S3StorageConfig;
      const james_ = await principal(plain, 'james');
      const rec = (await plain.records.create(james_, 'contact', { first_name: 'Cli', last_name: 'Files' })).id;
      const a = await databaseFile(plain.db, rec, 'alpha');
      const b = await databaseFile(plain.db, rec, 'beta');
      const lost = await databaseFile(plain.db, rec, 'gamma');
      await plain.db.run('DELETE FROM attachment_contents WHERE attachment_id = ?', [lost]);
      const log: string[] = [];
      const opts = { storage, tenantId: 'default', fetchImpl: http.fetch, batchSize: 2, log: (m: string) => log.push(m) };

      expect(await migrateFiles(plain.db, { ...opts, to: 's3' })).toEqual({ total: 3, moved: 2, missing: 1, corrupt: 0, stopped: false });
      expect(log).toContain('  3 of 3 file(s) processed');
      for (const [id, text] of [
        [a, 'alpha'],
        [b, 'beta'],
      ] as const) {
        expect(await storageOf(plain.db, id)).toEqual({ storage: 's3', storage_key: `cli/default/${rec}/${id}` });
        expect(await hasContents(plain.db, id)).toBe(false);
        expect(bucket.objects.get(`cli/default/${rec}/${id}`)?.data.toString()).toBe(text);
      }
      expect(await storageOf(plain.db, lost)).toEqual({ storage: 'database', storage_key: null });
      await expect(plain.integrations.attachments.read(james_, a)).rejects.toMatchObject({ status: 503 });
      const withS3 = new AttachmentService(plain.db, plain.records, 1024, { config: storage, tenantId: 'default', fetchImpl: http.fetch });
      expect((await withS3.read(james_, a)).data.toString()).toBe('alpha');
      expect(await migrateFiles(plain.db, { ...opts, to: 's3' })).toEqual({ total: 1, moved: 0, missing: 1, corrupt: 0, stopped: false });

      // Back: objects that do not match their checksum stay; objects of other organizations (production) are not deleted.
      bucket.objects.get(`cli/default/${rec}/${b}`)!.data = Buffer.from('tampered');
      bucket.put('cli/prod1/rec_p/att_p', 'from production');
      const copy = await s3File(plain.db, rec, 'cli/prod1/rec_p/att_p', 'from production');
      expect(await migrateFiles(plain.db, { ...opts, to: 'database' })).toEqual({ total: 3, moved: 2, missing: 0, corrupt: 1, stopped: false });
      expect((await plain.integrations.attachments.read(james_, a)).data.toString()).toBe('alpha');
      expect((await plain.integrations.attachments.read(james_, copy)).data.toString()).toBe('from production');
      expect(await storageOf(plain.db, a)).toEqual({ storage: 'database', storage_key: null });
      expect(await storageOf(plain.db, b)).toMatchObject({ storage: 's3' });
      expect(bucket.keys('cli/')).toEqual([`cli/default/${rec}/${b}`, 'cli/prod1/rec_p/att_p']);
    } finally {
      await plain.close();
    }
  });

  it('moves the files of sandboxes back first, as Full copy sandboxes use production’s objects', async () => {
    const config = loadConfig({ TITO_DATABASE_URL: 'sqlite::memory:', TITO_SEED_DEMO: 'false', TITO_ADMIN_PASSWORD: 'admin-password-1', ...S3_ENV });
    const platform = await Platform.open(config, { fetchImpl: http.fetch });
    try {
      const hank = { email: 'hank@initech.test', password: 'initech-pass-1', name: 'Hank' };
      const { tenant: initech, services } = await platform.createOrganization({ slug: 'initech', name: 'Initech', admin: hank });
      const admin = await services.users.principalForUser((await services.users.listUsers(false))[0]!.id);
      const account = await services.records.create(admin, 'account', { name: 'Initech' });
      const texts = new Map<string, string>();
      for (const text of ['one', 'two', 'three']) texts.set((await services.integrations.attachments.upload(admin, 'account', account.id, { fileName: `${text}.txt`, data: b64(text) })).id, text);
      // The order files are moved in.
      const ids = [...texts.keys()].sort();
      const key = (id: string) => `crm/${initech.id}/${account.id}/${id}`;
      const created = await platform.createSandbox(initech, { name: 'uat', type: 'full' }, admin.userId!);
      await platform.idle();
      const sandbox = await platform.servicesFor((await platform.tenantById(created.id))!);
      const sandboxAdmin = await sandbox.users.principalForUser(admin.userId!);
      expect(await storageOf(sandbox.db, ids[0]!)).toEqual({ storage: 's3', storage_key: key(ids[0]!) });

      const control = (await platform.servicesFor(platform.defaultTenant())).db;
      const setStatus = (status: string) => control.run('UPDATE platform_tenants SET status = ? WHERE id = ?', [status, created.id]);
      const log: string[] = [];
      const run = (more: Partial<MigrateOrganizationsOptions> = {}) =>
        migrateOrganizations(control, {
          to: 'database',
          storage: config.integrations.fileStorage as S3StorageConfig,
          org: 'initech',
          fetchImpl: http.fetch,
          log: (m) => log.push(m),
          open: async (org) => ({ db: (await platform.servicesFor((await platform.tenantById(org.id))!)).db, close: async () => {} }),
          ...more,
        });
      const why = "(sandboxes may use the organization's files in the bucket)";

      // Production waits while the sandbox is being copied, or when the sandbox's files could not be moved.
      await setStatus('refreshing');
      expect(await run()).toEqual({ moved: 0, complete: false });
      expect(log).toContain(`initech: skipped, as its sandbox initech--uat is being copied ${why}`);
      await setStatus('active');
      bucket.fail = () => s3Error(500, 'InternalError', 'We encountered an internal error. Please try again.');
      try {
        expect(await run()).toEqual({ moved: 0, complete: false });
      } finally {
        bucket.fail = null;
      }
      expect(log).toContain(`initech: skipped, as the files of its sandbox initech--uat could not be moved ${why}`);
      expect(bucket.keys(`crm/${initech.id}/`)).toEqual(ids.map(key));

      // A refresh starting while production's second file moves: the copy may use that object, so the file goes back to
      // it, and production stops. Its sweep keeps the objects.
      let reads = 0;
      const racing: typeof fetch = async (url, init) => {
        // The sandbox reads the object first, production second.
        if (init?.method === 'GET' && String(url).endsWith(`/${ids[1]}`) && ++reads === 2) await setStatus('refreshing');
        return http.fetch(url, init);
      };
      log.length = 0;
      expect(await run({ fetchImpl: racing })).toEqual({ moved: 4, complete: false });
      expect(log).toContain(`  file ${ids[1]} was left in the bucket, as a sandbox copied meanwhile may use it`);
      for (const id of ids) {
        expect(await storageOf(sandbox.db, id)).toEqual({ storage: 'database', storage_key: null });
        expect((await sandbox.integrations.attachments.read(sandboxAdmin, id)).data.toString()).toBe(texts.get(id));
      }
      expect(await storageOf(services.db, ids[0]!)).toEqual({ storage: 'database', storage_key: null });
      for (const id of ids.slice(1)) {
        expect(await storageOf(services.db, id)).toEqual({ storage: 's3', storage_key: key(id) });
        expect(await hasContents(services.db, id)).toBe(false);
      }
      expect(await services.integrations.attachments.sweep(Date.now() + 2 * 3_600_000)).toMatchObject({ deleted: 0 });
      expect(bucket.keys(`crm/${initech.id}/`)).toEqual([key(ids[1]!), key(ids[2]!)]);

      await setStatus('active');
      expect(await run()).toEqual({ moved: 2, complete: true });
      expect(bucket.keys(`crm/${initech.id}/`)).toEqual([]);
      for (const id of ids) expect((await services.integrations.attachments.read(admin, id)).data.toString()).toBe(texts.get(id));

      // Back to the bucket, where the sandbox gets objects of its own. Once refreshed, it uses production's again, so its
      // sweep deletes its own, although its files have their IDs.
      expect(await run({ to: 's3', org: undefined })).toEqual({ moved: 6, complete: true });
      const sandboxKeys = ids.map((id) => `crm/${created.id}/${account.id}/${id}`);
      expect(bucket.keys(`crm/${created.id}/`)).toEqual(sandboxKeys);
      await platform.refreshSandbox((await platform.tenantById(created.id))!);
      await platform.idle();
      const refreshed = await platform.servicesFor((await platform.tenantById(created.id))!);
      expect(await storageOf(refreshed.db, ids[0]!)).toEqual({ storage: 's3', storage_key: key(ids[0]!) });
      expect(await refreshed.integrations.attachments.sweep(Date.now() + 2 * 3_600_000)).toMatchObject({ deleted: 3 });
      expect(bucket.keys(`crm/${created.id}/`)).toEqual([]);
      expect(bucket.keys(`crm/${initech.id}/`)).toEqual(ids.map(key));
    } finally {
      await platform.close();
    }
  });
});

describe('S3 settings and requests', () => {
  const s3 = (env: Record<string, string>) => resolveFileStorage({ TITO_FILE_STORAGE: 's3', TITO_S3_BUCKET: 'files', ...env }) as S3StorageConfig;

  it('reads and validates the settings', () => {
    expect(resolveFileStorage({})).toEqual({ backend: 'database' });
    const settings = { TITO_S3_ENDPOINT: 'http://minio.local:9000/', AWS_REGION: 'eu-north-1', TITO_S3_PREFIX: '/a/b/', TITO_S3_ACCESS_KEY_ID: 'id', TITO_S3_SECRET_ACCESS_KEY: 'secret' };
    expect(s3(settings)).toEqual({
      backend: 's3',
      bucket: 'files',
      region: 'eu-north-1',
      endpoint: 'http://minio.local:9000',
      forcePathStyle: true,
      prefix: 'a/b/',
      credentials: { accessKeyId: 'id', secretAccessKey: 'secret' },
    });
    expect(s3({ TITO_S3_ACCESS_KEY_ID: 'id', TITO_S3_SECRET_ACCESS_KEY: 'secret', TITO_S3_SESSION_TOKEN: 'token' }).credentials).toEqual({
      accessKeyId: 'id',
      secretAccessKey: 'secret',
      sessionToken: 'token',
    });
    const invalid: [Record<string, string>, RegExp][] = [
      [{ TITO_FILE_STORAGE: 'ftp' }, /TITO_FILE_STORAGE/],
      [{ TITO_S3_BUCKET: '' }, /TITO_S3_BUCKET/],
      [{ TITO_S3_BUCKET: 'Bad_Bucket' }, /TITO_S3_BUCKET/],
      [{ TITO_S3_ENDPOINT: 'minio.local:9000' }, /TITO_S3_ENDPOINT/],
      [{ TITO_S3_FORCE_PATH_STYLE: 'yes' }, /TITO_S3_FORCE_PATH_STYLE/],
      [{ TITO_S3_PREFIX: 'a/../b' }, /TITO_S3_PREFIX/],
      [{ TITO_S3_ACCESS_KEY_ID: 'id' }, /TITO_S3_SECRET_ACCESS_KEY/],
      [{ TITO_S3_SESSION_TOKEN: 'token' }, /TITO_S3_SESSION_TOKEN/],
    ];
    for (const [env, error] of invalid) expect(() => s3(env)).toThrow(error);
  });

  it('addresses buckets in the host name, or in the path for S3-compatible servers and bucket names with dots', () => {
    expect(bucketUrl(s3({ TITO_S3_REGION: 'eu-central-1' })).url).toBe('https://files.s3.eu-central-1.amazonaws.com');
    expect(bucketUrl(s3({ TITO_S3_BUCKET: 'files.example.com' })).url).toBe('https://s3.us-east-1.amazonaws.com/files.example.com');
    expect(bucketUrl(s3({ TITO_S3_ENDPOINT: 'http://localhost:9000' })).url).toBe('http://localhost:9000/files');
    expect(bucketUrl(s3({ TITO_S3_ENDPOINT: 'https://account.r2.cloudflarestorage.com', TITO_S3_FORCE_PATH_STYLE: 'false' })).url).toBe(
      'https://files.account.r2.cloudflarestorage.com',
    );
  });

  // The examples of "Signature Calculations for the Authorization Header: Transferring Payload in a Single Chunk" (AWS S3 API reference).
  const examples: { name: string; method: string; path: string; headers: Record<string, string>; payload: string; signedHeaders: string; signature: string }[] = [
    {
      name: 'GET Object',
      method: 'GET',
      path: '/test.txt',
      headers: { Range: 'bytes=0-9' },
      payload: '',
      signedHeaders: 'host;range;x-amz-content-sha256;x-amz-date',
      signature: 'f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
    },
    {
      name: 'PUT Object',
      method: 'PUT',
      path: `/${uriEncode('test$file.text', true)}`,
      headers: { Date: 'Fri, 24 May 2013 00:00:00 GMT', 'x-amz-storage-class': 'REDUCED_REDUNDANCY' },
      payload: 'Welcome to Amazon S3.',
      signedHeaders: 'date;host;x-amz-content-sha256;x-amz-date;x-amz-storage-class',
      signature: '98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd',
    },
    {
      name: 'List Objects',
      method: 'GET',
      path: '/?max-keys=2&prefix=J',
      headers: {},
      payload: '',
      signedHeaders: 'host;x-amz-content-sha256;x-amz-date',
      signature: '34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7',
    },
  ];
  it.each(examples)('signs the AWS $name example', ({ method, path, headers, payload, signedHeaders, signature }) => {
    const credentials = { accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' };
    const url = new URL(`https://examplebucket.s3.amazonaws.com${path}`);
    const payloadHash = createHash('sha256').update(payload).digest('hex');
    const signed = signS3Request({ method, url, headers, payloadHash }, credentials, 'us-east-1', new Date('2013-05-24T00:00:00Z'));
    expect(signed.authorization).toBe(
      `AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    );
    expect(signed).toMatchObject({ 'x-amz-date': '20130524T000000Z', 'x-amz-content-sha256': payloadHash });
  });

  it('signs the session token of temporary credentials', () => {
    const credentials = { accessKeyId: 'id', secretAccessKey: 'secret', sessionToken: 'token' };
    const signed = signS3Request({ method: 'GET', url: new URL('https://files.s3.amazonaws.com/a'), payloadHash: EMPTY_SHA256 }, credentials, 'us-east-1');
    expect(signed['x-amz-security-token']).toBe('token');
    expect(signed.authorization).toContain('SignedHeaders=host;x-amz-content-sha256;x-amz-date;x-amz-security-token,');
  });

  it('parses object listings', () => {
    const page = parseListObjects(
      '<ListBucketResult><IsTruncated>true</IsTruncated><Contents><Key>a &amp; b&#x2F;&lt;c&gt;&#233;</Key><LastModified>2024-01-02T03:04:05.000Z</LastModified>' +
        '<Size>3</Size></Contents><NextContinuationToken>1/a+b=</NextContinuationToken></ListBucketResult>',
    );
    expect(page).toEqual({ objects: [{ key: 'a & b/<c>é', lastModified: new Date('2024-01-02T03:04:05.000Z'), size: 3 }], nextToken: '1/a+b=' });
  });
});

// Against a real S3-compatible server, e.g. MinIO (minio/minio is no longer published on Docker Hub; chainguard/minio is built from its source):
//   docker run -d --name tito-minio -p 127.0.0.1:9000:9000 --tmpfs /data:uid=65532,gid=65532 -e MINIO_ROOT_USER=tito -e MINIO_ROOT_PASSWORD=tito-secret-key \
//     chainguard/minio server /data
//   TITO_TEST_S3_ENDPOINT=http://127.0.0.1:9000 TITO_TEST_S3_ACCESS_KEY_ID=tito TITO_TEST_S3_SECRET_ACCESS_KEY=tito-secret-key npx vitest run test/integrations-storage.test.ts
describe.skipIf(!process.env.TITO_TEST_S3_ENDPOINT)('S3 file storage on a real server (TITO_TEST_S3_ENDPOINT)', () => {
  const env = {
    TITO_FILE_STORAGE: 's3',
    TITO_S3_ENDPOINT: process.env.TITO_TEST_S3_ENDPOINT ?? '',
    TITO_S3_BUCKET: process.env.TITO_TEST_S3_BUCKET ?? 'tito-test',
    TITO_S3_REGION: process.env.TITO_TEST_S3_REGION ?? 'us-east-1',
    TITO_S3_ACCESS_KEY_ID: process.env.TITO_TEST_S3_ACCESS_KEY_ID ?? '',
    TITO_S3_SECRET_ACCESS_KEY: process.env.TITO_TEST_S3_SECRET_ACCESS_KEY ?? '',
    TITO_S3_PREFIX: `test-${randomUUID()}`,
  };
  let config: S3StorageConfig;
  let client: S3Client;
  const all = async (prefix: string) => {
    const keys: string[] = [];
    for await (const page of client.listAll(prefix)) keys.push(...page.map((o) => o.key));
    return keys.sort();
  };

  beforeAll(async () => {
    config = resolveFileStorage(env) as S3StorageConfig;
    client = new S3Client(config);
    const url = new URL(bucketUrl(config).url);
    const headers = signS3Request({ method: 'PUT', url, payloadHash: EMPTY_SHA256 }, config.credentials!, config.region);
    const res = await fetch(url, { method: 'PUT', headers });
    if (res.status !== 200 && res.status !== 409) throw new Error(`Creating the bucket failed: HTTP ${res.status} ${await res.text()}`);
  });
  afterAll(async () => {
    if (client) await client.deleteObjects(await all(config.prefix));
  });

  it('puts, gets, lists and deletes objects', async () => {
    const keys = ['plain.txt', 'with space & ünïcode+plus=equals?.txt', 'dir/nested/~tilde*(star)!$@,;:.bin', `${'x'.repeat(200)}`].map((k) => `${config.prefix}${k}`);
    for (const key of keys) await client.putObject(key, Buffer.from(key), 'text/plain');
    for (const key of keys) expect((await client.getObject(key))?.toString()).toBe(key);
    expect(await all(config.prefix)).toEqual([...keys].sort());
    for await (const page of client.listAll(config.prefix)) {
      for (const o of page) expect(Math.abs(Date.now() - o.lastModified.getTime())).toBeLessThan(10 * 60_000);
    }
    const big = randomBytes(3 * 1024 * 1024);
    await client.putObject(`${config.prefix}big.bin`, big, 'application/octet-stream');
    expect((await client.getObject(`${config.prefix}big.bin`))?.equals(big)).toBe(true);

    await client.deleteObjects([...keys, `${config.prefix}big.bin`]);
    expect(await all(config.prefix)).toEqual([]);
    expect(await client.getObject(keys[0]!)).toBeNull();
    await client.deleteObject(keys[0]!);

    const wrong = new S3Client({ ...config, credentials: { accessKeyId: config.credentials!.accessKeyId, secretAccessKey: 'wrong-secret' } });
    await expect(wrong.putObject(keys[0]!, Buffer.from('x'), 'text/plain')).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('SignatureDoesNotMatch'),
    });
    const missing = new S3Client({ ...config, bucket: `missing-${randomUUID()}` });
    await expect(missing.getObject(keys[0]!)).rejects.toMatchObject({ status: 502, message: expect.stringContaining('NoSuchBucket') });
  });

  it('stores, serves, sweeps and deletes files through the API', async () => {
    const s = await createTestServices({ env: { ...INTEGRATION_ENV, ...env } });
    const app = await buildApp(s);
    try {
      const james = await signIn(app, 'james');
      const rec = (await s.records.create(await principal(s, 'james'), 'contact', { first_name: 'Min', last_name: 'Io' })).id;
      const data = randomBytes(600 * 1024);
      const res = await james('POST', `/api/records/contact/${rec}/attachments`, { fileName: 'random.bin', contentType: 'application/octet-stream', data: b64(data) });
      expect(res.statusCode).toBe(201);
      const id: string = res.json().id;
      expect(await all(`${config.prefix}default/`)).toEqual([`${config.prefix}default/${rec}/${id}`]);
      expect((await james('GET', `/api/attachments/${id}`)).rawPayload.equals(data)).toBe(true);

      await client.putObject(`${config.prefix}default/rec_gone/att_gone`, Buffer.from('orphan'), 'text/plain');
      expect(await s.integrations.attachments.sweep()).toMatchObject({ deleted: 0 });
      expect(await s.integrations.attachments.sweep(Date.now() + 2 * 3_600_000)).toMatchObject({ checked: 2, deleted: 1 });
      expect(await all(`${config.prefix}default/`)).toEqual([`${config.prefix}default/${rec}/${id}`]);

      expect((await james('DELETE', `/api/records/contact/${rec}`)).statusCode).toBe(200);
      await s.jobs.drain();
      expect(await all(`${config.prefix}default/`)).toEqual([]);
    } finally {
      await app.close();
      await s.close();
    }
  });
});
