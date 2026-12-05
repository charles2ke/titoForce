import type { Config } from '../config.ts';
import type { Tenant } from './control.ts';
import { DEFAULT_TENANT_ID } from './locator.ts';

/**
 * Organizations other than the default one are addressed by their subdomain when TITO_BASE_DOMAIN is set, else by a
 * path prefix on the server's own address: `/org/<slug>/api/...` reaches the API of organization `<slug>`, and
 * `/org/<slug>/<page>` redirects to `/<page>?org=<slug>`, which the web app opens in that organization. Addresses handed
 * to other systems (single sign-on callbacks, calendar feeds, links in invitations) use this form, so they reach the
 * right organization without a header.
 */
const ORG_PATH_RE = /^\/org\/([a-z0-9][a-z0-9-]{0,63})(?=[/?#]|$)/;

/** Splits `/org/<slug>/rest` into the slug and the rest of the URL; null without the prefix. */
export function splitOrgPath(url: string): { slug: string; rest: string } | null {
  const m = ORG_PATH_RE.exec(url);
  if (!m) return null;
  const rest = url.slice(m[0].length);
  return { slug: m[1]!, rest: rest.startsWith('/') ? rest : `/${rest}` };
}

/** External base URL (without trailing slash) of an organization, given the server's. */
export function organizationBaseUrl(serverUrl: string, tenant: Pick<Tenant, 'id' | 'slug'>, baseDomain: string | null): string {
  if (tenant.id === DEFAULT_TENANT_ID) return serverUrl;
  if (!baseDomain) return `${serverUrl}/org/${tenant.slug}`;
  const url = new URL(serverUrl);
  url.hostname = `${tenant.slug}.${baseDomain}`;
  return url.toString().replace(/\/+$/, '');
}

/**
 * The configuration an organization's services run with: its own addresses and database. The SMTP relay and the
 * phone numbers (Twilio, Telnyx) belong to the server's operator, so only the default organization uses them; other
 * organizations (including sandboxes) send email through the mailboxes their users connect.
 */
export function organizationConfig(config: Config, tenant: Pick<Tenant, 'id' | 'slug'>, databaseUrl: string): Config {
  if (tenant.id === DEFAULT_TENANT_ID) return { ...config, databaseUrl };
  const at = (url: string) => organizationBaseUrl(url, tenant, config.baseDomain);
  return {
    ...config,
    databaseUrl,
    publicUrl: config.publicUrl ? at(config.publicUrl) : null,
    integrations: {
      ...config.integrations,
      publicUrl: at(config.integrations.publicUrl),
      smtpUrl: null,
      emailFrom: null,
      // The operator's phone numbers serve the default organization only.
      twilio: null,
      telnyx: null,
      telephonyProvider: null,
    },
  };
}
