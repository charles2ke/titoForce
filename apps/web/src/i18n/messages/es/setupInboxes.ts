import type { Translation } from '../../index.ts';

export default {
  title: 'Bandejas compartidas',
  subtitle:
    'Buzones en los que su equipo trabaja conjuntamente, como soporte@ o ventas@. El correo de estos buzones se registra en los registros correspondientes y se agrupa en conversaciones que los miembros asignan, responden y cierran.',
  new: 'Nueva bandeja compartida',
  list: 'Bandejas compartidas',
  empty: 'Todavía no hay bandejas compartidas',
  emptyHelp: 'Conecte primero el buzón en Mi configuración y después conviértalo aquí en una bandeja compartida.',
  howItWorks:
    'El buzón se sincroniza en nombre del propietario de la bandeja: el correo de personas conocidas se registra en sus registros, y el de remitentes desconocidos crea un prospecto o un caso que pertenece a ese propietario. Los miembros ven las conversaciones en Bandeja compartida y responden desde la dirección de la bandeja.',
  howVisibility:
    'Los miembros ven todos los mensajes de la bandeja, pero solo los registros que su rol les permite leer; para responder, necesitan acceso al registro de la conversación.',

  form: 'Bandeja compartida',
  newTitle: 'Nueva bandeja compartida',
  editTitle: 'Editar {name}',
  create: 'Crear bandeja',
  mailbox: 'Buzón',
  mailboxHelp: 'Uno de sus propios buzones conectados que pueda leer y enviar correo. Pasa a pertenecer al propietario de la bandeja.',
  mailboxIs: 'Buzón: {address}',
  noMailbox:
    'Ninguno de sus buzones conectados puede convertirse en una bandeja compartida: el buzón debe poder tanto leer como enviar correo. Conecte primero el buzón (iniciando sesión con la dirección compartida) en {link}.',
  mySettings: 'Mi configuración',
  namePlaceholder: 'Soporte',
  unmatched: 'Correo de remitentes desconocidos',
  unmatchedHelp: 'Remitentes que no coinciden con ningún contacto, prospecto ni cuenta.',
  unmatchedCase: 'Crea un caso',
  unmatchedLead: 'Crea un prospecto',
  owner: 'Propietario',
  ownerHelp:
    'El buzón se sincroniza en nombre de esta persona, que es la propietaria de los prospectos y casos creados para los remitentes desconocidos y a quien se le pueden asignar conversaciones.',
  members: 'Miembros',
  membersHelp: 'Personas que trabajan en la bandeja: ven sus conversaciones, reciben un aviso cuando se les asigna correo nuevo y pueden responder desde su dirección.',
  filterMembers: 'Filtrar personas',
  noPeople: 'Ninguna persona coincide.',
  createNote: 'El correo de los últimos 14 días se vuelve a leer con estas reglas, así que las conversaciones pueden tardar un minuto en aparecer.',

  created: 'Se ha creado la bandeja compartida {name}',
  saved: 'Se ha guardado {name}',
  deleted: 'Se ha eliminado la bandeja compartida {name}',

  edit: 'Editar {name}',
  delete: 'Eliminar {name}',
  deleteTitle: '¿Eliminar la bandeja compartida {name}?',
  deleteMessage:
    'El buzón vuelve a ser un buzón personal de {owner} y deja de crear prospectos o casos. El correo ya registrado se conserva en sus registros; las conversaciones de la bandeja se eliminan.',

  open: { one: '{count} abierta', other: '{count} abiertas' },
  summary: 'Propietario: {owner} · {unmatched} · {members}',
  summaryLeads: 'crea prospectos para remitentes desconocidos',
  summaryCases: 'crea casos para remitentes desconocidos',
  memberCount: { one: '{count} persona', other: '{count} personas' },
  ownerInactive: 'El usuario de {owner} está desactivado, así que el buzón no se sincroniza. Elija otro propietario.',
} satisfies Translation['setupInboxes'];
