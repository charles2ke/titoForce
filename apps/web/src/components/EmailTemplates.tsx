import type { EmailTemplateDTO, EmailTemplateInput } from '@titoforce/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Pencil, Plus, Trash } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { api, errorMessage } from '../api.ts';
import { t } from '../i18n/index.ts';
import { useObjects } from '../lib/hooks.ts';
import { useConfirm, useToast } from './feedback.tsx';
import { Badge, Button, EmptyState, ErrorBanner, FormField, IconButton, Loading, Modal } from './ui.tsx';

const KEY = ['email-templates'];

/** Organization templates and the user's own; with an object, only those for it and for any record. */
export function useEmailTemplates(object?: string) {
  return useQuery({
    queryKey: [...KEY, object ?? null],
    queryFn: () => api.get<EmailTemplateDTO[]>(`/api/email-templates${object ? `?object=${encodeURIComponent(object)}` : ''}`),
    staleTime: 60_000,
  });
}

function TemplateEditor({ template, shared, onClose }: { template: EmailTemplateDTO | null; shared: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const objects = useObjects();
  const formId = useId();
  const fieldId = useId();
  const [name, setName] = useState(template?.name ?? '');
  const [object, setObject] = useState(template?.object ?? '');
  const [subject, setSubject] = useState(template?.subject ?? '');
  const [body, setBody] = useState(template?.body ?? '');
  const save = useMutation({
    mutationFn: () => {
      const input: EmailTemplateInput = { name, object: object || null, subject, body };
      return template ? api.put<EmailTemplateDTO>(`/api/email-templates/${template.id}`, input) : api.post<EmailTemplateDTO>('/api/email-templates', { ...input, shared });
    },
    onSuccess: async (saved) => {
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success(t('emailTemplates.saved', { name: saved.name }));
      onClose();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const choices = [...(objects.data ?? [])].sort((a, b) => a.label.localeCompare(b.label));
  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={template ? t('emailTemplates.editTitle', { name: template.name }) : t(shared ? 'emailTemplates.newShared' : 'emailTemplates.newPersonal')}
      footer={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-3" aria-label={t('emailTemplates.form')}>
        <ErrorBanner error={save.error} />
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={t('common.name')} htmlFor={`${fieldId}-name`} required>
            <input id={`${fieldId}-name`} className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label={t('emailTemplates.object')} htmlFor={`${fieldId}-object`} help={t('emailTemplates.objectHelp')}>
            <select id={`${fieldId}-object`} className="input" value={object} onChange={(e) => setObject(e.target.value)}>
              <option value="">{t('emailTemplates.anyObject')}</option>
              {choices.map((o) => (
                <option key={o.apiName} value={o.apiName}>
                  {o.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField label={t('record.activity.subject')} htmlFor={`${fieldId}-subject`} required>
          <input id={`${fieldId}-subject`} className="input" required maxLength={255} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </FormField>
        <FormField label={t('composers.email.message')} htmlFor={`${fieldId}-body`}>
          <textarea id={`${fieldId}-body`} className="input min-h-48 font-mono text-xs" value={body} onChange={(e) => setBody(e.target.value)} />
        </FormField>
        <div className="space-y-1 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <p>{t('emailTemplates.placeholders')}</p>
          <ul className="list-inside list-disc space-y-0.5">
            <li>
              <code>{'{{ record.first_name }}'}</code> — {t('emailTemplates.placeholderRecord')}
            </li>
            <li>
              <code>{'{{ related.account.name }}'}</code> — {t('emailTemplates.placeholderRelated')}
            </li>
            <li>
              <code>{'{{ recipient.first_name }}'}</code> — {t('emailTemplates.placeholderRecipient')}
            </li>
            <li>
              <code>{'{{ owner.name }}'}</code>, <code>{'{{ user.name }}'}</code>, <code>{'{{ user.title }}'}</code>, <code>{'{{ user.phone }}'}</code> — {t('emailTemplates.placeholderPeople')}
            </li>
          </ul>
          <p>{t('emailTemplates.placeholderHidden')}</p>
        </div>
      </form>
    </Modal>
  );
}

/** Organization templates (Setup) or the user's own (My settings), with an editor. */
export function EmailTemplateList({ shared }: { shared: boolean }) {
  const q = useEmailTemplates();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const objects = useObjects();
  const [editing, setEditing] = useState<EmailTemplateDTO | 'new' | null>(null);
  const remove = useMutation({
    mutationFn: (tpl: EmailTemplateDTO) => api.del(`/api/email-templates/${tpl.id}`),
    onSuccess: async (_r, tpl) => {
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success(t('emailTemplates.deleted', { name: tpl.name }));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const list = (q.data ?? []).filter((tpl) => tpl.shared === shared);
  const objectLabel = (api: string | null) => (api ? (objects.data?.find((o) => o.apiName === api)?.label ?? api) : t('emailTemplates.anyObject'));
  return (
    <div className="space-y-3">
      <ErrorBanner error={q.error} />
      {q.isLoading ? (
        <Loading />
      ) : list.length === 0 ? (
        <EmptyState icon={FileText} title={t(shared ? 'emailTemplates.emptyShared' : 'emailTemplates.emptyPersonal')}>
          {t('emailTemplates.emptyHelp')}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 border-y border-slate-100" aria-label={t(shared ? 'emailTemplates.listShared' : 'emailTemplates.listPersonal')}>
          {list.map((tpl) => (
            <li key={tpl.id} className="flex items-center gap-3 py-2.5">
              <FileText className="size-4 shrink-0 text-slate-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{tpl.name}</p>
                <p className="truncate text-xs text-slate-500">{tpl.subject}</p>
              </div>
              <Badge color="gray">{objectLabel(tpl.object)}</Badge>
              {tpl.canEdit && (
                <>
                  <IconButton icon={Pencil} label={t('emailTemplates.edit', { name: tpl.name })} onClick={() => setEditing(tpl)} />
                  <IconButton
                    icon={Trash}
                    label={t('emailTemplates.delete', { name: tpl.name })}
                    onClick={async () => {
                      const ok = await confirm({ title: t('emailTemplates.deleteTitle', { name: tpl.name }), message: t('emailTemplates.deleteMessage'), confirmLabel: t('common.delete'), danger: true });
                      if (ok) remove.mutate(tpl);
                    }}
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <Button icon={Plus} onClick={() => setEditing('new')}>
        {t('emailTemplates.new')}
      </Button>
      {editing && <TemplateEditor template={editing === 'new' ? null : editing} shared={shared} onClose={() => setEditing(null)} />}
    </div>
  );
}
