import type { ConnectedAccountDTO, ImapAccountRequest, IntegrationProvider, SyncResponse, SyncResult, UnmatchedMailAction, UserDTO } from '@titoforce/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CalendarSync, CircleAlert, Ellipsis, Inbox, type LucideIcon, Mail, Pencil, Phone, Plug, RefreshCw, Trash2, X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, errorMessage } from '../../api.ts';
import { type MessageKey, t, tx } from '../../i18n/index.ts';
import { formatDateTime, relativeTime } from '../../lib/format.ts';
import { invalidateRecordData, useAuth, usePermissions } from '../../lib/hooks.ts';
import { invalidateIntegrations, providerLabel, useConnectedAccounts, useIntegrationStatus } from '../../lib/integrations.ts';
import { useConfirm, useToast } from '../feedback.tsx';
import { Badge, Button, Card, CopyField, cx, ErrorBanner, FormField, IconButton, Loading, MenuItem, Modal, Popover, Toggle } from '../ui.tsx';

const MARK: Record<IntegrationProvider, { icon: LucideIcon; className: string }> = {
  google: { icon: Mail, className: 'bg-rose-50 text-rose-600' },
  microsoft: { icon: Mail, className: 'bg-sky-50 text-sky-600' },
  imap: { icon: Inbox, className: 'bg-slate-100 text-slate-600' },
  ics: { icon: CalendarDays, className: 'bg-violet-50 text-violet-600' },
};

const UNMATCHED: { value: UnmatchedMailAction; label: MessageKey; object?: string }[] = [
  { value: 'ignore', label: 'integrationSettings.unmatched.ignore' },
  { value: 'lead', label: 'integrationSettings.unmatched.lead', object: 'lead' },
  { value: 'case', label: 'integrationSettings.unmatched.case', object: 'case' },
];

function syncSummary({ mail, calendar }: SyncResult): string {
  const emails = mail ? t('integrationSettings.sync.emails', { count: mail.logged }) : null;
  let meetings: string | null = null;
  if (calendar) {
    meetings = t('integrationSettings.sync.meetings', { count: calendar.imported });
    if (calendar.updated) meetings = t('integrationSettings.sync.meetingsUpdated', { meetings, count: calendar.updated });
  }
  if (emails && meetings) return t('integrationSettings.sync.both', { emails, meetings });
  return emails ?? meetings ?? t('integrationSettings.sync.nothing');
}

/** Shows the outcome of a Google or Microsoft sign-in, which returns to Settings with ?connected= or ?integrationError=. */
export function OAuthReturnNotice() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef('');
  const connected = params.get('connected');
  const failure = params.get('integrationError');
  useEffect(() => {
    if (connected === null && failure === null) return;
    const key = params.toString();
    if (handled.current === key) return;
    handled.current = key;
    if (connected) {
      toast.success(t('integrationSettings.connected', { account: connected }));
      void invalidateIntegrations(qc);
    }
    if (failure) setError(failure);
    const next = new URLSearchParams(params);
    next.delete('connected');
    next.delete('integrationError');
    setParams(next, { replace: true });
  }, [connected, failure, params, setParams, toast, qc]);
  if (!error) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-medium">{t('integrationSettings.notConnected')}</span> {error}
      </p>
      <IconButton icon={X} label={t('common.dismiss')} className="-my-1.5 size-7 text-rose-500 hover:bg-rose-100" onClick={() => setError(null)} />
    </div>
  );
}

function SendingMode() {
  const { user } = useAuth();
  const status = useIntegrationStatus();
  const email = status.data?.email;
  if (!email) return null;
  return (
    <p className="text-sm text-slate-600">
      {email.mode === 'account'
        ? tx('integrationSettings.sending.account', { from: <span className="font-medium text-slate-900">{email.from}</span> })
        : email.mode === 'relay'
          ? tx('integrationSettings.sending.relay', { from: <span className="font-medium text-slate-900">{email.from}</span>, replyTo: user.email })
          : t('integrationSettings.sending.log')}
    </p>
  );
}

function AccountRow({ account, sending, onEdit, onReconnect }: { account: ConnectedAccountDTO; sending: boolean; onEdit: () => void; onReconnect: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const perms = usePermissions();
  const Mark = MARK[account.provider];
  const oauth = account.provider === 'google' || account.provider === 'microsoft';
  const url = `/api/integrations/accounts/${account.id}`;
  const update = useMutation({
    mutationFn: (patch: Partial<Pick<ConnectedAccountDTO['settings'], 'syncEmail' | 'syncCalendar' | 'unmatched'>>) => api.patch<ConnectedAccountDTO>(url, patch),
    onSettled: () => invalidateIntegrations(qc),
    onError: (err) => toast.error(errorMessage(err)),
  });
  const sync = useMutation({
    mutationFn: () => api.post<SyncResponse>(`${url}/sync`),
    onSuccess: ({ result }) => {
      if (result.error) toast.error(result.error);
      else toast.success(t('integrationSettings.sync.done', { account: account.label, summary: syncSummary(result) }));
      return invalidateRecordData(qc);
    },
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: () => invalidateIntegrations(qc),
  });
  const remove = useMutation({
    mutationFn: () => api.del(url),
    onSuccess: () => toast.success(t('integrationSettings.account.disconnected', { account: account.label })),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: () => invalidateIntegrations(qc),
  });
  const disconnect = async () => {
    const ok = await confirm({
      title: t('integrationSettings.account.disconnectTitle', { account: account.label }),
      message: t('integrationSettings.account.disconnectMessage'),
      confirmLabel: t('integrationSettings.account.disconnect'),
      danger: true,
    });
    if (ok) remove.mutate();
  };
  const options = UNMATCHED.filter((o) => !o.object || o.value === account.settings.unmatched || perms.canCreate(o.object));
  const busy = account.syncing || sync.isPending;
  const detail = account.provider === 'ics' ? account.settings.feedHost : account.address !== account.label ? account.address : null;

  return (
    <li className="flex flex-wrap items-start gap-3 py-3" aria-label={account.label}>
      <span className={cx('grid size-9 shrink-0 place-items-center rounded-lg', Mark.className)}>
        <Mark.icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-medium text-slate-900">{account.label}</span>
          {busy ? (
            <Badge color="blue">{t('integrationSettings.account.status.syncing')}</Badge>
          ) : account.status === 'error' ? (
            <Badge color="red">{t('integrationSettings.account.status.needsAttention')}</Badge>
          ) : account.lastError ? (
            <Badge color="yellow">{t('integrationSettings.account.status.lastSyncFailed')}</Badge>
          ) : !account.lastSyncAt ? (
            <Badge color="gray">{t('integrationSettings.account.status.waiting')}</Badge>
          ) : null}
          {sending && <Badge color="green">{t('integrationSettings.account.status.sending')}</Badge>}
          {account.inbox && <Badge color="purple">{t('integrationSettings.account.inbox', { name: account.inbox.name })}</Badge>}
        </div>
        <p className="truncate text-xs text-slate-500">
          {providerLabel(account.provider)}
          {detail && ` · ${detail}`}
          {account.lastSyncAt && (
            <>
              {' '}
              · {tx('integrationSettings.account.synced', { time: <span title={formatDateTime(account.lastSyncAt)}>{relativeTime(account.lastSyncAt)}</span> })}
            </>
          )}
        </p>
        {account.lastError && <p className="text-xs break-words text-rose-700">{account.lastError}</p>}
        {account.inbox ? (
          <p className="text-xs text-slate-500">
            {perms.isAdmin
              ? tx('integrationSettings.account.inboxManagedAdmin', {
                  link: (
                    <Link to="/setup/shared-inboxes" className="font-medium text-indigo-600 hover:underline">
                      {t('integrationSettings.account.inboxSetupLink')}
                    </Link>
                  ),
                })
              : t('integrationSettings.account.inboxManaged')}
          </p>
        ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5">
          {account.capabilities.syncEmail && (
            <Toggle
              checked={account.settings.syncEmail}
              disabled={update.isPending}
              onChange={(v) => update.mutate({ syncEmail: v })}
              label={t('integrationSettings.account.logEmails')}
            />
          )}
          {account.capabilities.calendar && (
            <Toggle
              checked={account.settings.syncCalendar}
              disabled={update.isPending}
              onChange={(v) => update.mutate({ syncCalendar: v })}
              label={t('integrationSettings.account.importMeetings')}
            />
          )}
          {account.capabilities.syncEmail && account.settings.syncEmail && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              {t('integrationSettings.unmatched.label')}
              <select
                className="input h-8 w-auto py-0 text-sm"
                value={account.settings.unmatched}
                disabled={update.isPending}
                onChange={(e) => update.mutate({ unmatched: e.target.value as UnmatchedMailAction })}
              >
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(o.label)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        )}
      </div>
      <div className="flex items-center gap-1">
        {oauth && account.status === 'error' ? (
          <Button size="sm" variant="primary" onClick={onReconnect}>
            {t('integrationSettings.account.reconnect')}
          </Button>
        ) : (
          <Button
            size="sm"
            icon={RefreshCw}
            loading={sync.isPending}
            disabled={account.syncing}
            onClick={() => sync.mutate()}
            aria-label={t('integrationSettings.account.syncNowLabel', { account: account.label })}
          >
            {t('integrationSettings.account.syncNow')}
          </Button>
        )}
        <Popover
          align="right"
          className="w-48"
          trigger={({ toggle, open }) => (
            <IconButton icon={Ellipsis} label={t('integrationSettings.account.more', { account: account.label })} aria-expanded={open} onClick={toggle} />
          )}
        >
          {(close) => (
            <div className="py-1">
              {account.provider === 'imap' && (
                <MenuItem
                  icon={Pencil}
                  onClick={() => {
                    close();
                    onEdit();
                  }}
                >
                  {t('integrationSettings.account.editSettings')}
                </MenuItem>
              )}
              {oauth && (
                <MenuItem
                  icon={RefreshCw}
                  onClick={() => {
                    close();
                    onReconnect();
                  }}
                >
                  {t('integrationSettings.account.signInAgain')}
                </MenuItem>
              )}
              {!account.inbox && (
                <MenuItem
                  icon={Trash2}
                  danger
                  onClick={() => {
                    close();
                    void disconnect();
                  }}
                >
                  {t('integrationSettings.account.disconnect')}
                </MenuItem>
              )}
            </div>
          )}
        </Popover>
      </div>
    </li>
  );
}

/** Mail servers whose names do not follow imap.<domain> / smtp.<domain>. */
const MAIL_SERVERS: Record<string, { imap: string; smtp: string; smtpPort: number }> = {
  'icloud.com': { imap: 'imap.mail.me.com', smtp: 'smtp.mail.me.com', smtpPort: 587 },
  'me.com': { imap: 'imap.mail.me.com', smtp: 'smtp.mail.me.com', smtpPort: 587 },
  'mac.com': { imap: 'imap.mail.me.com', smtp: 'smtp.mail.me.com', smtpPort: 587 },
  'yahoo.com': { imap: 'imap.mail.yahoo.com', smtp: 'smtp.mail.yahoo.com', smtpPort: 465 },
};

function ImapModal({ account, onClose }: { account?: ConnectedAccountDTO; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const perms = usePermissions();
  const s = account?.settings;
  const [address, setAddress] = useState(account?.address ?? '');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState(s?.username && s.username !== account?.address ? s.username : '');
  const [imapHost, setImapHost] = useState(s?.imapHost ?? '');
  const [imapPort, setImapPort] = useState(String(s?.imapPort ?? 993));
  const [imapSecure, setImapSecure] = useState(s?.imapSecure ?? true);
  const [smtpHost, setSmtpHost] = useState(s?.smtpHost ?? '');
  const [smtpPort, setSmtpPort] = useState(String(s?.smtpPort ?? 465));
  const [smtpSecure, setSmtpSecure] = useState(s?.smtpSecure ?? true);
  const [syncEmail, setSyncEmail] = useState(s?.syncEmail ?? true);
  const [unmatched, setUnmatched] = useState<UnmatchedMailAction>(s?.unmatched ?? 'ignore');

  const guessServers = () => {
    const domain = address.split('@')[1]?.trim().toLowerCase();
    if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return;
    const known = MAIL_SERVERS[domain];
    if (!imapHost) setImapHost(known?.imap ?? `imap.${domain}`);
    if (!smtpHost) {
      setSmtpHost(known?.smtp ?? `smtp.${domain}`);
      const port = known?.smtpPort ?? 465;
      setSmtpPort(String(port));
      setSmtpSecure(port === 465);
    }
  };
  const save = useMutation({
    mutationFn: () => {
      const smtp = smtpHost.trim();
      const body: ImapAccountRequest = {
        address: address.trim(),
        username: username.trim() || null,
        password,
        imapHost: imapHost.trim(),
        imapPort: Number(imapPort),
        imapSecure,
        smtpHost: smtp || null,
        smtpPort: smtp ? Number(smtpPort) : null,
        smtpSecure: smtp ? smtpSecure : null,
        syncEmail,
        unmatched,
      };
      return account ? api.put<ConnectedAccountDTO>(`/api/integrations/imap/${account.id}`, body) : api.post<ConnectedAccountDTO>('/api/integrations/imap', body);
    },
    onSuccess: async (a) => {
      await invalidateIntegrations(qc);
      toast.success(account ? t('integrationSettings.imap.updated', { account: a.label }) : t('integrationSettings.connected', { account: a.label }));
      onClose();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={account ? t('integrationSettings.imap.editTitle', { account: account.label }) : t('integrationSettings.imap.title')}
      footer={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" type="submit" form="imap-form" loading={save.isPending}>
            {account ? t('common.save') : t('integrationSettings.imap.connect')}
          </Button>
        </>
      }
    >
      <form id="imap-form" onSubmit={submit} className="space-y-4" aria-label={t('integrationSettings.imap.form')}>
        <p className="text-sm text-slate-600">{t('integrationSettings.imap.intro')}</p>
        <ErrorBanner error={save.error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('integrationSettings.imap.address')} htmlFor="imap-address" required>
            <input id="imap-address" className="input" type="email" autoComplete="email" required value={address} onChange={(e) => setAddress(e.target.value)} onBlur={guessServers} />
          </FormField>
          <FormField label={t('common.password')} htmlFor="imap-password" required={!account} help={account ? t('integrationSettings.imap.keepPassword') : undefined}>
            <input id="imap-password" className="input" type="password" autoComplete="off" required={!account} value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
        </div>
        <FormField label={t('integrationSettings.imap.username')} htmlFor="imap-username" help={t('integrationSettings.imap.usernameHelp')}>
          <input id="imap-username" className="input" autoComplete="off" value={username} onChange={(e) => setUsername(e.target.value)} />
        </FormField>
        <fieldset className="space-y-2">
          <legend className="label">{t('integrationSettings.imap.incoming')}</legend>
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="input min-w-0 flex-1"
              aria-label={t('integrationSettings.imap.imapServer')}
              placeholder="imap.example.com"
              required
              value={imapHost}
              onChange={(e) => setImapHost(e.target.value)}
            />
            <input
              className="input w-20"
              aria-label={t('integrationSettings.imap.imapPort')}
              type="number"
              min={1}
              max={65535}
              required
              value={imapPort}
              onChange={(e) => setImapPort(e.target.value)}
            />
            <Toggle checked={imapSecure} onChange={setImapSecure} label="SSL/TLS" />
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="label">{t('integrationSettings.imap.outgoing')}</legend>
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="input min-w-0 flex-1"
              aria-label={t('integrationSettings.imap.smtpServer')}
              placeholder="smtp.example.com"
              value={smtpHost}
              onChange={(e) => setSmtpHost(e.target.value)}
            />
            <input
              className="input w-20"
              aria-label={t('integrationSettings.imap.smtpPort')}
              type="number"
              min={1}
              max={65535}
              required={!!smtpHost.trim()}
              value={smtpPort}
              onChange={(e) => setSmtpPort(e.target.value)}
            />
            <Toggle checked={smtpSecure} onChange={setSmtpSecure} label="SSL/TLS" />
          </div>
          <p className="text-xs text-slate-500">{t('integrationSettings.imap.smtpHelp')}</p>
        </fieldset>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4">
          <Toggle checked={syncEmail} onChange={setSyncEmail} label={t('integrationSettings.imap.logEmails')} />
          {syncEmail && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              {t('integrationSettings.unmatched.label')}
              <select className="input h-8 w-auto py-0 text-sm" value={unmatched} onChange={(e) => setUnmatched(e.target.value as UnmatchedMailAction)}>
                {UNMATCHED.filter((o) => !o.object || o.value === unmatched || perms.canCreate(o.object)).map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(o.label)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </form>
    </Modal>
  );
}

function IcsModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const save = useMutation({
    mutationFn: () => api.post<ConnectedAccountDTO>('/api/integrations/ics', { url: url.trim(), label: label.trim() || null }),
    onSuccess: async (a) => {
      await invalidateIntegrations(qc);
      toast.success(t('integrationSettings.ics.subscribed', { account: a.label }));
      onClose();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('integrationSettings.ics.title')}
      footer={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" type="submit" form="ics-form" loading={save.isPending}>
            {t('integrationSettings.ics.subscribe')}
          </Button>
        </>
      }
    >
      <form id="ics-form" onSubmit={submit} className="space-y-4" aria-label={t('integrationSettings.ics.form')}>
        <p className="text-sm text-slate-600">{t('integrationSettings.ics.intro')}</p>
        <ErrorBanner error={save.error} />
        <FormField label={t('integrationSettings.ics.url')} htmlFor="ics-url" required>
          <input
            id="ics-url"
            className="input"
            type="text"
            inputMode="url"
            required
            placeholder={t('integrationSettings.ics.urlPlaceholder')}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </FormField>
        <FormField label={t('common.name')} htmlFor="ics-label" help={t('integrationSettings.ics.nameHelp')}>
          <input id="ics-label" className="input" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} />
        </FormField>
      </form>
    </Modal>
  );
}

type Dialog = { kind: 'imap'; account?: ConnectedAccountDTO } | { kind: 'ics' } | null;

/** Mailboxes and calendars the user has connected, and buttons to connect more. */
export function ConnectedAccountsCard() {
  const status = useIntegrationStatus();
  const accounts = useConnectedAccounts({ poll: true });
  const [dialog, setDialog] = useState<Dialog>(null);
  const oauth = status.data?.oauth;
  const start = useMutation({
    mutationFn: (provider: 'google' | 'microsoft') => api.post<{ url: string }>(`/api/integrations/oauth/${provider}/start`),
    onSuccess: ({ url }) => window.location.assign(url),
  });
  const list = accounts.data ?? [];
  const interval = status.data?.syncIntervalMinutes;

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Plug className="size-4 text-slate-400" aria-hidden />
          {t('integrationSettings.accounts.title')}
        </span>
      }
    >
      <div className="space-y-3">
        <SendingMode />
        <ErrorBanner error={accounts.error ?? start.error} />
        {accounts.isLoading ? (
          <Loading />
        ) : list.length > 0 ? (
          <ul className="divide-y divide-slate-100 border-y border-slate-100" aria-label={t('integrationSettings.accounts.list')}>
            {list.map((a) => (
              <AccountRow
                key={a.id}
                account={a}
                sending={status.data?.email.accountId === a.id}
                onEdit={() => setDialog({ kind: 'imap', account: a })}
                onReconnect={() => start.mutate(a.provider as 'google' | 'microsoft')}
              />
            ))}
          </ul>
        ) : null}
        <p className="text-xs text-slate-500">{interval ? t('integrationSettings.accounts.helpInterval', { count: interval }) : t('integrationSettings.accounts.help')}</p>
        <div className="flex flex-wrap gap-2">
          {oauth?.google && (
            <Button icon={Mail} loading={start.isPending && start.variables === 'google'} onClick={() => start.mutate('google')}>
              {t('integrationSettings.accounts.connectGoogle')}
            </Button>
          )}
          {oauth?.microsoft && (
            <Button icon={Mail} loading={start.isPending && start.variables === 'microsoft'} onClick={() => start.mutate('microsoft')}>
              {t('integrationSettings.accounts.connectMicrosoft')}
            </Button>
          )}
          <Button icon={Inbox} onClick={() => setDialog({ kind: 'imap' })}>
            {t('integrationSettings.accounts.connectImap')}
          </Button>
          <Button icon={CalendarSync} onClick={() => setDialog({ kind: 'ics' })}>
            {t('integrationSettings.accounts.subscribeCalendar')}
          </Button>
        </div>
      </div>
      {dialog?.kind === 'imap' && <ImapModal account={dialog.account} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'ics' && <IcsModal onClose={() => setDialog(null)} />}
    </Card>
  );
}

/** The user's own phone: click-to-call rings it first, and inbound calls are forwarded to it. */
export function PhoneCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const status = useIntegrationStatus();
  const [phone, setPhone] = useState(user.phone ?? '');
  const telephony = status.data?.telephony;
  const save = useMutation({
    mutationFn: (value: string | null) => api.put<UserDTO>('/api/integrations/phone', { phone: value }),
    onSuccess: async (u) => {
      setPhone(u.phone ?? '');
      await Promise.all([qc.invalidateQueries({ queryKey: ['session'] }), invalidateIntegrations(qc)]);
      toast.success(u.phone ? t('integrationSettings.phone.saved') : t('integrationSettings.phone.removed'));
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(phone.trim() || null);
  };
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Phone className="size-4 text-slate-400" aria-hidden />
          {t('integrationSettings.phone.title')}
        </span>
      }
    >
      <form onSubmit={submit} className="space-y-3" aria-label={t('integrationSettings.phone.title')}>
        <ErrorBanner error={save.error} />
        <FormField label={t('integrationSettings.phone.label')} htmlFor="my-phone" help={t('integrationSettings.phone.help')}>
          <input id="my-phone" className="input" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} />
        </FormField>
        <p className="text-xs text-slate-500">
          {telephony?.provider
            ? telephony.number !== null
              ? t('integrationSettings.phone.twilio', { number: telephony.number })
              : t('integrationSettings.phone.twilioNoNumber')
            : t('integrationSettings.phone.off')}
        </p>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" loading={save.isPending && save.variables !== null} disabled={phone.trim() === (user.phone ?? '')}>
            {t('common.save')}
          </Button>
          {user.phone && (
            <Button variant="ghost" loading={save.isPending && save.variables === null} onClick={() => save.mutate(null)}>
              {t('common.remove')}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

/** A private iCal link to the user's meetings, calls and tasks for calendar apps. */
export function CalendarFeedCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const status = useIntegrationStatus();
  const [url, setUrl] = useState<string | null>(null);
  const enabled = status.data?.calendarFeed.enabled ?? false;
  const create = useMutation({
    mutationFn: () => api.post<{ url: string }>('/api/integrations/calendar-feed'),
    onSuccess: (r) => {
      setUrl(r.url);
      return invalidateIntegrations(qc);
    },
  });
  const remove = useMutation({
    mutationFn: () => api.del('/api/integrations/calendar-feed'),
    onSuccess: () => {
      setUrl(null);
      toast.success(t('integrationSettings.feed.turnedOff'));
      return invalidateIntegrations(qc);
    },
  });
  const renew = async () => {
    if (
      await confirm({
        title: t('integrationSettings.feed.renewTitle'),
        message: t('integrationSettings.feed.renewMessage'),
        confirmLabel: t('integrationSettings.feed.renew'),
      })
    )
      create.mutate();
  };
  const turnOff = async () => {
    if (
      await confirm({
        title: t('integrationSettings.feed.turnOffTitle'),
        message: t('integrationSettings.feed.turnOffMessage'),
        confirmLabel: t('integrationSettings.feed.turnOff'),
        danger: true,
      })
    )
      remove.mutate();
  };
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <CalendarDays className="size-4 text-slate-400" aria-hidden />
          {t('integrationSettings.feed.title')}
        </span>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-600">{t('integrationSettings.feed.help')}</p>
        <ErrorBanner error={create.error ?? remove.error} />
        {url ? (
          <div className="space-y-1.5">
            <CopyField value={url} label={t('integrationSettings.feed.title')} />
            <p className="text-xs text-amber-700">{t('integrationSettings.feed.copyNow')}</p>
          </div>
        ) : enabled ? (
          <p className="flex items-center gap-2 text-sm text-slate-700">
            <Badge color="green">{t('integrationSettings.feed.on')}</Badge>
            {t('integrationSettings.feed.active')}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {enabled || url ? (
            <>
              <Button loading={create.isPending} onClick={() => void renew()}>
                {t('integrationSettings.feed.renew')}
              </Button>
              <Button variant="ghost" loading={remove.isPending} onClick={() => void turnOff()}>
                {t('integrationSettings.feed.turnOff')}
              </Button>
            </>
          ) : (
            <Button variant="primary" loading={create.isPending} disabled={status.isLoading} onClick={() => create.mutate()}>
              {t('integrationSettings.feed.create')}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
