import type { Translation } from '../../index.ts';

export default {
  connected: 'Compte connecté : {account}',
  notConnected: 'Le compte n’a pas été connecté.',

  sending: {
    account: 'Les e-mails que vous envoyez depuis titoForce partent de {from}.',
    relay: 'Les e-mails que vous envoyez depuis titoForce partent de {from} en votre nom, et les réponses arrivent à {replyTo}. Connectez votre boîte mail pour envoyer depuis votre propre adresse.',
    log: 'Connectez votre boîte mail pour envoyer des e-mails depuis titoForce. En attendant, vous pouvez consigner les e-mails que vous envoyez ailleurs.',
  },

  accounts: {
    title: 'E-mail et calendrier',
    list: 'Comptes connectés',
    help: 'titoForce consigne les e-mails échangés avec vos contacts, pistes et comptes dans leur chronologie d’activité, et importe depuis vos calendriers les réunions que vous avez avec eux. Une nouvelle boîte mail est lue sur les deux dernières semaines ; les calendriers, du mois passé aux trois mois à venir.',
    helpInterval: {
      one: 'titoForce consigne les e-mails échangés avec vos contacts, pistes et comptes dans leur chronologie d’activité, et importe depuis vos calendriers les réunions que vous avez avec eux, avec une vérification toutes les minutes. Une nouvelle boîte mail est lue sur les deux dernières semaines ; les calendriers, du mois passé aux trois mois à venir.',
      other:
        'titoForce consigne les e-mails échangés avec vos contacts, pistes et comptes dans leur chronologie d’activité, et importe depuis vos calendriers les réunions que vous avez avec eux, avec une vérification toutes les {count} minutes. Une nouvelle boîte mail est lue sur les deux dernières semaines ; les calendriers, du mois passé aux trois mois à venir.',
    },
    connectGoogle: 'Connecter Google',
    connectMicrosoft: 'Connecter Microsoft 365',
    connectImap: 'Connecter une boîte mail (IMAP)',
    subscribeCalendar: 'S’abonner à un calendrier',
  },

  account: {
    status: {
      syncing: 'Synchronisation…',
      needsAttention: 'Action requise',
      lastSyncFailed: 'Échec de la dernière synchronisation',
      waiting: 'En attente de synchronisation',
      sending: 'Envoie vos e-mails',
    },
    synced: 'Dernière synchronisation : {time}',
    logEmails: 'Consigner les e-mails',
    importMeetings: 'Importer les réunions',
    reconnect: 'Reconnecter',
    syncNow: 'Synchroniser maintenant',
    syncNowLabel: 'Synchroniser {account} maintenant',
    more: 'Plus d’actions pour {account}',
    editSettings: 'Modifier les paramètres',
    signInAgain: 'S’identifier à nouveau',
    disconnect: 'Déconnecter',
    disconnectTitle: 'Déconnecter {account} ?',
    disconnectMessage: 'titoForce arrête de synchroniser ce compte et supprime ses identifiants enregistrés. Les e-mails et réunions déjà consignés restent sur leurs enregistrements.',
    disconnected: 'Compte déconnecté : {account}',
    inbox: 'Boîte de réception partagée : {name}',
    inboxManagedAdmin:
      'Cette boîte mail est une boîte de réception partagée : ses e-mails sont consignés selon les paramètres de la boîte de réception, que vous modifiez dans {link}.',
    inboxSetupLink: 'Configuration › Boîtes partagées',
    inboxManaged:
      'Cette boîte mail est une boîte de réception partagée : ses e-mails sont consignés selon les paramètres de la boîte de réception, qu’un administrateur modifie dans la configuration.',
  },

  sync: {
    done: '{account} : {summary}',
    emails: { one: '{count} e-mail consigné', other: '{count} e-mails consignés' },
    meetings: { one: '{count} réunion importée', other: '{count} réunions importées' },
    meetingsUpdated: { one: '{meetings}, {count} mise à jour', other: '{meetings}, {count} mises à jour' },
    both: '{emails}, {meetings}',
    nothing: 'rien à synchroniser',
  },

  unmatched: {
    label: 'E-mails d’expéditeurs inconnus',
    ignore: 'Les ignorer',
    lead: 'Créer une piste',
    case: 'Ouvrir une requête',
  },

  imap: {
    title: 'Connecter une boîte mail',
    editTitle: 'Modifier {account}',
    form: 'Paramètres de la boîte mail',
    intro:
      'Fonctionne avec toute boîte mail compatible IMAP. titoForce se connecte aux serveurs avant d’enregistrer. De nombreux fournisseurs, comme Gmail, iCloud et Yahoo, exigent un mot de passe d’application plutôt que votre mot de passe habituel.',
    address: 'Adresse e-mail',
    keepPassword: 'Laissez vide pour conserver le mot de passe enregistré.',
    username: 'Nom d’utilisateur',
    usernameHelp: 'Uniquement s’il diffère de l’adresse e-mail.',
    incoming: 'Courrier entrant (IMAP)',
    imapServer: 'Serveur IMAP',
    imapPort: 'Port IMAP',
    outgoing: 'Courrier sortant (SMTP)',
    smtpServer: 'Serveur SMTP',
    smtpPort: 'Port SMTP',
    smtpHelp:
      'Pour envoyer des e-mails depuis cette boîte mail ; laissez vide pour uniquement consigner les e-mails. Sans SSL/TLS (généralement le port 587), la connexion est chiffrée avec STARTTLS.',
    logEmails: 'Consigner les e-mails avec mes contacts',
    connect: 'Connecter',
    updated: 'Compte mis à jour : {account}',
  },

  ics: {
    title: 'S’abonner à un calendrier',
    form: 'Abonnement à un calendrier',
    intro:
      'Collez l’adresse secrète au format iCal d’un calendrier : dans Google Agenda, elle se trouve sous Paramètres › votre agenda › Intégrer l’agenda ; dans Outlook, sous Paramètres › Calendrier › Calendriers partagés › Publier un calendrier. titoForce la lit régulièrement et ajoute les réunions avec vos contacts à leur chronologie d’activité. Il ne peut pas y ajouter d’événements.',
    url: 'Adresse de calendrier',
    urlPlaceholder: 'https://… ou webcal://…',
    nameHelp: 'Facultatif, par exemple « Calendrier pro ». Par défaut, le site web d’où provient le calendrier.',
    subscribe: 'S’abonner',
    subscribed: 'Abonnement ajouté : {account}',
  },

  phone: {
    title: 'Téléphone',
    label: 'Votre numéro de téléphone',
    help: 'Au format international, par exemple +1 415 555 0100.',
    twilio:
      'Lorsque vous cliquez sur « Appeler » dans un enregistrement, titoForce fait d’abord sonner ce téléphone, puis vous met en relation. Les appels vers le {number} provenant de personnes dont les enregistrements vous appartiennent sonnent aussi sur ce téléphone.',
    twilioNoNumber:
      'Lorsque vous cliquez sur « Appeler » dans un enregistrement, titoForce fait d’abord sonner ce téléphone, puis vous met en relation. Les appels vers le numéro de l’entreprise provenant de personnes dont les enregistrements vous appartiennent sonnent aussi sur ce téléphone.',
    off: 'Les appels depuis titoForce ne sont pas configurés sur ce serveur. Vous pouvez toujours consigner les appels manuellement.',
    saved: 'Numéro de téléphone enregistré',
    removed: 'Numéro de téléphone supprimé',
  },

  feed: {
    title: 'Lien de calendrier',
    help: 'Abonnez-vous à vos réunions, appels et tâches titoForce depuis Google Agenda, Outlook ou Calendrier d’Apple. Les applications de calendrier actualisent les abonnements à leur propre rythme, souvent à plusieurs heures d’intervalle.',
    copyNow: 'Copiez-le maintenant : il ne s’affiche qu’une seule fois. Toute personne disposant du lien peut voir votre emploi du temps.',
    on: 'Activé',
    active: 'Votre lien est actif. Par sécurité, il n’est plus affiché.',
    create: 'Créer un lien de calendrier',
    renew: 'Créer un nouveau lien',
    renewTitle: 'Créer un nouveau lien ?',
    renewMessage: 'Le lien actuel cessera de fonctionner. Les calendriers qui y sont abonnés ne seront plus mis à jour jusqu’à ce que vous vous abonniez au nouveau.',
    turnOff: 'Désactiver',
    turnOffTitle: 'Désactiver le lien de calendrier ?',
    turnOffMessage: 'Les calendriers qui y sont abonnés ne seront plus mis à jour.',
    turnedOff: 'Lien de calendrier désactivé',
  },
} satisfies Translation['integrationSettings'];
