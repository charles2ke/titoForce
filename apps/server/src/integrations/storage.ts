import { createHash, createHmac } from 'node:crypto';
import { type AwsCredentials, defaultCredentials } from '../ai/providers/bedrock-auth.ts';
import type { FileStorageConfig } from '../config.ts';
import { AppError } from '../util.ts';

/** Settings of S3 file storage (Amazon S3 or an S3-compatible service); see `resolveFileStorage`. */
export type S3StorageConfig = Extract<FileStorageConfig, { backend: 's3' }>;

export interface S3Object {
  key: string;
  /** Invalid (NaN) when the server did not send a parsable date. */
  lastModified: Date;
  size: number;
}

export interface S3ListPage {
  objects: S3Object[];
  /** Continuation token of the next page; null after the last one. */
  nextToken: string | null;
}

/** SHA-256 of an empty payload (requests without a body). */
const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
/** Uploads and downloads (files up to the attachment size limit). */
const TRANSFER_TIMEOUT_MS = 60_000;
const REQUEST_TIMEOUT_MS = 30_000;
const DELETE_CONCURRENCY = 8;

const sha256Hex = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string): Buffer => createHmac('sha256', key).update(data).digest();
const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** Percent-encodes as Signature Version 4 requires: everything except A-Z a-z 0-9 - . _ ~ (and "/" when `path` is set). */
export function uriEncode(value: string, path = false): string {
  const encoded = encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return path ? encoded.replaceAll('%2F', '/') : encoded;
}

function canonicalQuery(url: URL): string {
  const pairs: [string, string][] = [];
  for (const part of url.search.slice(1).split('&')) {
    if (!part) continue;
    const eq = part.indexOf('=');
    const name = decodeURIComponent(eq < 0 ? part : part.slice(0, eq));
    const value = eq < 0 ? '' : decodeURIComponent(part.slice(eq + 1));
    pairs.push([uriEncode(name), uriEncode(value)]);
  }
  pairs.sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0));
  return pairs.map(([name, value]) => `${name}=${value}`).join('&');
}

/**
 * Signs an S3 request with AWS Signature Version 4 in the Authorization header. The path of `url` must already be
 * encoded with `uriEncode(key, true)` (S3 encodes it once). Returns the headers to send: the given ones, x-amz-date,
 * x-amz-content-sha256, x-amz-security-token for temporary credentials, and authorization; fetch adds host, which is
 * signed too.
 */
export function signS3Request(
  req: { method: string; url: URL; headers?: Record<string, string>; payloadHash: string },
  credentials: AwsCredentials,
  region: string,
  date = new Date(),
): Record<string, string> {
  const amzDate = date.toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '');
  const day = amzDate.slice(0, 8);
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(req.headers ?? {})) headers[name.toLowerCase()] = value;
  delete headers.host;
  headers['x-amz-content-sha256'] = req.payloadHash;
  headers['x-amz-date'] = amzDate;
  if (credentials.sessionToken) headers['x-amz-security-token'] = credentials.sessionToken;
  const signed: Record<string, string> = { ...headers, host: req.url.host };
  const names = Object.keys(signed).sort();
  const canonicalHeaders = names.map((name) => `${name}:${signed[name]!.trim().replace(/\s+/g, ' ')}\n`).join('');
  const signedHeaders = names.join(';');
  const canonicalRequest = [req.method, req.url.pathname, canonicalQuery(req.url), canonicalHeaders, signedHeaders, req.payloadHash].join('\n');
  const scope = `${day}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${credentials.secretAccessKey}`, day), region), 's3'), 'aws4_request');
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${credentials.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return headers;
}

const XML_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (entity, name: string) => {
    if (!name.startsWith('#')) return XML_ENTITIES[name]!;
    const code = name[1] === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

const xmlValue = (xml: string, tag: string): string | null => {
  const m = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml);
  return m ? decodeXml(m[1]!) : null;
};

/** Parses a ListObjectsV2 response. */
export function parseListObjects(xml: string): S3ListPage {
  const objects: S3Object[] = [];
  for (const [, block] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const key = xmlValue(block!, 'Key');
    if (key === null) continue;
    objects.push({ key, lastModified: new Date(xmlValue(block!, 'LastModified') ?? Number.NaN), size: Number(xmlValue(block!, 'Size') ?? 0) });
  }
  const truncated = /<IsTruncated>\s*true\s*<\/IsTruncated>/i.test(xml);
  return { objects, nextToken: truncated ? xmlValue(xml, 'NextContinuationToken') || null : null };
}

const storageError = (message: string) => new AppError(502, 'file_storage_error', message);

/** URL of the bucket without a trailing slash: in the path (endpoint/bucket) or in the host name (bucket.endpoint). */
export function bucketUrl(config: S3StorageConfig): { url: string; pathStyle: boolean } {
  const endpoint = new URL(config.endpoint ?? `https://s3.${config.region}.amazonaws.com${config.region.startsWith('cn-') ? '.cn' : ''}`);
  // Certificates of virtual-hosted buckets (*.s3.amazonaws.com and the like) do not cover bucket names with dots.
  const pathStyle = config.forcePathStyle || (config.bucket.includes('.') && endpoint.protocol === 'https:');
  const path = endpoint.pathname.replace(/\/+$/, '');
  return { url: pathStyle ? `${endpoint.origin}${path}/${config.bucket}` : `${endpoint.protocol}//${config.bucket}.${endpoint.host}${path}`, pathStyle };
}

interface Reply {
  status: number;
  headers: Headers;
  body: Buffer;
}

/**
 * The S3 API calls file storage needs, signed with AWS Signature Version 4 and sent with `fetch`: works with Amazon S3
 * and S3-compatible services (MinIO, Cloudflare R2, Backblaze B2, Wasabi, Ceph, …). Failures throw an AppError
 * (502 file_storage_error) whose message never contains credentials or signatures.
 */
export class S3Client {
  readonly config: S3StorageConfig;
  private fetchImpl: typeof fetch;
  private bucket: { url: string; pathStyle: boolean };

  constructor(config: S3StorageConfig, fetchImpl: typeof fetch = fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
    this.bucket = bucketUrl(config);
  }

  async putObject(key: string, data: Uint8Array, contentType: string): Promise<void> {
    const action = 'Uploading the file to storage';
    const res = await this.send(action, 'PUT', key, [], { body: data, contentType, timeoutMs: TRANSFER_TIMEOUT_MS });
    if (res.status < 200 || res.status >= 300) throw this.failure(action, res);
  }

  /** The object's contents, or null when there is no such object. */
  async getObject(key: string): Promise<Buffer | null> {
    const action = 'Reading the file from storage';
    const res = await this.send(action, 'GET', key, [], { timeoutMs: TRANSFER_TIMEOUT_MS });
    if (res.status === 200) return res.body;
    if (res.status === 404 && xmlValue(res.body.toString('utf8'), 'Code') !== 'NoSuchBucket') return null;
    throw this.failure(action, res);
  }

  /** Deletes an object; deleting one that does not exist is not an error. */
  async deleteObject(key: string): Promise<void> {
    const action = 'Deleting a file from storage';
    const res = await this.send(action, 'DELETE', key, []);
    if (res.status >= 300 && res.status !== 404) throw this.failure(action, res);
  }

  /** Deletes objects a few at a time; once one fails, no further ones are started and the first error is thrown. */
  async deleteObjects(keys: string[]): Promise<void> {
    let next = 0;
    let failed = false;
    let error: unknown;
    const worker = async () => {
      while (!failed && next < keys.length) {
        const key = keys[next++]!;
        try {
          await this.deleteObject(key);
        } catch (err) {
          if (!failed) error = err;
          failed = true;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(DELETE_CONCURRENCY, keys.length) }, worker));
    if (failed) throw error;
  }

  /** One page (up to 1,000 objects) of the objects whose keys start with `prefix` (ListObjectsV2). */
  async listObjects(prefix: string, continuationToken?: string | null): Promise<S3ListPage> {
    const action = 'Listing files in storage';
    const query: [string, string][] = [
      ['list-type', '2'],
      ['prefix', prefix],
    ];
    if (continuationToken) query.push(['continuation-token', continuationToken]);
    const res = await this.send(action, 'GET', null, query);
    if (res.status !== 200) throw this.failure(action, res);
    return parseListObjects(res.body.toString('utf8'));
  }

  /** Every object whose key starts with `prefix`, a page at a time. */
  async *listAll(prefix: string): AsyncGenerator<S3Object[]> {
    let token: string | null = null;
    do {
      const page: S3ListPage = await this.listObjects(prefix, token);
      yield page.objects;
      token = page.nextToken === token ? null : page.nextToken;
    } while (token);
  }

  private url(key: string | null, query: [string, string][]): URL {
    let path = this.bucket.pathStyle ? '' : '/';
    if (key !== null) {
      // URLs drop "." and ".." segments, so such keys would address another object.
      if (!key || key.length > 1024 || key.split('/').some((s) => s === '.' || s === '..')) throw new Error(`Invalid object key: ${key}`);
      path = `/${uriEncode(key, true)}`;
    }
    const search = query.map(([name, value]) => `${uriEncode(name)}=${uriEncode(value)}`).join('&');
    return new URL(`${this.bucket.url}${path}${search ? `?${search}` : ''}`);
  }

  private async credentials(): Promise<AwsCredentials> {
    if (this.config.credentials) return this.config.credentials;
    try {
      return await defaultCredentials();
    } catch (err) {
      const hint = 'set TITO_S3_ACCESS_KEY_ID and TITO_S3_SECRET_ACCESS_KEY, or configure the AWS default credential chain';
      throw storageError(`No AWS credentials for file storage (${hint}): ${errorText(err)}`);
    }
  }

  private async send(
    action: string,
    method: string,
    key: string | null,
    query: [string, string][],
    opts: { body?: Uint8Array; contentType?: string; timeoutMs?: number } = {},
  ): Promise<Reply> {
    const url = this.url(key, query);
    const credentials = await this.credentials();
    const payloadHash = opts.body ? sha256Hex(opts.body) : EMPTY_SHA256;
    const signed: Record<string, string> = opts.contentType ? { 'content-type': opts.contentType } : {};
    const headers = signS3Request({ method, url, headers: signed, payloadHash }, credentials, this.config.region);
    const timeoutMs = opts.timeoutMs ?? REQUEST_TIMEOUT_MS;
    try {
      // Redirects are not followed: the signature covers the host, and file contents must not go elsewhere.
      const res = await this.fetchImpl(url, { method, headers, body: opts.body, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
      return { status: res.status, headers: res.headers, body: Buffer.from(await res.arrayBuffer()) };
    } catch (err) {
      const cause = (err as { cause?: { code?: string; message?: string } } | null)?.cause;
      const reason =
        err instanceof Error && err.name === 'TimeoutError'
          ? `no answer from ${url.host} within ${timeoutMs / 1000} seconds`
          : `cannot reach ${url.host} (${cause?.code ?? cause?.message ?? errorText(err)})`;
      throw storageError(`${action} failed: ${reason}`);
    }
  }

  private failure(action: string, res: Reply): AppError {
    const xml = res.body.subarray(0, 64 * 1024).toString('utf8');
    const code = xmlValue(xml, 'Code')?.trim().slice(0, 100);
    const message = xmlValue(xml, 'Message')?.trim().slice(0, 300);
    let detail = code ? `${message || code} (${code}, HTTP ${res.status})` : `HTTP ${res.status}`;
    const bucketRegion = res.headers.get('x-amz-bucket-region');
    if (bucketRegion && bucketRegion !== this.config.region && /^[a-z0-9-]{1,32}$/.test(bucketRegion)) {
      detail += `; the bucket is in ${bucketRegion}: set TITO_S3_REGION=${bucketRegion}`;
    }
    return storageError(`${action} failed: ${detail}`);
  }
}
