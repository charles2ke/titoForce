import { plural } from '../../plural.ts';

/** Setup › Shared inboxes: mailboxes a team works in together (e.g. support@), with their owner and members. */
export default {
  title: 'Shared inboxes',
  subtitle: 'Mailboxes your team works in together, like support@ or sales@. Their email is logged on records and grouped into conversations that members assign, answer and close.',
  /** Button that opens the form for a new inbox. */
  new: 'New shared inbox',
  /** Accessible name of the list of inboxes. */
  list: 'Shared inboxes',
  empty: 'No shared inboxes yet',
  emptyHelp: 'Connect the mailbox in My settings first, then turn it into a shared inbox here.',
  howItWorks:
    'The mailbox is synced as its owner: email from known people is logged on their records, and email from unknown senders creates a lead or a case owned by the owner. Members see the conversations in Shared inbox, and reply from the inbox’s address.',
  howVisibility: 'Members see every message of the inbox, but only the records their role lets them read; to reply, they need access to the record the conversation is logged on.',

  /** Accessible name of the inbox form. */
  form: 'Shared inbox',
  newTitle: 'New shared inbox',
  /** {name} is the inbox's name. */
  editTitle: 'Edit {name}',
  /** Button that creates the inbox. */
  create: 'Create inbox',
  mailbox: 'Mailbox',
  mailboxHelp: 'One of your own connected mailboxes that can read and send email. It moves to the inbox owner.',
  /** {address} is the mailbox's email address. */
  mailboxIs: 'Mailbox: {address}',
  /** {link} is mySettings. */
  noMailbox: 'None of your connected mailboxes can become a shared inbox: it must be able to both read and send email. Connect the mailbox (signed in as the shared address) in {link} first.',
  mySettings: 'My settings',
  /** Example inbox name. */
  namePlaceholder: 'Support',
  unmatched: 'Email from unknown senders',
  unmatchedHelp: 'Senders who match no contact, lead or account.',
  unmatchedCase: 'Creates a case',
  unmatchedLead: 'Creates a lead',
  owner: 'Owner',
  ownerHelp: 'The mailbox syncs as this person, who owns the leads and cases created for unknown senders and can be assigned conversations.',
  members: 'Members',
  membersHelp: 'People who work in the inbox: they see its conversations, are told about new email assigned to them, and can reply from its address.',
  filterMembers: 'Filter people',
  noPeople: 'Nobody matches.',
  createNote: 'Email from the last 14 days is read again with these rules, so it can take a minute for conversations to appear.',

  /** Toasts; {name} is the inbox's name. */
  created: 'Shared inbox {name} created',
  saved: '{name} saved',
  deleted: 'Shared inbox {name} deleted',

  /** Accessible names of the row buttons; {name} is the inbox's name. */
  edit: 'Edit {name}',
  delete: 'Delete {name}',
  deleteTitle: 'Delete the shared inbox {name}?',
  /** {owner} is the name of the inbox owner. */
  deleteMessage: 'The mailbox goes back to {owner} as a personal mailbox, and stops creating leads or cases. Email already logged stays on its records; the inbox’s conversations are deleted.',

  /** Badge: number of conversations waiting for an answer. */
  open: plural({ one: '{count} open', other: '{count} open' }),
  /** Row summary, e.g. "Owner: Sofia Rossi · unknown senders create cases · 3 people". */
  summary: 'Owner: {owner} · {unmatched} · {members}',
  summaryLeads: 'unknown senders create leads',
  summaryCases: 'unknown senders create cases',
  /** Number of people in the inbox, owner included. */
  memberCount: plural({ one: '{count} person', other: '{count} people' }),
  /** {owner} is the deactivated user's name. */
  ownerInactive: '{owner} is deactivated, so the mailbox isn’t synced. Choose another owner.',
};
