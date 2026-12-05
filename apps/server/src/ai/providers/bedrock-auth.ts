/** AWS credentials as returned by the AWS SDK's credential providers; temporary ones carry their expiration. */
export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  expiration?: Date;
}

export type AwsCredentialsProvider = () => Promise<AwsCredentials>;

// Tokens are requested for an hour and replaced 5 minutes before they, or the credentials that signed them, expire.
const TOKEN_LIFETIME_SECONDS = 3600;
const REFRESH_MARGIN_MS = 5 * 60_000;

let defaultChain: AwsCredentialsProvider | null = null;

/**
 * The AWS SDK's default credential chain (environment variables, shared config and SSO, web identity, container and
 * instance roles). It caches the credentials and fetches new ones before temporary credentials expire.
 */
export async function defaultCredentials(): Promise<AwsCredentials> {
  if (!defaultChain) {
    const { fromNodeProviderChain } = await import('@aws-sdk/credential-providers');
    defaultChain = fromNodeProviderChain();
  }
  return defaultChain();
}

/**
 * Short-term Amazon Bedrock API keys created from AWS credentials, so no long-lived key is stored and nothing needs a
 * restart: each token is reused until shortly before it expires, then a new one is signed with the current credentials.
 */
export class BedrockTokenSource {
  private cached: { token: string; refreshAt: number } | null = null;
  private pending: Promise<string> | null = null;
  private readonly region: string;
  private readonly credentials: AwsCredentialsProvider;
  private readonly now: () => number;

  constructor(opts: { region: string; credentials?: AwsCredentialsProvider; now?: () => number }) {
    this.region = opts.region;
    this.credentials = opts.credentials ?? defaultCredentials;
    this.now = opts.now ?? Date.now;
  }

  token(): Promise<string> {
    if (this.cached && this.now() < this.cached.refreshAt) return Promise.resolve(this.cached.token);
    // Concurrent agent runs share one refresh.
    this.pending ??= this.refresh().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async refresh(): Promise<string> {
    const { getToken } = await import('@aws/bedrock-token-generator');
    let credentials: AwsCredentials;
    try {
      credentials = await this.credentials();
    } catch (err) {
      throw new Error(`No AWS credentials for Amazon Bedrock (TITO_AI_AUTH=aws-iam): ${err instanceof Error ? err.message : String(err)}`);
    }
    const issuedAt = this.now();
    const token = await getToken({ credentials, region: this.region, expiresInSeconds: TOKEN_LIFETIME_SECONDS });
    // A token stops working when the credentials that signed it expire, even if it asked for longer.
    let expiresAt = issuedAt + TOKEN_LIFETIME_SECONDS * 1000;
    if (credentials.expiration) expiresAt = Math.min(expiresAt, credentials.expiration.getTime());
    this.cached = { token, refreshAt: expiresAt - REFRESH_MARGIN_MS };
    return token;
  }
}
