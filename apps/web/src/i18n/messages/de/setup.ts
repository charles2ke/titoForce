import type { Translation } from '../../index.ts';

export default {
  title: 'Setup',
  nav: {
    groups: {
      dataModel: 'Datenmodell',
      usersAccess: 'Benutzer & Zugriff',
      experience: 'Benutzeroberfläche',
      integrations: 'Integrationen',
      automation: 'Automatisierung',
      ai: 'KI',
      environments: 'Umgebungen',
    },
    objects: 'Objekte & Felder',
    users: 'Benutzer',
    roles: 'Rollen & Berechtigungen',
    sharing: 'Freigaberegeln',
    sso: 'Single Sign-On',
    apps: 'Apps',
    translations: 'Übersetzungen',
    integrations: 'E-Mail, Kalender & Telefon',
    emailTemplates: 'E-Mail-Vorlagen',
    sharedInboxes: 'Gemeinsame Posteingänge',
    automations: 'Automatisierungen',
    approvalProcesses: 'Genehmigungsprozesse',
    runs: 'Ausführungsverlauf',
    agents: 'Agenten',
    sandboxes: 'Sandboxes',
  },
  noAccess: {
    title: 'Sie haben keinen Zugriff auf diesen Bereich',
    message: 'Dieser Teil des Setups erfordert zusätzliche Berechtigungen. Bitten Sie bei Bedarf einen Administrator, Ihre Rolle anzupassen.',
  },
} satisfies Translation['setup'];
