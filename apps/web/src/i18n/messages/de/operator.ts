import type { Translation } from '../../index.ts';

export default {
  title: 'Betreiberkonsole',
  subtitle: 'Alle Organisationen auf diesem Server mit ihren Sandboxes.',
  badge: 'Betreiber',
  signedInAs: 'Angemeldet als {name}',

  signIn: {
    subtitle: 'Melden Sie sich mit Ihrem Betreiberkonto an, um die Organisationen auf diesem Server zu verwalten.',
    noAccount: 'Betreiberkonten werden auf dem Server mit {command} hinzugefügt.',
    organization: 'Bei einer Organisation anmelden',
  },

  newOrganization: 'Neue Organisation',
  hint: 'Um in einer Organisation zu arbeiten, öffnen Sie sie und melden Sie sich mit einem ihrer Konten an.',
  organizations: { one: '{count} Organisation', other: '{count} Organisationen' },
  sandboxes: { one: '{count} Sandbox', other: '{count} Sandboxes' },

  columns: {
    organization: 'Organisation',
    type: 'Typ',
    status: 'Status',
    created: 'Erstellt',
  },

  types: {
    production: 'Produktion',
    developer: 'Developer-Sandbox',
    full: 'Sandbox mit vollständiger Kopie',
  },

  default: 'Standard',

  status: {
    active: 'Aktiv',
    provisioning: 'Wird vorbereitet…',
    refreshing: 'Wird aktualisiert…',
    suspended: 'Gesperrt',
    failed: 'Fehlgeschlagen',
  },

  actions: {
    open: 'Öffnen',
    more: 'Weitere Aktionen für {name}',
    suspend: 'Sperren',
    resume: 'Entsperren',
    delete: 'Löschen',
  },

  suspend: {
    title: '{name} sperren?',
    message: 'Bis Sie sie entsperren, kann sich niemand bei ihr anmelden oder sie verwenden. Ihre Daten bleiben erhalten.',
    confirm: 'Sperren',
    done: '{name} ist gesperrt',
  },

  resume: {
    done: '{name} ist wieder aktiv',
  },

  delete: {
    title: '{name} löschen?',
    message:
      'Ihre Datenbank wird mit allen Benutzern, der Konfiguration und allen Datensätzen endgültig gelöscht. Dies kann nicht rückgängig gemacht werden.',
    sandboxes: { one: 'Ihre Sandbox wird ebenfalls gelöscht.', other: 'Ihre {count} Sandboxes werden ebenfalls gelöscht.' },
    typeToConfirm: 'Geben Sie zur Bestätigung {id} ein',
    confirm: 'Organisation löschen',
    done: '{name} wurde gelöscht',
  },

  create: {
    title: 'Neue Organisation',
    administrator: 'Administrator',
    defaultAdminName: 'Administrator',
    passwordHelp: 'Leer lassen, um eines zu generieren. Mindestens 8 Zeichen.',
    demo: 'Beispieldatensätze zum Ausprobieren hinzufügen',
    sampleLogins: 'Allen erlauben, sich mit dem gemeinsamen Demo-Passwort als Beispielbenutzer anzumelden',
    creating: 'Die Datenbank wird erstellt. Das dauert einige Sekunden, mit Beispieldatensätzen länger.',
    submit: 'Organisation erstellen',
  },

  created: {
    title: '{name} ist bereit',
    message: 'Senden Sie diese Anmeldedaten an den Administrator der Organisation.',
    address: 'Anmeldeadresse',
    passwordOnce: 'Kopieren Sie das Passwort jetzt. Es wird nicht erneut angezeigt.',
    passwordChosen: 'Der Administrator meldet sich mit dem Passwort an, das Sie eingegeben haben.',
    open: 'Organisation öffnen',
  },
} satisfies Translation['operator'];
