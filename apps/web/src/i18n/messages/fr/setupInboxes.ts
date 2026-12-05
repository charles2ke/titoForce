import type { Translation } from '../../index.ts';

export default {
  title: 'Boîtes de réception partagées',
  subtitle:
    'Boîtes mail dans lesquelles votre équipe travaille ensemble, comme support@ ou sales@. Leurs e-mails sont consignés sur les enregistrements et regroupés en conversations : les membres les attribuent, y répondent et les clôturent.',
  new: 'Nouvelle boîte de réception partagée',
  list: 'Boîtes de réception partagées',
  empty: 'Aucune boîte de réception partagée pour le moment',
  emptyHelp: 'Connectez d’abord la boîte mail dans Mes paramètres, puis transformez-la ici en boîte de réception partagée.',
  howItWorks:
    'La boîte mail est synchronisée au nom de son propriétaire : les e-mails des personnes connues sont consignés sur leurs enregistrements, et ceux des expéditeurs inconnus créent une piste ou une requête dont il est propriétaire. Les membres voient les conversations dans Boîte partagée et répondent depuis l’adresse de la boîte de réception.',
  howVisibility:
    'Les membres voient tous les messages de la boîte de réception, mais seulement les enregistrements que leur rôle leur permet de lire ; pour répondre, ils doivent avoir accès à l’enregistrement sur lequel la conversation est consignée.',

  form: 'Boîte de réception partagée',
  newTitle: 'Nouvelle boîte de réception partagée',
  editTitle: 'Modifier {name}',
  create: 'Créer la boîte de réception',
  mailbox: 'Boîte mail',
  mailboxHelp: 'Une de vos boîtes mail connectées, capable de lire et d’envoyer des e-mails. Elle est transférée au propriétaire de la boîte de réception.',
  mailboxIs: 'Boîte mail : {address}',
  noMailbox:
    'Aucune de vos boîtes mail connectées ne peut devenir une boîte de réception partagée : elle doit pouvoir à la fois lire et envoyer des e-mails. Connectez d’abord la boîte mail (en vous identifiant avec l’adresse partagée) dans {link}.',
  mySettings: 'Mes paramètres',
  namePlaceholder: 'Support',
  unmatched: 'E-mails d’expéditeurs inconnus',
  unmatchedHelp: 'Expéditeurs qui ne correspondent à aucun contact, aucune piste ni aucun compte.',
  unmatchedCase: 'Crée une requête',
  unmatchedLead: 'Crée une piste',
  owner: 'Propriétaire',
  ownerHelp:
    'La boîte mail est synchronisée au nom de cette personne, qui devient propriétaire des pistes et requêtes créées pour les expéditeurs inconnus et peut se voir attribuer des conversations.',
  members: 'Membres',
  membersHelp:
    'Personnes qui travaillent dans la boîte de réception : elles voient ses conversations, sont averties des nouveaux e-mails qui leur sont attribués et peuvent répondre depuis son adresse.',
  filterMembers: 'Filtrer les personnes',
  noPeople: 'Personne ne correspond.',
  createNote: 'Les e-mails des 14 derniers jours sont traités à nouveau selon ces règles : les conversations peuvent donc mettre une minute à apparaître.',

  created: 'Boîte de réception partagée {name} créée',
  saved: 'Boîte de réception partagée {name} enregistrée',
  deleted: 'Boîte de réception partagée {name} supprimée',

  edit: 'Modifier {name}',
  delete: 'Supprimer {name}',
  deleteTitle: 'Supprimer la boîte de réception partagée {name} ?',
  deleteMessage:
    'La boîte mail redevient une boîte mail personnelle de {owner} et ne crée plus de pistes ni de requêtes. Les e-mails déjà consignés restent sur leurs enregistrements ; les conversations de la boîte de réception sont supprimées.',

  open: { one: '{count} ouverte', other: '{count} ouvertes' },
  summary: 'Propriétaire : {owner} · {unmatched} · {members}',
  summaryLeads: 'les expéditeurs inconnus créent des pistes',
  summaryCases: 'les expéditeurs inconnus créent des requêtes',
  memberCount: { one: '{count} personne', other: '{count} personnes' },
  ownerInactive: 'Le compte de {owner} est désactivé : la boîte mail n’est donc pas synchronisée. Choisissez un autre propriétaire.',
} satisfies Translation['setupInboxes'];
