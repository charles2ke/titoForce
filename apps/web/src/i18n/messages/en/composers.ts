import { plural } from '../../plural.ts';

/** Record activity composers: send an email, log or place a call, schedule a meeting. */
export default {
  email: {
    /** Shown above the composer when answering an email; {subject} is the subject of the email being answered. */
    replyingTo: 'Replying to “{subject}”',
    cancelReply: 'Cancel reply',
    /** Label of the list of the user's mailboxes to send the email from. */
    from: 'From',
    /** {sender} is the organization's email address, which sends the email for the user. */
    relay: 'From {sender} on your behalf; replies go to you.',
    /** {link} is a link labelled with email.connectMailbox. */
    notSetUp: 'Sending is not set up. {link} to send from here, or log an email you sent elsewhere.',
    /** Link to the user's settings, at the start of email.notSetUp. */
    connectMailbox: 'Connect your mailbox',
    /** Field: the recipients of the email. */
    to: 'To',
    /** Carbon copy: the button that shows the field, and the field's label. */
    cc: 'Cc',
    /** Field: the body of the email. */
    message: 'Message',
    messagePlaceholder: 'Write your message',
    /** Placeholder of the body when sending is not set up: the user notes down an email sent elsewhere. */
    loggedMessagePlaceholder: 'What did you write? (optional)',
    /** Accessible name of the list of files attached to the email. */
    attachments: 'Attachments',
    /** Button that takes a file off the email (the file is not deleted); {name} is the file name. */
    removeAttachment: 'Remove {name}',
    /** Accessible name of the file picker. */
    attachFiles: 'Attach files',
    /** Button: opens the menu to attach files. */
    attach: 'Attach',
    /** Menu item: pick files on this device. */
    fromComputer: 'From your computer…',
    /** Menu heading: the files already on the record, which can be attached to the email too. */
    recordFiles: 'Files of this record',
    /** Button: save the email on the record without sending it. */
    logOnly: 'Log only',
    /** Tooltip of email.logOnly. */
    logOnlyHelp: 'Record the email without sending it',
    /** Switch: count when the email is opened and its links are clicked. */
    track: 'Track opens and clicks',
    /** Heading of the shared inboxes in the list of mailboxes to send from. */
    sharedInboxes: 'Shared inboxes',
    /** Button: send the email. */
    send: 'Send',
    /** Button when sending is not set up: save on the record an email sent elsewhere. */
    log: 'Log email',
    sent: 'Email sent',
    logged: 'Email logged',
  },

  /** Placing a call through titoForce (Twilio or Telnyx), and logging a past call. */
  call: {
    phoneNumber: 'Phone number',
    /** Button: call the number. */
    call: 'Call',
    /** {link} is a link labelled with call.addPhoneLink. */
    addPhone: '{link} to call from titoForce: it rings your phone, then connects you.',
    /** Link to the user's settings, at the start of call.addPhone. */
    addPhoneLink: 'Add your phone number',
    /** {phone} is the user's own phone number. */
    ready: 'titoForce rings your phone ({phone}) first, then connects you.',
    /** Status of a call placed from titoForce, which first rings the user's own phone. */
    progress: {
      /** {phone} is the user's own phone number. */
      queuedPhone: 'Calling your phone ({phone}). Answer it and press 1 to connect.',
      queued: 'Calling your phone. Answer it and press 1 to connect.',
      /** {number} is the phone number being called. */
      ringing: 'Calling {number}…',
      /** Used when the number being called is unknown. */
      ringingUnknown: 'Calling the number…',
      /** {number} is the phone number being called. */
      connected: 'Connected to {number}',
      connectedUnknown: 'Connected to the number',
      /** {duration} is the length of the call, e.g. "1:15" (minutes:seconds). */
      endedAfter: 'Call ended after {duration}',
      ended: 'Call ended',
      /** {number} is the phone number that was called. */
      busy: '{number} was busy',
      busyUnknown: 'The number was busy',
      notConnected: 'The call was not connected',
      failed: 'The call failed',
    },
    /** Accessible name of the form that logs a past call. */
    formLabel: 'Log a call',
    /** Whether the call was made or received. */
    direction: 'Direction',
    /** How the call went (Connected, No answer, …). */
    outcome: 'Outcome',
    /** Empty choice of the outcome list. */
    outcomePlaceholder: 'Outcome…',
    durationLabel: 'Duration in minutes',
    /** Unit shown after the duration field: abbreviation of "minutes". */
    minutes: 'min',
    subjectPlaceholder: 'Call subject',
    /** Button: save the call on the record. */
    log: 'Log call',
    logged: 'Call logged',
  },

  /** Sending a text message (SMS) through titoForce. */
  sms: {
    /** Accessible name of the form. */
    formLabel: 'Send a text message',
    /** Field: the phone number the text is sent to. */
    to: 'To',
    /** Field: the text of the message. */
    message: 'Message',
    messagePlaceholder: 'Write a text message',
    /** Characters written and the most allowed; {count} and {max} are numbers. */
    length: '{count}/{max}',
    /** Tooltip of sms.length. */
    lengthHelp: 'Long texts are split into several messages, each billed separately.',
    /** {number} is the organization's phone number the text is sent from. */
    from: 'Sent from {number}; replies are logged here.',
    /** Button: send the text message. */
    send: 'Send text',
    sent: 'Text message sent',
  },

  meeting: {
    /** Accessible name of the form. */
    formLabel: 'Schedule a meeting',
    subjectPlaceholder: 'Meeting subject',
    startTime: 'Start time',
    duration: 'Duration',
    /** Length of the meeting; {count} is a number of minutes, e.g. "15 min". */
    minutes: '{count} min',
    /** Length of the meeting; {count} is a number of hours, possibly with a fraction, e.g. "1.5 hours". */
    hours: plural({ one: '{count} hour', other: '{count} hours' }),
    location: 'Location',
    locationPlaceholder: 'Location or video link (optional)',
    attendees: 'Attendees',
    attendeesPlaceholder: 'Attendees’ email addresses',
    agendaPlaceholder: 'Agenda (optional)',
    /** Label of the list of the user's calendars to add the meeting to. */
    calendar: 'Calendar',
    /** Choice of the calendar list: save the meeting in titoForce only. */
    onlyInTitoForce: 'Only in titoForce',
    /** Switch: email calendar invitations to the attendees. */
    invite: 'Invite attendees',
    /** Button. */
    submit: 'Schedule meeting',
    /** Error when the date or the time is missing or invalid. */
    invalidStart: 'Choose the date and time of the meeting',
    scheduled: 'Meeting scheduled',
    /** {calendar} is the name of the user's calendar, e.g. "Google Calendar" or "Outlook calendar". */
    addedTo: 'Meeting added to {calendar}',
    /** {error} is the explanation from the server (in English). */
    calendarError: 'Meeting saved, but your calendar did not accept it: {error}',
  },
};
