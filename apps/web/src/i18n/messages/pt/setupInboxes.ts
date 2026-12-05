import type { Translation } from '../../index.ts';

export default {
  title: 'Caixas compartilhadas',
  subtitle:
    'Caixas de correio em que sua equipe trabalha em conjunto, como suporte@ ou vendas@. Os e-mails delas são registrados nos registros e agrupados em conversas que os membros atribuem, respondem e concluem.',
  new: 'Nova caixa compartilhada',
  list: 'Caixas compartilhadas',
  empty: 'Nenhuma caixa compartilhada ainda',
  emptyHelp: 'Primeiro, conecte a caixa de correio em Minhas configurações; depois, transforme-a em uma caixa compartilhada aqui.',
  howItWorks:
    'A caixa de correio é sincronizada em nome do proprietário: os e-mails de pessoas conhecidas são registrados nos registros delas, e os de remetentes desconhecidos criam um lead ou um caso que pertence ao proprietário. Os membros veem as conversas em Caixa compartilhada e respondem com o endereço da caixa.',
  howVisibility:
    'Os membros veem todas as mensagens da caixa, mas apenas os registros que a função deles permite ler; para responder, eles precisam ter acesso ao registro da conversa.',

  form: 'Caixa compartilhada',
  newTitle: 'Nova caixa compartilhada',
  editTitle: 'Editar {name}',
  create: 'Criar caixa',
  mailbox: 'Caixa de correio',
  mailboxHelp: 'Uma das suas próprias caixas de correio conectadas que possa ler e enviar e-mails. Ela passa a pertencer ao proprietário da caixa compartilhada.',
  mailboxIs: 'Caixa de correio: {address}',
  noMailbox:
    'Nenhuma das suas caixas de correio conectadas pode se tornar uma caixa compartilhada: ela precisa poder ler e enviar e-mails. Primeiro, conecte a caixa de correio em {link}, fazendo login com o endereço compartilhado.',
  mySettings: 'Minhas configurações',
  namePlaceholder: 'Suporte',
  unmatched: 'E-mails de remetentes desconhecidos',
  unmatchedHelp: 'Remetentes que não correspondem a nenhum contato, lead ou conta.',
  unmatchedCase: 'Cria um caso',
  unmatchedLead: 'Cria um lead',
  owner: 'Proprietário',
  ownerHelp:
    'A caixa de correio é sincronizada em nome desta pessoa, que se torna proprietária dos leads e casos criados para remetentes desconhecidos e pode receber conversas atribuídas.',
  members: 'Membros',
  membersHelp:
    'Pessoas que trabalham na caixa compartilhada: elas veem as conversas, são avisadas sobre novos e-mails atribuídos a elas e podem responder com o endereço da caixa.',
  filterMembers: 'Filtrar pessoas',
  noPeople: 'Ninguém corresponde ao filtro.',
  createNote: 'Os e-mails dos últimos 14 dias são lidos novamente com estas regras, então as conversas podem levar um minuto para aparecer.',

  created: 'Caixa compartilhada {name} criada',
  saved: 'Caixa compartilhada {name} salva',
  deleted: 'Caixa compartilhada {name} excluída',

  edit: 'Editar {name}',
  delete: 'Excluir {name}',
  deleteTitle: 'Excluir a caixa compartilhada {name}?',
  deleteMessage:
    'A caixa de correio volta para {owner} como caixa de correio pessoal e deixa de criar leads ou casos. Os e-mails já registrados permanecem nos respectivos registros; as conversas da caixa compartilhada são excluídas.',

  open: { one: '{count} em aberto', other: '{count} em aberto' },
  summary: 'Proprietário: {owner} · {unmatched} · {members}',
  summaryLeads: 'remetentes desconhecidos criam leads',
  summaryCases: 'remetentes desconhecidos criam casos',
  memberCount: { one: '{count} pessoa', other: '{count} pessoas' },
  ownerInactive: 'O usuário {owner} está desativado, então a caixa de correio não é sincronizada. Escolha outro proprietário.',
} satisfies Translation['setupInboxes'];
