import { type SendSmsRequest, type SendSmsResult, SMS_MAX_LENGTH, type SmsDetails, type SmsStatus } from '@titoforce/shared';
import type { IntegrationsConfig, TelephonyProviderName } from '../config.ts';
import type { Db } from '../db/database.ts';
import { matchContacts, normalizePhone } from '../platform/contact-points.ts';
import type { EventBus } from '../platform/events.ts';
import type { MetadataService } from '../platform/metadata.ts';
import type { NotificationService } from '../platform/notifications.ts';
import { assertCanCreate, type Principal } from '../platform/principal.ts';
import type { RecordService } from '../platform/records.ts';
import type { UserService } from '../platform/users.ts';
import { AppError, badRequest, forbidden, newId, nowIso, placeholders, RateLimiter, truncate } from '../util.ts';
import { errorMessage, ProviderError, providerJson } from './oauth.ts';
import { TELNYX_API, type TelephonyService, TWILIO_API, type WebhookParams } from './telephony.ts';

/** Replies that unsubscribe a number (the carriers' standard keywords) or subscribe it again. */
const OPT_OUT_WORDS = new Set(['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'OPTOUT', 'REVOKE']);
const OPT_IN_WORDS = new Set(['START', 'UNSTOP', 'YES']);
/** Provider errors for a recipient who replied STOP: Twilio 21610, Telnyx 40300. */
const OPT_OUT_CODES = new Set(['21610', '40300']);
/** Longest inbound message kept (providers join long texts from several parts). */
const INBOUND_MAX = 10_000;

const TWILIO_STATUSES: Record<string, SmsStatus> = {
  accepted: 'queued',
  scheduled: 'queued',
  queued: 'queued',
  sending: 'queued',
  sent: 'sent',
  delivered: 'delivered',
  read: 'delivered',
  undelivered: 'undelivered',
  failed: 'failed',
  canceled: 'failed',
};
const TELNYX_STATUSES: Record<string, SmsStatus> = {
  queued: 'queued',
  sending: 'queued',
  sent: 'sent',
  delivery_unconfirmed: 'sent',
  delivered: 'delivered',
  read: 'delivered',
  delivery_failed: 'undelivered',
  expired: 'undelivered',
  sending_failed: 'failed',
};
/** Statuses only move forward: a late "sent" does not undo "delivered". */
const RANK: Record<SmsStatus, number> = { queued: 0, sent: 1, delivered: 2, undelivered: 2, failed: 2, received: 2 };

const TWILIO_ERRORS: Record<string, string> = {
  '21610': 'The recipient replied STOP',
  '30003': 'The phone is switched off or unreachable',
  '30004': 'The message was blocked',
  '30005': 'The number is unknown or no longer in service',
  '30006': 'The number is a landline or cannot receive text messages',
  '30007': 'The carrier filtered the message',
  '30008': 'The message could not be delivered',
  '30034': 'The sending number is not registered for US A2P 10DLC messaging',
};
const twilioError = (code: string): string => `${TWILIO_ERRORS[code] ?? 'The message could not be delivered'} (Twilio error ${code})`;

const optedOut = () =>
  new AppError(409, 'sms_opted_out', 'This number has unsubscribed from text messages (it replied STOP). It receives messages again once it replies START.');

interface SmsRow {
  id: string;
  activity_id: string | null;
  user_id: string | null;
  record_id: string | null;
  direction: 'inbound' | 'outbound';
  status: SmsStatus;
  provider: TelephonyProviderName;
  provider_message_id: string | null;
  from_number: string;
  to_number: string;
  error: string | null;
  sent_at: string;
}

export const SMS_COLUMNS = 'id, activity_id, user_id, record_id, direction, status, provider, provider_message_id, from_number, to_number, error, sent_at';

export const toSmsDetails = (r: SmsRow): SmsDetails => ({
  id: r.id,
  direction: r.direction,
  status: r.status,
  provider: r.provider,
  from: r.from_number,
  to: r.to_number,
  error: r.error,
  sentAt: r.sent_at,
});

/** A message reported by a provider's webhook. */
export interface InboundSms {
  messageId?: string;
  from?: string;
  to?: string;
  text?: string;
  /** Pictures and files sent with the message (not imported). */
  media?: number;
}

interface TelnyxMessageEvent {
  data?: {
    event_type?: string;
    payload?: {
      id?: string;
      text?: string;
      from?: { phone_number?: string };
      to?: { phone_number?: string; status?: string }[];
      media?: unknown[];
      errors?: { code?: string | number; title?: string; detail?: string }[];
    };
  };
}

export interface SmsDeps {
  db: Db;
  cfg: IntegrationsConfig;
  metadata: MetadataService;
  records: RecordService;
  users: UserService;
  notifications: NotificationService;
  events: EventBus;
  telephony: TelephonyService;
  fetchImpl: typeof fetch;
}

/**
 * Text messages through the telephony provider (Twilio or Telnyx), logged as SMS activities. Replies are logged on
 * the record the user texted (or the record with the sender's number); STOP replies unsubscribe the number.
 */
export class SmsService {
  private d: SmsDeps;
  private limiter = new RateLimiter(60, 3_600_000);

  constructor(deps: SmsDeps) {
    this.d = deps;
    deps.events.on(async (e) => {
      if (e.object === 'activity' && e.type === 'deleted') await this.forget(e.record.id);
    });
  }

  /** The provider that sends messages, when text messages are on. */
  get provider(): TelephonyProviderName | null {
    return this.d.cfg.sms ? this.d.telephony.provider : null;
  }

  /** Whether messages to this provider's number are handled. */
  accepts(provider: TelephonyProviderName): boolean {
    return this.d.cfg.sms && this.d.telephony.accepts(provider);
  }

  private row(id: string): Promise<SmsRow | undefined> {
    return this.d.db.get<SmsRow>(`SELECT ${SMS_COLUMNS} FROM sms_messages WHERE id = ?`, [id]);
  }

  private rowByMessageId(provider: TelephonyProviderName, messageId: string | undefined): Promise<SmsRow | undefined> {
    if (!messageId) return Promise.resolve(undefined);
    return this.d.db.get<SmsRow>(`SELECT ${SMS_COLUMNS} FROM sms_messages WHERE provider = ? AND provider_message_id = ?`, [provider, messageId]);
  }

  /** Activities can be of type "SMS" (an administrator may have removed it from the picklist). */
  private smsType(): boolean {
    const type = this.d.metadata.get('activity')?.fields.find((f) => f.apiName === 'type');
    return !type?.options?.length || type.options.some((o) => o.value === 'SMS');
  }

  async isOptedOut(phone: string): Promise<boolean> {
    return !!(await this.d.db.get('SELECT 1 FROM sms_opt_outs WHERE phone = ?', [phone]));
  }

  private async optOut(phone: string): Promise<void> {
    await this.d.db.run('INSERT INTO sms_opt_outs (phone, opted_out_at) VALUES (?, ?) ON CONFLICT (phone) DO NOTHING', [phone, nowIso()]);
  }

  // ---------- sending ----------

  async send(principal: Principal, input: SendSmsRequest): Promise<SendSmsResult> {
    const provider = this.provider;
    const from = provider ? this.d.telephony.number(provider) : null;
    if (!provider || !from) throw badRequest('Text messages are not set up: an administrator has to configure Twilio or Telnyx.');
    if (principal.type !== 'user' || !principal.userId) throw forbidden('Only users can send text messages');
    const userId = principal.userId;
    const target = await this.d.records.get(principal, null, input.recordId);
    assertCanCreate(principal, 'activity');
    const to = this.d.telephony.e164(input.to);
    if (!to) throw badRequest(`"${truncate(input.to, 40)}" cannot receive text messages. Write it in international format, e.g. +44 7700 900123.`);
    const body = input.body.replace(/\r\n?/g, '\n').trim();
    if (!body) throw badRequest('Write a message');
    if (body.length > SMS_MAX_LENGTH) throw badRequest(`A text message can be at most ${SMS_MAX_LENGTH} characters`);
    if (!this.smsType()) throw badRequest('Text messages are logged as SMS activities: an administrator has to add "SMS" to the Type picklist of activities.');
    if (await this.isOptedOut(to)) throw optedOut();
    if (!this.limiter.hit(userId)) throw new AppError(429, 'rate_limited', 'You can send at most 60 text messages per hour');

    const id = newId('sms');
    const now = nowIso();
    await this.d.db.run(
      `INSERT INTO sms_messages (id, activity_id, user_id, record_id, direction, status, provider, provider_message_id, from_number, to_number, body, error, sent_at, updated_at)
       VALUES (?, NULL, ?, ?, 'outbound', 'queued', ?, NULL, ?, ?, ?, NULL, ?, ?)`,
      [id, userId, target.id, provider, from, to, body, now, now],
    );
    let sent: { messageId: string | null; status: SmsStatus };
    try {
      sent = await this.deliver(provider, id, from, to, body);
    } catch (err) {
      await this.d.db.run('DELETE FROM sms_messages WHERE id = ?', [id]);
      if (err instanceof ProviderError && OPT_OUT_CODES.has(err.upstreamCode ?? '')) {
        await this.optOut(to);
        throw optedOut();
      }
      throw err;
    }
    // A status webhook may have arrived first (and bound the message id).
    await this.d.db.run(
      `UPDATE sms_messages SET provider_message_id = COALESCE(provider_message_id, ?), status = CASE WHEN status = 'queued' THEN ? ELSE status END, updated_at = ? WHERE id = ?`,
      [sent.messageId, sent.status, nowIso(), id],
    );
    try {
      const activity = await this.d.records.create(
        principal,
        'activity',
        { subject: truncate(`Text to ${target.name || to}`, 255), type: 'SMS', status: 'Completed', due_date: now.slice(0, 10), related_to: target.id, description: body },
        { afterInsert: (tx, rec) => tx.run('UPDATE sms_messages SET activity_id = ? WHERE id = ?', [rec.id, id]).then(() => undefined) },
      );
      return { activityId: activity.id, sms: toSmsDetails((await this.row(id))!) };
    } catch (err) {
      await this.d.db.run(`UPDATE sms_messages SET body = '' WHERE id = ?`, [id]);
      throw new AppError(500, 'sms_not_logged', `The text message was sent, but it could not be logged: ${errorMessage(err)}`);
    }
  }

  /** Hands the message to the provider; status updates come back to the `sms` (Telnyx) or `sms-status` (Twilio) webhook. */
  private async deliver(provider: TelephonyProviderName, id: string, from: string, to: string, body: string): Promise<{ messageId: string | null; status: SmsStatus }> {
    if (provider === 'twilio') {
      const tw = this.d.cfg.twilio!;
      const res = await providerJson<{ sid?: string; status?: string }>(this.d.fetchImpl, 'twilio', `${TWILIO_API}/Accounts/${encodeURIComponent(tw.accountSid)}/Messages.json`, {
        method: 'POST',
        headers: {
          authorization: `Basic ${Buffer.from(`${tw.accountSid}:${tw.authToken}`).toString('base64')}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: to, From: from, Body: body, StatusCallback: this.d.telephony.webhookUrl('twilio', 'sms-status', { sms: id }) }).toString(),
      });
      return { messageId: res.sid ?? null, status: TWILIO_STATUSES[res.status ?? ''] ?? 'queued' };
    }
    const tx = this.d.cfg.telnyx!;
    const res = await providerJson<{ data?: { id?: string; to?: { status?: string }[] } }>(this.d.fetchImpl, 'telnyx', `${TELNYX_API}/messages`, {
      method: 'POST',
      token: tx.apiKey,
      json: { from, to, text: body, webhook_url: this.d.telephony.webhookUrl('telnyx', 'sms', { sms: id }) },
    });
    return { messageId: res.data?.id ?? null, status: TELNYX_STATUSES[res.data?.to?.[0]?.status ?? ''] ?? 'queued' };
  }

  // ---------- delivery reports ----------

  /** Twilio's status callback (`?sms=` is the message's id here; Twilio signs the URL). */
  async twilioStatus(smsId: string | undefined, params: WebhookParams): Promise<void> {
    const row = smsId ? await this.row(smsId) : await this.rowByMessageId('twilio', params.MessageSid);
    if (!row || row.provider !== 'twilio' || row.direction !== 'outbound') return;
    if (params.MessageSid && row.provider_message_id && params.MessageSid !== row.provider_message_id) return;
    const status = TWILIO_STATUSES[params.MessageStatus ?? params.SmsStatus ?? ''];
    if (!status) return;
    const code = params.ErrorCode?.trim() || null;
    await this.advance(row, status, code && (status === 'failed' || status === 'undelivered') ? twilioError(code) : null, code);
  }

  /** A Telnyx messaging webhook: a delivery report for a sent message, or a message received. */
  async telnyxEvent(smsId: string | undefined, event: unknown): Promise<void> {
    const data = (event as TelnyxMessageEvent | null)?.data;
    const payload = data?.payload;
    if (!payload || typeof payload !== 'object') return;
    if (data?.event_type === 'message.received') {
      await this.receive('telnyx', {
        messageId: payload.id,
        from: payload.from?.phone_number,
        to: payload.to?.[0]?.phone_number,
        text: payload.text,
        media: Array.isArray(payload.media) ? payload.media.length : 0,
      });
      return;
    }
    if (data?.event_type !== 'message.sent' && data?.event_type !== 'message.finalized') return;
    if (!payload.id) return;
    const row = smsId ? await this.row(smsId) : await this.rowByMessageId('telnyx', payload.id);
    if (!row || row.provider !== 'telnyx' || row.direction !== 'outbound') return;
    // Telnyx signs only the body: the message it reports on must be the one the URL names.
    if (row.provider_message_id !== payload.id) {
      if (row.provider_message_id) return;
      const { changes } = await this.d.db.run('UPDATE sms_messages SET provider_message_id = ? WHERE id = ? AND provider_message_id IS NULL', [payload.id, row.id]);
      if (!changes) return;
    }
    const status = TELNYX_STATUSES[payload.to?.[0]?.status ?? ''];
    if (!status) return;
    const err = payload.errors?.[0];
    const code = err?.code === undefined ? null : String(err.code);
    const reason = err && (status === 'failed' || status === 'undelivered') ? `${err.detail || err.title || 'The message could not be delivered'}${code ? ` (Telnyx error ${code})` : ''}` : null;
    await this.advance(row, status, reason, code);
  }

  /** Moves a sent message's status forward; the sender hears about messages that did not arrive. */
  private async advance(row: SmsRow, status: SmsStatus, error: string | null, code: string | null): Promise<void> {
    const earlier = (Object.keys(RANK) as SmsStatus[]).filter((s) => RANK[s] < RANK[status]);
    if (!earlier.length) return;
    const { changes } = await this.d.db.run(
      `UPDATE sms_messages SET status = ?, error = COALESCE(?, error), updated_at = ? WHERE id = ? AND status IN (${placeholders(earlier.length)})`,
      [status, error, nowIso(), row.id, ...earlier],
    );
    if (code && OPT_OUT_CODES.has(code) && row.to_number) await this.optOut(row.to_number);
    if (!changes || (status !== 'failed' && status !== 'undelivered') || !row.user_id || !row.activity_id) return;
    await this.d.notifications.notify([row.user_id], `Text to ${row.to_number} not delivered`, error, `/r/${row.activity_id}`);
  }

  // ---------- receiving ----------

  /** A message to the provider's number: logged on the record of the conversation, and its user notified. */
  async receive(provider: TelephonyProviderName, msg: InboundSms): Promise<void> {
    if (!this.accepts(provider) || !msg.messageId || !msg.from) return;
    if (await this.rowByMessageId(provider, msg.messageId)) return;
    const from = this.d.telephony.e164(msg.from) ?? truncate(msg.from.trim(), 40);
    const to = (msg.to ? this.d.telephony.e164(msg.to) : null) ?? this.d.telephony.number(provider) ?? '';
    const text = truncate((msg.text ?? '').replace(/\r\n?/g, '\n').trim(), INBOUND_MAX);
    const keyword = text.toUpperCase().replace(/[^A-Z]/g, '');
    if (OPT_OUT_WORDS.has(keyword)) await this.optOut(from);
    else if (OPT_IN_WORDS.has(keyword)) await this.d.db.run('DELETE FROM sms_opt_outs WHERE phone = ?', [from]);
    const body = msg.media ? `${text}${text ? '\n\n' : ''}[Pictures and files sent with text messages are not imported]` : text;

    const { userId, recordId } = await this.recipient(from);
    const id = newId('sms');
    const now = nowIso();
    /** Without an activity only the provider's id is kept, so a repeated webhook is not handled again. */
    const insert = (db: Db, activityId: string | null) =>
      db.run(
        `INSERT INTO sms_messages (id, activity_id, user_id, record_id, direction, status, provider, provider_message_id, from_number, to_number, body, error, sent_at, updated_at)
         VALUES (?, ?, ?, ?, 'inbound', 'received', ?, ?, ?, ?, ?, NULL, ?, ?)`,
        [id, activityId, userId, recordId, provider, msg.messageId, activityId ? from : '', activityId ? to : '', activityId ? body : '', now, now],
      );
    if (!userId || !this.smsType()) {
      await insert(this.d.db, null);
      return;
    }
    try {
      const principal = await this.d.users.principalForUser(userId);
      const record = recordId ? await this.d.records.get(principal, null, recordId).catch(() => null) : null;
      const name = record?.name || from;
      const activity = await this.d.records.create(
        principal,
        'activity',
        { subject: truncate(`Text from ${name}`, 255), type: 'SMS', status: 'Completed', due_date: now.slice(0, 10), related_to: record?.id ?? null, description: body || null },
        { afterInsert: (tx, rec) => insert(tx, rec.id).then(() => undefined) },
      );
      await this.d.notifications.notify([userId], `Text from ${name}`, body || null, `/r/${activity.id}`);
    } catch (err) {
      // The same message delivered twice at once: the other request logged it.
      if (await this.rowByMessageId(provider, msg.messageId)) return;
      await insert(this.d.db, null).catch(() => {});
      await this.d.notifications.notify([userId], 'Text message not logged', `A text message from ${from} could not be logged: ${errorMessage(err)}`);
    }
  }

  /**
   * Who a message from `from` is for: the user who last texted that number, on the record they texted; otherwise the
   * owner of the record with that number; otherwise the default owner.
   */
  private async recipient(from: string): Promise<{ userId: string | null; recordId: string | null }> {
    const last = await this.d.db.get<{ user_id: string | null; record_id: string; owner_id: string | null }>(
      `SELECT m.user_id, r.id AS record_id, r.owner_id FROM sms_messages m JOIN records r ON r.id = m.record_id
       WHERE m.direction = 'outbound' AND m.to_number = ? AND m.activity_id IS NOT NULL ORDER BY m.sent_at DESC LIMIT 1`,
      [from],
    );
    let recordId = last?.record_id ?? null;
    let ownerId = last?.owner_id ?? null;
    if (!recordId) {
      const key = normalizePhone(from);
      const match = key ? (await matchContacts(this.d.db, 'phone', [from])).get(key) : undefined;
      recordId = match?.recordId ?? null;
      ownerId = match?.ownerId ?? null;
    }
    for (const id of [last?.user_id, ownerId, await this.d.users.defaultOwnerId()]) {
      if (!id) continue;
      const user = await this.d.users.getUser(id);
      if (user?.active && !user.isAgent) return { userId: user.id, recordId };
    }
    return { userId: null, recordId };
  }

  // ---------- deleted activities ----------

  /** The message's text and numbers go with its activity; the provider's id stays, so the message is not received again. */
  private async forget(activityId: string): Promise<void> {
    await this.d.db.run(`UPDATE sms_messages SET activity_id = NULL, body = '', from_number = '', to_number = '' WHERE activity_id = ?`, [activityId]);
  }

  /** Clears messages whose activity was deleted while the event handlers were not running. */
  async forgetOrphans(): Promise<void> {
    await this.d.db.run(
      `UPDATE sms_messages SET activity_id = NULL, body = '', from_number = '', to_number = ''
       WHERE activity_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM records r WHERE r.id = sms_messages.activity_id)`,
    );
  }
}
