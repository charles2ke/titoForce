import type { Translation } from '../../index.ts';

export default {
  connected: 'Conta conectada: {account}',
  notConnected: 'A conta não foi conectada.',

  sending: {
    account: 'Os e-mails que você envia pelo titoForce saem de {from}.',
    relay: 'Os e-mails que você envia pelo titoForce saem de {from} em seu nome, e as respostas vão para {replyTo}. Conecte sua caixa de correio para enviar com seu próprio endereço.',
    log: 'Conecte sua caixa de correio para enviar e-mails pelo titoForce. Até lá, você pode registrar os e-mails que enviar por outros meios.',
  },

  accounts: {
    title: 'E-mail e calendário',
    list: 'Contas conectadas',
    help: 'O titoForce registra os e-mails trocados com seus contatos, leads e contas na linha do tempo deles e importa dos seus calendários as reuniões com eles. De uma nova caixa de correio, são lidas as duas últimas semanas; dos calendários, de um mês atrás até três meses à frente.',
    helpInterval: {
      one: 'O titoForce registra os e-mails trocados com seus contatos, leads e contas na linha do tempo deles e importa dos seus calendários as reuniões com eles, verificando a cada minuto. De uma nova caixa de correio, são lidas as duas últimas semanas; dos calendários, de um mês atrás até três meses à frente.',
      other:
        'O titoForce registra os e-mails trocados com seus contatos, leads e contas na linha do tempo deles e importa dos seus calendários as reuniões com eles, verificando a cada {count} minutos. De uma nova caixa de correio, são lidas as duas últimas semanas; dos calendários, de um mês atrás até três meses à frente.',
    },
    connectGoogle: 'Conectar Google',
    connectMicrosoft: 'Conectar Microsoft 365',
    connectImap: 'Conectar caixa de correio (IMAP)',
    subscribeCalendar: 'Assinar um calendário',
  },

  account: {
    status: {
      syncing: 'Sincronizando…',
      needsAttention: 'Requer atenção',
      lastSyncFailed: 'Falha na última sincronização',
      waiting: 'Aguardando sincronização',
      sending: 'Envia seus e-mails',
    },
    synced: 'Última sincronização: {time}',
    logEmails: 'Registrar e-mails',
    importMeetings: 'Importar reuniões',
    reconnect: 'Reconectar',
    syncNow: 'Sincronizar agora',
    syncNowLabel: 'Sincronizar {account} agora',
    more: 'Mais ações para {account}',
    editSettings: 'Editar configurações',
    signInAgain: 'Entrar novamente',
    disconnect: 'Desconectar',
    disconnectTitle: 'Desconectar {account}?',
    disconnectMessage: 'O titoForce deixa de sincronizar esta conta e exclui as credenciais armazenadas. Os e-mails e as reuniões já registrados permanecem nos respectivos registros.',
    disconnected: 'Conta desconectada: {account}',
    inbox: 'Caixa compartilhada: {name}',
    inboxManagedAdmin:
      'Esta caixa de correio é uma caixa compartilhada: os e-mails dela são registrados com as configurações da caixa compartilhada, que você altera em {link}.',
    inboxSetupLink: 'Configuração › Caixas compartilhadas',
    inboxManaged:
      'Esta caixa de correio é uma caixa compartilhada: os e-mails dela são registrados com as configurações da caixa compartilhada, que um administrador altera em Configuração.',
  },

  sync: {
    done: '{account}: {summary}',
    emails: { one: '{count} e-mail registrado', other: '{count} e-mails registrados' },
    meetings: { one: '{count} reunião importada', other: '{count} reuniões importadas' },
    meetingsUpdated: { one: '{meetings}, {count} atualizada', other: '{meetings}, {count} atualizadas' },
    both: '{emails}, {meetings}',
    nothing: 'nada para sincronizar',
  },

  unmatched: {
    label: 'E-mails de remetentes desconhecidos',
    ignore: 'Ignorar',
    lead: 'Criar um lead',
    case: 'Abrir um caso',
  },

  imap: {
    title: 'Conectar uma caixa de correio',
    editTitle: 'Editar {account}',
    form: 'Configurações da caixa de correio',
    intro:
      'Funciona com qualquer caixa de correio que ofereça IMAP. O titoForce entra nos servidores antes de salvar. Muitos provedores, como Gmail, iCloud e Yahoo, exigem uma senha de app em vez da sua senha habitual.',
    address: 'Endereço de e-mail',
    keepPassword: 'Deixe em branco para manter a senha salva.',
    username: 'Nome de usuário',
    usernameHelp: 'Somente se for diferente do endereço de e-mail.',
    incoming: 'E-mails recebidos (IMAP)',
    imapServer: 'Servidor IMAP',
    imapPort: 'Porta IMAP',
    outgoing: 'E-mails enviados (SMTP)',
    smtpServer: 'Servidor SMTP',
    smtpPort: 'Porta SMTP',
    smtpHelp:
      'Para enviar e-mails desta caixa de correio; deixe em branco para apenas registrar e-mails. Sem SSL/TLS (normalmente na porta 587), a conexão é criptografada com STARTTLS.',
    logEmails: 'Registrar e-mails com meus contatos',
    connect: 'Conectar',
    updated: 'Conta atualizada: {account}',
  },

  ics: {
    title: 'Assinar um calendário',
    form: 'Assinatura de calendário',
    intro:
      'Cole o endereço secreto no formato iCal de um calendário: no Google Agenda, ele fica em Configurações › sua agenda › Integrar agenda; no Outlook, em Configurações › Calendário › Calendários compartilhados › Publicar um calendário. O titoForce lê esse endereço regularmente e adiciona as reuniões com seus contatos à linha do tempo deles. Ele não pode adicionar eventos ao calendário.',
    url: 'Endereço de calendário',
    urlPlaceholder: 'https://… ou webcal://…',
    nameHelp: 'Opcional, por exemplo, “Calendário de trabalho”. Por padrão, é o site de onde vem o calendário.',
    subscribe: 'Assinar',
    subscribed: 'Assinatura adicionada: {account}',
  },

  phone: {
    title: 'Telefone',
    label: 'Seu número de telefone',
    help: 'No formato internacional, por exemplo, +1 415 555 0100.',
    twilio:
      'Quando você clica em “Ligar” em um registro, o titoForce chama primeiro este telefone e depois conecta você. Ligações para {number} de pessoas cujos registros pertencem a você também tocam neste telefone.',
    twilioNoNumber:
      'Quando você clica em “Ligar” em um registro, o titoForce chama primeiro este telefone e depois conecta você. Ligações para o número da empresa de pessoas cujos registros pertencem a você também tocam neste telefone.',
    off: 'As ligações pelo titoForce não estão configuradas neste servidor. Você ainda pode registrar ligações manualmente.',
    saved: 'Número de telefone salvo',
    removed: 'Número de telefone removido',
  },

  feed: {
    title: 'Link de calendário',
    help: 'Assine suas reuniões, ligações e tarefas do titoForce no Google Agenda, no Outlook ou no Calendário da Apple. Os apps de calendário atualizam as assinaturas no próprio ritmo, muitas vezes só a cada poucas horas.',
    copyNow: 'Copie agora: ele só é mostrado uma vez. Qualquer pessoa com o link pode ver sua agenda.',
    on: 'Ativado',
    active: 'Seu link está ativo. Por segurança, ele não é mostrado novamente.',
    create: 'Criar link de calendário',
    renew: 'Criar novo link',
    renewTitle: 'Criar um novo link?',
    renewMessage: 'O link atual deixará de funcionar. Os calendários que o assinam deixarão de ser atualizados até você assinar o novo.',
    turnOff: 'Desativar',
    turnOffTitle: 'Desativar o link de calendário?',
    turnOffMessage: 'Os calendários que o assinam deixarão de ser atualizados.',
    turnedOff: 'Link de calendário desativado',
  },
} satisfies Translation['integrationSettings'];
