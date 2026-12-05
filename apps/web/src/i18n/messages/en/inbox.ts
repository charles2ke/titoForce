import { plural } from '../../plural.ts';

/** Shared inbox page: conversations of the shared inboxes (support@, sales@…) the user works in. */
export default {
  /** Page title and sidebar link. */
  title: 'Shared inbox',
  /** Accessible names of the conversation list and the open conversation. */
  conversations: 'Conversations',
  conversation: 'Conversation',
  noInboxes: "You don't work in a shared inbox",
  noInboxesHelp: 'An administrator adds people to shared inboxes in Setup › Shared inboxes.',
  /** Shown next to the list on wide screens before a conversation is opened. */
  pick: 'Choose a conversation',
  emptyOpen: 'No open conversations',
  empty: 'No conversations',
  loadMore: 'Load more',
  notFound: 'Conversation not found',
  /** Back link to the list on narrow screens. */
  back: 'All conversations',

  filter: {
    /** Status filter: conversations waiting for the team, closed ones, or all of them. */
    open: 'Open',
    done: 'Done',
    all: 'All',
    /** Accessible name of the assignee filter. */
    assignee: 'Assigned to',
    anyone: 'Anyone',
    me: 'Me',
    /** Accessible name of the inbox filter. */
    inbox: 'Inbox',
    allInboxes: 'All inboxes',
  },
  status: { open: 'Open', done: 'Done' },
  /** Badge: the customer wrote last and nobody has answered yet. */
  waiting: 'Awaiting reply',
  unassigned: 'Unassigned',
  /** Sender shown when the conversation has no outside address. */
  unknownSender: 'Unknown sender',
  messageCount: plural({ one: '{count} message', other: '{count} messages' }),
  /** Accessible name of one email; {sender} is its sender. */
  messageFrom: 'Email from {sender}',
  noText: 'No text',
  attachments: 'Attachments',

  /** {record} is a link to the record the conversation's emails are logged on. */
  loggedOn: 'Logged on {record}',
  noRecord: "Logged on a record you can't see, or one that was deleted.",
  assignee: 'Assignee',
  assignToMe: 'Assign to me',
  markDone: 'Mark done',
  reopen: 'Reopen',
  /** Toasts. */
  markedDone: 'Marked done',
  reopened: 'Reopened',
  assigned: 'Assigned to {name}',
  unassignedToast: 'Unassigned',

  reply: {
    /** Accessible name of the reply form. */
    label: 'Reply',
    /** {from}: the inbox's address; {to}: the customer's address. */
    fromTo: 'From {from} to {to}',
    message: 'Reply',
    placeholder: 'Write your reply…',
    /** Button: send the reply and close the conversation. */
    sendDone: 'Send and mark done',
    sent: 'Reply sent',
    sentDone: 'Reply sent and marked done',
    /** {link} is a link to the record; files are attached from the email composer on its page. */
    attachHint: 'To attach files, reply from {link}.',
    noRecord: "You can't reply here: the record this conversation is logged on was deleted, or you can't see it.",
  },
};
