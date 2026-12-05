/** Email templates: the list and editor (Setup and My settings) and the picker of the email composer. */
export default {
  /** Accessible name of the editor's form. */
  form: 'Email template',
  new: 'New template',
  newShared: 'New organization template',
  newPersonal: 'New personal template',
  editTitle: 'Edit {name}',
  edit: 'Edit {name}',
  delete: 'Delete {name}',
  deleteTitle: 'Delete {name}?',
  deleteMessage: 'People can no longer write emails from it. Emails already written from it are not changed.',
  saved: 'Template {name} saved',
  deleted: 'Template {name} deleted',
  /** Label of the choice of the object whose records the template is written for. */
  object: 'For',
  objectHelp: 'The template is offered on these records and can use their fields.',
  /** Choice of “For”: the template is offered on every record. */
  anyObject: 'Any record',
  /** Introduces the list of placeholder examples below the message. Placeholders are written in English: keep the {{ … }} examples unchanged. */
  placeholders: 'Placeholders are filled in when someone picks the template:',
  placeholderRecord: 'a field of the record',
  placeholderRelated: 'a field of a record it refers to (here the account)',
  placeholderRecipient: 'the contact or lead the email goes to',
  placeholderPeople: 'the record owner and you, the sender',
  placeholderHidden: 'Fields the sender is not allowed to see stay empty.',
  emptyShared: 'No organization templates yet',
  emptyPersonal: 'No personal templates yet',
  emptyHelp: 'Templates fill in the subject and message of an email with the fields of a record.',
  /** Accessible names of the lists. */
  listShared: 'Organization templates',
  listPersonal: 'Your templates',

  /** Setup › Email Templates. */
  setup: {
    title: 'Email templates',
    subtitle: 'Templates everyone can write emails from. People also keep their own templates in My settings.',
  },
  /** Card on My settings. */
  personal: {
    title: 'Your email templates',
    help: 'Only you can see and use these. Your organization’s templates are offered too.',
  },

  /** The template picker of the email composer. */
  picker: {
    button: 'Templates',
    /** Section headings of the picker's menu. */
    shared: 'Organization',
    personal: 'Yours',
    empty: 'No templates for this record yet.',
    manage: 'Manage your templates',
    loading: 'Filling in the template…',
    replaceTitle: 'Replace your draft?',
    replaceMessage: 'The subject and message you have written are replaced by the template.',
    replace: 'Replace',
    /** Shown above the message while it comes from a template. {name}: the template's name. */
    using: 'From the template {name}',
  },
};
