import type { Translation } from '../../index.ts';

export default {
  title: 'Console d’opérateur',
  subtitle: 'Toutes les organisations de ce serveur, avec leurs sandbox.',
  badge: 'Opérateur',
  signedInAs: 'Connecté en tant que {name}',

  signIn: {
    subtitle: 'Connectez-vous avec votre compte d’opérateur pour gérer les organisations de ce serveur.',
    noAccount: 'Les comptes d’opérateur s’ajoutent sur le serveur avec {command}.',
    organization: 'Se connecter à une organisation',
  },

  newOrganization: 'Nouvelle organisation',
  hint: 'Pour travailler dans une organisation, ouvrez-la et connectez-vous avec l’un de ses comptes.',
  organizations: { one: '{count} organisation', other: '{count} organisations' },
  sandboxes: { one: '{count} sandbox', other: '{count} sandbox' },

  columns: {
    organization: 'Organisation',
    type: 'Type',
    status: 'Statut',
    created: 'Création',
  },

  types: {
    production: 'Production',
    developer: 'Sandbox (développeur)',
    full: 'Sandbox (copie complète)',
  },

  default: 'Par défaut',

  status: {
    active: 'Active',
    provisioning: 'Préparation…',
    refreshing: 'Actualisation…',
    suspended: 'Suspendue',
    failed: 'Échec',
  },

  actions: {
    open: 'Ouvrir',
    more: 'Autres actions pour {name}',
    suspend: 'Suspendre',
    resume: 'Réactiver',
    delete: 'Supprimer',
  },

  suspend: {
    title: 'Suspendre {name} ?',
    message: 'Personne ne peut s’y connecter ni l’utiliser tant que vous ne la réactivez pas. Ses données sont conservées.',
    confirm: 'Suspendre',
    done: 'L’organisation {name} est suspendue',
  },

  resume: {
    done: 'L’organisation {name} est de nouveau active',
  },

  delete: {
    title: 'Supprimer {name} ?',
    message:
      'Sa base de données est supprimée définitivement, avec tous ses utilisateurs, sa configuration et ses enregistrements. Cette action est irréversible.',
    sandboxes: { one: 'Sa sandbox est également supprimée.', other: 'Ses {count} sandbox sont également supprimées.' },
    typeToConfirm: 'Saisissez {id} pour confirmer',
    confirm: 'Supprimer l’organisation',
    done: 'L’organisation {name} a été supprimée',
  },

  create: {
    title: 'Nouvelle organisation',
    administrator: 'Administrateur',
    defaultAdminName: 'Administrateur',
    passwordHelp: 'Laissez vide pour en générer un. Au moins 8 caractères.',
    demo: 'Ajouter des enregistrements d’exemple pour découvrir titoForce',
    sampleLogins: 'Permettre à tous de se connecter en tant qu’utilisateurs d’exemple avec le mot de passe de démonstration partagé',
    creating: 'Création de la base de données. Cela prend quelques secondes, davantage avec des enregistrements d’exemple.',
    submit: 'Créer l’organisation',
  },

  created: {
    title: 'L’organisation {name} est prête',
    message: 'Envoyez ces informations de connexion à son administrateur.',
    address: 'Adresse de connexion',
    passwordOnce: 'Copiez le mot de passe maintenant. Il ne sera plus affiché.',
    passwordChosen: 'L’administrateur se connecte avec le mot de passe que vous avez saisi.',
    open: 'Ouvrir l’organisation',
  },
} satisfies Translation['operator'];
