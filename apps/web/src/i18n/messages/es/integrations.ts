import type { Translation } from '../../index.ts';

export default {
  provider: { google: 'Google', microsoft: 'Microsoft 365', imap: 'Buzón IMAP', ics: 'Dirección de calendario' },
  calendar: { google: 'Google Calendar', microsoft: 'Calendario de Outlook', imap: 'Calendario', ics: 'Calendario suscrito' },
  direction: { inbound: 'Entrante', outbound: 'Saliente' },
  emailStatus: { sent: 'Enviado', received: 'Recibido', logged: 'Registrado' },
  smsStatus: { queued: 'Enviando', sent: 'Enviado', delivered: 'Entregado', undelivered: 'No entregado', failed: 'Fallido', received: 'Recibido' },
  tracking: {
    label: 'Seguimiento',
    opened: { one: 'Abierto una vez', other: 'Abierto {count} veces' },
    notOpened: 'Todavía no se ha abierto',
    lastOpened: 'última vez: {when}',
    clicks: { one: '{count} clic', other: '{count} clics' },
    links: 'Enlaces con clics',
    estimate: 'Las aperturas son estimaciones: algunas aplicaciones de correo cargan las imágenes sin que nadie lea el correo y otras las bloquean.',
  },
  from: 'De {sender}',
  to: 'Para {recipients}',
  liveCall: { queued: 'Llamando', ringing: 'Sonando', inProgress: 'En curso' },
  callOutcome: { connected: 'Conectada', leftVoicemail: 'Mensaje de voz dejado', noAnswer: 'Sin respuesta', busy: 'Ocupado', wrongNumber: 'Número equivocado' },
  attendees: { one: '{count} asistente', other: '{count} asistentes' },
  size: { bytes: '{n} B', kb: '{n} KB', mb: '{n} MB' },
  readError: 'No se pudo leer “{name}”',
} satisfies Translation['integrations'];
