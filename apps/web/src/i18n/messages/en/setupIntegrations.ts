import { plural } from '../../plural.ts';

/** Setup › Integrations: email, calendar, phone and file settings of the organization. */
export default {
  /** Page title. */
  title: 'Integrations',
  subtitle: 'Email, calendars, phone calls, text messages and files. Providers are configured with server environment variables.',
  /** {link} is a link labelled with settingsLink. */
  intro: 'People connect their own mailboxes and calendars, add their phone number and get a calendar link in {link}.',
  /** Name of the personal settings page, as a link at the end of intro. */
  settingsLink: 'My settings',
  /** Followed by the names of server environment variables. */
  setWith: 'Set with',
  /** Badge: the integration is set up on the server. */
  configured: 'Configured',
  notConfigured: 'Not configured',

  server: {
    title: 'Server',
    /** Badges: whether the server's secret key (used to encrypt passwords and tokens) is set. */
    secretKeySet: 'Secret key set',
    noSecretKey: 'No secret key',
    /** The URL at which people and providers reach titoForce. */
    publicAddress: 'Public address',
    publicAddressHelp: 'Google and Microsoft sign-in, calendar links and telephony webhooks use this address, so it must be the one people and providers reach titoForce at.',
    noSecretKeyWarning:
      'Passwords and tokens of connected accounts are encrypted with a key stored in the database. Set a secret key so that a copy of the database alone does not expose them. In production, accounts cannot be connected until it is set.',
  },

  /** Server that sends email for people who have not connected their own mailbox. */
  relay: {
    title: 'Email relay',
    /** {from}: the email address the relay sends from (shown in bold). */
    on: 'People without a connected mailbox send from {from}, with replies going to their own address.',
    off: 'Without a relay, only people who connect a mailbox can send email from titoForce. Everyone can still log emails.',
  },

  sync: {
    title: 'Sync and files',
    /** {count}: minutes between two syncs; {size}: the maximum size of a file, e.g. “10 MB”. */
    interval: plural({
      one: 'Connected accounts are synced every {count} minute. Files can be up to {size} each.',
      other: 'Connected accounts are synced every {count} minutes. Files can be up to {size} each.',
    }),
    /** {size}: the maximum size of a file, e.g. “10 MB”. */
    manual: 'Automatic sync is off; people sync accounts by hand. Files can be up to {size} each.',
  },

  google: {
    /** “Web application” is an option in the Google Cloud console: use its name in your language. */
    help: 'Gmail and Google Calendar. In Google Cloud, enable the Gmail API and Google Calendar API, and create an OAuth client of type “Web application” with this redirect URI:',
    /** Label of the URI to copy into the Google Cloud console. */
    redirect: 'Google redirect URI',
    verification:
      'titoForce asks to read Gmail, which Google treats as a restricted scope: unless the OAuth app is internal to your Google Workspace, Google has to verify it before other people can connect.',
  },

  microsoft: {
    help: 'Outlook mail and calendar through Microsoft Graph. Register an app in Microsoft Entra ID with a client secret and this Web redirect URI:',
    /** Label of the URI to copy into Microsoft Entra ID. */
    redirect: 'Microsoft redirect URI',
    /** User.Read, Mail.Read, Mail.Send, Calendars.ReadWrite, offline_access and TITO_MICROSOFT_TENANT are technical names: keep them unchanged. */
    permissions:
      'Delegated permissions: User.Read, Mail.Read, Mail.Send, Calendars.ReadWrite and offline_access. Unless TITO_MICROSOFT_TENANT is set to your tenant ID, the app must accept accounts in any organizational directory.',
  },

  /** Click-to-call, inbound calls and text messages through Twilio or Telnyx. */
  telephony: {
    title: 'Phone calls and text messages',
    /** {provider}: Twilio or Telnyx (product names, shown in bold). “Click-to-call” is calling a number by clicking it in titoForce. */
    on: "Calls and text messages go out through {provider}. Click-to-call rings the person's own phone first; when they press 1, the customer is connected. Calls to a configured number ring the owner of the caller's record; unknown callers, and owners without a phone number, fall back to the first administrator.",
    off: 'Configure Twilio or Telnyx for click-to-call, inbound call logging and text messages. Without them, people log calls and texts by hand.',
    smsOn:
      'Text messages are on: they are logged as SMS activities. Replies are logged on the record last texted from that number (or the record with the number) for the person who texted it. Numbers that reply STOP are not texted again until they reply START.',
    /** TITO_SMS is a server setting: keep it unchanged. */
    smsOff: 'Text messages are turned off (TITO_SMS=false).',
    /** A2P 10DLC is the name of the US registration: keep it unchanged. */
    a2p: 'In the United States, carriers block texts from local numbers that are not registered for A2P 10DLC: register your brand and campaign with your provider before texting customers.',
  },

  twilio: {
    /** {number}: the company's phone number with this provider (shown in bold). */
    number: 'Number: {number}',
    /** Label of the URL to paste into the Twilio console. “A call comes in” is the setting's name in the Twilio console, which is only in English: keep it unchanged. */
    webhook: '“A call comes in” webhook of the number (HTTP POST)',
    /** Name of the URL above, used by the copy button. */
    webhookLabel: 'Twilio voice webhook',
    /** Label of the URL to paste into the Twilio console. “A message comes in” is the setting's name in the Twilio console: keep it unchanged. */
    smsWebhook: '“A message comes in” webhook of the number (HTTP POST)',
    /** Name of the URL above, used by the copy button. */
    smsWebhookLabel: 'Twilio messaging webhook',
    signature: "titoForce sets status callbacks on each call and text itself. Requests are checked against Twilio's signature, which covers the public address.",
  },

  telnyx: {
    /** “TeXML application” and “messaging profile” are names in the Telnyx portal, which is only in English: keep them unchanged. */
    help: 'Assign the number to a TeXML application with these URLs (HTTP POST) and, for text messages, to a messaging profile with the inbound webhook below (API v2).',
    /** Labels of the URLs to paste into the Telnyx portal. */
    voiceWebhook: 'Voice URL of the TeXML application',
    statusWebhook: 'Status callback URL of the TeXML application',
    smsWebhook: 'Inbound webhook URL of the messaging profile',
    /** “Public key” is the name of the key in the Telnyx portal: keep it unchanged. */
    signature:
      "Requests are checked against Telnyx's Ed25519 signature with your account's Public key (Account Settings › Keys & Credentials); requests more than five minutes old are refused.",
  },

  /** Open and click tracking of emails sent from titoForce. */
  tracking: {
    title: 'Email open and click tracking',
    help: 'When this is on, people can track the emails they send from titoForce: a tiny image records when an email is opened and links go through titoForce to record clicks. Opens and clicks are shown on the email in the activity timeline.',
    /** “Mail Privacy Protection” is the name of an Apple feature: use Apple's name for it in your language. */
    accuracy:
      'Opens are estimates: some mail apps load images in advance (such as Apple Mail Privacy Protection) and others block them, so an email can show as opened without being read, or be read without an open.',
    privacy: 'Tracking processes personal data about recipients: make sure you have a legal basis for it and tell recipients where the law requires it.',
    /** Label of the switch. */
    toggle: 'Allow open and click tracking',
    turnedOn: 'Email tracking turned on',
    turnedOff: 'Email tracking turned off',
  },

  /** Where uploaded files and email attachments are stored. */
  files: {
    title: 'File storage',
    /** Badge: files are stored in the database. */
    databaseBadge: 'Database',
    database: 'New files are stored in the database. To keep them in Amazon S3 or an S3-compatible service such as MinIO or Cloudflare R2 instead, set TITO_FILE_STORAGE=s3 and the bucket.',
    /** {bucket}: the bucket name; {service}: the address of the S3-compatible service, or “Amazon S3” (both shown in bold). */
    s3: 'New files are stored in the bucket {bucket} on {service}. Downloads go through titoForce, so the bucket does not need to be public.',
    /** Accessible name of the list of file counts below. */
    table: 'Stored files',
    inDatabase: 'Files in the database',
    inS3: 'Files in S3',
    move: 'Changing the storage only affects new files: files already stored stay where they are and keep working.',
    /** Shown after “move” when files are kept in the other storage; {command} is the command (shown as code) that moves them. */
    moveCommand: 'To move them, run {command} on the server.',
  },

  /** Mailboxes and calendars people have connected, counted by provider. */
  accounts: {
    title: 'Connected accounts',
    empty: 'Nobody has connected a mailbox or calendar yet.',
    /** Accessible name of the table. */
    table: 'Connected accounts by provider',
    /** Column headers. “Accounts” is the number of connected email or calendar accounts, not CRM accounts. */
    provider: 'Provider',
    accounts: 'Accounts',
    failing: 'With sync errors',
  },
};
