import type { Translation } from '../../index.ts';

export default {
  title: 'Console do operador',
  subtitle: 'Todas as organizações deste servidor, com seus sandboxes.',
  badge: 'Operador',
  signedInAs: 'Conectado como {name}',

  signIn: {
    subtitle: 'Entre com sua conta de operador para gerenciar as organizações deste servidor.',
    noAccount: 'As contas de operador são adicionadas no servidor com {command}.',
    organization: 'Entrar em uma organização',
  },

  newOrganization: 'Nova organização',
  hint: 'Para trabalhar em uma organização, abra-a e entre com uma das contas dela.',
  organizations: { one: '{count} organização', other: '{count} organizações' },
  sandboxes: { one: '{count} sandbox', other: '{count} sandboxes' },

  columns: {
    organization: 'Organização',
    type: 'Tipo',
    status: 'Status',
    created: 'Criação',
  },

  types: {
    production: 'Produção',
    developer: 'Sandbox de desenvolvedor',
    full: 'Sandbox de cópia completa',
  },

  default: 'Padrão',

  status: {
    active: 'Ativa',
    provisioning: 'Preparando…',
    refreshing: 'Atualizando…',
    suspended: 'Suspensa',
    failed: 'Falha',
  },

  actions: {
    open: 'Abrir',
    more: 'Mais ações para {name}',
    suspend: 'Suspender',
    resume: 'Reativar',
    delete: 'Excluir',
  },

  suspend: {
    title: 'Suspender {name}?',
    message: 'Ninguém poderá entrar nela nem usá-la até que você a reative. Os dados dela são mantidos.',
    confirm: 'Suspender',
    done: 'A organização {name} foi suspensa',
  },

  resume: {
    done: 'A organização {name} está ativa novamente',
  },

  delete: {
    title: 'Excluir {name}?',
    message:
      'O banco de dados dela é excluído permanentemente, com todos os usuários, a configuração e os registros. Essa ação não pode ser desfeita.',
    sandboxes: { one: 'O sandbox dela também é excluído.', other: 'Os {count} sandboxes dela também são excluídos.' },
    typeToConfirm: 'Digite {id} para confirmar',
    confirm: 'Excluir organização',
    done: 'A organização {name} foi excluída',
  },

  create: {
    title: 'Nova organização',
    administrator: 'Administrador',
    defaultAdminName: 'Administrador',
    passwordHelp: 'Deixe em branco para gerar uma. Pelo menos 8 caracteres.',
    demo: 'Adicionar registros de exemplo para você explorar',
    sampleLogins: 'Permitir que qualquer pessoa entre como os usuários de exemplo com a senha de demonstração compartilhada',
    creating: 'Criando o banco de dados. Isso leva alguns segundos, mais com registros de exemplo.',
    submit: 'Criar organização',
  },

  created: {
    title: 'A organização {name} está pronta',
    message: 'Envie estes dados de login ao administrador dela.',
    address: 'Endereço de login',
    passwordOnce: 'Copie a senha agora. Ela não será mostrada novamente.',
    passwordChosen: 'O administrador entra com a senha que você digitou.',
    open: 'Abrir organização',
  },
} satisfies Translation['operator'];
