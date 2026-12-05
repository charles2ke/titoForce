import { EmailTemplateList } from '../../components/EmailTemplates.tsx';
import { Card, PageHeader } from '../../components/ui.tsx';
import { t } from '../../i18n/index.ts';

export default function SetupEmailTemplates() {
  return (
    <div className="mx-auto max-w-5xl p-6">
      <PageHeader title={t('emailTemplates.setup.title')} subtitle={t('emailTemplates.setup.subtitle')} />
      <Card>
        <EmailTemplateList shared />
      </Card>
    </div>
  );
}
