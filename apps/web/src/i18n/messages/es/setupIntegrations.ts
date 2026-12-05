import type { Translation } from '../../index.ts';

export default {
  title: 'Integraciones',
  subtitle: 'Correo, calendarios, llamadas telefónicas, SMS y archivos. Los proveedores se configuran con variables de entorno del servidor.',
  intro: 'Cada persona conecta sus propios buzones y calendarios, añade su número de teléfono y obtiene un enlace de calendario en {link}.',
  settingsLink: 'Mi configuración',
  setWith: 'Se define con',
  configured: 'Configurado',
  notConfigured: 'Sin configurar',

  server: {
    title: 'Servidor',
    secretKeySet: 'Clave secreta definida',
    noSecretKey: 'Sin clave secreta',
    publicAddress: 'Dirección pública',
    publicAddressHelp:
      'El inicio de sesión con Google y Microsoft, los enlaces de calendario y los webhooks de telefonía usan esta dirección, así que debe ser la dirección con la que las personas y los proveedores acceden a titoForce.',
    noSecretKeyWarning:
      'Las contraseñas y los tokens de las cuentas conectadas se cifran con una clave guardada en la base de datos. Defina una clave secreta para que una copia de la base de datos no baste para exponerlos. En producción, no se pueden conectar cuentas hasta que esté definida.',
  },

  relay: {
    title: 'Retransmisión de correo',
    on: 'Las personas sin un buzón conectado envían desde {from}, y las respuestas llegan a su propia dirección.',
    off: 'Sin retransmisión, solo las personas que conectan un buzón pueden enviar correo desde titoForce. Todos pueden seguir registrando correos.',
  },

  sync: {
    title: 'Sincronización y archivos',
    interval: {
      one: 'Las cuentas conectadas se sincronizan cada minuto. Cada archivo puede ocupar hasta {size}.',
      other: 'Las cuentas conectadas se sincronizan cada {count} minutos. Cada archivo puede ocupar hasta {size}.',
    },
    manual: 'La sincronización automática está desactivada; cada persona sincroniza sus cuentas manualmente. Cada archivo puede ocupar hasta {size}.',
  },

  google: {
    help: 'Gmail y Google Calendar. En Google Cloud, habilite Gmail API y Google Calendar API, y cree un cliente OAuth de tipo “Aplicación web” con este URI de redirección:',
    redirect: 'URI de redirección de Google',
    verification:
      'titoForce solicita leer Gmail, que Google considera un permiso restringido: salvo que la aplicación OAuth sea interna de su Google Workspace, Google debe verificarla para que otras personas puedan conectarse.',
  },

  microsoft: {
    help: 'Correo y calendario de Outlook mediante Microsoft Graph. Registre una aplicación en Microsoft Entra ID con un secreto de cliente y este URI de redirección web:',
    redirect: 'URI de redirección de Microsoft',
    permissions:
      'Permisos delegados: User.Read, Mail.Read, Mail.Send, Calendars.ReadWrite y offline_access. Salvo que TITO_MICROSOFT_TENANT tenga el ID de su inquilino, la aplicación debe aceptar cuentas de cualquier directorio organizativo.',
  },

  telephony: {
    title: 'Llamadas telefónicas y SMS',
    on: 'Las llamadas y los SMS salen a través de {provider}. Al hacer clic para llamar, primero suena el teléfono de la propia persona; cuando pulsa 1, se conecta la llamada con el cliente. Las llamadas a un número configurado suenan en el teléfono del propietario del registro de quien llama; las de personas desconocidas, y las destinadas a propietarios sin número de teléfono, se desvían al primer administrador.',
    off: 'Configure Twilio o Telnyx para usar el clic para llamar, el registro de las llamadas entrantes y los SMS. Sin ellos, cada persona registra sus llamadas y SMS manualmente.',
    smsOn:
      'Los SMS están activados: se registran como actividades de tipo SMS. Las respuestas de un número se registran en el registro desde el que se le envió el último SMS (o en el registro que tiene ese número), para la persona que lo envió. A los números que responden STOP no se les vuelve a enviar ningún SMS hasta que respondan START.',
    smsOff: 'Los SMS están desactivados (TITO_SMS=false).',
    a2p: 'En Estados Unidos, los operadores bloquean los SMS de números locales que no están registrados para A2P 10DLC: registre su marca y su campaña con su proveedor antes de enviar SMS a sus clientes.',
  },

  twilio: {
    number: 'Número: {number}',
    webhook: 'Webhook “A call comes in” del número (HTTP POST)',
    webhookLabel: 'Webhook de voz de Twilio',
    smsWebhook: 'Webhook “A message comes in” del número (HTTP POST)',
    smsWebhookLabel: 'Webhook de mensajería de Twilio',
    signature:
      'titoForce configura por sí mismo los callbacks de estado de cada llamada y de cada SMS. Las solicitudes se verifican con la firma de Twilio, que incluye la dirección pública.',
  },

  telnyx: {
    help: 'Asigne el número a una “TeXML application” con estas URL (HTTP POST) y, para los SMS, a un “messaging profile” con el webhook de entrada que aparece abajo (API v2).',
    voiceWebhook: 'URL de voz de la “TeXML application”',
    statusWebhook: 'URL de callback de estado de la “TeXML application”',
    smsWebhook: 'URL del webhook de entrada del “messaging profile”',
    signature:
      'Las solicitudes se verifican con la firma Ed25519 de Telnyx y la “Public key” de su cuenta (Account Settings › Keys & Credentials); se rechazan las solicitudes con más de cinco minutos de antigüedad.',
  },

  tracking: {
    title: 'Seguimiento de aperturas y clics de correo',
    help: 'Con esta opción activada, cada persona puede hacer seguimiento de los correos que envía desde titoForce: una imagen diminuta registra cuándo se abre un correo, y los enlaces pasan por titoForce para registrar los clics. Las aperturas y los clics se muestran en el correo, en el historial de actividad.',
    accuracy:
      'Las aperturas son estimaciones: algunas aplicaciones de correo cargan las imágenes por adelantado (p. ej., con la Protección de la privacidad en Mail de Apple) y otras las bloquean, así que un correo puede aparecer como abierto sin haberse leído, o leerse sin que conste ninguna apertura.',
    privacy: 'El seguimiento trata datos personales de los destinatarios: asegúrese de contar con una base jurídica para ello e informe a los destinatarios cuando la ley lo exija.',
    toggle: 'Permitir el seguimiento de aperturas y clics',
    turnedOn: 'Seguimiento de correo activado',
    turnedOff: 'Seguimiento de correo desactivado',
  },

  files: {
    title: 'Almacenamiento de archivos',
    databaseBadge: 'Base de datos',
    database:
      'Los archivos nuevos se guardan en la base de datos. Para guardarlos en Amazon S3 o en un servicio compatible con S3, como MinIO o Cloudflare R2, defina TITO_FILE_STORAGE=s3 y el bucket.',
    s3: 'Los archivos nuevos se guardan en el bucket {bucket} de {service}. Las descargas pasan por titoForce, así que el bucket no tiene que ser público.',
    table: 'Archivos guardados',
    inDatabase: 'Archivos en la base de datos',
    inS3: 'Archivos en S3',
    move: 'Cambiar el almacenamiento solo afecta a los archivos nuevos: los que ya están guardados se quedan donde están y siguen funcionando.',
    moveCommand: 'Para moverlos, ejecute {command} en el servidor.',
  },

  accounts: {
    title: 'Cuentas conectadas',
    empty: 'Todavía nadie ha conectado un buzón ni un calendario.',
    table: 'Cuentas conectadas por proveedor',
    provider: 'Proveedor',
    accounts: 'Cuentas',
    failing: 'Con errores de sincronización',
  },
} satisfies Translation['setupIntegrations'];
