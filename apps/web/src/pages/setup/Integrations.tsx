import type { AdminIntegrationStatus, IntegrationProvider, IntegrationSettingsInput, TelephonyProvider } from '@titoforce/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, HardDrive, KeyRound, Mail, MailOpen, Paperclip, Phone, Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { api, errorMessage } from '../../api.ts';
import { useToast } from '../../components/feedback.tsx';
import { Badge, Card, CopyField, ErrorBanner, Loading, PageHeader, Toggle } from '../../components/ui.tsx';
import { intlLocale, t, tx } from '../../i18n/index.ts';
import { formatBytes, providerLabel } from '../../lib/integrations.ts';

function Status({ on, onLabel = t('setupIntegrations.configured'), offLabel = t('setupIntegrations.notConfigured') }: { on: boolean; onLabel?: string; offLabel?: string }) {
  return <Badge color={on ? 'green' : 'gray'}>{on ? onLabel : offLabel}</Badge>;
}

function Env({ names }: { names: string[] }) {
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
      {t('setupIntegrations.setWith')}
      {names.map((n) => (
        <code key={n} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
          {n}
        </code>
      ))}
    </p>
  );
}

function Section({ icon: IconCmp, title, status, children }: { icon: typeof Mail; title: string; status?: ReactNode; children: ReactNode }) {
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <IconCmp className="size-4 text-slate-400" aria-hidden />
          {title}
        </span>
      }
      actions={status}
    >
      <div className="space-y-3 text-sm text-slate-600">{children}</div>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      {children}
    </div>
  );
}

const ORDER: IntegrationProvider[] = ['google', 'microsoft', 'imap', 'ics'];

const providerName = (p: TelephonyProvider): string => (p === 'twilio' ? 'Twilio' : 'Telnyx');

function TrackingSection({ s }: { s: AdminIntegrationStatus }) {
  const qc = useQueryClient();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (emailTracking: boolean) => api.put<AdminIntegrationStatus>('/api/integrations/settings', { emailTracking } satisfies IntegrationSettingsInput),
    onSuccess: (next) => {
      qc.setQueryData(['integrations', 'admin'], next);
      void qc.invalidateQueries({ queryKey: ['integrations', 'status'] });
      toast.success(t(next.emailTracking ? 'setupIntegrations.tracking.turnedOn' : 'setupIntegrations.tracking.turnedOff'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Section
      icon={MailOpen}
      title={t('setupIntegrations.tracking.title')}
      status={<Status on={s.emailTracking} onLabel={t('common.enabled')} offLabel={t('common.disabled')} />}
    >
      <p>{t('setupIntegrations.tracking.help')}</p>
      <p className="text-xs text-slate-500">{t('setupIntegrations.tracking.accuracy')}</p>
      <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">{t('setupIntegrations.tracking.privacy')}</p>
      <Toggle checked={s.emailTracking} onChange={(v) => save.mutate(v)} disabled={save.isPending} label={t('setupIntegrations.tracking.toggle')} />
    </Section>
  );
}

export default function SetupIntegrations() {
  const q = useQuery({ queryKey: ['integrations', 'admin'], queryFn: () => api.get<AdminIntegrationStatus>('/api/integrations/admin') });
  const s = q.data;
  return (
    <div className="mx-auto max-w-5xl p-6">
      <PageHeader title={t('setupIntegrations.title')} subtitle={t('setupIntegrations.subtitle')} />
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorBanner error={q.error} />
      ) : s ? (
        <div className="space-y-5">
          <p className="text-sm text-slate-600">
            {tx('setupIntegrations.intro', {
              link: (
                <Link to="/settings" className="text-indigo-600 hover:underline">
                  {t('setupIntegrations.settingsLink')}
                </Link>
              ),
            })}
          </p>

          <Section
            icon={KeyRound}
            title={t('setupIntegrations.server.title')}
            status={<Status on={s.secretKey} onLabel={t('setupIntegrations.server.secretKeySet')} offLabel={t('setupIntegrations.server.noSecretKey')} />}
          >
            <Field label={t('setupIntegrations.server.publicAddress')}>
              <CopyField value={s.publicUrl} label={t('setupIntegrations.server.publicAddress')} />
            </Field>
            <p>{t('setupIntegrations.server.publicAddressHelp')}</p>
            {!s.secretKey && <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">{t('setupIntegrations.server.noSecretKeyWarning')}</p>}
            <Env names={['TITO_PUBLIC_URL', 'TITO_SECRET_KEY']} />
          </Section>

          <div className="grid gap-5 @3xl:grid-cols-2">
            <Section icon={Send} title={t('setupIntegrations.relay.title')} status={<Status on={s.smtpRelay.configured} />}>
              <p>
                {s.smtpRelay.configured
                  ? tx('setupIntegrations.relay.on', { from: <span className="font-medium text-slate-900">{s.smtpRelay.from}</span> })
                  : t('setupIntegrations.relay.off')}
              </p>
              <Env names={['TITO_SMTP_URL', 'TITO_EMAIL_FROM']} />
            </Section>

            <Section icon={Paperclip} title={t('setupIntegrations.sync.title')}>
              <p>
                {s.syncIntervalMinutes > 0
                  ? t('setupIntegrations.sync.interval', { count: s.syncIntervalMinutes, size: formatBytes(s.attachmentMaxBytes) })
                  : t('setupIntegrations.sync.manual', { size: formatBytes(s.attachmentMaxBytes) })}
              </p>
              <Env names={['TITO_SYNC_INTERVAL_MINUTES', 'TITO_ATTACHMENT_MAX_MB']} />
            </Section>

            <Section icon={Mail} title={providerLabel('google')} status={<Status on={s.google} />}>
              <p>{t('setupIntegrations.google.help')}</p>
              <CopyField value={s.oauthRedirects.google} label={t('setupIntegrations.google.redirect')} />
              <p className="text-xs text-slate-500">{t('setupIntegrations.google.verification')}</p>
              <Env names={['TITO_GOOGLE_CLIENT_ID', 'TITO_GOOGLE_CLIENT_SECRET']} />
            </Section>

            <Section icon={Mail} title={providerLabel('microsoft')} status={<Status on={s.microsoft} />}>
              <p>{t('setupIntegrations.microsoft.help')}</p>
              <CopyField value={s.oauthRedirects.microsoft} label={t('setupIntegrations.microsoft.redirect')} />
              <p className="text-xs text-slate-500">{t('setupIntegrations.microsoft.permissions')}</p>
              <Env names={['TITO_MICROSOFT_CLIENT_ID', 'TITO_MICROSOFT_CLIENT_SECRET', 'TITO_MICROSOFT_TENANT']} />
            </Section>
          </div>

          <Section icon={Phone} title={t('setupIntegrations.telephony.title')} status={<Status on={!!s.telephonyProvider} onLabel={s.telephonyProvider ? providerName(s.telephonyProvider) : undefined} />}>
            <p>
              {s.telephonyProvider
                ? tx('setupIntegrations.telephony.on', { provider: <span className="font-medium text-slate-900">{providerName(s.telephonyProvider)}</span> })
                : t('setupIntegrations.telephony.off')}
            </p>
            {s.telephonyProvider && <p>{t(s.sms ? 'setupIntegrations.telephony.smsOn' : 'setupIntegrations.telephony.smsOff')}</p>}
            {s.sms && <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">{t('setupIntegrations.telephony.a2p')}</p>}
            <div className="grid gap-5 @3xl:grid-cols-2">
              <div className="space-y-3 rounded-lg border border-slate-200 p-4" role="group" aria-label="Twilio">
                <p className="flex items-center justify-between gap-2 font-medium text-slate-900">
                  Twilio
                  <Status on={s.twilio.configured} />
                </p>
                {s.twilio.configured && <p>{tx('setupIntegrations.twilio.number', { number: <span className="font-medium text-slate-900">{s.twilio.number}</span> })}</p>}
                <Field label={t('setupIntegrations.twilio.webhook')}>
                  <CopyField value={s.twilio.inboundWebhook} label={t('setupIntegrations.twilio.webhookLabel')} />
                </Field>
                <Field label={t('setupIntegrations.twilio.smsWebhook')}>
                  <CopyField value={s.twilio.smsWebhook} label={t('setupIntegrations.twilio.smsWebhookLabel')} />
                </Field>
                <p className="text-xs text-slate-500">{t('setupIntegrations.twilio.signature')}</p>
                <Env names={['TITO_TWILIO_ACCOUNT_SID', 'TITO_TWILIO_AUTH_TOKEN', 'TITO_TWILIO_NUMBER']} />
              </div>
              <div className="space-y-3 rounded-lg border border-slate-200 p-4" role="group" aria-label="Telnyx">
                <p className="flex items-center justify-between gap-2 font-medium text-slate-900">
                  Telnyx
                  <Status on={s.telnyx.configured} />
                </p>
                {s.telnyx.configured && <p>{tx('setupIntegrations.twilio.number', { number: <span className="font-medium text-slate-900">{s.telnyx.number}</span> })}</p>}
                <p>{t('setupIntegrations.telnyx.help')}</p>
                <Field label={t('setupIntegrations.telnyx.voiceWebhook')}>
                  <CopyField value={s.telnyx.voiceWebhook} label={t('setupIntegrations.telnyx.voiceWebhook')} />
                </Field>
                <Field label={t('setupIntegrations.telnyx.statusWebhook')}>
                  <CopyField value={s.telnyx.statusWebhook} label={t('setupIntegrations.telnyx.statusWebhook')} />
                </Field>
                <Field label={t('setupIntegrations.telnyx.smsWebhook')}>
                  <CopyField value={s.telnyx.smsWebhook} label={t('setupIntegrations.telnyx.smsWebhook')} />
                </Field>
                <p className="text-xs text-slate-500">{t('setupIntegrations.telnyx.signature')}</p>
                <Env names={['TITO_TELNYX_API_KEY', 'TITO_TELNYX_PUBLIC_KEY', 'TITO_TELNYX_NUMBER', 'TITO_TELNYX_ACCOUNT_SID', 'TITO_TELNYX_APP_ID']} />
              </div>
            </div>
            <Env names={['TITO_TELEPHONY_PROVIDER', 'TITO_SMS', 'TITO_DEFAULT_CALLING_CODE']} />
          </Section>

          <div className="grid gap-5 @3xl:grid-cols-2">
            <TrackingSection s={s} />
            <Section
              icon={HardDrive}
              title={t('setupIntegrations.files.title')}
              status={<Badge color="indigo">{s.fileStorage.backend === 's3' ? 'S3' : t('setupIntegrations.files.databaseBadge')}</Badge>}
            >
              <p>
                {s.fileStorage.backend === 's3'
                  ? tx('setupIntegrations.files.s3', {
                      bucket: <span className="font-medium text-slate-900">{s.fileStorage.bucket}</span>,
                      service: <span className="font-medium text-slate-900">{s.fileStorage.endpoint ?? 'Amazon S3'}</span>,
                    })
                  : t('setupIntegrations.files.database')}
              </p>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1" aria-label={t('setupIntegrations.files.table')}>
                <dt>{t('setupIntegrations.files.inDatabase')}</dt>
                <dd className="text-right text-slate-900 tabular-nums">{s.fileStorage.files.database.toLocaleString(intlLocale())}</dd>
                <dt>{t('setupIntegrations.files.inS3')}</dt>
                <dd className="text-right text-slate-900 tabular-nums">{s.fileStorage.files.s3.toLocaleString(intlLocale())}</dd>
              </dl>
              <p className="text-xs text-slate-500">
                {t('setupIntegrations.files.move')}
                {(s.fileStorage.backend === 's3' ? s.fileStorage.files.database : s.fileStorage.files.s3) > 0 && (
                  <>
                    {' '}
                    {tx('setupIntegrations.files.moveCommand', {
                      command: (
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] break-all text-slate-700">
                          npm run files -- migrate --to {s.fileStorage.backend}
                        </code>
                      ),
                    })}
                  </>
                )}
              </p>
              <Env names={['TITO_FILE_STORAGE', 'TITO_S3_BUCKET', 'TITO_S3_REGION', 'TITO_S3_ENDPOINT', 'TITO_S3_ACCESS_KEY_ID', 'TITO_S3_SECRET_ACCESS_KEY', 'TITO_S3_PREFIX']} />
            </Section>
          </div>

          <Section icon={CalendarDays} title={t('setupIntegrations.accounts.title')}>
            {s.accounts.length === 0 ? (
              <p>{t('setupIntegrations.accounts.empty')}</p>
            ) : (
              <table className="w-full text-sm" aria-label={t('setupIntegrations.accounts.table')}>
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th className="py-1.5 font-medium">{t('setupIntegrations.accounts.provider')}</th>
                    <th className="py-1.5 text-right font-medium">{t('setupIntegrations.accounts.accounts')}</th>
                    <th className="py-1.5 text-right font-medium">{t('setupIntegrations.accounts.failing')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...s.accounts]
                    .sort((a, b) => ORDER.indexOf(a.provider) - ORDER.indexOf(b.provider))
                    .map((a) => (
                      <tr key={a.provider}>
                        <td className="py-2 text-slate-900">{providerLabel(a.provider)}</td>
                        <td className="py-2 text-right tabular-nums">{a.total.toLocaleString(intlLocale())}</td>
                        <td className="py-2 text-right tabular-nums">{a.failing ? <Badge color="red">{a.failing.toLocaleString(intlLocale())}</Badge> : '0'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </Section>
        </div>
      ) : null}
    </div>
  );
}
