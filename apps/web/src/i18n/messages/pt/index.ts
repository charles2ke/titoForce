import type { Translation } from '../../index.ts';
import common from './common.ts';
import shell from './shell.ts';
import components from './components.ts';
import filters from './filters.ts';
import format from './format.ts';
import errors from './errors.ts';
import publicForm from './publicForm.ts';
import list from './list.ts';
import views from './views.ts';
import record from './record.ts';
import home from './home.ts';
import dashboards from './dashboards.ts';
import reports from './reports.ts';
import forecast from './forecast.ts';
import finance from './finance.ts';
import orgChart from './orgChart.ts';
import approvals from './approvals.ts';
import agents from './agents.ts';
import login from './login.ts';
import settings from './settings.ts';
import setup from './setup.ts';
import setupObjects from './setupObjects.ts';
import setupUsers from './setupUsers.ts';
import setupRoles from './setupRoles.ts';
import setupApps from './setupApps.ts';
import setupAutomations from './setupAutomations.ts';
import setupApprovals from './setupApprovals.ts';
import setupAgents from './setupAgents.ts';
import setupRuns from './setupRuns.ts';
import orgs from './orgs.ts';
import setupSandboxes from './setupSandboxes.ts';
import setupTranslations from './setupTranslations.ts';
import setupLayouts from './setupLayouts.ts';
import collab from './collab.ts';
import integrations from './integrations.ts';
import setupSso from './setupSso.ts';
import setupSharing from './setupSharing.ts';
import setupFieldPermissions from './setupFieldPermissions.ts';
import integrationSettings from './integrationSettings.ts';
import setupIntegrations from './setupIntegrations.ts';
import composers from './composers.ts';
import recordFiles from './recordFiles.ts';
import mfa from './mfa.ts';
import emailTemplates from './emailTemplates.ts';
import setupInboxes from './setupInboxes.ts';
import inbox from './inbox.ts';

const messages: Translation = {
  common,
  shell,
  components,
  filters,
  format,
  errors,
  publicForm,
  list,
  views,
  record,
  home,
  dashboards,
  reports,
  forecast,
  finance,
  orgChart,
  approvals,
  agents,
  login,
  settings,
  setup,
  setupObjects,
  setupUsers,
  setupRoles,
  setupApps,
  setupAutomations,
  setupApprovals,
  setupAgents,
  setupRuns,
  orgs,
  setupSandboxes,
  setupTranslations,
  setupLayouts,
  collab,
  integrations,
  setupSso,
  setupSharing,
  setupFieldPermissions,
  integrationSettings,
  setupIntegrations,
  composers,
  recordFiles,
  mfa,
  emailTemplates,
  setupInboxes,
  inbox,
};

export default messages;
