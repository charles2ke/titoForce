import type { Translation } from '../../index.ts';

export default {
  title: 'Consola del operador',
  subtitle: 'Todas las organizaciones de este servidor, con sus sandboxes.',
  badge: 'Operador',
  signedInAs: 'Sesión iniciada como {name}',

  signIn: {
    subtitle: 'Inicie sesión con su cuenta de operador para administrar las organizaciones de este servidor.',
    noAccount: 'Las cuentas de operador se añaden en el servidor con {command}.',
    organization: 'Iniciar sesión en una organización',
  },

  newOrganization: 'Nueva organización',
  hint: 'Para trabajar en una organización, ábrala e inicie sesión con una de sus cuentas.',
  organizations: { one: '{count} organización', other: '{count} organizaciones' },
  sandboxes: { one: '{count} sandbox', other: '{count} sandboxes' },

  columns: {
    organization: 'Organización',
    type: 'Tipo',
    status: 'Estado',
    created: 'Creación',
  },

  types: {
    production: 'Producción',
    developer: 'Sandbox de desarrollo',
    full: 'Sandbox de copia completa',
  },

  default: 'Predeterminada',

  status: {
    active: 'Activa',
    provisioning: 'Preparando…',
    refreshing: 'Actualizando…',
    suspended: 'Suspendida',
    failed: 'Error',
  },

  actions: {
    open: 'Abrir',
    more: 'Más acciones para {name}',
    suspend: 'Suspender',
    resume: 'Reanudar',
    delete: 'Eliminar',
  },

  suspend: {
    title: '¿Suspender {name}?',
    message: 'Nadie podrá iniciar sesión en ella ni usarla hasta que la reanude. Sus datos se conservan.',
    confirm: 'Suspender',
    done: 'Se suspendió la organización {name}',
  },

  resume: {
    done: 'La organización {name} vuelve a estar activa',
  },

  delete: {
    title: '¿Eliminar {name}?',
    message:
      'Su base de datos se elimina de forma permanente, con todos sus usuarios, su configuración y sus registros. Esta acción no se puede deshacer.',
    sandboxes: { one: 'También se elimina su sandbox.', other: 'También se eliminan sus {count} sandboxes.' },
    typeToConfirm: 'Escriba {id} para confirmar',
    confirm: 'Eliminar organización',
    done: 'Se eliminó la organización {name}',
  },

  create: {
    title: 'Nueva organización',
    administrator: 'Administrador',
    defaultAdminName: 'Administrador',
    passwordHelp: 'Déjela en blanco para generar una. Al menos 8 caracteres.',
    demo: 'Añadir registros de ejemplo para explorar',
    sampleLogins: 'Permitir que cualquiera inicie sesión como los usuarios de ejemplo con la contraseña de demostración compartida',
    creating: 'Creando la base de datos. Tarda unos segundos, más si añade registros de ejemplo.',
    submit: 'Crear organización',
  },

  created: {
    title: 'La organización {name} está lista',
    message: 'Envíe estos datos de inicio de sesión a su administrador.',
    address: 'Dirección de inicio de sesión',
    passwordOnce: 'Copie la contraseña ahora. No se volverá a mostrar.',
    passwordChosen: 'El administrador inicia sesión con la contraseña que usted introdujo.',
    open: 'Abrir organización',
  },
} satisfies Translation['operator'];
