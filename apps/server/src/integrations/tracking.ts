import { randomBytes } from 'node:crypto';
import type { EmailTracking } from '@titoforce/shared';
import type { IntegrationsConfig } from '../config.ts';
import type { Db } from '../db/database.ts';
import { chunk, nowIso, placeholders } from '../util.ts';
import { emailTrackingEnabled, setEmailTracking } from './org-settings.ts';

/** Links tracked per email; later ones (and very long URLs) are linked directly. */
const MAX_LINKS = 50;
const MAX_URL = 4096;

/** A 1×1 transparent GIF. */
export const TRACKING_PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/** Random URL-safe token (144 bits) of a tracked email or link. */
export const trackingToken = (): string => randomBytes(18).toString('base64url');

/** Whether a value can be a token (anything else is answered like an unknown token, without a database query). */
export const isTrackingToken = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value);

/** The normalized form of a plain http(s) URL, or null. */
export function safeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

const URL_RE = /\bhttps?:\/\/[^\s<>"]+/gi;
/** Punctuation that ends a sentence or wraps a URL rather than being part of it. */
const TRAILING = /[.,;:!?'*_~]/;
const OPENER = new Map([
  [')', '('],
  [']', '['],
  ['}', '{'],
]);

/** A URL found in text, without the punctuation after it: closing brackets only belong to it when it opens them too. */
function trimUrl(raw: string): string {
  const chars = [...raw];
  const counts = new Map<string, number>();
  for (const c of chars) if (c === '(' || c === '[' || c === '{' || OPENER.has(c)) counts.set(c, (counts.get(c) ?? 0) + 1);
  while (chars.length) {
    const last = chars.at(-1)!;
    const opener = OPENER.get(last);
    const unbalanced = opener !== undefined && (counts.get(last) ?? 0) > (counts.get(opener) ?? 0);
    if (!unbalanced && !TRAILING.test(last) && !(last > '\x7f' && /[\p{P}\p{S}]/u.test(last))) break;
    chars.pop();
    if (counts.has(last)) counts.set(last, counts.get(last)! - 1);
  }
  return chars.join('');
}

export interface TextLink {
  start: number;
  end: number;
  /** As written in the text. */
  url: string;
}

/** The http(s) URLs in plain text, in order. */
export function findLinks(text: string): TextLink[] {
  const out: TextLink[] = [];
  for (const m of text.matchAll(URL_RE)) {
    const url = trimUrl(m[0]);
    if (safeUrl(url)) out.push({ start: m.index, end: m.index + url.length, url });
  }
  return out;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** HTML of plain text that keeps its line breaks and runs of spaces. */
function textHtml(text: string, atLineStart: boolean): string {
  return text
    .split('\n')
    .map((line, i) =>
      escapeHtml(line.replace(/\t/g, '    '))
        .replace(/ {2,}/g, (m) => ` ${'&nbsp;'.repeat(m.length - 1)}`)
        .replace(/^ /, i > 0 || atLineStart ? '&nbsp;' : ' '),
    )
    .join('<br>\n');
}

export interface TrackedLink {
  /** The token in the link's redirect URL. */
  id: string;
  position: number;
  url: string;
}

export interface PreparedTracking {
  /** The token in the URL of the email's tracking image. */
  token: string;
  links: TrackedLink[];
  /** The text as HTML, with links through the redirect URLs and the tracking image at the end. */
  html: string;
}

/** Tokens and the HTML version of a plain-text email whose opens and clicks are counted. */
export function trackEmail(text: string, publicUrl: string): PreparedTracking {
  const token = trackingToken();
  const links: TrackedLink[] = [];
  const lineStart = (i: number) => i === 0 || text[i - 1] === '\n';
  let html = '';
  let last = 0;
  for (const link of findLinks(text)) {
    let href = safeUrl(link.url)!;
    if (links.length < MAX_LINKS && link.url.length <= MAX_URL) {
      const id = trackingToken();
      links.push({ id, position: links.length, url: link.url });
      href = `${publicUrl}/api/t/c/${id}`;
    }
    html += `${textHtml(text.slice(last, link.start), lineStart(last))}<a href="${escapeHtml(href)}">${escapeHtml(link.url)}</a>`;
    last = link.end;
  }
  html += textHtml(text.slice(last), lineStart(last));
  const pixel = `<img src="${escapeHtml(`${publicUrl}/api/t/o/${token}`)}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0">`;
  return {
    token,
    links,
    html:
      '<!DOCTYPE html>\n<html><head><meta charset="utf-8"></head><body>\n' +
      `<div style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.4">${html}</div>\n${pixel}\n</body></html>\n`,
  };
}

export interface LinkTarget {
  id: string;
  messageId: string;
  /** Where the link redirects to. */
  url: string;
}

/**
 * Open and click tracking of sent emails. Counts are kept while the email is on the timeline; nothing is stored about
 * who opened or clicked (no IP addresses, no user agents).
 */
export class EmailTracker {
  private db: Db;
  private cfg: IntegrationsConfig;

  constructor(db: Db, cfg: IntegrationsConfig) {
    this.db = db;
    this.cfg = cfg;
  }

  /** Tracking of an email about to be sent, or null when the organization does not track email. */
  async prepare(text: string): Promise<PreparedTracking | null> {
    return (await emailTrackingEnabled(this.db)) ? trackEmail(text, this.cfg.publicUrl) : null;
  }

  /** Turns tracking of emails sent from now on on or off for the organization. */
  setEnabled(on: boolean): Promise<void> {
    return setEmailTracking(this.db, on);
  }

  /** Stores the links of a sent email, in the transaction that stores the email. */
  async saveLinks(tx: Db, messageId: string, links: TrackedLink[]): Promise<void> {
    if (!links.length) return;
    await tx.run(
      `INSERT INTO email_links (id, message_id, position, url) VALUES ${links.map(() => '(?, ?, ?, ?)').join(', ')}`,
      links.flatMap((l) => [l.id, messageId, l.position, l.url]),
    );
  }

  /** Counts an open of the email with this image token. */
  async open(token: string): Promise<void> {
    if (!isTrackingToken(token)) return;
    const now = nowIso();
    await this.db.run(
      `UPDATE email_messages SET open_count = open_count + 1, first_opened_at = COALESCE(first_opened_at, ?), last_opened_at = ?
       WHERE tracking_token = ? AND activity_id IS NOT NULL`,
      [now, now, token],
    );
  }

  /** The destination of a tracked link, or undefined for unknown tokens. */
  async link(token: string): Promise<LinkTarget | undefined> {
    if (!isTrackingToken(token)) return undefined;
    const row = await this.db.get<{ id: string; message_id: string; url: string }>('SELECT id, message_id, url FROM email_links WHERE id = ?', [token]);
    const url = row && safeUrl(row.url);
    return row && url ? { id: row.id, messageId: row.message_id, url } : undefined;
  }

  /** Counts a click, and an open when none was counted yet (the recipient's mail program may block images). */
  async click(link: LinkTarget): Promise<void> {
    const now = nowIso();
    await this.db.transaction(async (tx) => {
      const counted = await tx.run(
        `UPDATE email_links SET click_count = click_count + 1, first_clicked_at = COALESCE(first_clicked_at, ?), last_clicked_at = ?
         WHERE id = ? AND EXISTS (SELECT 1 FROM email_messages m WHERE m.id = email_links.message_id AND m.activity_id IS NOT NULL)`,
        [now, now, link.id],
      );
      if (counted.changes) {
        await tx.run('UPDATE email_messages SET open_count = 1, first_opened_at = ?, last_opened_at = ? WHERE id = ? AND open_count = 0', [now, now, link.messageId]);
      }
    });
  }

  /** Opens and clicks of the tracked emails among these activities (links with the same URL are combined). */
  async details(activityIds: string[]): Promise<Map<string, EmailTracking>> {
    const out = new Map<string, EmailTracking>();
    for (const part of chunk(activityIds, 300)) {
      const messages = await this.db.all<{ id: string; activity_id: string; open_count: number; first_opened_at: string | null; last_opened_at: string | null }>(
        `SELECT id, activity_id, open_count, first_opened_at, last_opened_at FROM email_messages
         WHERE activity_id IN (${placeholders(part.length)}) AND tracking_token IS NOT NULL`,
        part,
      );
      if (!messages.length) continue;
      const links = await this.db.all<{ message_id: string; url: string; click_count: number; last_clicked_at: string | null }>(
        `SELECT message_id, url, click_count, last_clicked_at FROM email_links WHERE message_id IN (${placeholders(messages.length)}) ORDER BY position`,
        messages.map((m) => m.id),
      );
      for (const m of messages) {
        const byUrl = new Map<string, EmailTracking['links'][number]>();
        for (const l of links) {
          if (l.message_id !== m.id) continue;
          const seen = byUrl.get(l.url);
          const clicks = Number(l.click_count);
          if (!seen) byUrl.set(l.url, { url: l.url, clicks, lastClickedAt: l.last_clicked_at });
          else {
            seen.clicks += clicks;
            if (l.last_clicked_at && (!seen.lastClickedAt || l.last_clicked_at > seen.lastClickedAt)) seen.lastClickedAt = l.last_clicked_at;
          }
        }
        const merged = [...byUrl.values()];
        out.set(m.activity_id, {
          opens: Number(m.open_count),
          firstOpenedAt: m.first_opened_at,
          lastOpenedAt: m.last_opened_at,
          clicks: merged.reduce((n, l) => n + l.clicks, 0),
          links: merged,
        });
      }
    }
    return out;
  }
}
