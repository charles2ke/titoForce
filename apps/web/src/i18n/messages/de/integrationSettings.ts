import type { Translation } from '../../index.ts';

export default {
  connected: '{account} verbunden',
  notConnected: 'Das Konto wurde nicht verbunden.',

  sending: {
    account: 'E-Mails, die Sie aus titoForce senden, werden von {from} verschickt.',
    relay: 'E-Mails, die Sie aus titoForce senden, werden in Ihrem Namen von {from} verschickt; Antworten gehen an {replyTo}. Verbinden Sie Ihr Postfach, um mit Ihrer eigenen Adresse zu senden.',
    log: 'Verbinden Sie Ihr Postfach, um E-Mails aus titoForce zu senden. Bis dahin können Sie E-Mails protokollieren, die Sie anderweitig senden.',
  },

  accounts: {
    title: 'E-Mail und Kalender',
    list: 'Verbundene Konten',
    help: 'titoForce protokolliert E-Mails mit Ihren Kontakten, Leads und Accounts in deren Aktivitätsverlauf und importiert Termine mit ihnen aus Ihren Kalendern. Bei einem neuen Postfach werden die letzten zwei Wochen gelesen, bei Kalendern der Zeitraum von einem Monat zurück bis drei Monate im Voraus.',
    helpInterval: {
      one: 'titoForce protokolliert E-Mails mit Ihren Kontakten, Leads und Accounts in deren Aktivitätsverlauf und importiert Termine mit ihnen aus Ihren Kalendern; dabei wird jede Minute auf Neues geprüft. Bei einem neuen Postfach werden die letzten zwei Wochen gelesen, bei Kalendern der Zeitraum von einem Monat zurück bis drei Monate im Voraus.',
      other:
        'titoForce protokolliert E-Mails mit Ihren Kontakten, Leads und Accounts in deren Aktivitätsverlauf und importiert Termine mit ihnen aus Ihren Kalendern; dabei wird alle {count} Minuten auf Neues geprüft. Bei einem neuen Postfach werden die letzten zwei Wochen gelesen, bei Kalendern der Zeitraum von einem Monat zurück bis drei Monate im Voraus.',
    },
    connectGoogle: 'Google verbinden',
    connectMicrosoft: 'Microsoft 365 verbinden',
    connectImap: 'Postfach verbinden (IMAP)',
    subscribeCalendar: 'Kalender abonnieren',
  },

  account: {
    status: {
      syncing: 'Wird synchronisiert…',
      needsAttention: 'Aktion erforderlich',
      lastSyncFailed: 'Letzte Synchronisierung fehlgeschlagen',
      waiting: 'Wartet auf Synchronisierung',
      sending: 'Sendet Ihre E-Mails',
    },
    synced: 'Zuletzt synchronisiert: {time}',
    logEmails: 'E-Mails protokollieren',
    importMeetings: 'Termine importieren',
    reconnect: 'Erneut verbinden',
    syncNow: 'Jetzt synchronisieren',
    syncNowLabel: '{account} jetzt synchronisieren',
    more: 'Weitere Aktionen für {account}',
    editSettings: 'Einstellungen bearbeiten',
    signInAgain: 'Erneut anmelden',
    disconnect: 'Verbindung trennen',
    disconnectTitle: 'Verbindung mit {account} trennen?',
    disconnectMessage:
      'titoForce synchronisiert dieses Konto nicht mehr und löscht die gespeicherten Zugangsdaten. Bereits protokollierte E-Mails und Termine bleiben in ihren Datensätzen erhalten.',
    disconnected: 'Verbindung mit {account} getrennt',
    inbox: 'Gemeinsamer Posteingang: {name}',
    inboxManagedAdmin: 'Dieses Postfach ist ein gemeinsamer Posteingang: Seine E-Mails werden gemäß den Einstellungen des Posteingangs protokolliert, die Sie unter {link} ändern.',
    inboxSetupLink: 'Setup › Gemeinsame Posteingänge',
    inboxManaged: 'Dieses Postfach ist ein gemeinsamer Posteingang: Seine E-Mails werden gemäß den Einstellungen des Posteingangs protokolliert, die ein Administrator im Setup ändert.',
  },

  sync: {
    done: '{account}: {summary}',
    emails: { one: '{count} E-Mail protokolliert', other: '{count} E-Mails protokolliert' },
    meetings: { one: '{count} Termin importiert', other: '{count} Termine importiert' },
    meetingsUpdated: { one: '{meetings}, {count} aktualisiert', other: '{meetings}, {count} aktualisiert' },
    both: '{emails}, {meetings}',
    nothing: 'nichts zu synchronisieren',
  },

  unmatched: {
    label: 'E-Mails von unbekannten Absendern',
    ignore: 'Ignorieren',
    lead: 'Lead erstellen',
    case: 'Kundenvorgang erstellen',
  },

  imap: {
    title: 'Postfach verbinden',
    editTitle: '{account} bearbeiten',
    form: 'Postfacheinstellungen',
    intro:
      'Funktioniert mit jedem Postfach, das IMAP unterstützt. titoForce meldet sich vor dem Speichern bei den Servern an. Viele Anbieter wie Gmail, iCloud und Yahoo verlangen statt Ihres üblichen Passworts ein App-Passwort.',
    address: 'E-Mail-Adresse',
    keepPassword: 'Leer lassen, um das gespeicherte Passwort beizubehalten.',
    username: 'Benutzername',
    usernameHelp: 'Nur wenn er von der E-Mail-Adresse abweicht.',
    incoming: 'Posteingangsserver (IMAP)',
    imapServer: 'IMAP-Server',
    imapPort: 'IMAP-Port',
    outgoing: 'Postausgangsserver (SMTP)',
    smtpServer: 'SMTP-Server',
    smtpPort: 'SMTP-Port',
    smtpHelp: 'Zum Senden von E-Mails aus diesem Postfach; leer lassen, um E-Mails nur zu protokollieren. Ohne SSL/TLS (meist Port 587) wird die Verbindung per STARTTLS verschlüsselt.',
    logEmails: 'E-Mails mit meinen Kontakten protokollieren',
    connect: 'Verbinden',
    updated: '{account} aktualisiert',
  },

  ics: {
    title: 'Kalender abonnieren',
    form: 'Kalenderabonnement',
    intro:
      'Fügen Sie die Privatadresse eines Kalenders im iCal-Format ein: In Google Kalender finden Sie sie unter Einstellungen › Ihr Kalender › Kalender integrieren, in Outlook unter Einstellungen › Kalender › Freigegebene Kalender › Kalender veröffentlichen. titoForce liest sie regelmäßig und fügt Termine mit Ihren Kontakten deren Aktivitätsverlauf hinzu. Termine in den Kalender eintragen kann titoForce nicht.',
    url: 'Kalenderadresse',
    urlPlaceholder: 'https://… oder webcal://…',
    nameHelp: 'Optional, z. B. „Arbeitskalender“. Standardmäßig die Website, von der der Kalender stammt.',
    subscribe: 'Abonnieren',
    subscribed: '{account} abonniert',
  },

  phone: {
    title: 'Telefon',
    label: 'Ihre Telefonnummer',
    help: 'Im internationalen Format, z. B. +1 415 555 0100.',
    twilio:
      'Wenn Sie in einem Datensatz auf „Anrufen“ klicken, ruft titoForce zuerst dieses Telefon an und verbindet Sie dann. Anrufe an {number} von Personen, deren Datensätze Ihnen gehören, klingeln ebenfalls auf diesem Telefon.',
    twilioNoNumber:
      'Wenn Sie in einem Datensatz auf „Anrufen“ klicken, ruft titoForce zuerst dieses Telefon an und verbindet Sie dann. Anrufe an die Firmennummer von Personen, deren Datensätze Ihnen gehören, klingeln ebenfalls auf diesem Telefon.',
    off: 'Anrufe aus titoForce sind auf diesem Server nicht eingerichtet. Sie können Anrufe weiterhin manuell protokollieren.',
    saved: 'Telefonnummer gespeichert',
    removed: 'Telefonnummer entfernt',
  },

  feed: {
    title: 'Kalenderlink',
    help: 'Abonnieren Sie Ihre Termine, Anrufe und Aufgaben aus titoForce in Google Kalender, Outlook oder Apple Kalender. Kalender-Apps aktualisieren Abonnements nach ihrem eigenen Zeitplan, oft nur alle paar Stunden.',
    copyNow: 'Kopieren Sie ihn jetzt: Er wird nur einmal angezeigt. Jeder, der den Link hat, kann Ihren Terminkalender sehen.',
    on: 'Ein',
    active: 'Ihr Link ist aktiv. Aus Sicherheitsgründen wird er nicht erneut angezeigt.',
    create: 'Kalenderlink erstellen',
    renew: 'Neuen Link erstellen',
    renewTitle: 'Neuen Link erstellen?',
    renewMessage: 'Der aktuelle Link funktioniert dann nicht mehr. Kalender, die ihn abonniert haben, werden erst wieder aktualisiert, wenn Sie den neuen abonnieren.',
    turnOff: 'Deaktivieren',
    turnOffTitle: 'Kalenderlink deaktivieren?',
    turnOffMessage: 'Kalender, die ihn abonniert haben, werden nicht mehr aktualisiert.',
    turnedOff: 'Kalenderlink deaktiviert',
  },
} satisfies Translation['integrationSettings'];
