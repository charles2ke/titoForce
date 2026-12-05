import type { Translation } from '../../index.ts';

export default {
  provider: { google: 'Google', microsoft: 'Microsoft 365', imap: 'IMAP-Postfach', ics: 'Kalenderadresse' },
  calendar: { google: 'Google Kalender', microsoft: 'Outlook-Kalender', imap: 'Kalender', ics: 'Abonnierter Kalender' },
  direction: { inbound: 'Eingehend', outbound: 'Ausgehend' },
  emailStatus: { sent: 'Gesendet', received: 'Empfangen', logged: 'Protokolliert' },
  smsStatus: { queued: 'Wird gesendet', sent: 'Gesendet', delivered: 'Zugestellt', undelivered: 'Nicht zugestellt', failed: 'Fehlgeschlagen', received: 'Empfangen' },
  tracking: {
    label: 'Tracking',
    opened: { one: 'Einmal geöffnet', other: '{count}-mal geöffnet' },
    notOpened: 'Noch nicht geöffnet',
    lastOpened: 'zuletzt {when}',
    clicks: { one: '{count} Klick', other: '{count} Klicks' },
    links: 'Angeklickte Links',
    estimate: 'Öffnungen sind Schätzwerte: Manche E-Mail-Apps laden Bilder, ohne dass jemand die E-Mail liest, andere blockieren sie.',
  },
  from: 'Von {sender}',
  to: 'An {recipients}',
  liveCall: { queued: 'Wählt', ringing: 'Klingelt', inProgress: 'Läuft' },
  callOutcome: { connected: 'Verbunden', leftVoicemail: 'Sprachnachricht hinterlassen', noAnswer: 'Keine Antwort', busy: 'Besetzt', wrongNumber: 'Falsche Nummer' },
  attendees: { one: '{count} Teilnehmer', other: '{count} Teilnehmer' },
  size: { bytes: '{n} B', kb: '{n} KB', mb: '{n} MB' },
  readError: '„{name}“ konnte nicht gelesen werden',
} satisfies Translation['integrations'];
