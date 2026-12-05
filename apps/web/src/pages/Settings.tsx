import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AccessLevel, MfaEnrollment, MfaStatus, SessionInfo } from '@titoforce/shared';
import { Bot, Check, FileText, KeyRound, Languages, LayoutGrid, RefreshCw, ShieldCheck, ShieldOff, Smartphone, TriangleAlert, UserRound } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ApiError, api } from '../api.ts';
import { EmailTemplateList } from '../components/EmailTemplates.tsx';
import { useToast } from '../components/feedback.tsx';
import { AuthenticatorSetup, CodeField, RecoveryCodes } from '../components/mfa.tsx';
import { CalendarFeedCard, ConnectedAccountsCard, OAuthReturnNotice, PhoneCard } from '../components/settings/IntegrationSettings.tsx';
import { Avatar, Badge, Button, Card, cx, ErrorBanner, FormField, KeyValue, Loading, Modal, ObjectTile } from '../components/ui.tsx';
import { browserLocale, forgetStoredLocale, isLocale, type Locale, LOCALES, type MessageKey, setLocale, t, tx } from '../i18n/index.ts';
import { formatDateTime } from '../lib/format.ts';
import { objectPerm, useAiStatus, useApps, useAuth, useCurrentApp, useObjects, usePermissions } from '../lib/hooks.ts';

const LEVEL: Record<Exclude<AccessLevel, 'none'>, { label: MessageKey; color: string }> = {
  all: { label: 'settings.access.all', color: 'green' },
  own: { label: 'settings.access.own', color: 'blue' },
};

function Level({ level }: { level: AccessLevel }) {
  if (level === 'none') return <span className="text-slate-300">—</span>;
  const l = LEVEL[level];
  return <Badge color={l.color}>{t(l.label)}</Badge>;
}

function PasswordCard() {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const status = useQuery({ queryKey: ['mfa'], queryFn: () => api.get<MfaStatus>('/api/auth/mfa') });
  const mismatch = confirm.length > 0 && next !== confirm;
  const change = useMutation({
    mutationFn: () => api.post('/api/auth/password', { current, next }),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setConfirm('');
      toast.success(t('settings.password.changed'));
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 8 || next !== confirm) return;
    change.mutate();
  };
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <KeyRound className="size-4 text-slate-400" aria-hidden />
          {t('settings.password.title')}
        </span>
      }
    >
      {status.data?.hasPassword === false ? (
        <p className="text-sm text-slate-600">{t('settings.password.ssoOnly')}</p>
      ) : (
        <form onSubmit={submit} className="max-w-sm space-y-3" aria-label={t('settings.password.title')}>
          <ErrorBanner error={change.error} />
          <FormField label={t('settings.password.current')} htmlFor="pw-current" required>
            <input id="pw-current" className="input" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
          </FormField>
          <FormField label={t('settings.password.new')} htmlFor="pw-next" required help={t('settings.password.help')}>
            <input id="pw-next" className="input" type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />
          </FormField>
          <FormField label={t('settings.password.confirm')} htmlFor="pw-confirm" required error={mismatch ? t('settings.password.mismatch') : null}>
            <input id="pw-confirm" className="input" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={mismatch || undefined} />
          </FormField>
          <Button type="submit" variant="primary" loading={change.isPending} disabled={!current || next.length < 8 || next !== confirm}>
            {t('settings.password.submit')}
          </Button>
        </form>
      )}
    </Card>
  );
}

const hasCode = (err: unknown, code: string) => err instanceof ApiError && err.code === code;

interface NewRecoveryCodes {
  recoveryCodes: string[];
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Asks for an authentication code and the current password before changing two-factor authentication. */
function MfaDialog<T>({
  title,
  size = 'sm',
  intro,
  codeHelp,
  submitLabel,
  danger,
  request,
  onSuccess,
  result,
  onClose,
}: {
  title: string;
  size?: 'sm' | 'md';
  intro: ReactNode;
  codeHelp: string;
  submitLabel: string;
  danger?: boolean;
  request: (body: { code: string; password: string }) => Promise<T>;
  /** The dialog stays busy until a returned promise settles. */
  onSuccess: (data: T) => void | Promise<void>;
  /** Shown instead of the form once the request succeeds. */
  result?: (data: T) => ReactNode;
  onClose: () => void;
}) {
  const formId = useId();
  const codeId = useId();
  const passwordId = useId();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const codeInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const resultBox = useRef<HTMLDivElement>(null);
  const run = useMutation({
    mutationFn: () => request({ code: code.trim(), password }),
    onSuccess: (data) => onSuccess(data),
    onError: (err) => {
      if (hasCode(err, 'invalid_code')) {
        setCode('');
        codeInput.current?.focus();
      } else if (hasCode(err, 'invalid_password')) {
        setPassword('');
        passwordInput.current?.focus();
      }
    },
  });
  const showResult = run.isSuccess && result !== undefined;
  const ready = code.trim() !== '' && password !== '';

  useEffect(() => {
    // The form, and the focus with it, is gone once the result shows.
    if (showResult) resultBox.current?.focus();
  }, [showResult]);

  // Closing mid-request could hide new recovery codes, so wait for the answer.
  const close = () => {
    if (!run.isPending) onClose();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) run.mutate();
  };

  return (
    <Modal
      open
      onClose={close}
      title={title}
      size={size}
      footer={
        showResult ? (
          <Button variant="primary" onClick={close}>
            {t('common.done')}
          </Button>
        ) : (
          <>
            <Button onClick={close}>{t('common.cancel')}</Button>
            <Button type="submit" form={formId} variant={danger ? 'danger' : 'primary'} loading={run.isPending} disabled={!ready}>
              {submitLabel}
            </Button>
          </>
        )
      }
    >
      {run.isSuccess && result ? (
        <div ref={resultBox} tabIndex={-1} className="space-y-4 focus:outline-none">
          {result(run.data)}
        </div>
      ) : (
        <form id={formId} onSubmit={submit} className="space-y-4">
          {intro}
          <ErrorBanner error={run.error} />
          <CodeField id={codeId} value={code} onChange={setCode} inputRef={codeInput} help={codeHelp} />
          <FormField label={t('settings.password.current')} htmlFor={passwordId}>
            <input ref={passwordInput} id={passwordId} className="input" type="password" autoComplete="current-password" required maxLength={200} value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
        </form>
      )}
    </Modal>
  );
}

function MfaCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const requiredNote = useId();
  const status = useQuery({ queryKey: ['mfa'], queryFn: () => api.get<MfaStatus>('/api/auth/mfa') });
  const [dialog, setDialog] = useState<'setup' | 'codes' | 'disable' | null>(null);
  const [enrollment, setEnrollment] = useState<MfaEnrollment | null>(null);
  const setup = useMutation({
    mutationFn: () => api.post<MfaEnrollment>('/api/auth/mfa/setup'),
    onSuccess: (e) => {
      setEnrollment(e);
      setDialog('setup');
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['mfa'] });
  const close = () => setDialog(null);
  const s = status.data;
  const body = useRef<HTMLDivElement>(null);
  const lastDialog = useRef(dialog);

  useEffect(() => {
    // Turning two-factor authentication on or off replaces the button that opened the dialog, so keep the focus in the card.
    const lost = !document.activeElement || document.activeElement === document.body;
    if (lastDialog.current && !dialog && lost) body.current?.querySelector<HTMLElement>('button:enabled')?.focus();
    lastDialog.current = dialog;
  }, [dialog]);
  const anyCodeHelp = t('settings.mfa.anyCodeHelp');

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Smartphone className="size-4 text-slate-400" aria-hidden />
          {t('settings.mfa.title')}
        </span>
      }
      actions={s?.hasPassword && <Badge color={s.enabled ? 'green' : 'gray'}>{s.enabled ? t('settings.mfa.on') : t('settings.mfa.off')}</Badge>}
    >
      <div ref={body}>
        {status.isLoading ? (
          <Loading />
        ) : !s ? (
          <ErrorBanner error={status.error} />
        ) : !s.hasPassword ? (
          <p className="text-sm text-slate-600">{t('settings.mfa.ssoOnly')}</p>
        ) : s.enabled ? (
          <div className="space-y-3">
            {s.enabledAt && <p className="text-sm text-slate-600">{t('settings.mfa.turnedOnAt', { date: formatDateTime(s.enabledAt) })}</p>}
            {s.recoveryCodesLeft <= 2 ? (
              <Warning>{t('settings.mfa.lowCodes', { count: s.recoveryCodesLeft })}</Warning>
            ) : (
              <p className="text-sm text-slate-600">{t('settings.mfa.codesLeft', { count: s.recoveryCodesLeft })}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button icon={RefreshCw} onClick={() => setDialog('codes')}>
                {t('settings.mfa.newCodes')}
              </Button>
              <Button icon={ShieldOff} disabled={s.required} aria-describedby={s.required ? requiredNote : undefined} onClick={() => setDialog('disable')}>
                {t('settings.mfa.turnOff')}
              </Button>
            </div>
            {s.required && (
              <p id={requiredNote} className="text-xs text-slate-500">
                {t('settings.mfa.required')}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">{t('settings.mfa.intro')}</p>
            {s.required && <Warning>{t('settings.mfa.requiredSetup')}</Warning>}
            <ErrorBanner error={setup.error} />
            <Button variant="primary" loading={setup.isPending} onClick={() => setup.mutate()}>
              {t('settings.mfa.setUp')}
            </Button>
          </div>
        )}
      </div>

      {dialog === 'setup' && enrollment && (
        <MfaDialog
          title={t('settings.mfa.setUp')}
          size="md"
          intro={<AuthenticatorSetup enrollment={enrollment} />}
          codeHelp={t('settings.mfa.appCodeHelp')}
          submitLabel={t('settings.mfa.turnOn')}
          request={(body) => api.post<NewRecoveryCodes>('/api/auth/mfa/enable', body)}
          onSuccess={() => {
            toast.success(t('settings.mfa.turnedOn'));
            void refresh();
          }}
          result={(r) => (
            <>
              <p className="text-sm text-slate-600">{t('settings.mfa.turnedOnDetail')}</p>
              <RecoveryCodes codes={r.recoveryCodes} account={user.email} />
            </>
          )}
          onClose={close}
        />
      )}
      {dialog === 'codes' && (
        <MfaDialog
          title={t('settings.mfa.newCodes')}
          intro={<p className="text-sm text-slate-600">{t('settings.mfa.newCodesIntro')}</p>}
          codeHelp={anyCodeHelp}
          submitLabel={t('settings.mfa.generateCodes')}
          request={(body) => api.post<NewRecoveryCodes>('/api/auth/mfa/recovery-codes', body)}
          onSuccess={() => void refresh()}
          result={(r) => (
            <>
              <p className="text-sm text-slate-600">{t('settings.mfa.newCodesDone')}</p>
              <RecoveryCodes codes={r.recoveryCodes} account={user.email} />
            </>
          )}
          onClose={close}
        />
      )}
      {dialog === 'disable' && (
        <MfaDialog
          title={t('settings.mfa.turnOffTitle')}
          intro={<p className="text-sm text-slate-600">{t('settings.mfa.turnOffIntro')}</p>}
          codeHelp={anyCodeHelp}
          submitLabel={t('settings.mfa.turnOff')}
          danger
          request={(body) => api.post('/api/auth/mfa/disable', body)}
          onSuccess={async () => {
            // Close onto the updated card, not the old buttons.
            await refresh();
            toast.success(t('settings.mfa.turnedOff'));
            close();
          }}
          onClose={close}
        />
      )}
    </Card>
  );
}

/** The user's language, saved on their account so it follows them to other devices (empty: each browser's own). */
function LanguageCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const browser = browserLocale() ?? 'en';
  const save = useMutation({
    mutationFn: (locale: Locale | null) => api.put<{ locale: Locale | null }>('/api/auth/locale', { locale }),
    onSuccess: async (_res, locale) => {
      qc.setQueryData<SessionInfo>(['session'], (s) => (s ? { ...s, user: { ...s.user, locale } } : s));
      if (locale) await setLocale(locale);
      else {
        forgetStoredLocale();
        await setLocale(browser, { persist: false });
      }
    },
  });
  const value = save.isPending ? (save.variables ?? '') : (user.locale ?? '');
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Languages className="size-4 text-slate-400" aria-hidden />
          {t('settings.language.title')}
        </span>
      }
    >
      <div className="space-y-2">
        <ErrorBanner error={save.error} />
        <select
          id="settings-language"
          aria-label={t('settings.language.title')}
          className="input"
          value={value}
          disabled={save.isPending}
          onChange={(e) => save.mutate(isLocale(e.target.value) ? e.target.value : null)}
        >
          <option value="">{t('settings.language.browserDefault', { language: LOCALES.find((l) => l.code === browser)!.name })}</option>
          {LOCALES.map((l) => (
            <option key={l.code} value={l.code} lang={l.code}>
              {l.name}
            </option>
          ))}
        </select>
        <p className="text-xs text-slate-500">{t('settings.language.help')}</p>
      </div>
    </Card>
  );
}

function DefaultAppCard() {
  const apps = useApps();
  const { appId, setAppId } = useCurrentApp();
  const toast = useToast();
  const current = appId && apps.data?.some((a) => a.id === appId) ? appId : apps.data?.[0]?.id;
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <LayoutGrid className="size-4 text-slate-400" aria-hidden />
          {t('settings.defaultApp.title')}
        </span>
      }
    >
      {apps.isLoading ? (
        <Loading />
      ) : (
        <div className="space-y-2" role="radiogroup" aria-label={t('settings.defaultApp.title')}>
          <p className="text-xs text-slate-500">{t('settings.defaultApp.help')}</p>
          {apps.data?.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={current === a.id}
              onClick={() => {
                setAppId(a.id);
                toast.success(t('settings.defaultApp.changed', { app: a.name }));
              }}
              className={cx('flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left', current === a.id ? 'border-indigo-300 bg-indigo-50/60' : 'border-slate-200 hover:bg-slate-50')}
            >
              <ObjectTile icon={a.icon} color={a.color} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-slate-900">{a.name}</span>
                <span className="block truncate text-xs text-slate-500">{a.description}</span>
              </span>
              {current === a.id && <Check className="size-4 text-indigo-600" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

function AiCard() {
  const ai = useAiStatus();
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Bot className="size-4 text-slate-400" aria-hidden />
          {t('settings.ai.title')}
        </span>
      }
    >
      {ai.isLoading ? (
        <Loading />
      ) : ai.error ? (
        <ErrorBanner error={ai.error} />
      ) : ai.data ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge color={ai.data.configured ? 'green' : 'yellow'}>{ai.data.configured ? t('settings.ai.connected') : t('settings.ai.offline')}</Badge>
            <span className="text-sm font-medium text-slate-800">
              {ai.data.provider === 'openai'
                ? t('settings.ai.openai')
                : ai.data.provider === 'anthropic'
                  ? 'Anthropic'
                  : ai.data.provider === 'ergo'
                    ? 'Amazon Ergo'
                    : t('settings.ai.rulesEngine')}
            </span>
            {ai.data.model && <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{ai.data.model}</code>}
          </div>
          {ai.data.endpoint && <p className="text-sm break-all text-slate-600">{t('settings.ai.endpoint', { host: ai.data.endpoint })}</p>}
          <p className="text-sm text-slate-600">{ai.data.note}</p>
          <p className="text-xs text-slate-400">{t('settings.ai.configuredBy')}</p>
        </div>
      ) : null}
    </Card>
  );
}

function AccessCard() {
  const { permissions } = useAuth();
  const objects = useObjects();
  const caps = [
    { on: permissions.setup, label: t('settings.access.capabilities.setup') },
    { on: permissions.manageAutomations, label: t('settings.access.capabilities.manageAutomations') },
    { on: permissions.manageAgents, label: t('settings.access.capabilities.manageAgents') },
    { on: permissions.viewSensitive, label: t('settings.access.capabilities.viewSensitive') },
    { on: !!permissions.requireMfa, label: t('settings.access.capabilities.requireMfa') },
  ];
  const rows = (objects.data ?? []).map((o) => ({ def: o, perm: objectPerm(permissions, o.apiName) })).filter((r) => r.perm.read !== 'none');
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-slate-400" aria-hidden />
          {t('settings.access.title')}
        </span>
      }
      bodyClassName="p-0"
    >
      <ul className="flex flex-wrap gap-2 px-4 pt-4 pb-3">
        {caps.map((c) => (
          <li key={c.label}>
            <Badge color={c.on ? 'green' : 'gray'}>
              {c.on ? <Check className="size-3" aria-hidden /> : null}
              <span className={c.on ? undefined : 'line-through decoration-slate-300'}>{c.label}</span>
            </Badge>
          </li>
        ))}
      </ul>
      {objects.isLoading ? (
        <Loading />
      ) : (
        <div className="max-h-96 overflow-y-auto border-t border-slate-100">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="px-4 py-2 font-medium">{t('common.object')}</th>
                <th className="px-2 py-2 text-center font-medium">{t('settings.access.read')}</th>
                <th className="px-2 py-2 text-center font-medium">{t('settings.access.create')}</th>
                <th className="px-2 py-2 text-center font-medium">{t('settings.access.edit')}</th>
                <th className="px-4 py-2 text-center font-medium">{t('settings.access.delete')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ def, perm }) => (
                <tr key={def.apiName}>
                  <td className="px-4 py-1.5">
                    <span className="flex items-center gap-2">
                      <ObjectTile icon={def.icon} color={def.color} size="sm" soft />
                      {def.pluralLabel}
                    </span>
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <Level level={perm.read} />
                  </td>
                  <td className="px-2 py-1.5 text-center">{perm.create ? <Check className="mx-auto size-4 text-emerald-600" aria-label={t('common.yes')} /> : <span className="text-slate-300">—</span>}</td>
                  <td className="px-2 py-1.5 text-center">
                    <Level level={perm.edit} />
                  </td>
                  <td className="px-4 py-1.5 text-center">
                    <Level level={perm.delete} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-400">{t('settings.access.footnote', { own: t('settings.access.own') })}</p>
    </Card>
  );
}

export default function Settings() {
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-6">
      <h1 className="text-xl font-semibold text-slate-900">{t('settings.title')}</h1>
      <OAuthReturnNotice />
      <Card
        title={
          <span className="flex items-center gap-2">
            <UserRound className="size-4 text-slate-400" aria-hidden />
            {t('settings.profile.title')}
          </span>
        }
      >
        <div className="flex flex-wrap items-start gap-5">
          <Avatar name={user.name} color={user.avatarColor} />
          <dl className="grid min-w-0 flex-1 grid-cols-1 gap-x-8 gap-y-3 @xl:grid-cols-2">
            <KeyValue label={t('common.name')}>{user.name}</KeyValue>
            <KeyValue label={t('common.email')}>{user.email}</KeyValue>
            <KeyValue label={t('settings.profile.jobTitle')}>{user.title ?? '—'}</KeyValue>
            <KeyValue label={t('common.role')}>{user.roleName}</KeyValue>
          </dl>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          {isAdmin
            ? tx('settings.profile.adminHint', {
                link: (
                  <Link to="/setup/users" className="text-indigo-600 hover:underline">
                    {t('settings.profile.usersLink')}
                  </Link>
                ),
              })
            : t('settings.profile.askAdmin')}
        </p>
      </Card>
      <ConnectedAccountsCard />
      <Card
        title={
          <span className="flex items-center gap-2">
            <FileText className="size-4 text-slate-400" aria-hidden />
            {t('emailTemplates.personal.title')}
          </span>
        }
      >
        <p className="mb-3 text-xs text-slate-500">{t('emailTemplates.personal.help')}</p>
        <EmailTemplateList shared={false} />
      </Card>
      <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
        <PhoneCard />
        <CalendarFeedCard />
      </div>
      <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
        <div className="space-y-5">
          <PasswordCard />
          <MfaCard />
        </div>
        <div className="space-y-5">
          <LanguageCard />
          <DefaultAppCard />
          <AiCard />
        </div>
      </div>
      <AccessCard />
    </div>
  );
}
