import { plural } from '../../plural.ts';

/** My settings: connected email and calendar accounts, phone and calendar feed. */
export default {
  /** Toast after connecting an account; {account} is the account's name, usually an email address. */
  connected: '{account} is connected',
  /** Shown when a Google or Microsoft sign-in did not connect the account; the server's reason follows. */
  notConnected: 'The account was not connected.',

  /** How email sent from titoForce is delivered. */
  sending: {
    /** {from}: the email address of the user's connected mailbox (shown in bold). */
    account: 'Email you send from titoForce goes out from {from}.',
    /** {from}: the organization's sender address (shown in bold); {replyTo}: the user's own email address. */
    relay: 'Email you send from titoForce goes out from {from} on your behalf, with replies going to {replyTo}. Connect your mailbox to send as yourself.',
    log: 'Connect your mailbox to send email from titoForce. Until then, you can log emails you send elsewhere.',
  },

  /** Card listing the user's connected mailboxes and calendars. */
  accounts: {
    title: 'Email and calendar',
    /** Accessible name of the list of connected mailboxes and calendars. */
    list: 'Connected accounts',
    /** “Accounts” here are CRM records (companies), not connected email accounts. */
    help: 'titoForce logs emails with your contacts, leads and accounts on their timelines, and imports meetings with them from your calendars. A new mailbox is read from two weeks back; calendars from a month back to three months ahead.',
    /** Same text as accounts.help, with how often accounts are synced; {count}: minutes between two syncs. */
    helpInterval: plural({
      one: 'titoForce logs emails with your contacts, leads and accounts on their timelines, and imports meetings with them from your calendars, checking every {count} minute. A new mailbox is read from two weeks back; calendars from a month back to three months ahead.',
      other:
        'titoForce logs emails with your contacts, leads and accounts on their timelines, and imports meetings with them from your calendars, checking every {count} minutes. A new mailbox is read from two weeks back; calendars from a month back to three months ahead.',
    }),
    connectGoogle: 'Connect Google',
    connectMicrosoft: 'Connect Microsoft 365',
    connectImap: 'Connect a mailbox (IMAP)',
    /** Button that opens the dialog to add a calendar by its iCal address. */
    subscribeCalendar: 'Subscribe to a calendar',
  },

  /** One connected mailbox or calendar in the list. {account} is the account's name, usually an email address. */
  account: {
    /** Badges next to the account's name. */
    status: {
      syncing: 'Syncing…',
      /** The account must be signed in again or its settings fixed. */
      needsAttention: 'Needs attention',
      lastSyncFailed: 'Last sync failed',
      /** The account was just connected and has not been synced yet. */
      waiting: 'Waiting to sync',
      /** Email the user sends from titoForce goes out from this account. */
      sending: 'Sends your email',
    },
    /** When the account was last synced; {time} is a relative time (“5m ago”, “just now”) or a date. */
    synced: 'Synced {time}',
    /** Toggle: log the account's emails on the matching CRM records. */
    logEmails: 'Log emails',
    /** Toggle: import the account's calendar meetings into the CRM. */
    importMeetings: 'Import meetings',
    reconnect: 'Reconnect',
    syncNow: 'Sync now',
    /** Accessible name of the Sync now button. */
    syncNowLabel: 'Sync {account} now',
    /** Accessible name of the account's menu button. */
    more: 'More actions for {account}',
    editSettings: 'Edit settings',
    /** Menu item: repeat the Google or Microsoft sign-in to renew access. */
    signInAgain: 'Sign in again',
    /** Menu item and confirmation button. */
    disconnect: 'Disconnect',
    disconnectTitle: 'Disconnect {account}?',
    disconnectMessage: 'titoForce stops syncing this account and deletes its stored credentials. Emails and meetings already logged stay on their records.',
    /** Toast. */
    disconnected: '{account} disconnected',
    /** Badge on a mailbox that is a shared inbox; {name} is the inbox's name. */
    inbox: 'Shared inbox: {name}',
    /** Shown instead of a shared inbox's sync settings to the administrator; {link} is inboxSetupLink. */
    inboxManagedAdmin: "This mailbox is a shared inbox: its mail is logged with the inbox's settings, which you change in {link}.",
    inboxSetupLink: 'Setup › Shared inboxes',
    inboxManaged: "This mailbox is a shared inbox: its mail is logged with the inbox's settings, which an administrator changes in Setup.",
  },

  /** Toast after syncing an account by hand. */
  sync: {
    /** {account}: the account's name; {summary}: what the sync did (one of the messages below). */
    done: '{account}: {summary}',
    emails: plural({ one: '{count} email logged', other: '{count} emails logged' }),
    meetings: plural({ one: '{count} meeting imported', other: '{count} meetings imported' }),
    /** {meetings}: the sync.meetings text; {count}: how many meetings that were already imported were updated. */
    meetingsUpdated: plural({ one: '{meetings}, {count} updated', other: '{meetings}, {count} updated' }),
    /** {emails}: the sync.emails text; {meetings}: the sync.meetings or sync.meetingsUpdated text. */
    both: '{emails}, {meetings}',
    /** Lower case: follows the account name and a colon. */
    nothing: 'nothing to sync',
  },

  /** What titoForce does with email from senders that match no contact or lead. */
  unmatched: {
    label: 'Mail from unknown senders',
    ignore: 'Ignore them',
    /** Create a lead (CRM record) for the sender. */
    lead: 'Create a lead',
    /** Open a case (customer service request) for the email. */
    case: 'Open a case',
  },

  /** Dialog to connect (or edit) a mailbox by IMAP and SMTP. */
  imap: {
    title: 'Connect a mailbox',
    /** {account}: the account's name. */
    editTitle: 'Edit {account}',
    /** Accessible name of the form. */
    form: 'Mailbox settings',
    intro:
      'Works with any mailbox that offers IMAP. titoForce signs in to the servers before saving. Many providers, such as Gmail, iCloud and Yahoo, need an app password rather than your usual password.',
    address: 'Email address',
    /** Help of the password field when editing an account. */
    keepPassword: 'Leave empty to keep the saved password.',
    username: 'Username',
    usernameHelp: 'Only if it differs from the email address.',
    incoming: 'Incoming mail (IMAP)',
    imapServer: 'IMAP server',
    imapPort: 'IMAP port',
    outgoing: 'Outgoing mail (SMTP)',
    smtpServer: 'SMTP server',
    smtpPort: 'SMTP port',
    /** SSL/TLS and STARTTLS are encryption protocols: keep them unchanged. */
    smtpHelp: 'To send email from this mailbox; leave it empty to only log mail. Without SSL/TLS (usually port 587), the connection is upgraded with STARTTLS.',
    /** Toggle. */
    logEmails: 'Log emails with my contacts',
    /** Submit button of the dialog. */
    connect: 'Connect',
    /** Toast; {account}: the account's name. */
    updated: '{account} updated',
  },

  /** Dialog to subscribe to a calendar by its secret iCal address. */
  ics: {
    title: 'Subscribe to a calendar',
    /** Accessible name of the form. */
    form: 'Calendar subscription',
    /** Use the menu names of Google Calendar and Outlook in your language. */
    intro:
      'Paste the secret iCal address of a calendar: in Google Calendar, it is under Settings › your calendar › Integrate calendar; in Outlook, under Settings › Calendar › Shared calendars › Publish a calendar. titoForce reads it regularly and adds meetings with your contacts to their timelines. It cannot add events to it.',
    /** Label of the field for the calendar's URL. */
    url: 'Calendar address',
    urlPlaceholder: 'https://… or webcal://…',
    /** Help of the Name field; “Work calendar” is an example name. */
    nameHelp: 'Optional, e.g. “Work calendar”. Defaults to the website the calendar comes from.',
    /** Submit button of the dialog. */
    subscribe: 'Subscribe',
    /** Toast; {account}: the calendar's name. */
    subscribed: 'Subscribed to {account}',
  },

  /** The user's own phone, for click-to-call and inbound calls. */
  phone: {
    /** Card title and accessible name of its form. */
    title: 'Phone',
    label: 'Your phone number',
    help: 'In international format, e.g. +1 415 555 0100.',
    /** “Call” is the button on record pages that starts a call. {number}: the company's phone number. */
    twilio: 'When you click Call on a record, titoForce rings this phone first, then connects you. Calls to {number} from people whose records you own ring this phone too.',
    /** Same as phone.twilio, when the company's phone number is unknown. */
    twilioNoNumber:
      'When you click Call on a record, titoForce rings this phone first, then connects you. Calls to the company number from people whose records you own ring this phone too.',
    off: 'Calling from titoForce is not set up on this server. You can still log calls by hand.',
    saved: 'Phone number saved',
    removed: 'Phone number removed',
  },

  /** A private iCal link to the user's meetings, calls and tasks, for calendar apps. */
  feed: {
    /** Card title and label of the link. */
    title: 'Calendar link',
    help: 'Subscribe to your titoForce meetings, calls and tasks from Google Calendar, Outlook or Apple Calendar. Calendar apps refresh subscriptions on their own schedule, often only every few hours.',
    copyNow: 'Copy it now: it is shown only once. Anyone with the link can see your schedule.',
    /** Badge: the calendar link is turned on. */
    on: 'On',
    active: 'Your link is active. For security, it is not shown again.',
    create: 'Create calendar link',
    /** Button and confirmation button: replace the link with a new one. */
    renew: 'Create new link',
    renewTitle: 'Create a new link?',
    renewMessage: 'The current link stops working. Calendars subscribed to it stop updating until you subscribe to the new one.',
    /** Button and confirmation button: turn the calendar link off. */
    turnOff: 'Turn off',
    turnOffTitle: 'Turn off the calendar link?',
    turnOffMessage: 'Calendars subscribed to it stop updating.',
    /** Toast. */
    turnedOff: 'Calendar link turned off',
  },
};
