export default {
  /** Name of the administration area where the org is configured. */
  title: 'Setup',
  nav: {
    groups: {
      dataModel: 'Data model',
      usersAccess: 'Users & access',
      /** Group of settings that shape what users see (apps and their navigation). */
      experience: 'Experience',
      /** Group for connections to email, calendar and phone services. */
      integrations: 'Integrations',
      automation: 'Automation',
      ai: 'AI',
      /** Group for sandboxes (copies of the organization for building and testing) and deployments. */
      environments: 'Environments',
    },
    objects: 'Objects & Fields',
    users: 'Users',
    roles: 'Roles & Permissions',
    /** Setup page for sharing rules, which open records to more users than ownership and roles do. */
    sharing: 'Sharing Rules',
    sso: 'Single Sign-On',
    apps: 'Apps',
    /** Setup page where administrators translate object, field, picklist, layout and app labels. */
    translations: 'Translations',
    integrations: 'Email, Calendar & Phone',
    /** Setup page for the organization's email templates. */
    emailTemplates: 'Email Templates',
    /** Setup page for mailboxes a team works in together (support@, sales@). */
    sharedInboxes: 'Shared Inboxes',
    automations: 'Automations',
    approvalProcesses: 'Approval Processes',
    runs: 'Run History',
    agents: 'Agents',
    sandboxes: 'Sandboxes',
  },
  noAccess: {
    title: 'You don’t have access to this area',
    message: 'This part of Setup requires additional permissions. Ask an administrator to update your role if you need it.',
  },
};
