import type { CallState, CrmRecord, EmailTemplateDTO, MeetingResult, ObjectDef, RenderedEmailTemplate, SendEmailRequest, SendEmailResult, SendSmsRequest, SendSmsResult } from '@titoforce/shared';
import { CALL_OUTCOMES, SMS_MAX_LENGTH } from '@titoforce/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, FileText, Paperclip, Phone, PhoneOff, Reply, Send, X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, errorMessage } from '../../api.ts';
import { t, tx } from '../../i18n/index.ts';
import { toDateInput } from '../../lib/format.ts';
import { invalidateRecordData } from '../../lib/hooks.ts';
import { calendarLabel, callOutcomeLabel, contactPoints, formatBytes, formatDuration, readAsDataUrl, splitAddresses, useConnectedAccounts, useIntegrationStatus } from '../../lib/integrations.ts';
import { useConfirm, useToast } from '../feedback.tsx';
import { Button, cx, ErrorBanner, Popover, Spinner, Toggle } from '../ui.tsx';
import { useEmailTemplates } from '../EmailTemplates.tsx';
import { useRecordFiles } from './RecordFiles.tsx';

/** Prefills the email composer, e.g. to answer an email from the timeline. */
export interface EmailDraft {
  to: string[];
  subject: string;
  /** Activity id of the email being answered. */
  inReplyTo: string | null;
  replyingTo: string;
  /** Mailbox to answer from: the shared inbox the email came in through. */
  accountId?: string | null;
}

const refreshAfterWrite = (qc: ReturnType<typeof useQueryClient>) => Promise.all([invalidateRecordData(qc), qc.invalidateQueries({ queryKey: ['attachments'] })]);

// ---------- email ----------

export function EmailComposer({ def, record, draft, onCancelReply }: { def: ObjectDef; record: CrmRecord; draft: EmailDraft | null; onCancelReply: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const status = useIntegrationStatus();
  const accounts = useConnectedAccounts();
  const recordFiles = useRecordFiles(def, record);
  const templates = useEmailTemplates(def.apiName);
  const [to, setTo] = useState(() => (draft?.to ?? contactPoints(def, record, 'email').slice(0, 1).map((p) => p.value)).join(', '));
  const [cc, setCc] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState(draft?.subject ?? '');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [accountId, setAccountId] = useState(draft?.accountId ?? '');
  const [template, setTemplate] = useState<{ id: string; name: string } | null>(null);
  const [track, setTrack] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const email = status.data?.email;
  const inboxes = status.data?.inboxes ?? [];
  const trackingAllowed = status.data?.emailTracking ?? false;
  const senders = (accounts.data ?? []).filter((a) => a.capabilities.sendEmail);
  // Without a mailbox or relay of their own, members of shared inboxes still send from those.
  const from = accountId || email?.accountId || (email?.mode === 'log' ? (inboxes[0]?.accountId ?? '') : '');
  const inbox = inboxes.find((i) => i.accountId === from) ?? null;
  const canSend = !!email && (email.mode !== 'log' || !!inbox);
  const maxBytes = status.data?.attachmentMaxBytes ?? null;
  const existing = (recordFiles.data ?? []).filter((f) => attachmentIds.includes(f.id));

  const send = useMutation({
    mutationFn: async (logOnly: boolean) => {
      const big = maxBytes ? files.find((f) => f.size > maxBytes) : undefined;
      if (big && maxBytes) throw new Error(t('recordFiles.tooLarge', { name: big.name, limit: formatBytes(maxBytes) }));
      const payload: SendEmailRequest = {
        recordId: record.id,
        to: splitAddresses(to),
        cc: splitAddresses(cc),
        subject: subject.trim(),
        body,
        accountId: logOnly ? null : from || null,
        inReplyTo: draft?.inReplyTo ?? null,
        files: await Promise.all(files.map(async (f) => ({ fileName: f.name, contentType: f.type || null, data: await readAsDataUrl(f) }))),
        attachmentIds,
        logOnly,
        ...(trackingAllowed && !logOnly ? { track } : {}),
        templateId: template?.id ?? null,
      };
      return api.post<SendEmailResult>('/api/email/send', payload);
    },
    onSuccess: async (res) => {
      setSubject('');
      setBody('');
      setCc('');
      setFiles([]);
      setAttachmentIds([]);
      setTemplate(null);
      if (draft) onCancelReply();
      await refreshAfterWrite(qc);
      toast.success(t(res.status === 'sent' ? 'composers.email.sent' : 'composers.email.logged'));
    },
  });
  const fill = useMutation({
    mutationFn: (tpl: EmailTemplateDTO) =>
      api.post<RenderedEmailTemplate>(`/api/email-templates/${tpl.id}/render`, { recordId: record.id, to: splitAddresses(to)[0] ?? null }),
    onSuccess: (rendered, tpl) => {
      // A reply keeps its subject, so the email stays in the same conversation.
      if (!draft) setSubject(rendered.subject);
      setBody(rendered.body);
      setTemplate({ id: tpl.id, name: tpl.name });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const pickTemplate = async (tpl: EmailTemplateDTO) => {
    const written = body.trim() || (!draft && subject.trim());
    if (written && !(await confirm({ title: t('emailTemplates.picker.replaceTitle'), message: t('emailTemplates.picker.replaceMessage'), confirmLabel: t('emailTemplates.picker.replace') }))) return;
    fill.mutate(tpl);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate(!canSend);
  };
  const addFiles = (list: FileList | null) => {
    // Copied now: the list is live and empties when the input is reset, before React runs the updater.
    const picked = list ? [...list] : [];
    if (picked.length) setFiles((prev) => [...prev, ...picked]);
    if (fileInput.current) fileInput.current.value = '';
  };

  return (
    <form onSubmit={submit} className="space-y-2" aria-label={t('common.email')}>
      {draft && (
        <p className="flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
          <Reply className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{t('composers.email.replyingTo', { subject: draft.replyingTo })}</span>
          <button type="button" aria-label={t('composers.email.cancelReply')} className="text-slate-400 hover:text-slate-700" onClick={onCancelReply}>
            <X className="size-3.5" />
          </button>
        </p>
      )}
      {email && (
        <div className="text-xs text-slate-500">
          {senders.length > 1 || inboxes.length > 0 ? (
            <label className="flex items-center gap-2">
              {t('composers.email.from')}
              <select className="input h-7 w-auto min-w-0 py-0 text-xs" value={from} onChange={(e) => setAccountId(e.target.value)}>
                {email.mode === 'relay' && <option value="">{email.from ?? ''}</option>}
                {email.mode === 'account' &&
                  senders.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.address ?? a.label}
                    </option>
                  ))}
                {inboxes.length > 0 && (
                  <optgroup label={t('composers.email.sharedInboxes')}>
                    {inboxes.map((i) => (
                      <option key={i.id} value={i.accountId}>
                        {i.address ? `${i.name} <${i.address}>` : i.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
          ) : email.mode === 'account' ? (
            <p>{t('integrations.from', { sender: email.from ?? '' })}</p>
          ) : email.mode === 'relay' ? (
            <p>{t('composers.email.relay', { sender: email.from ?? '' })}</p>
          ) : (
            <p className="rounded-md bg-amber-50 px-2 py-1 text-amber-800">
              {tx('composers.email.notSetUp', {
                link: (
                  <Link to="/settings" className="font-medium underline">
                    {t('composers.email.connectMailbox')}
                  </Link>
                ),
              })}
            </p>
          )}
        </div>
      )}
      <ErrorBanner error={send.error} />
      <div className="flex items-center gap-1">
        <input className="input" aria-label={t('composers.email.to')} placeholder={t('composers.email.to')} value={to} onChange={(e) => setTo(e.target.value)} />
        {!showCc && (
          <Button size="sm" variant="ghost" onClick={() => setShowCc(true)}>
            {t('composers.email.cc')}
          </Button>
        )}
      </div>
      {showCc && <input className="input" aria-label={t('composers.email.cc')} placeholder={t('composers.email.cc')} value={cc} onChange={(e) => setCc(e.target.value)} />}
      <input className="input" aria-label={t('record.activity.subject')} placeholder={t('record.activity.subject')} maxLength={255} value={subject} onChange={(e) => setSubject(e.target.value)} />
      {template && (
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <FileText className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{t('emailTemplates.picker.using', { name: template.name })}</span>
        </p>
      )}
      <textarea
        className="input min-h-24"
        aria-label={t('composers.email.message')}
        placeholder={t(canSend ? 'composers.email.messagePlaceholder' : 'composers.email.loggedMessagePlaceholder')}
        value={body}
        aria-busy={fill.isPending}
        onChange={(e) => setBody(e.target.value)}
      />
      {(files.length > 0 || existing.length > 0) && (
        <ul className="flex flex-wrap gap-1" aria-label={t('composers.email.attachments')}>
          {files.map((f, i) => (
            <li key={`new:${i}`} className="inline-flex max-w-full items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
              <Paperclip className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{f.name}</span>
              <span className="text-slate-400">{formatBytes(f.size)}</span>
              <button type="button" aria-label={t('composers.email.removeAttachment', { name: f.name })} className="text-slate-400 hover:text-slate-700" onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}>
                <X className="size-3" />
              </button>
            </li>
          ))}
          {existing.map((f) => (
            <li key={f.id} className="inline-flex max-w-full items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
              <Paperclip className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{f.fileName}</span>
              <button
                type="button"
                aria-label={t('composers.email.removeAttachment', { name: f.fileName })}
                className="text-slate-400 hover:text-slate-700"
                onClick={() => setAttachmentIds((prev) => prev.filter((id) => id !== f.id))}
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input ref={fileInput} type="file" multiple className="hidden" aria-label={t('composers.email.attachFiles')} onChange={(e) => addFiles(e.target.files)} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Popover
            className="w-64"
            trigger={({ toggle, open }) => (
              <Button size="sm" variant="ghost" icon={Paperclip} aria-expanded={open} onClick={toggle}>
                {t('composers.email.attach')}
              </Button>
            )}
          >
            {(close) => (
              <div className="py-1">
                <button
                  type="button"
                  className="flex w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    close();
                    fileInput.current?.click();
                  }}
                >
                  {t('composers.email.fromComputer')}
                </button>
                {(recordFiles.data?.length ?? 0) > 0 && (
                  <div className="border-t border-slate-100 pt-1">
                    <p className="px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{t('composers.email.recordFiles')}</p>
                    {recordFiles.data!.map((f) => {
                      const on = attachmentIds.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          role="menuitemcheckbox"
                          aria-checked={on}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                          onClick={() => setAttachmentIds((prev) => (on ? prev.filter((id) => id !== f.id) : [...prev, f.id]))}
                        >
                          <Check className={cx('size-3.5 shrink-0', on ? 'text-indigo-600' : 'invisible')} aria-hidden />
                          <span className="min-w-0 flex-1 truncate">{f.fileName}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </Popover>
          <Popover
            className="w-72"
            trigger={({ toggle, open }) => (
              <Button size="sm" variant="ghost" icon={FileText} aria-expanded={open} loading={fill.isPending} onClick={toggle}>
                {t('emailTemplates.picker.button')}
              </Button>
            )}
          >
            {(close) => {
              const list = templates.data ?? [];
              const groups = [
                { label: t('emailTemplates.picker.shared'), items: list.filter((x) => x.shared) },
                { label: t('emailTemplates.picker.personal'), items: list.filter((x) => !x.shared) },
              ].filter((g) => g.items.length > 0);
              return (
                <div className="py-1">
                  {templates.isLoading ? (
                    <div className="flex justify-center py-3">
                      <Spinner />
                    </div>
                  ) : groups.length === 0 ? (
                    <p className="px-3 py-2 text-sm text-slate-500">{t('emailTemplates.picker.empty')}</p>
                  ) : (
                    groups.map((g) => (
                      <div key={g.label} role="group" aria-label={g.label}>
                        <p className="px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{g.label}</p>
                        {g.items.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            className="flex w-full flex-col px-3 py-1.5 text-left hover:bg-slate-50"
                            onClick={() => {
                              close();
                              void pickTemplate(tpl);
                            }}
                          >
                            <span className="truncate text-sm text-slate-700">{tpl.name}</span>
                            <span className="truncate text-xs text-slate-400">{tpl.subject}</span>
                          </button>
                        ))}
                      </div>
                    ))
                  )}
                  <div className="mt-1 border-t border-slate-100 pt-1">
                    <Link to="/settings" className="block px-3 py-1.5 text-xs text-indigo-600 hover:underline">
                      {t('emailTemplates.picker.manage')}
                    </Link>
                  </div>
                </div>
              );
            }}
          </Popover>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSend && trackingAllowed && <Toggle checked={track} onChange={setTrack} label={t('composers.email.track')} />}
          {canSend && (
            <Button size="sm" disabled={send.isPending} onClick={() => send.mutate(true)} title={t('composers.email.logOnlyHelp')}>
              {t('composers.email.logOnly')}
            </Button>
          )}
          <Button type="submit" size="sm" variant="primary" icon={canSend ? Send : undefined} loading={send.isPending}>
            {t(canSend ? 'composers.email.send' : 'composers.email.log')}
          </Button>
        </div>
      </div>
    </form>
  );
}

// ---------- calls ----------

const FINAL = new Set(['completed', 'busy', 'no-answer', 'failed', 'canceled', 'logged']);

function callMessage({ call }: CallState, ownPhone: string | null): string {
  switch (call.status) {
    case 'queued':
      return ownPhone ? t('composers.call.progress.queuedPhone', { phone: ownPhone }) : t('composers.call.progress.queued');
    case 'ringing':
      return call.to !== null ? t('composers.call.progress.ringing', { number: call.to }) : t('composers.call.progress.ringingUnknown');
    case 'in-progress':
      return call.to !== null ? t('composers.call.progress.connected', { number: call.to }) : t('composers.call.progress.connectedUnknown');
    case 'completed':
      return call.durationSeconds ? t('composers.call.progress.endedAfter', { duration: formatDuration(call.durationSeconds) }) : t('composers.call.progress.ended');
    case 'busy':
      return call.to !== null ? t('composers.call.progress.busy', { number: call.to }) : t('composers.call.progress.busyUnknown');
    case 'no-answer':
      return t('integrations.callOutcome.noAnswer');
    case 'canceled':
      return t('composers.call.progress.notConnected');
    default:
      return t('composers.call.progress.failed');
  }
}

function CallProgress({ initial, ownPhone, onClose }: { initial: CallState; ownPhone: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['call', initial.call.id],
    queryFn: () => api.get<CallState>(`/api/calls/${initial.call.id}`),
    initialData: initial,
    refetchInterval: (query) => (FINAL.has(query.state.data?.call.status ?? '') ? false : 2000),
  });
  const state = q.data;
  const final = FINAL.has(state.call.status);
  // The call is logged on the timeline once it rings the other party, and updated when it ends.
  useEffect(() => {
    void invalidateRecordData(qc);
  }, [state.call.status, qc]);
  return (
    <div role="status" className={cx('flex items-center gap-2 rounded-lg px-3 py-2 text-sm', final ? 'bg-slate-100 text-slate-700' : 'bg-sky-50 text-sky-800')}>
      {final ? <PhoneOff className="size-4 shrink-0" aria-hidden /> : <Phone className="size-4 shrink-0 animate-pulse" aria-hidden />}
      <span className="min-w-0 flex-1">{callMessage(state, ownPhone)}</span>
      {final && (
        <button type="button" aria-label={t('common.dismiss')} className="text-slate-400 hover:text-slate-700" onClick={onClose}>
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export function CallComposer({ def, record }: { def: ObjectDef; record: CrmRecord }) {
  const qc = useQueryClient();
  const toast = useToast();
  const status = useIntegrationStatus();
  const phones = contactPoints(def, record, 'phone');
  const [number, setNumber] = useState(phones[0]?.value ?? '');
  const [active, setActive] = useState<CallState | null>(null);
  const [direction, setDirection] = useState<'outbound' | 'inbound'>('outbound');
  const [outcome, setOutcome] = useState('');
  const [minutes, setMinutes] = useState('');
  const [subject, setSubject] = useState('');
  const [notes, setNotes] = useState('');
  const telephony = status.data?.telephony;
  const listId = `phones-${record.id}`;

  const start = useMutation({
    mutationFn: () => api.post<CallState>('/api/calls', { recordId: record.id, phone: number.trim() }),
    onSuccess: setActive,
  });
  const log = useMutation({
    mutationFn: () =>
      api.post<CallState>('/api/calls/log', {
        recordId: record.id,
        direction,
        subject: subject.trim() || null,
        outcome: outcome || null,
        durationSeconds: minutes ? Math.round(Number(minutes) * 60) : null,
        notes: notes.trim() || null,
        phone: number.trim() || null,
      }),
    onSuccess: async () => {
      setSubject('');
      setNotes('');
      setOutcome('');
      setMinutes('');
      await invalidateRecordData(qc);
      toast.success(t('composers.call.logged'));
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    log.mutate();
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <input className="input" aria-label={t('composers.call.phoneNumber')} placeholder={t('composers.call.phoneNumber')} list={listId} value={number} onChange={(e) => setNumber(e.target.value)} />
          <datalist id={listId}>
            {phones.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </datalist>
          {telephony?.provider && (
            <Button
              variant="primary"
              size="sm"
              icon={Phone}
              loading={start.isPending}
              disabled={!telephony.ready || !number.trim() || (!!active && !FINAL.has(active.call.status))}
              onClick={() => start.mutate()}
            >
              {t('composers.call.call')}
            </Button>
          )}
        </div>
        <ErrorBanner error={start.error} />
        {active ? (
          <CallProgress key={active.call.id} initial={active} ownPhone={telephony?.phone ?? null} onClose={() => setActive(null)} />
        ) : telephony?.provider && !telephony.ready ? (
          <p className="text-xs text-slate-500">
            {tx('composers.call.addPhone', {
              link: (
                <Link to="/settings" className="font-medium text-indigo-600 hover:underline">
                  {t('composers.call.addPhoneLink')}
                </Link>
              ),
            })}
          </p>
        ) : telephony?.ready ? (
          <p className="text-xs text-slate-500">{t('composers.call.ready', { phone: telephony.phone ?? '' })}</p>
        ) : null}
      </div>
      <form onSubmit={submit} className="space-y-2 border-t border-slate-100 pt-3" aria-label={t('composers.call.formLabel')}>
        <ErrorBanner error={log.error} />
        <div className="flex flex-wrap gap-2">
          <select className="input h-8 w-auto py-0 text-xs" aria-label={t('composers.call.direction')} value={direction} onChange={(e) => setDirection(e.target.value as 'outbound' | 'inbound')}>
            <option value="outbound">{t('integrations.direction.outbound')}</option>
            <option value="inbound">{t('integrations.direction.inbound')}</option>
          </select>
          <select className="input h-8 w-auto py-0 text-xs" aria-label={t('composers.call.outcome')} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="">{t('composers.call.outcomePlaceholder')}</option>
            {CALL_OUTCOMES.map((o) => (
              <option key={o} value={o}>
                {callOutcomeLabel(o)}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1 text-xs text-slate-500">
            <input className="input h-8 w-16 py-0 text-xs" type="number" min={0} max={1440} step={1} aria-label={t('composers.call.durationLabel')} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            {t('composers.call.minutes')}
          </label>
        </div>
        <input className="input" aria-label={t('record.activity.subject')} placeholder={t('composers.call.subjectPlaceholder')} maxLength={255} value={subject} onChange={(e) => setSubject(e.target.value)} />
        <textarea className="input min-h-16" aria-label={t('record.activity.notes')} placeholder={t('record.activity.whatHappenedPlaceholder')} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div className="flex justify-end">
          <Button type="submit" size="sm" variant={telephony?.provider ? 'secondary' : 'primary'} loading={log.isPending}>
            {t('composers.call.log')}
          </Button>
        </div>
      </form>
    </div>
  );
}

// ---------- text messages ----------

/** Sends a text message to one of the record's numbers; it is logged as an SMS activity, and replies are logged too. */
export function SmsComposer({ def, record }: { def: ObjectDef; record: CrmRecord }) {
  const qc = useQueryClient();
  const toast = useToast();
  const status = useIntegrationStatus();
  const phones = contactPoints(def, record, 'phone');
  const [to, setTo] = useState(() => {
    const mobile = def.fields.find((f) => f.type === 'phone' && /mobile|cell/i.test(f.apiName));
    const value = mobile ? record.fields[mobile.apiName] : null;
    return typeof value === 'string' && value.trim() ? value.trim() : (phones[0]?.value ?? '');
  });
  const [body, setBody] = useState('');
  const number = status.data?.telephony.number;
  const listId = `sms-phones-${record.id}`;
  const length = body.replace(/\r\n?/g, '\n').trim().length;

  const send = useMutation({
    mutationFn: () => api.post<SendSmsResult>('/api/sms', { recordId: record.id, to: to.trim(), body } satisfies SendSmsRequest),
    onSuccess: async () => {
      setBody('');
      await invalidateRecordData(qc);
      toast.success(t('composers.sms.sent'));
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-2" aria-label={t('composers.sms.formLabel')}>
      <ErrorBanner error={send.error} />
      <input className="input" aria-label={t('composers.sms.to')} placeholder={t('composers.call.phoneNumber')} list={listId} value={to} onChange={(e) => setTo(e.target.value)} />
      <datalist id={listId}>
        {phones.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </datalist>
      <textarea
        className="input min-h-20"
        aria-label={t('composers.sms.message')}
        placeholder={t('composers.sms.messagePlaceholder')}
        maxLength={SMS_MAX_LENGTH}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs text-slate-500">{number && t('composers.sms.from', { number })}</p>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-xs text-slate-400 tabular-nums" title={t('composers.sms.lengthHelp')}>
            {t('composers.sms.length', { count: length, max: SMS_MAX_LENGTH })}
          </span>
          <Button type="submit" size="sm" variant="primary" icon={Send} loading={send.isPending} disabled={!to.trim() || !length}>
            {t('composers.sms.send')}
          </Button>
        </div>
      </div>
    </form>
  );
}

// ---------- meetings ----------

const DURATIONS = [15, 30, 45, 60, 90, 120, 240];

function durationLabel(minutes: number): string {
  return minutes < 60 ? t('composers.meeting.minutes', { count: minutes }) : t('composers.meeting.hours', { count: minutes / 60 });
}

const pad = (n: number) => String(n).padStart(2, '0');

function nextHalfHour(): Date {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60);
  return d;
}

export function MeetingComposer({ def, record }: { def: ObjectDef; record: CrmRecord }) {
  const qc = useQueryClient();
  const toast = useToast();
  const accounts = useConnectedAccounts();
  const calendars = (accounts.data ?? []).filter((a) => a.capabilities.exportEvents);
  const [initial] = useState(nextHalfHour);
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState(toDateInput(initial));
  const [time, setTime] = useState(`${pad(initial.getHours())}:${pad(initial.getMinutes())}`);
  const [duration, setDuration] = useState(30);
  const [location, setLocation] = useState('');
  const [attendees, setAttendees] = useState(() => contactPoints(def, record, 'email').slice(0, 1).map((p) => p.value).join(', '));
  const [description, setDescription] = useState('');
  const [accountId, setAccountId] = useState('');
  const [invite, setInvite] = useState(true);

  const create = useMutation({
    mutationFn: () => {
      const start = new Date(`${date}T${time}`);
      if (Number.isNaN(start.getTime())) throw new Error(t('composers.meeting.invalidStart'));
      return api.post<MeetingResult>('/api/meetings', {
        recordId: record.id,
        subject: subject.trim() || `Meeting with ${record.name}`.slice(0, 255),
        start: start.toISOString(),
        end: new Date(start.getTime() + duration * 60_000).toISOString(),
        location: location.trim() || null,
        description: description.trim() || null,
        attendees: splitAddresses(attendees),
        accountId: accountId || null,
        sendInvites: !!accountId && invite,
      });
    },
    onSuccess: async (res) => {
      setSubject('');
      setLocation('');
      setDescription('');
      await invalidateRecordData(qc);
      if (res.calendarError) toast.error(t('composers.meeting.calendarError', { error: res.calendarError }));
      else toast.success(res.calendar ? t('composers.meeting.addedTo', { calendar: calendarLabel(res.calendar.provider) }) : t('composers.meeting.scheduled'));
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-2" aria-label={t('composers.meeting.formLabel')}>
      <ErrorBanner error={create.error} />
      <input className="input" aria-label={t('record.activity.subject')} placeholder={t('composers.meeting.subjectPlaceholder')} maxLength={255} value={subject} onChange={(e) => setSubject(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <input type="date" className="input h-8 w-auto py-0 text-xs" aria-label={t('common.date')} required value={date} onChange={(e) => setDate(e.target.value)} />
        <input type="time" className="input h-8 w-auto py-0 text-xs" aria-label={t('composers.meeting.startTime')} required value={time} onChange={(e) => setTime(e.target.value)} />
        <select className="input h-8 w-auto py-0 text-xs" aria-label={t('composers.meeting.duration')} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
          {DURATIONS.map((m) => (
            <option key={m} value={m}>
              {durationLabel(m)}
            </option>
          ))}
        </select>
      </div>
      <input className="input" aria-label={t('composers.meeting.location')} placeholder={t('composers.meeting.locationPlaceholder')} maxLength={255} value={location} onChange={(e) => setLocation(e.target.value)} />
      <input className="input" aria-label={t('composers.meeting.attendees')} placeholder={t('composers.meeting.attendeesPlaceholder')} value={attendees} onChange={(e) => setAttendees(e.target.value)} />
      <textarea className="input min-h-16" aria-label={t('record.activity.notes')} placeholder={t('composers.meeting.agendaPlaceholder')} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {calendars.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <select className="input h-8 w-auto max-w-48 py-0 text-xs" aria-label={t('composers.meeting.calendar')} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">{t('composers.meeting.onlyInTitoForce')}</option>
              {calendars.map((a) => (
                <option key={a.id} value={a.id}>
                  {calendarLabel(a.provider)} · {a.address ?? a.label}
                </option>
              ))}
            </select>
            {accountId && <Toggle checked={invite} onChange={setInvite} label={t('composers.meeting.invite')} />}
          </div>
        ) : (
          <span />
        )}
        <Button type="submit" size="sm" variant="primary" loading={create.isPending}>
          {t('composers.meeting.submit')}
        </Button>
      </div>
    </form>
  );
}
