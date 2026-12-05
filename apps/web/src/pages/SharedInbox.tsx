import type { ConversationUpdate, InboxConversationDetail, InboxConversationDTO, InboxMessageDTO, InboxReplyRequest, SendEmailResult } from '@titoforce/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CircleCheck, Mails, Paperclip, RotateCcw, Send, UserPlus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api, errorMessage, qs } from '../api.ts';
import { useToast } from '../components/feedback.tsx';
import { downloadUrl } from '../components/record/RecordFiles.tsx';
import { Avatar, Badge, Button, cx, EmptyState, ErrorBanner, Loading, Toggle } from '../components/ui.tsx';
import { t, tx } from '../i18n/index.ts';
import { formatDateTime, relativeTime } from '../lib/format.ts';
import { invalidateRecordData, useAuth } from '../lib/hooks.ts';
import { formatBytes, splitAddresses, useIntegrationStatus } from '../lib/integrations.ts';

/** Conversations per page (the server's page size). */
const PAGE = 100;

type StatusFilter = 'open' | 'done' | 'all';
type AssigneeFilter = 'any' | 'me' | 'none';

/** List filters live in the URL, so they survive opening a conversation and going back. */
function useFilters() {
  const [params, setParams] = useSearchParams();
  const s = params.get('status');
  const a = params.get('assignee');
  const status: StatusFilter = s === 'done' || s === 'all' ? s : 'open';
  const assignee: AssigneeFilter = a === 'me' || a === 'none' ? a : 'any';
  const inboxId = params.get('inbox') ?? '';
  const set = (patch: { status?: StatusFilter; assignee?: AssigneeFilter; inbox?: string }) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (!v || (k === 'status' && v === 'open') || (k === 'assignee' && v === 'any')) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };
  const search = params.toString();
  return { status, assignee, inboxId, set, suffix: search ? `?${search}` : '' };
}

const who = (c: InboxConversationDTO) => c.counterpartName || c.counterpart || t('inbox.unknownSender');

function ConversationRow({ c, active, suffix, showInbox }: { c: InboxConversationDTO; active: boolean; suffix: string; showInbox: boolean }) {
  const waiting = c.status === 'open' && c.lastDirection === 'inbound';
  return (
    <li>
      <Link
        to={`/inbox/${c.id}${suffix}`}
        aria-current={active ? 'page' : undefined}
        className={cx('block border-l-2 px-4 py-3', active ? 'border-indigo-600 bg-indigo-50/70' : 'border-transparent hover:bg-slate-50')}
      >
        <div className="flex items-baseline gap-2">
          <span className={cx('min-w-0 flex-1 truncate text-sm', waiting ? 'font-semibold text-slate-900' : 'font-medium text-slate-700')}>{who(c)}</span>
          <span className="shrink-0 text-xs text-slate-400" title={formatDateTime(c.lastMessageAt)}>
            {relativeTime(c.lastMessageAt)}
          </span>
        </div>
        <p className={cx('truncate text-sm', waiting ? 'text-slate-800' : 'text-slate-500')}>{c.subject}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          {waiting && <Badge color="yellow">{t('inbox.waiting')}</Badge>}
          {c.status === 'done' && <Badge color="green">{t('inbox.status.done')}</Badge>}
          {showInbox && <Badge color="purple">{c.inbox.name}</Badge>}
          <span className="truncate">{c.assignee ? c.assignee.name : t('inbox.unassigned')}</span>
          {c.messageCount > 1 && <span className="shrink-0">· {t('inbox.messageCount', { count: c.messageCount })}</span>}
        </div>
      </Link>
    </li>
  );
}

function ConversationList({ activeId }: { activeId?: string }) {
  const { status, assignee, inboxId, set, suffix } = useFilters();
  const integ = useIntegrationStatus();
  const inboxes = integ.data?.inboxes ?? [];
  const q = useInfiniteQuery({
    queryKey: ['inbox', 'conversations', { status, assignee, inboxId }],
    queryFn: ({ pageParam }) =>
      api.get<InboxConversationDTO[]>(
        `/api/inbox/conversations${qs({ inboxId, status: status === 'all' ? null : status, assignee, before: pageParam?.before, beforeId: pageParam?.beforeId })}`,
      ),
    initialPageParam: null as { before: string; beforeId: string } | null,
    getNextPageParam: (last) => {
      const end = last[last.length - 1];
      return last.length < PAGE || !end ? undefined : { before: end.lastMessageAt, beforeId: end.id };
    },
    refetchInterval: 30_000,
  });
  const rows = q.data?.pages.flat() ?? [];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-slate-200 px-4 pt-4 pb-3">
        <h1 className="text-base font-semibold text-slate-900">{t('inbox.title')}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label={t('common.status')} className="flex rounded-lg bg-slate-100 p-0.5">
            {(['open', 'done', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={status === s}
                onClick={() => set({ status: s })}
                className={cx('rounded-md px-2.5 py-1 text-xs font-medium', status === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
              >
                {t(`inbox.filter.${s}`)}
              </button>
            ))}
          </div>
          <select className="input h-7 w-auto min-w-0 py-0 text-xs" aria-label={t('inbox.filter.assignee')} value={assignee} onChange={(e) => set({ assignee: e.target.value as AssigneeFilter })}>
            <option value="any">{t('inbox.filter.anyone')}</option>
            <option value="me">{t('inbox.filter.me')}</option>
            <option value="none">{t('inbox.unassigned')}</option>
          </select>
          {inboxes.length > 1 && (
            <select className="input h-7 w-auto min-w-0 py-0 text-xs" aria-label={t('inbox.filter.inbox')} value={inboxId} onChange={(e) => set({ inbox: e.target.value })}>
              <option value="">{t('inbox.filter.allInboxes')}</option>
              {inboxes.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ErrorBanner error={q.error} className="m-3" />
        {q.isLoading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <EmptyState icon={Mails} title={t(status === 'open' ? 'inbox.emptyOpen' : 'inbox.empty')} />
        ) : (
          <>
            <ul className="divide-y divide-slate-100" aria-label={t('inbox.conversations')}>
              {rows.map((c) => (
                <ConversationRow key={c.id} c={c} active={c.id === activeId} suffix={suffix} showInbox={inboxes.length > 1 && !inboxId} />
              ))}
            </ul>
            {q.hasNextPage && (
              <div className="flex justify-center p-3">
                <Button size="sm" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
                  {t('inbox.loadMore')}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Message({ m }: { m: InboxMessageDTO }) {
  const outbound = m.direction === 'outbound';
  const recipients = [...m.to, ...m.cc].join(', ');
  return (
    <article className={cx('rounded-xl border p-4', outbound ? 'border-indigo-100 bg-indigo-50/40' : 'border-slate-200 bg-white')} aria-label={t('inbox.messageFrom', { sender: m.fromName || m.from })}>
      <header className="flex items-start gap-2.5">
        <Avatar name={m.fromName || m.from} size="sm" color={outbound ? 'indigo' : 'gray'} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-slate-900">
            <span className="font-medium">{m.fromName || m.from}</span>
            {m.fromName && <span className="text-slate-500"> &lt;{m.from}&gt;</span>}
          </p>
          <p className="truncate text-xs text-slate-500" title={recipients}>
            {t('integrations.to', { recipients })}
          </p>
        </div>
        <span className="shrink-0 text-xs text-slate-400" title={formatDateTime(m.sentAt)}>
          {relativeTime(m.sentAt)}
        </span>
      </header>
      <div className="mt-3 text-sm break-words whitespace-pre-wrap text-slate-700">{m.body.trim() || <span className="text-slate-400 italic">{t('inbox.noText')}</span>}</div>
      {m.attachments.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1" aria-label={t('inbox.attachments')}>
          {m.attachments.map((a) => (
            <li key={a.id} className="max-w-full">
              <a href={downloadUrl(a.id)} download={a.fileName} className="inline-flex max-w-full items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-200">
                <Paperclip className="size-3 shrink-0" aria-hidden />
                <span className="truncate">{a.fileName}</span>
                <span className="text-slate-400">{formatBytes(a.size)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function ReplyBox({ c }: { c: InboxConversationDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const integ = useIntegrationStatus();
  const trackingAllowed = integ.data?.emailTracking ?? false;
  const [body, setBody] = useState('');
  const [cc, setCc] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [track, setTrack] = useState(true);
  // Same rule as the server: the sender of the latest message from outside, or the counterpart.
  const to = [...c.messages].reverse().find((m) => m.direction === 'inbound')?.from ?? c.counterpart;
  const send = useMutation({
    mutationFn: (done: boolean) => {
      const input: InboxReplyRequest = { body, cc: splitAddresses(cc), done, ...(trackingAllowed ? { track } : {}) };
      return api.post<SendEmailResult>(`/api/inbox/conversations/${c.id}/reply`, input);
    },
    onSuccess: async (_r, done) => {
      setBody('');
      setCc('');
      setShowCc(false);
      await Promise.all([qc.invalidateQueries({ queryKey: ['inbox'] }), invalidateRecordData(qc)]);
      toast.success(t(done ? 'inbox.reply.sentDone' : 'inbox.reply.sent'));
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate(false);
  };
  const inbox = integ.data?.inboxes.find((i) => i.id === c.inbox.id);
  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3" aria-label={t('inbox.reply.label')}>
      <p className="truncate text-xs text-slate-500">
        {t('inbox.reply.fromTo', { from: inbox?.address ?? c.inbox.name, to: to ?? '' })}
        {!showCc && (
          <button type="button" className="ml-2 font-medium text-indigo-600 hover:underline" onClick={() => setShowCc(true)}>
            {t('composers.email.cc')}
          </button>
        )}
      </p>
      {showCc && <input className="input" aria-label={t('composers.email.cc')} placeholder={t('composers.email.cc')} value={cc} onChange={(e) => setCc(e.target.value)} />}
      <ErrorBanner error={send.error} />
      <textarea className="input min-h-28" required aria-label={t('inbox.reply.message')} placeholder={t('inbox.reply.placeholder')} value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-400">
          {c.record &&
            tx('inbox.reply.attachHint', {
              link: (
                <Link to={`/r/${c.record.id}`} className="text-indigo-600 hover:underline">
                  {c.record.name}
                </Link>
              ),
            })}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {trackingAllowed && <Toggle checked={track} onChange={setTrack} label={t('composers.email.track')} />}
          {c.status === 'open' && (
            <Button size="sm" disabled={send.isPending || !body.trim()} onClick={() => send.mutate(true)}>
              {t('inbox.reply.sendDone')}
            </Button>
          )}
          <Button type="submit" size="sm" variant="primary" icon={Send} loading={send.isPending} disabled={!body.trim()}>
            {t('composers.email.send')}
          </Button>
        </div>
      </div>
    </form>
  );
}

function ConversationView({ id }: { id: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const { suffix } = useFilters();
  const key = ['inbox', 'conversation', id];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<InboxConversationDetail>(`/api/inbox/conversations/${id}`), refetchInterval: 30_000 });
  const update = useMutation({
    mutationFn: (patch: ConversationUpdate) => api.patch<InboxConversationDetail>(`/api/inbox/conversations/${id}`, patch),
    onSuccess: async (c, patch) => {
      qc.setQueryData(key, c);
      await qc.invalidateQueries({ queryKey: ['inbox', 'conversations'] });
      if (patch.status) toast.success(t(patch.status === 'done' ? 'inbox.markedDone' : 'inbox.reopened'));
      else toast.success(c.assignee ? t('inbox.assigned', { name: c.assignee.name }) : t('inbox.unassignedToast'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) {
    return (
      <div className="p-6">
        <ErrorBanner error={q.error ?? t('inbox.notFound')} />
      </div>
    );
  }
  const c = q.data;
  const choices = c.assignee && !c.assignees.some((u) => u.id === c.assignee!.id) ? [...c.assignees, c.assignee] : c.assignees;
  const canTake = c.assignee?.id !== user.id && c.assignees.some((u) => u.id === user.id);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="space-y-2 border-b border-slate-200 bg-white px-5 py-4">
        <Link to={`/inbox${suffix}`} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 @4xl:hidden">
          <ArrowLeft className="size-3.5" aria-hidden />
          {t('inbox.back')}
        </Link>
        <div className="flex flex-wrap items-start gap-2">
          <h2 className="min-w-0 flex-1 text-lg font-semibold break-words text-slate-900">{c.subject}</h2>
          <Badge color={c.status === 'done' ? 'green' : 'yellow'}>{t(`inbox.status.${c.status}`)}</Badge>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
          <span className="truncate">{c.counterpartName && c.counterpart ? `${c.counterpartName} <${c.counterpart}>` : who(c)}</span>
          <Badge color="purple">{c.inbox.name}</Badge>
        </p>
        <p className="text-xs text-slate-500">
          {c.record
            ? tx('inbox.loggedOn', {
                record: (
                  <Link to={`/r/${c.record.id}`} className="font-medium text-indigo-600 hover:underline">
                    {c.record.name}
                  </Link>
                ),
              })
            : t('inbox.noRecord')}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            {t('inbox.assignee')}
            <select
              className="input h-7 w-auto min-w-0 py-0 text-xs"
              value={c.assignee?.id ?? ''}
              disabled={update.isPending}
              onChange={(e) => update.mutate({ assigneeId: e.target.value || null })}
            >
              <option value="">{t('inbox.unassigned')}</option>
              {choices.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          {canTake && (
            <Button size="sm" variant="ghost" icon={UserPlus} disabled={update.isPending} onClick={() => update.mutate({ assigneeId: user.id })}>
              {t('inbox.assignToMe')}
            </Button>
          )}
          {c.status === 'open' ? (
            <Button size="sm" icon={CircleCheck} disabled={update.isPending} onClick={() => update.mutate({ status: 'done' })}>
              {t('inbox.markDone')}
            </Button>
          ) : (
            <Button size="sm" icon={RotateCcw} disabled={update.isPending} onClick={() => update.mutate({ status: 'open' })}>
              {t('inbox.reopen')}
            </Button>
          )}
        </div>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-5">
        {c.messages.map((m) => (
          <Message key={m.id} m={m} />
        ))}
        {c.record ? <ReplyBox key={c.id} c={c} /> : <p className="rounded-lg bg-white px-3 py-2 text-sm text-slate-500">{t('inbox.reply.noRecord')}</p>}
      </div>
    </div>
  );
}

/** The shared inboxes the user works in: conversations on the left, the open one on the right (one at a time on narrow screens). */
export default function SharedInbox() {
  const { id } = useParams();
  const integ = useIntegrationStatus();
  if (integ.isLoading) return <Loading />;
  if (!integ.data?.inboxes.length) {
    return (
      <div className="p-6">
        <EmptyState icon={Mails} title={t('inbox.noInboxes')}>
          {t('inbox.noInboxesHelp')}
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-0">
      <aside className={cx('min-h-0 w-full flex-col border-slate-200 bg-white @4xl:flex @4xl:w-96 @4xl:shrink-0 @4xl:border-r', id ? 'hidden' : 'flex')} aria-label={t('inbox.title')}>
        <ConversationList activeId={id} />
      </aside>
      <section className={cx('min-w-0 flex-1 flex-col', id ? 'flex' : 'hidden @4xl:flex')} aria-label={t('inbox.conversation')}>
        {id ? (
          <ConversationView key={id} id={id} />
        ) : (
          <div className="grid flex-1 place-items-center">
            <EmptyState icon={Mails} title={t('inbox.pick')} />
          </div>
        )}
      </section>
    </div>
  );
}
