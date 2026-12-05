import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export interface AiConfig {
  /** `ergo` is AWS Ergo on Amazon Bedrock, called through Bedrock's OpenAI-compatible API. */
  provider: 'openai' | 'anthropic' | 'ergo' | 'offline';
  apiKey: string | null;
  baseUrl: string;
  model: string | null;
  /** Output token limit of each model call, reasoning included; null leaves the provider's default. */
  maxTokens: number | null;
  /** Reasoning effort sent to OpenAI-compatible APIs, such as low, medium or high; null leaves the model's default. */
  reasoningEffort: string | null;
  /** Set by TITO_AI_AUTH=aws-iam: calls carry short-term Amazon Bedrock tokens signed with AWS credentials in this Region. */
  awsIam?: { region: string };
}

export type TelephonyProviderName = 'twilio' | 'telnyx';

/** Where file contents are kept: in the database, or in an S3 bucket (AWS or S3-compatible storage). */
export type FileStorageConfig =
  | { backend: 'database' }
  | {
      backend: 's3';
      bucket: string;
      region: string;
      /** Endpoint of S3-compatible storage (MinIO, Cloudflare R2, …); null: Amazon S3 in the region. */
      endpoint: string | null;
      /** Address the bucket in the path (endpoint/bucket/key) instead of the host name (bucket.endpoint/key). */
      forcePathStyle: boolean;
      /** Prepended to every object key ("" or ending in "/"). */
      prefix: string;
      /** Static access keys; null uses the AWS SDK's default credential chain (environment, profile, instance role, …). */
      credentials: { accessKeyId: string; secretAccessKey: string; sessionToken?: string } | null;
    };

export interface IntegrationsConfig {
  /** External base URL of the organization (telephony webhooks, calendar feed links, tracked email links); see tenancy/urls.ts. */
  publicUrl: string;
  /** External base URL of the server itself: Google and Microsoft redirect to one address for every organization. */
  serverUrl: string;
  /** Key for encrypting stored mailbox and calendar credentials. */
  secretKey: string | null;
  /** Without a secret key, credentials are refused (production) or encrypted with a generated key kept in the database (development). */
  requireSecretKey: boolean;
  /** Organization SMTP relay for users without a connected mailbox, e.g. smtps://user:pass@smtp.example.com:465. */
  smtpUrl: string | null;
  /** From address used with the organization SMTP relay. */
  emailFrom: string | null;
  google: { clientId: string; clientSecret: string } | null;
  microsoft: { clientId: string; clientSecret: string; tenant: string } | null;
  twilio: { accountSid: string; authToken: string; number: string } | null;
  /** Telnyx: an API key, the account's id and public key (webhook signatures), a number and the TeXML application that places calls. */
  telnyx: { apiKey: string; publicKey: string; number: string; accountSid: string; applicationId: string } | null;
  /** The provider of click-to-call and text messages (TITO_TELEPHONY_PROVIDER picks one when both are configured). */
  telephonyProvider: TelephonyProviderName | null;
  /** Text messages through the telephony provider (TITO_SMS=false turns them off). */
  sms: boolean;
  /** Country calling code assumed for phone numbers written without one, e.g. "1" or "44" (calling). */
  defaultCallingCode: string | null;
  /** Minutes between background mailbox and calendar syncs (0 disables the scheduler). */
  syncIntervalMinutes: number;
  attachmentMaxBytes: number;
  fileStorage: FileStorageConfig;
  /** Let users connect mail servers and calendar URLs on private networks (local testing only). */
  allowPrivateNetwork: boolean;
}

export interface Config {
  port: number;
  host: string;
  /** Database of the default organization; it also lists the other organizations, whose databases sit next to it. */
  databaseUrl: string;
  /** Name given to the default organization when the control plane is first created. */
  defaultOrgName: string;
  /** Route requests by subdomain (`acme.<baseDomain>` → organization "acme"); null disables host routing. */
  baseDomain: string | null;
  /** Lets anyone create a new organization from the sign-in page. */
  allowSignup: boolean;
  /** Connection pool size for each additional organization database on PostgreSQL. */
  tenantPoolSize: number;
  /** Extra origins (e.g. the mobile app's) allowed to call the API with bearer tokens. */
  corsOrigins: string[];
  seedDemo: boolean;
  adminEmail: string | null;
  adminPassword: string | null;
  webDist: string;
  secureCookies: boolean;
  /** Trust X-Forwarded-* headers (client IPs for rate limiting) when running behind a reverse proxy. */
  trustProxy: boolean;
  logLevel: string;
  /** External base URL of the organization, for single sign-on redirect URLs; the request's address when unset. */
  publicUrl: string | null;
  /** Encrypts MFA secrets and SSO client secrets stored in the database when set. */
  secretKey: string | null;
  ai: AiConfig;
  integrations: IntegrationsConfig;
}

/** Loads the repository-root .env file, if any. Variables already set in the environment win. */
export function loadDotEnv(file = resolve(import.meta.dirname, '../../../.env')): void {
  if (existsSync(file)) process.loadEnvFile(file);
}

const DEFAULT_MODELS = { openai: 'gpt-4.1-mini', anthropic: 'claude-sonnet-4-5', ergo: 'global.amazon.ergo-1.0' } as const;
// Ergo always reasons, and reasoning counts toward the output limit, so AWS advises at least 8,192 tokens. Each
// request also reserves its whole limit against the account's quota, which the model's 128,000 default would drain.
const ERGO_MAX_TOKENS = 16_384;

const offline = (): AiConfig => ({ provider: 'offline', apiKey: null, baseUrl: '', model: null, maxTokens: null, reasoningEffort: null });

function awsRegion(env: NodeJS.ProcessEnv): string {
  const region = env.AWS_REGION?.trim() || env.AWS_DEFAULT_REGION?.trim() || 'us-west-2';
  // The API key is sent to a host named after the Region, so the Region must not be able to change it.
  if (!/^[a-z]{2,}(-[a-z]+)+-\d{1,2}$/.test(region)) throw new Error(`AWS_REGION is not an AWS Region name: ${region}`);
  return region;
}

/**
 * An Amazon Bedrock API (`/openai/v1` for Chat Completions, `/anthropic/v1` for Anthropic Messages), in the AWS Region
 * or at the endpoint the AWS SDKs would use.
 */
function bedrockBaseUrl(env: NodeJS.ProcessEnv, api: '/openai/v1' | '/anthropic/v1' = '/openai/v1'): string {
  const endpoint = env.AWS_ENDPOINT_URL_BEDROCK_RUNTIME?.trim();
  if (endpoint) {
    let url: URL;
    try {
      url = new URL(endpoint);
    } catch {
      throw new Error(`AWS_ENDPOINT_URL_BEDROCK_RUNTIME is not a valid URL: ${endpoint}`);
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('AWS_ENDPOINT_URL_BEDROCK_RUNTIME must be an http(s) URL');
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}${api}`;
  }
  return `https://bedrock-runtime.${awsRegion(env)}.amazonaws.com${api}`;
}

export function resolveAiConfig(env: NodeJS.ProcessEnv): AiConfig {
  const requested = (env.TITO_AI_PROVIDER ?? '').toLowerCase();
  const maxTokens = Number(env.TITO_AI_MAX_TOKENS);
  const tuning = {
    maxTokens: Number.isInteger(maxTokens) && maxTokens > 0 ? maxTokens : null,
    reasoningEffort: env.TITO_AI_REASONING_EFFORT?.trim().toLowerCase() || null,
  };
  const pick = (provider: 'openai' | 'anthropic'): AiConfig => {
    const apiKey = provider === 'openai' ? env.OPENAI_API_KEY : env.ANTHROPIC_API_KEY;
    const baseUrl =
      provider === 'openai'
        ? (env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1')
        : (env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com/v1');
    return { provider, apiKey: apiKey || null, baseUrl: baseUrl.replace(/\/+$/, ''), model: env.TITO_AI_MODEL || DEFAULT_MODELS[provider], ...tuning };
  };
  const auth = (env.TITO_AI_AUTH ?? '').trim().toLowerCase();
  if (auth && auth !== 'key' && auth !== 'aws-iam') throw new Error(`TITO_AI_AUTH must be key or aws-iam: ${env.TITO_AI_AUTH}`);
  if (requested === 'offline') return offline();
  if (auth === 'aws-iam') {
    // AWS credentials are only used for an explicitly chosen provider, which then defaults to Amazon Bedrock, so
    // tokens signed with them never go to a non-AWS default endpoint.
    if (requested !== 'ergo' && requested !== 'openai' && requested !== 'anthropic') {
      throw new Error('TITO_AI_AUTH=aws-iam needs TITO_AI_PROVIDER=ergo, anthropic or openai');
    }
    const awsIam = { region: awsRegion(env) };
    if (requested === 'ergo') {
      return {
        provider: 'ergo',
        apiKey: null,
        baseUrl: env.OPENAI_BASE_URL?.trim().replace(/\/+$/, '') || bedrockBaseUrl(env),
        model: env.TITO_AI_MODEL || DEFAULT_MODELS.ergo,
        maxTokens: tuning.maxTokens ?? ERGO_MAX_TOKENS,
        reasoningEffort: tuning.reasoningEffort,
        awsIam,
      };
    }
    const explicit = (requested === 'openai' ? env.OPENAI_BASE_URL : env.ANTHROPIC_BASE_URL)?.trim();
    const baseUrl = explicit ? explicit.replace(/\/+$/, '') : bedrockBaseUrl(env, requested === 'openai' ? '/openai/v1' : '/anthropic/v1');
    return { provider: requested, apiKey: null, baseUrl, model: env.TITO_AI_MODEL || DEFAULT_MODELS[requested], ...tuning, awsIam };
  }
  // Ergo is never auto-detected: other Bedrock tools read the same key variable, so a key alone doesn't ask for Ergo.
  if (requested === 'ergo') {
    if (!env.AWS_BEARER_TOKEN_BEDROCK) return offline();
    return {
      provider: 'ergo',
      apiKey: env.AWS_BEARER_TOKEN_BEDROCK,
      baseUrl: bedrockBaseUrl(env),
      model: env.TITO_AI_MODEL || DEFAULT_MODELS.ergo,
      maxTokens: tuning.maxTokens ?? ERGO_MAX_TOKENS,
      reasoningEffort: tuning.reasoningEffort,
    };
  }
  if (requested === 'openai' || requested === 'anthropic') {
    const cfg = pick(requested);
    // OpenAI-compatible local servers (e.g. Ollama) may not need a key when a custom base URL is set.
    if (cfg.apiKey || (requested === 'openai' && env.OPENAI_BASE_URL)) return cfg;
    return offline();
  }
  if (env.OPENAI_API_KEY) return pick('openai');
  if (env.ANTHROPIC_API_KEY) return pick('anthropic');
  return offline();
}

function publicUrl(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error(`TITO_PUBLIC_URL is not a valid URL: ${raw}`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('TITO_PUBLIC_URL must be an http(s) URL');
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

const positive = (value: string | undefined, fallback: number): number => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) && n >= 0 ? n : fallback;
};

function telnyxConfig(env: NodeJS.ProcessEnv): IntegrationsConfig['telnyx'] {
  const apiKey = env.TITO_TELNYX_API_KEY?.trim();
  const publicKey = env.TITO_TELNYX_PUBLIC_KEY?.trim();
  const number = env.TITO_TELNYX_NUMBER?.trim();
  const accountSid = env.TITO_TELNYX_ACCOUNT_SID?.trim();
  const applicationId = env.TITO_TELNYX_APP_ID?.trim();
  if (!apiKey && !publicKey && !number && !accountSid && !applicationId) return null;
  if (!apiKey || !publicKey || !number || !accountSid || !applicationId) {
    throw new Error('Telnyx needs TITO_TELNYX_API_KEY, TITO_TELNYX_PUBLIC_KEY, TITO_TELNYX_NUMBER, TITO_TELNYX_ACCOUNT_SID and TITO_TELNYX_APP_ID');
  }
  // Webhooks are signed with Ed25519; the account's public key is 32 bytes, base64-encoded.
  if (Buffer.from(publicKey, 'base64').length !== 32) throw new Error('TITO_TELNYX_PUBLIC_KEY is not a base64 Ed25519 public key');
  // Both ids are part of API paths.
  if (!/^[A-Za-z0-9-]{1,64}$/.test(accountSid)) throw new Error(`TITO_TELNYX_ACCOUNT_SID is not a Telnyx account id: ${accountSid}`);
  if (!/^[A-Za-z0-9-]{1,64}$/.test(applicationId)) throw new Error(`TITO_TELNYX_APP_ID is not a TeXML application id: ${applicationId}`);
  return { apiKey, publicKey, number, accountSid, applicationId };
}

function telephonyProvider(env: NodeJS.ProcessEnv, configured: Record<TelephonyProviderName, boolean>): TelephonyProviderName | null {
  const requested = (env.TITO_TELEPHONY_PROVIDER ?? '').trim().toLowerCase();
  if (!requested) return configured.twilio ? 'twilio' : configured.telnyx ? 'telnyx' : null;
  if (requested !== 'twilio' && requested !== 'telnyx') throw new Error(`TITO_TELEPHONY_PROVIDER must be twilio or telnyx: ${env.TITO_TELEPHONY_PROVIDER}`);
  if (!configured[requested]) throw new Error(`TITO_TELEPHONY_PROVIDER is ${requested}, but ${requested === 'twilio' ? 'Twilio' : 'Telnyx'} is not configured`);
  return requested;
}

export function resolveFileStorage(env: NodeJS.ProcessEnv): FileStorageConfig {
  const backend = (env.TITO_FILE_STORAGE ?? '').trim().toLowerCase() || 'database';
  if (backend === 'database') return { backend };
  if (backend !== 's3') throw new Error(`TITO_FILE_STORAGE must be database or s3: ${env.TITO_FILE_STORAGE}`);
  const bucket = env.TITO_S3_BUCKET?.trim() ?? '';
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket)) throw new Error(`TITO_S3_BUCKET is missing or not a valid bucket name: ${bucket}`);
  const region = env.TITO_S3_REGION?.trim() || env.AWS_REGION?.trim() || env.AWS_DEFAULT_REGION?.trim() || 'us-east-1';
  // The region is part of the host name and of every signature.
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(region)) throw new Error(`TITO_S3_REGION is not a region name: ${region}`);
  let endpoint: string | null = null;
  if (env.TITO_S3_ENDPOINT?.trim()) {
    let url: URL;
    try {
      url = new URL(env.TITO_S3_ENDPOINT.trim());
    } catch {
      throw new Error(`TITO_S3_ENDPOINT is not a valid URL: ${env.TITO_S3_ENDPOINT}`);
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('TITO_S3_ENDPOINT must be an http(s) URL');
    endpoint = `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  }
  const pathStyle = (env.TITO_S3_FORCE_PATH_STYLE ?? '').trim().toLowerCase();
  if (pathStyle && pathStyle !== 'true' && pathStyle !== 'false') {
    throw new Error(`TITO_S3_FORCE_PATH_STYLE must be true or false: ${env.TITO_S3_FORCE_PATH_STYLE}`);
  }
  const prefix = (env.TITO_S3_PREFIX ?? '').trim().replace(/^\/+|\/+$/g, '');
  if (prefix && !/^[A-Za-z0-9!_.*'()/-]+$/.test(prefix)) throw new Error(`TITO_S3_PREFIX may only use letters, digits and !_.*'()/-: ${prefix}`);
  // URLs drop "." and ".." path segments, so keys containing them could not be addressed.
  if (prefix.split('/').some((s) => s === '.' || s === '..')) throw new Error(`TITO_S3_PREFIX cannot contain . or .. segments: ${prefix}`);
  const accessKeyId = env.TITO_S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.TITO_S3_SECRET_ACCESS_KEY?.trim();
  const sessionToken = env.TITO_S3_SESSION_TOKEN?.trim();
  if (!!accessKeyId !== !!secretAccessKey) throw new Error('Set both TITO_S3_ACCESS_KEY_ID and TITO_S3_SECRET_ACCESS_KEY, or neither');
  if (sessionToken && !accessKeyId) throw new Error('TITO_S3_SESSION_TOKEN needs TITO_S3_ACCESS_KEY_ID and TITO_S3_SECRET_ACCESS_KEY');
  return {
    backend: 's3',
    bucket,
    region,
    endpoint,
    // Buckets of S3-compatible servers are usually addressed in the path.
    forcePathStyle: pathStyle ? pathStyle === 'true' : !!endpoint,
    prefix: prefix ? `${prefix}/` : '',
    credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey, ...(sessionToken ? { sessionToken } : {}) } : null,
  };
}

export function resolveIntegrationsConfig(env: NodeJS.ProcessEnv, port: number): IntegrationsConfig {
  const google = env.TITO_GOOGLE_CLIENT_ID && env.TITO_GOOGLE_CLIENT_SECRET ? { clientId: env.TITO_GOOGLE_CLIENT_ID, clientSecret: env.TITO_GOOGLE_CLIENT_SECRET } : null;
  const microsoft =
    env.TITO_MICROSOFT_CLIENT_ID && env.TITO_MICROSOFT_CLIENT_SECRET
      ? { clientId: env.TITO_MICROSOFT_CLIENT_ID, clientSecret: env.TITO_MICROSOFT_CLIENT_SECRET, tenant: env.TITO_MICROSOFT_TENANT || 'common' }
      : null;
  const twilio =
    env.TITO_TWILIO_ACCOUNT_SID && env.TITO_TWILIO_AUTH_TOKEN && env.TITO_TWILIO_NUMBER
      ? { accountSid: env.TITO_TWILIO_ACCOUNT_SID, authToken: env.TITO_TWILIO_AUTH_TOKEN, number: env.TITO_TWILIO_NUMBER }
      : null;
  const telnyx = telnyxConfig(env);
  const callingCode = (env.TITO_DEFAULT_CALLING_CODE ?? '').trim().replace(/^\+/, '');
  const serverUrl = (env.TITO_PUBLIC_URL || `http://localhost:${port}`).replace(/\/+$/, '');
  return {
    publicUrl: serverUrl,
    serverUrl,
    secretKey: env.TITO_SECRET_KEY || null,
    requireSecretKey: env.NODE_ENV === 'production',
    smtpUrl: env.TITO_SMTP_URL || null,
    emailFrom: env.TITO_EMAIL_FROM || null,
    google,
    microsoft,
    twilio,
    telnyx,
    telephonyProvider: telephonyProvider(env, { twilio: !!twilio, telnyx: !!telnyx }),
    sms: env.TITO_SMS !== 'false',
    defaultCallingCode: /^\d{1,3}$/.test(callingCode) ? callingCode : null,
    syncIntervalMinutes: positive(env.TITO_SYNC_INTERVAL_MINUTES, 5),
    attachmentMaxBytes: Math.round(positive(env.TITO_ATTACHMENT_MAX_MB, 10) * 1024 * 1024),
    fileStorage: resolveFileStorage(env),
    allowPrivateNetwork: env.TITO_ALLOW_PRIVATE_NETWORK === 'true',
  };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.TITO_PORT ?? env.PORT ?? 3000);
  return {
    port,
    host: env.TITO_HOST ?? '127.0.0.1',
    databaseUrl: env.TITO_DATABASE_URL ?? env.DATABASE_URL ?? `sqlite:${resolve(import.meta.dirname, '../../../data/titoforce.db')}`,
    defaultOrgName: env.TITO_ORG_NAME?.trim() || 'Default organization',
    baseDomain: env.TITO_BASE_DOMAIN?.trim().toLowerCase().replace(/^\.+|\.+$/g, '') || null,
    allowSignup: env.TITO_ALLOW_SIGNUP === 'true',
    tenantPoolSize: Math.max(1, Number(env.TITO_TENANT_POOL_SIZE ?? 3) || 3),
    corsOrigins: (env.TITO_CORS_ORIGINS ?? '')
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    // Demo data (with well-known passwords) is on by default for local evaluation, but never implicitly in production.
    seedDemo: env.TITO_SEED_DEMO ? env.TITO_SEED_DEMO !== 'false' : env.NODE_ENV !== 'production',
    adminEmail: env.TITO_ADMIN_EMAIL ?? null,
    adminPassword: env.TITO_ADMIN_PASSWORD ?? null,
    webDist: resolve(import.meta.dirname, '../../..', env.TITO_WEB_DIST ?? 'apps/web/dist'),
    secureCookies: env.NODE_ENV === 'production' && env.TITO_INSECURE_COOKIES !== 'true',
    trustProxy: env.TITO_TRUST_PROXY === 'true',
    logLevel: env.TITO_LOG_LEVEL ?? 'info',
    publicUrl: publicUrl(env.TITO_PUBLIC_URL),
    secretKey: env.TITO_SECRET_KEY || null,
    ai: resolveAiConfig(env),
    integrations: resolveIntegrationsConfig(env, port),
  };
}
