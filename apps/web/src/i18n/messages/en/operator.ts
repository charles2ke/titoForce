import { plural } from '../../plural.ts';

/** Operator console (/operator): the people who run the server create, suspend, resume and delete organizations. */
export default {
  /** Heading of the console and of its sign-in page. */
  title: 'Operator console',
  subtitle: 'Every organization on this server, with its sandboxes.',
  /** Next to the product name in the console's top bar. */
  badge: 'Operator',
  /** In the top bar. {name}: the operator's name. */
  signedInAs: 'Signed in as {name}',

  signIn: {
    subtitle: 'Sign in with your operator account to manage the organizations on this server.',
    /** {command}: a command run on the server, shown as code; it stays in English. */
    noAccount: 'Operator accounts are added on the server with {command}.',
    /** Link to the regular sign-in page, for people who use an organization. */
    organization: 'Sign in to an organization',
  },

  newOrganization: 'New organization',
  /** Above the list. Operators have no account in the organizations they manage. */
  hint: 'To work in an organization, open it and sign in with one of its accounts.',
  organizations: plural({ one: '{count} organization', other: '{count} organizations' }),
  sandboxes: plural({ one: '{count} sandbox', other: '{count} sandboxes' }),

  columns: {
    organization: 'Organization',
    type: 'Type',
    status: 'Status',
    created: 'Created',
  },

  types: {
    production: 'Production',
    developer: 'Developer sandbox',
    full: 'Full copy sandbox',
  },

  /** Badge of the organization the server opens when none is named; it can't be suspended or deleted. */
  default: 'Default',

  status: {
    active: 'Active',
    /** Its database is being created, or the sandbox copied. */
    provisioning: 'Preparing…',
    refreshing: 'Refreshing…',
    suspended: 'Suspended',
    failed: 'Failed',
  },

  actions: {
    open: 'Open',
    /** Accessible name of a row's menu button. {name}: organization name. */
    more: 'More actions for {name}',
    suspend: 'Suspend',
    resume: 'Resume',
    delete: 'Delete',
  },

  suspend: {
    /** {name}: organization name. */
    title: 'Suspend {name}?',
    message: 'Nobody can sign in to it or use it until you resume it. Its data is kept.',
    confirm: 'Suspend',
    done: '{name} is suspended',
  },

  resume: {
    done: '{name} is active again',
  },

  delete: {
    /** {name}: organization name. */
    title: 'Delete {name}?',
    message: 'Its database is deleted permanently, with all its users, configuration and records. This can’t be undone.',
    /** Added to the message when the organization has sandboxes. */
    sandboxes: plural({ one: 'Its sandbox is deleted too.', other: 'Its {count} sandboxes are deleted too.' }),
    /** {id}: the organization ID, which the operator types to confirm. */
    typeToConfirm: 'Type {id} to confirm',
    confirm: 'Delete organization',
    done: '{name} was deleted',
  },

  create: {
    title: 'New organization',
    /** Heading of the fields about the organization's first administrator. */
    administrator: 'Administrator',
    /** The administrator's name when the field is left blank (also its placeholder). */
    defaultAdminName: 'Administrator',
    passwordHelp: 'Leave blank to generate one. At least 8 characters.',
    demo: 'Add sample records so people can explore',
    /** Sample users are the people of the fictional demo company. */
    sampleLogins: 'Let anyone sign in as the sample users with the shared demo password',
    /** While the request runs. */
    creating: 'Creating the database. This takes a few seconds, longer with sample records.',
    submit: 'Create organization',
  },

  created: {
    /** {name}: organization name. */
    title: '{name} is ready',
    message: 'Send its administrator these sign-in details.',
    address: 'Sign-in address',
    /** Under a generated password. */
    passwordOnce: 'Copy the password now. It is not shown again.',
    /** When the operator chose the password. */
    passwordChosen: 'The administrator signs in with the password you entered.',
    open: 'Open organization',
  },
};
