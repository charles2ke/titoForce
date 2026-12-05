import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OperatorCreateOrganizationResult, OperatorInfo, OperatorOrganization, OperatorOrganizationList, OperatorSession } from '@titoforce/shared';
import { Building2, ExternalLink, FlaskConical, LogOut, MoreHorizontal, Pause, Play, Plus, Trash } from 'lucide-react';
import { type FormEvent, useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ApiError, api, errorMessage, organizationHref } from '../api.ts';
import { AuthLayout, LanguagePicker } from '../components/AuthLayout.tsx';
import { useConfirm, useToast } from '../components/feedback.tsx';
import { Badge, Button, CopyField, cx, ErrorBanner, FormField, IconButton, KeyValue, Loading, MenuItem, Modal, PageHeader, Popover, Spinner } from '../components/ui.tsx';
import { t, tx } from '../i18n/index.ts';
import { formatDateTime, relativeTime } from '../lib/format.ts';
import { slugFromName } from './Signup.tsx';

// The operator console belongs to no organization: it has its own accounts (`npm run orgs -- operators add`) and
// session cookie. A 401 from its API clears SESSION (see main.tsx), which brings back the sign-in form.
const SESSION = ['operator-session'];
const ORGANIZATIONS = ['operator-organizations'];

type Status = OperatorOrganization['status'];
const BUSY = new Set<Status>(['provisioning', 'refreshing']);
const STATUS_COLOR: Record<Status, string> = { active: 'green', provisioning: 'blue', refreshing: 'blue', suspended: 'yellow', failed: 'red' };
const linkButton = (size: 'sm' | 'md') =>
  cx(
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 shadow-xs hover:bg-slate-50',
    size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-9 px-3.5 text-sm',
  );

const expired = (err: unknown) => err instanceof ApiError && err.status === 401;

/** Address that opens an organization in a new tab. The default organization is the server's own address. */
function openHref(org: OperatorOrganization, baseDomain: string | null): string {
  if (!org.isDefault) return organizationHref(org.slug, baseDomain);
  return baseDomain ? `${location.protocol}//${baseDomain}${location.port ? `:${location.port}` : ''}/?org=default` : `/?org=${org.slug}`;
}

/** Address to send a new organization's people: its subdomain, or the server's address with /org/<ID>. */
const signInAddress = (slug: string, baseDomain: string | null) => (baseDomain ? organizationHref(slug, baseDomain) : `${location.origin}/org/${slug}`);

interface Row {
  org: OperatorOrganization;
  /** A sandbox listed under its production organization. */
  nested: boolean;
  sandboxes: number;
}

/** Organizations in the server's order (oldest first), each production organization followed by its sandboxes. */
function rowsOf(organizations: OperatorOrganization[]): Row[] {
  const ids = new Set(organizations.map((o) => o.id));
  const children = new Map<string, OperatorOrganization[]>();
  for (const o of organizations) if (o.parentId && ids.has(o.parentId)) children.set(o.parentId, [...(children.get(o.parentId) ?? []), o]);
  return organizations
    .filter((o) => !o.parentId || !ids.has(o.parentId))
    .flatMap((o) => {
      const sandboxes = children.get(o.id) ?? [];
      return [{ org: o, nested: false, sandboxes: sandboxes.length }, ...sandboxes.map((s) => ({ org: s, nested: true, sandboxes: 0 }))];
    });
}

function useOperatorSession() {
  return useQuery({
    queryKey: SESSION,
    queryFn: async () => {
      try {
        return await api.get<OperatorSession>('/api/operator/session');
      } catch (err) {
        if (expired(err)) return null;
        throw err;
      }
    },
    staleTime: Number.POSITIVE_INFINITY,
  });
}

function SignIn({ problem }: { problem: unknown }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: () => api.post<OperatorSession>('/api/operator/login', { email: email.trim(), password }),
    onSuccess: (session) => {
      qc.removeQueries({ queryKey: ORGANIZATIONS });
      qc.setQueryData(SESSION, session);
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate();
  };
  return (
    <AuthLayout
      footer={
        <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
          {t('operator.signIn.organization')}
        </Link>
      }
    >
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{t('operator.title')}</h2>
      <p className="mt-1 text-sm text-slate-500">{t('operator.signIn.subtitle')}</p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <ErrorBanner error={login.error ?? problem} />
        <FormField label={t('common.email')} htmlFor="operator-email">
          <input id="operator-email" type="email" autoComplete="username" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </FormField>
        <FormField label={t('common.password')} htmlFor="operator-password">
          <input id="operator-password" type="password" autoComplete="current-password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </FormField>
        <Button type="submit" variant="primary" className="w-full" loading={login.isPending}>
          {t('login.submit')}
        </Button>
      </form>
      <p className="mt-6 text-xs text-slate-500">
        {tx('operator.signIn.noAccount', { command: <code className="font-mono whitespace-nowrap text-slate-700">npm run orgs -- operators add</code> })}
      </p>
    </AuthLayout>
  );
}

function CreatedDetails({ result, baseDomain, onClose }: { result: OperatorCreateOrganizationResult; baseDomain: string | null; onClose: () => void }) {
  const org = result.organization;
  return (
    <Modal
      open
      onClose={onClose}
      // The administrator can't sign in without a generated password, and nobody can show it again.
      dismissible={!result.adminPassword}
      title={t('operator.created.title', { name: org.name })}
      footer={
        <>
          <a href={openHref(org, baseDomain)} target="_blank" rel="noopener" className={linkButton('md')}>
            <ExternalLink className="size-4" aria-hidden />
            {t('operator.created.open')}
          </a>
          <Button variant="primary" onClick={onClose}>
            {t('common.done')}
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-600">{t('operator.created.message')}</p>
      <dl className="mt-4 space-y-3">
        <KeyValue label={t('operator.created.address')}>
          <CopyField value={signInAddress(org.slug, baseDomain)} label={t('operator.created.address')} />
        </KeyValue>
        <KeyValue label={t('orgs.signUp.organizationId')}>
          <span className="font-mono">{org.slug}</span>
        </KeyValue>
        <KeyValue label={t('common.email')}>{result.adminEmail}</KeyValue>
        <KeyValue label={t('common.password')}>
          {result.adminPassword ? (
            <>
              <CopyField value={result.adminPassword} label={t('common.password')} />
              <p className="mt-1 text-xs text-amber-700">{t('operator.created.passwordOnce')}</p>
            </>
          ) : (
            <span className="text-slate-600">{t('operator.created.passwordChosen')}</span>
          )}
        </KeyValue>
      </dl>
    </Modal>
  );
}

function CreateOrganizationModal({ baseDomain, onClose }: { baseDomain: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const id = useId();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [demo, setDemo] = useState(false);
  const [sampleLogins, setSampleLogins] = useState(false);
  const organization = slugEdited ? slug : slugFromName(name);
  const create = useMutation({
    mutationFn: () =>
      api.post<OperatorCreateOrganizationResult>('/api/operator/organizations', {
        organization,
        name: name.trim(),
        adminName: adminName.trim() || t('operator.create.defaultAdminName'),
        adminEmail: adminEmail.trim(),
        adminPassword: adminPassword || undefined,
        demo,
        sampleLogins: demo && sampleLogins,
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: ORGANIZATIONS }),
  });

  if (create.data) return <CreatedDetails result={create.data} baseDomain={baseDomain} onClose={onClose} />;

  const invalid = !name.trim() || !organization || !adminEmail.trim() || (adminPassword.length > 0 && adminPassword.length < 8);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!invalid) create.mutate();
  };
  // Closing while the organization is created would lose a generated password.
  const close = () => !create.isPending && onClose();
  return (
    <Modal
      open
      onClose={close}
      title={t('operator.create.title')}
      footer={
        <>
          <Button onClick={close} disabled={create.isPending}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" type="submit" form={`${id}-form`} disabled={invalid} loading={create.isPending}>
            {t('operator.create.submit')}
          </Button>
        </>
      }
    >
      <form id={`${id}-form`} className="space-y-4" onSubmit={submit}>
        <ErrorBanner error={create.error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('orgs.signUp.organizationName')} htmlFor={`${id}-name`} required>
            <input id={`${id}-name`} required maxLength={80} autoComplete="off" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label={t('orgs.signUp.organizationId')} htmlFor={`${id}-slug`} required help={t('orgs.signUp.organizationIdHelp')}>
            <input
              id={`${id}-slug`}
              required
              maxLength={32}
              pattern="[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              className="input font-mono"
              value={organization}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value.toLowerCase());
              }}
            />
          </FormField>
        </div>
        <div role="group" aria-labelledby={`${id}-admin`} className="space-y-4 border-t border-slate-100 pt-4">
          <h3 id={`${id}-admin`} className="text-sm font-semibold text-slate-800">
            {t('operator.create.administrator')}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('common.name')} htmlFor={`${id}-admin-name`}>
              <input
                id={`${id}-admin-name`}
                maxLength={80}
                autoComplete="off"
                className="input"
                placeholder={t('operator.create.defaultAdminName')}
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
              />
            </FormField>
            <FormField label={t('common.email')} htmlFor={`${id}-admin-email`} required>
              <input id={`${id}-admin-email`} type="email" required maxLength={254} autoComplete="off" className="input" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
            </FormField>
          </div>
          <FormField label={t('common.password')} htmlFor={`${id}-admin-password`} help={t('operator.create.passwordHelp')}>
            <input
              id={`${id}-admin-password`}
              type="password"
              minLength={8}
              maxLength={200}
              autoComplete="new-password"
              className="input"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
            />
          </FormField>
        </div>
        <div className="space-y-2 border-t border-slate-100 pt-4">
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" className="mt-0.5 size-4 rounded border-slate-300 text-indigo-600" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
            {t('operator.create.demo')}
          </label>
          {demo && (
            <label className="ml-6 flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" className="mt-0.5 size-4 rounded border-slate-300 text-indigo-600" checked={sampleLogins} onChange={(e) => setSampleLogins(e.target.checked)} />
              {t('operator.create.sampleLogins')}
            </label>
          )}
        </div>
        {create.isPending && (
          <p className="flex items-center gap-2 text-sm text-slate-500" role="status">
            <Spinner className="size-4" />
            {t('operator.create.creating')}
          </p>
        )}
      </form>
    </Modal>
  );
}

function DeleteOrganizationModal({ row, onClose }: { row: Row; onClose: () => void }) {
  const { org, sandboxes } = row;
  const qc = useQueryClient();
  const toast = useToast();
  const id = useId();
  const [typed, setTyped] = useState('');
  const remove = useMutation({
    mutationFn: () => api.del(`/api/operator/organizations/${org.id}`),
    onSuccess: () => {
      toast.success(t('operator.delete.done', { name: org.name }));
      onClose();
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ORGANIZATIONS }),
  });
  const confirmed = typed.trim().toLowerCase() === org.slug;
  const close = () => !remove.isPending && onClose();
  return (
    <Modal
      open
      onClose={close}
      size="sm"
      title={t('operator.delete.title', { name: org.name })}
      footer={
        <>
          <Button onClick={close} disabled={remove.isPending}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" type="submit" form={`${id}-form`} disabled={!confirmed} loading={remove.isPending}>
            {t('operator.delete.confirm')}
          </Button>
        </>
      }
    >
      <form
        id={`${id}-form`}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (confirmed) remove.mutate();
        }}
      >
        <ErrorBanner error={remove.error} />
        <p className="text-sm text-slate-600">
          {t('operator.delete.message')}
          {sandboxes > 0 && ` ${t('operator.delete.sandboxes', { count: sandboxes })}`}
        </p>
        <FormField label={t('operator.delete.typeToConfirm', { id: org.slug })} htmlFor={`${id}-confirm`}>
          <input
            id={`${id}-confirm`}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="input font-mono"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
}

function OrganizationRow({ row, baseDomain, onDelete }: { row: Row; baseDomain: string | null; onDelete: () => void }) {
  const { org, nested } = row;
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const setSuspended = useMutation({
    mutationFn: (suspend: boolean) => api.post<OperatorOrganization>(`/api/operator/organizations/${org.id}/${suspend ? 'suspend' : 'resume'}`),
    onSuccess: (updated, suspend) => toast.success(t(suspend ? 'operator.suspend.done' : 'operator.resume.done', { name: updated.name })),
    onError: (err) => {
      if (!expired(err)) toast.error(errorMessage(err));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ORGANIZATIONS }),
  });
  const busy = BUSY.has(org.status);
  const canSuspend = org.status === 'active' && !org.isDefault;
  const canResume = org.status === 'suspended';
  const canDelete = !org.isDefault && !busy;
  const sandbox = org.kind === 'sandbox';
  const KindIcon = sandbox ? FlaskConical : Building2;

  return (
    <tr>
      <td className={cx('py-3 pr-3 sm:pr-4', nested ? 'pl-6 sm:pl-12' : 'pl-3 sm:pl-4')}>
        <div className="flex items-center gap-2.5">
          <span className={cx('inline-flex size-8 shrink-0 items-center justify-center rounded-lg', sandbox ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-indigo-700')}>
            <KindIcon className="size-4" aria-hidden />
          </span>
          {/* Long names and IDs wrap, so the table fits a phone without scrolling sideways (which would clip the row menus). */}
          <div className="min-w-0 wrap-anywhere">
            <p className="flex flex-wrap items-center gap-x-1.5 font-medium text-slate-900">
              {org.name}
              {org.isDefault && <Badge>{t('operator.default')}</Badge>}
            </p>
            <p className="font-mono text-xs text-slate-500">{org.slug}</p>
          </div>
        </div>
      </td>
      <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{t(sandbox ? `operator.types.${org.sandboxType ?? 'developer'}` : 'operator.types.production')}</td>
      <td className="px-3 py-3 sm:px-4">
        <Badge color={STATUS_COLOR[org.status]}>
          {busy && <Spinner className="size-3 text-current" />}
          {t(`operator.status.${org.status}`)}
        </Badge>
        {org.error && <p className={cx('mt-1 max-w-xs text-xs', org.status === 'failed' ? 'text-rose-600' : 'text-slate-500')}>{org.error}</p>}
      </td>
      <td className="hidden px-4 py-3 whitespace-nowrap text-slate-500 sm:table-cell" title={formatDateTime(org.createdAt)}>
        {relativeTime(org.createdAt)}
      </td>
      <td className="px-3 py-3 sm:px-4">
        <div className="flex items-center justify-end gap-1.5">
          {org.status === 'active' ? (
            <a href={openHref(org, baseDomain)} target="_blank" rel="noopener" className={linkButton('sm')}>
              <ExternalLink className="size-3.5" aria-hidden />
              <span className="max-sm:sr-only">{t('operator.actions.open')}</span>
            </a>
          ) : (
            <Button size="sm" icon={ExternalLink} disabled>
              <span className="max-sm:sr-only">{t('operator.actions.open')}</span>
            </Button>
          )}
          {canSuspend || canResume || canDelete ? (
            <Popover
              align="right"
              className="w-44"
              trigger={({ toggle, open }) => (
                <IconButton icon={MoreHorizontal} label={t('operator.actions.more', { name: org.name })} aria-expanded={open} disabled={setSuspended.isPending} onClick={toggle} />
              )}
            >
              {(close) => (
                <div className="py-1">
                  {canSuspend && (
                    <MenuItem
                      icon={Pause}
                      onClick={() => {
                        close();
                        void confirm({
                          title: t('operator.suspend.title', { name: org.name }),
                          message: t('operator.suspend.message'),
                          confirmLabel: t('operator.suspend.confirm'),
                          danger: true,
                        }).then((ok) => ok && setSuspended.mutate(true));
                      }}
                    >
                      {t('operator.actions.suspend')}
                    </MenuItem>
                  )}
                  {canResume && (
                    <MenuItem
                      icon={Play}
                      onClick={() => {
                        close();
                        setSuspended.mutate(false);
                      }}
                    >
                      {t('operator.actions.resume')}
                    </MenuItem>
                  )}
                  {canDelete && (
                    <MenuItem
                      icon={Trash}
                      danger
                      onClick={() => {
                        close();
                        onDelete();
                      }}
                    >
                      {t('operator.actions.delete')}
                    </MenuItem>
                  )}
                </div>
              )}
            </Popover>
          ) : (
            <span className="inline-block size-8" aria-hidden />
          )}
        </div>
      </td>
    </tr>
  );
}

function Console({ operator }: { operator: OperatorInfo }) {
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const list = useQuery({
    queryKey: ORGANIZATIONS,
    queryFn: () => api.get<OperatorOrganizationList>('/api/operator/organizations'),
    // Sandboxes are copied in the background: follow them until they are ready.
    refetchInterval: (q) => (q.state.data?.organizations.some((o) => BUSY.has(o.status)) ? 2000 : false),
  });
  const signOut = useMutation({
    mutationFn: () => api.post('/api/operator/logout'),
    onSuccess: () => {
      qc.removeQueries({ queryKey: ORGANIZATIONS });
      qc.setQueryData(SESSION, null);
    },
  });
  const rows = useMemo(() => rowsOf(list.data?.organizations ?? []), [list.data]);
  const baseDomain = list.data?.baseDomain ?? null;
  const sandboxes = rows.filter((r) => r.org.kind === 'sandbox').length;

  return (
    <div className="min-h-full">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="hidden text-[15px] font-semibold tracking-tight text-slate-900 sm:block">titoForce</span>
          <Badge color="indigo">{t('operator.badge')}</Badge>
          <div className="ml-auto flex min-w-0 items-center gap-3">
            <LanguagePicker />
            <span className="hidden truncate text-sm text-slate-600 md:block" title={operator.email}>
              {t('operator.signedInAs', { name: operator.name })}
            </span>
            <Button size="sm" icon={LogOut} loading={signOut.isPending} onClick={() => signOut.mutate()}>
              {t('shell.userMenu.signOut')}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        <PageHeader
          title={t('operator.title')}
          subtitle={t('operator.subtitle')}
          actions={
            <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
              {t('operator.newOrganization')}
            </Button>
          }
        />
        {list.isLoading ? (
          <Loading />
        ) : list.error ? (
          <ErrorBanner error={list.error} />
        ) : (
          // Not clipped (no overflow): row menus open over the rows below the table.
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-xs text-slate-500">
              <span>{t('operator.hint')}</span>
              <span className="font-medium">
                {t('operator.organizations', { count: rows.length - sandboxes })} · {t('operator.sandboxes', { count: sandboxes })}
              </span>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50/70 text-left text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5 sm:px-4">{t('operator.columns.organization')}</th>
                  <th className="hidden px-4 py-2.5 md:table-cell">{t('operator.columns.type')}</th>
                  <th className="px-3 py-2.5 sm:px-4">{t('operator.columns.status')}</th>
                  <th className="hidden px-4 py-2.5 sm:table-cell">{t('operator.columns.created')}</th>
                  <th className="px-3 py-2.5 sm:px-4">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <OrganizationRow key={row.org.id} row={row} baseDomain={baseDomain} onDelete={() => setDeleting(row)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {creating && <CreateOrganizationModal baseDomain={baseDomain} onClose={() => setCreating(false)} />}
      {deleting && <DeleteOrganizationModal row={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}

/** The operator console (/operator): every organization on the server, for the people who run it. */
export default function OperatorConsole() {
  const session = useOperatorSession();
  if (session.isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="size-6 text-indigo-500" />
      </div>
    );
  }
  if (session.data) return <Console operator={session.data.operator} />;
  return <SignIn problem={session.error} />;
}
