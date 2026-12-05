import type { Translation } from '../../index.ts';

export default {
  title: 'Integrações',
  subtitle: 'E-mail, calendários, ligações, mensagens de texto e arquivos. Os provedores são configurados com variáveis de ambiente do servidor.',
  intro: 'Cada pessoa conecta as próprias caixas de correio e calendários, adiciona o número de telefone e obtém um link de calendário em {link}.',
  settingsLink: 'Minhas configurações',
  setWith: 'Definido com',
  configured: 'Configurado',
  notConfigured: 'Não configurado',

  server: {
    title: 'Servidor',
    secretKeySet: 'Chave secreta definida',
    noSecretKey: 'Sem chave secreta',
    publicAddress: 'Endereço público',
    publicAddressHelp:
      'O login com Google e Microsoft, os links de calendário e os webhooks de telefonia usam este endereço, então ele precisa ser o endereço pelo qual as pessoas e os provedores acessam o titoForce.',
    noSecretKeyWarning:
      'As senhas e os tokens das contas conectadas são criptografados com uma chave armazenada no banco de dados. Defina uma chave secreta para que uma cópia do banco de dados, por si só, não os exponha. Em produção, não é possível conectar contas até que ela seja definida.',
  },

  relay: {
    title: 'Retransmissão de e-mail',
    on: 'Pessoas sem uma caixa de correio conectada enviam de {from}, e as respostas vão para o próprio endereço delas.',
    off: 'Sem retransmissão, somente quem conecta uma caixa de correio pode enviar e-mails pelo titoForce. Todos ainda podem registrar e-mails.',
  },

  sync: {
    title: 'Sincronização e arquivos',
    interval: {
      one: 'As contas conectadas são sincronizadas a cada minuto. Cada arquivo pode ter até {size}.',
      other: 'As contas conectadas são sincronizadas a cada {count} minutos. Cada arquivo pode ter até {size}.',
    },
    manual: 'A sincronização automática está desativada; as pessoas sincronizam as contas manualmente. Cada arquivo pode ter até {size}.',
  },

  google: {
    help: 'Gmail e Google Agenda. No Google Cloud, ative a Gmail API e a Google Calendar API e crie um cliente OAuth do tipo “Aplicativo da Web” com este URI de redirecionamento:',
    redirect: 'URI de redirecionamento do Google',
    verification:
      'O titoForce pede para ler o Gmail, o que o Google considera um escopo restrito: a menos que o app OAuth seja interno ao seu Google Workspace, o Google precisa verificá-lo antes que outras pessoas possam se conectar.',
  },

  microsoft: {
    help: 'E-mail e calendário do Outlook pelo Microsoft Graph. Registre um aplicativo no Microsoft Entra ID com um segredo do cliente e este URI de redirecionamento da Web:',
    redirect: 'URI de redirecionamento da Microsoft',
    permissions:
      'Permissões delegadas: User.Read, Mail.Read, Mail.Send, Calendars.ReadWrite e offline_access. A menos que TITO_MICROSOFT_TENANT esteja definido com o ID do seu locatário, o aplicativo deve aceitar contas em qualquer diretório organizacional.',
  },

  telephony: {
    title: 'Ligações e mensagens de texto',
    on: 'As ligações e as mensagens de texto saem pelo {provider}. O clique para ligar chama primeiro o telefone da própria pessoa; quando ela pressiona 1, o cliente é conectado. As ligações para um número configurado tocam para o proprietário do registro de quem liga; as de desconhecidos, e as destinadas a proprietários sem número de telefone, vão para o primeiro administrador.',
    off: 'Configure o Twilio ou o Telnyx para ter clique para ligar, registro de ligações recebidas e mensagens de texto. Sem eles, as pessoas registram as ligações e as mensagens manualmente.',
    smsOn:
      'As mensagens de texto estão ativadas: elas são registradas como atividades de SMS. As respostas são registradas no registro da última mensagem enviada ao número que respondeu (ou no registro que tem esse número), para a pessoa que a enviou. Os números que respondem STOP não recebem mais mensagens até responderem START.',
    smsOff: 'As mensagens de texto estão desativadas (TITO_SMS=false).',
    a2p: 'Nos Estados Unidos, as operadoras bloqueiam mensagens de números locais que não estão registrados no A2P 10DLC: registre sua marca e sua campanha junto ao seu provedor antes de enviar mensagens aos clientes.',
  },

  twilio: {
    number: 'Número: {number}',
    webhook: 'Webhook “A call comes in” do número (HTTP POST)',
    webhookLabel: 'Webhook de voz do Twilio',
    smsWebhook: 'Webhook “A message comes in” do número (HTTP POST)',
    smsWebhookLabel: 'Webhook de mensagens do Twilio',
    signature:
      'O titoForce define por conta própria os callbacks de status de cada ligação e mensagem. As solicitações são verificadas com a assinatura do Twilio, que abrange o endereço público.',
  },

  telnyx: {
    help: 'Atribua o número a uma “TeXML application” com estas URLs (HTTP POST) e, para mensagens de texto, a um “messaging profile” com o webhook de entrada abaixo (API v2).',
    voiceWebhook: 'URL de voz da “TeXML application”',
    statusWebhook: 'URL de callback de status da “TeXML application”',
    smsWebhook: 'URL do webhook de entrada do “messaging profile”',
    signature:
      'As solicitações são verificadas com a assinatura Ed25519 do Telnyx, usando a “Public key” da sua conta (Account Settings › Keys & Credentials); solicitações com mais de cinco minutos são recusadas.',
  },

  tracking: {
    title: 'Rastreamento de aberturas e cliques em e-mails',
    help: 'Quando esta opção está ativada, as pessoas podem rastrear os e-mails que enviam pelo titoForce: uma imagem minúscula registra quando um e-mail é aberto, e os links passam pelo titoForce para registrar os cliques. As aberturas e os cliques aparecem no e-mail, na linha do tempo de atividades.',
    accuracy:
      'As aberturas são estimativas: alguns apps de e-mail carregam as imagens antecipadamente (como a Proteção de Privacidade do Mail, da Apple) e outros as bloqueiam; assim, um e-mail pode aparecer como aberto sem ter sido lido, ou ser lido sem que a abertura seja registrada.',
    privacy:
      'O rastreamento envolve o tratamento de dados pessoais dos destinatários: garanta que você tenha uma base legal para isso e informe os destinatários quando a lei exigir.',
    toggle: 'Permitir rastreamento de aberturas e cliques',
    turnedOn: 'Rastreamento de e-mails ativado',
    turnedOff: 'Rastreamento de e-mails desativado',
  },

  files: {
    title: 'Armazenamento de arquivos',
    databaseBadge: 'Banco de dados',
    database:
      'Os novos arquivos são armazenados no banco de dados. Para mantê-los no Amazon S3 ou em um serviço compatível com S3, como o MinIO ou o Cloudflare R2, defina TITO_FILE_STORAGE=s3 e o bucket.',
    s3: 'Os novos arquivos são armazenados no bucket {bucket} em {service}. Os downloads passam pelo titoForce, então o bucket não precisa ser público.',
    table: 'Arquivos armazenados',
    inDatabase: 'Arquivos no banco de dados',
    inS3: 'Arquivos no S3',
    move: 'Alterar o armazenamento afeta apenas os novos arquivos: os arquivos já armazenados continuam onde estão e seguem funcionando.',
    moveCommand: 'Para movê-los, execute {command} no servidor.',
  },

  accounts: {
    title: 'Contas conectadas',
    empty: 'Ninguém conectou uma caixa de correio ou um calendário ainda.',
    table: 'Contas conectadas por provedor',
    provider: 'Provedor',
    accounts: 'Contas',
    failing: 'Com erros de sincronização',
  },
} satisfies Translation['setupIntegrations'];
