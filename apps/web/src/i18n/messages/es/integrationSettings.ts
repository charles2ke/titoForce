import type { Translation } from '../../index.ts';

export default {
  connected: 'Cuenta conectada: {account}',
  notConnected: 'No se ha podido conectar la cuenta.',

  sending: {
    account: 'El correo que envía desde titoForce sale de {from}.',
    relay: 'El correo que envía desde titoForce sale de {from} en su nombre, y las respuestas llegan a {replyTo}. Conecte su buzón para enviar desde su propia dirección.',
    log: 'Conecte su buzón para enviar correo desde titoForce. Mientras tanto, puede registrar los correos que envíe desde otras aplicaciones.',
  },

  accounts: {
    title: 'Correo y calendario',
    list: 'Cuentas conectadas',
    help: 'titoForce registra los correos con sus contactos, prospectos y cuentas en su historial de actividad e importa desde sus calendarios las reuniones con ellos. De un buzón nuevo se leen las dos últimas semanas; de los calendarios, desde un mes atrás hasta tres meses en adelante.',
    helpInterval: {
      one: 'titoForce registra los correos con sus contactos, prospectos y cuentas en su historial de actividad e importa desde sus calendarios las reuniones con ellos, y comprueba si hay novedades cada minuto. De un buzón nuevo se leen las dos últimas semanas; de los calendarios, desde un mes atrás hasta tres meses en adelante.',
      other:
        'titoForce registra los correos con sus contactos, prospectos y cuentas en su historial de actividad e importa desde sus calendarios las reuniones con ellos, y comprueba si hay novedades cada {count} minutos. De un buzón nuevo se leen las dos últimas semanas; de los calendarios, desde un mes atrás hasta tres meses en adelante.',
    },
    connectGoogle: 'Conectar Google',
    connectMicrosoft: 'Conectar Microsoft 365',
    connectImap: 'Conectar un buzón (IMAP)',
    subscribeCalendar: 'Suscribirse a un calendario',
  },

  account: {
    status: {
      syncing: 'Sincronizando…',
      needsAttention: 'Requiere atención',
      lastSyncFailed: 'Falló la última sincronización',
      waiting: 'Pendiente de sincronizar',
      sending: 'Envía su correo',
    },
    synced: 'Última sincronización: {time}',
    logEmails: 'Registrar correos',
    importMeetings: 'Importar reuniones',
    reconnect: 'Volver a conectar',
    syncNow: 'Sincronizar ahora',
    syncNowLabel: 'Sincronizar {account} ahora',
    more: 'Más acciones de {account}',
    editSettings: 'Editar configuración',
    signInAgain: 'Volver a iniciar sesión',
    disconnect: 'Desconectar',
    disconnectTitle: '¿Desconectar {account}?',
    disconnectMessage: 'titoForce deja de sincronizar esta cuenta y elimina las credenciales guardadas. Los correos y las reuniones ya registrados se conservan en sus registros.',
    disconnected: 'Cuenta desconectada: {account}',
    inbox: 'Bandeja compartida: {name}',
    inboxManagedAdmin: 'Este buzón es una bandeja compartida: su correo se registra según los ajustes de la bandeja, que puede cambiar en {link}.',
    inboxSetupLink: 'Configuración › Bandejas compartidas',
    inboxManaged: 'Este buzón es una bandeja compartida: su correo se registra según los ajustes de la bandeja, que un administrador puede cambiar en Configuración.',
  },

  sync: {
    done: '{account}: {summary}',
    emails: { one: '{count} correo registrado', other: '{count} correos registrados' },
    meetings: { one: '{count} reunión importada', other: '{count} reuniones importadas' },
    meetingsUpdated: { one: '{meetings}, {count} actualizada', other: '{meetings}, {count} actualizadas' },
    both: '{emails}, {meetings}',
    nothing: 'nada que sincronizar',
  },

  unmatched: {
    label: 'Correo de remitentes desconocidos',
    ignore: 'Ignorar',
    lead: 'Crear un prospecto',
    case: 'Abrir un caso',
  },

  imap: {
    title: 'Conectar un buzón',
    editTitle: 'Editar {account}',
    form: 'Configuración del buzón',
    intro:
      'Funciona con cualquier buzón que ofrezca IMAP. titoForce inicia sesión en los servidores antes de guardar. Muchos proveedores, como Gmail, iCloud y Yahoo, requieren una contraseña de aplicación en lugar de su contraseña habitual.',
    address: 'Dirección de correo electrónico',
    keepPassword: 'Déjelo vacío para conservar la contraseña guardada.',
    username: 'Nombre de usuario',
    usernameHelp: 'Solo si es distinto de la dirección de correo electrónico.',
    incoming: 'Correo entrante (IMAP)',
    imapServer: 'Servidor IMAP',
    imapPort: 'Puerto IMAP',
    outgoing: 'Correo saliente (SMTP)',
    smtpServer: 'Servidor SMTP',
    smtpPort: 'Puerto SMTP',
    smtpHelp: 'Para enviar correo desde este buzón; déjelo vacío para solo registrar el correo. Sin SSL/TLS (normalmente, puerto 587), la conexión se cifra con STARTTLS.',
    logEmails: 'Registrar los correos con mis contactos',
    connect: 'Conectar',
    updated: 'Cuenta actualizada: {account}',
  },

  ics: {
    title: 'Suscribirse a un calendario',
    form: 'Suscripción a un calendario',
    intro:
      'Pegue la dirección secreta en formato iCal de un calendario: en Google Calendar, está en Configuración › su calendario › Integrar el calendario; en Outlook, en Configuración › Calendario › Calendarios compartidos › Publicar un calendario. titoForce la lee con regularidad y añade las reuniones con sus contactos a su historial de actividad. No puede añadir eventos al calendario.',
    url: 'Dirección de calendario',
    urlPlaceholder: 'https://… o webcal://…',
    nameHelp: 'Opcional, p. ej., “Calendario de trabajo”. Si lo deja vacío, se usa el sitio web del que procede el calendario.',
    subscribe: 'Suscribirse',
    subscribed: 'Suscripción creada: {account}',
  },

  phone: {
    title: 'Teléfono',
    label: 'Su número de teléfono',
    help: 'En formato internacional, p. ej., +1 415 555 0100.',
    twilio:
      'Cuando hace clic en “Llamar” en un registro, titoForce llama primero a este teléfono y después le conecta. Las llamadas al {number} de personas cuyos registros le pertenecen también suenan en este teléfono.',
    twilioNoNumber:
      'Cuando hace clic en “Llamar” en un registro, titoForce llama primero a este teléfono y después le conecta. Las llamadas al número de la empresa de personas cuyos registros le pertenecen también suenan en este teléfono.',
    off: 'Las llamadas desde titoForce no están configuradas en este servidor. Puede seguir registrando las llamadas manualmente.',
    saved: 'Número de teléfono guardado',
    removed: 'Número de teléfono eliminado',
  },

  feed: {
    title: 'Enlace de calendario',
    help: 'Suscríbase a sus reuniones, llamadas y tareas de titoForce desde Google Calendar, Outlook o Calendario de Apple. Las aplicaciones de calendario actualizan las suscripciones con su propia frecuencia, a menudo solo cada pocas horas.',
    copyNow: 'Cópielo ahora: solo se muestra una vez. Cualquier persona que tenga el enlace puede ver su agenda.',
    on: 'Activado',
    active: 'Su enlace está activo. Por seguridad, no se vuelve a mostrar.',
    create: 'Crear enlace de calendario',
    renew: 'Crear un enlace nuevo',
    renewTitle: '¿Crear un enlace nuevo?',
    renewMessage: 'El enlace actual dejará de funcionar. Los calendarios suscritos a él dejarán de actualizarse hasta que se suscriba al nuevo.',
    turnOff: 'Desactivar',
    turnOffTitle: '¿Desactivar el enlace de calendario?',
    turnOffMessage: 'Los calendarios suscritos a él dejarán de actualizarse.',
    turnedOff: 'Enlace de calendario desactivado',
  },
} satisfies Translation['integrationSettings'];
