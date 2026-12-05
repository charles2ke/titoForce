import type { Translation } from '../../index.ts';

export default {
  title: 'Intégrations',
  subtitle: 'E-mails, calendriers, appels téléphoniques, SMS et fichiers. Les fournisseurs se configurent avec des variables d’environnement du serveur.',
  intro: 'Chacun connecte ses propres boîtes mail et calendriers, ajoute son numéro de téléphone et obtient un lien de calendrier dans {link}.',
  settingsLink: 'Mes paramètres',
  setWith: 'Défini par',
  configured: 'Configuré',
  notConfigured: 'Non configuré',

  server: {
    title: 'Serveur',
    secretKeySet: 'Clé secrète définie',
    noSecretKey: 'Aucune clé secrète',
    publicAddress: 'Adresse publique',
    publicAddressHelp:
      'La connexion avec Google et Microsoft, les liens de calendrier et les webhooks de téléphonie utilisent cette adresse : ce doit donc être celle par laquelle les utilisateurs et les fournisseurs accèdent à titoForce.',
    noSecretKeyWarning:
      'Les mots de passe et jetons des comptes connectés sont chiffrés avec une clé stockée dans la base de données. Définissez une clé secrète pour qu’une simple copie de la base de données ne suffise pas à les exposer. En production, aucun compte ne peut être connecté tant qu’elle n’est pas définie.',
  },

  relay: {
    title: 'Relais e-mail',
    on: 'Les personnes sans boîte mail connectée envoient depuis {from}, et les réponses arrivent à leur propre adresse.',
    off: 'Sans relais, seules les personnes qui connectent une boîte mail peuvent envoyer des e-mails depuis titoForce. Tout le monde peut toujours consigner des e-mails.',
  },

  sync: {
    title: 'Synchronisation et fichiers',
    interval: {
      one: 'Les comptes connectés sont synchronisés toutes les minutes. Chaque fichier peut faire jusqu’à {size}.',
      other: 'Les comptes connectés sont synchronisés toutes les {count} minutes. Chaque fichier peut faire jusqu’à {size}.',
    },
    manual: 'La synchronisation automatique est désactivée ; chacun synchronise ses comptes manuellement. Chaque fichier peut faire jusqu’à {size}.',
  },

  google: {
    help: 'Gmail et Google Agenda. Dans Google Cloud, activez Gmail API et Google Calendar API, puis créez un client OAuth de type « Application Web » avec cet URI de redirection :',
    redirect: 'URI de redirection Google',
    verification:
      'titoForce demande à lire Gmail, ce que Google considère comme un champ d’application restreint : sauf si l’application OAuth est interne à votre Google Workspace, Google doit la valider avant que d’autres personnes puissent se connecter.',
  },

  microsoft: {
    help: 'E-mail et calendrier Outlook via Microsoft Graph. Inscrivez une application dans Microsoft Entra ID avec un secret client et cet URI de redirection Web :',
    redirect: 'URI de redirection Microsoft',
    permissions:
      'Autorisations déléguées : User.Read, Mail.Read, Mail.Send, Calendars.ReadWrite et offline_access. Sauf si TITO_MICROSOFT_TENANT contient l’ID de votre locataire, l’application doit accepter les comptes de n’importe quel annuaire organisationnel.',
  },

  telephony: {
    title: 'Appels téléphoniques et SMS',
    on: 'Les appels et les SMS passent par {provider}. Le clic pour appeler fait d’abord sonner le téléphone de la personne ; quand elle appuie sur 1, elle est mise en relation avec le client. Les appels vers un numéro configuré sonnent chez le propriétaire de l’enregistrement de l’appelant ; les appels des inconnus, et ceux destinés à des propriétaires sans numéro de téléphone, sont redirigés vers le premier administrateur.',
    off: 'Configurez Twilio ou Telnyx afin d’activer le clic pour appeler, la consignation des appels entrants et les SMS. Sans eux, chacun consigne ses appels et ses SMS manuellement.',
    smsOn:
      'Les SMS sont activés : ils sont consignés comme activités SMS. Les réponses sont consignées sur l’enregistrement depuis lequel ce numéro a reçu le dernier SMS (ou, à défaut, sur l’enregistrement ayant ce numéro), pour la personne qui l’a envoyé. Les numéros qui répondent STOP ne reçoivent plus de SMS jusqu’à ce qu’ils répondent START.',
    smsOff: 'Les SMS sont désactivés (TITO_SMS=false).',
    a2p: 'Aux États-Unis, les opérateurs bloquent les SMS envoyés depuis des numéros locaux non enregistrés pour A2P 10DLC : enregistrez votre marque et votre campagne auprès de votre fournisseur avant d’envoyer des SMS à vos clients.',
  },

  twilio: {
    number: 'Numéro : {number}',
    webhook: 'Webhook « A call comes in » du numéro (HTTP POST)',
    webhookLabel: 'Webhook vocal Twilio',
    smsWebhook: 'Webhook « A message comes in » du numéro (HTTP POST)',
    smsWebhookLabel: 'Webhook SMS Twilio',
    signature: 'titoForce définit lui-même les rappels de statut de chaque appel et de chaque SMS. Les requêtes sont vérifiées à l’aide de la signature de Twilio, qui couvre l’adresse publique.',
  },

  telnyx: {
    help: 'Associez le numéro à une « TeXML application » avec ces URL (HTTP POST) et, pour les SMS, à un « messaging profile » avec le webhook entrant ci-dessous (API v2).',
    voiceWebhook: 'URL vocale de la « TeXML application »',
    statusWebhook: 'URL de rappel de statut de la « TeXML application »',
    smsWebhook: 'URL du webhook entrant du « messaging profile »',
    signature:
      'Les requêtes sont vérifiées à l’aide de la signature Ed25519 de Telnyx avec la « Public key » de votre compte (Account Settings › Keys & Credentials) ; les requêtes de plus de cinq minutes sont refusées.',
  },

  tracking: {
    title: 'Suivi des ouvertures et des clics des e-mails',
    help: 'Lorsque cette option est activée, chacun peut suivre les e-mails qu’il envoie depuis titoForce : une image minuscule enregistre l’ouverture d’un e-mail, et les liens passent par titoForce pour enregistrer les clics. Les ouvertures et les clics s’affichent sur l’e-mail dans la chronologie d’activité.',
    accuracy:
      'Les ouvertures sont des estimations : certaines applications de messagerie chargent les images à l’avance (comme la fonction Protection de la confidentialité dans Mail d’Apple) et d’autres les bloquent ; un e-mail peut donc apparaître comme ouvert sans avoir été lu, ou être lu sans qu’aucune ouverture ne soit enregistrée.',
    privacy: 'Le suivi traite des données personnelles des destinataires : assurez-vous de disposer d’une base légale et informez les destinataires lorsque la loi l’exige.',
    toggle: 'Autoriser le suivi des ouvertures et des clics',
    turnedOn: 'Suivi des e-mails activé',
    turnedOff: 'Suivi des e-mails désactivé',
  },

  files: {
    title: 'Stockage des fichiers',
    databaseBadge: 'Base de données',
    database:
      'Les nouveaux fichiers sont stockés dans la base de données. Pour les conserver plutôt dans Amazon S3 ou un service compatible S3 comme MinIO ou Cloudflare R2, définissez TITO_FILE_STORAGE=s3 et le compartiment.',
    s3: 'Les nouveaux fichiers sont stockés dans le compartiment {bucket} sur {service}. Les téléchargements passent par titoForce : le compartiment n’a donc pas besoin d’être public.',
    table: 'Fichiers stockés',
    inDatabase: 'Fichiers dans la base de données',
    inS3: 'Fichiers dans S3',
    move: 'Changer de stockage ne concerne que les nouveaux fichiers : les fichiers déjà stockés restent où ils sont et continuent de fonctionner.',
    moveCommand: 'Pour les déplacer, exécutez {command} sur le serveur.',
  },

  accounts: {
    title: 'Comptes connectés',
    empty: 'Personne n’a encore connecté de boîte mail ni de calendrier.',
    table: 'Comptes connectés par fournisseur',
    provider: 'Fournisseur',
    accounts: 'Comptes',
    failing: 'Avec erreurs de synchronisation',
  },
} satisfies Translation['setupIntegrations'];
