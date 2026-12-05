// Local stand-ins for the services titoForce integrates with, so the end-to-end tests run the real network paths
// (an SMTP relay, an IMAP mailbox, a calendar address, Twilio's webhooks) without reaching any outside service.
import { createHmac } from 'node:crypto';
import { createServer as createHttpServer } from 'node:http';
import { type AddressInfo, createServer as createTcpServer, type Socket } from 'node:net';

/** The port of the organization mail relay (TITO_SMTP_URL) of the test server; `startSmtpRelay` listens on it. */
export const SMTP_PORT = Number(process.env.E2E_SMTP_PORT ?? Number(process.env.E2E_PORT ?? 3457) + 1);
export const EMAIL_FROM = 'crm@titoforce.example';

/** Made-up credentials: the test server never calls Twilio, and the tests sign its webhooks with the auth token. */
export const TWILIO = { accountSid: 'e2e-fake-account', authToken: 'e2e-twilio-auth-token', number: '+14155550199' };
export const GOOGLE_CLIENT_ID = 'e2e-client.apps.googleusercontent.com';
export const MICROSOFT_CLIENT_ID = '00000000-0000-0000-0000-00000000e2e0';

export interface RelayedMail {
  from: string;
  to: string[];
  /** The message as sent (headers and MIME body). */
  data: string;
}

export interface SmtpRelay {
  messages: RelayedMail[];
  close(): Promise<void>;
}

/** A minimal SMTP server that accepts every message, like a local relay without TLS or authentication. */
export async function startSmtpRelay(port = SMTP_PORT): Promise<SmtpRelay> {
  const messages: RelayedMail[] = [];
  const sockets = new Set<Socket>();
  const server = createTcpServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.setEncoding('utf8');
    const reply = (line: string) => socket.write(`${line}\r\n`);
    let buffer = '';
    let from = '';
    let to: string[] = [];
    let data: string | null = null;
    const handle = (line: string) => {
      if (data !== null) {
        if (line !== '.') {
          data += `${line.startsWith('..') ? line.slice(1) : line}\r\n`;
          return;
        }
        messages.push({ from, to, data });
        data = null;
        to = [];
        return reply('250 2.0.0 Queued');
      }
      const address = () => /<([^>]*)>/.exec(line)?.[1] ?? '';
      switch (line.split(' ')[0]!.toUpperCase()) {
        case 'EHLO':
          return socket.write('250-e2e-relay\r\n250 8BITMIME\r\n');
        case 'HELO':
          return reply('250 e2e-relay');
        case 'MAIL':
          from = address();
          to = [];
          return reply('250 2.1.0 OK');
        case 'RCPT':
          to.push(address());
          return reply('250 2.1.5 OK');
        case 'DATA':
          data = '';
          return reply('354 End data with <CR><LF>.<CR><LF>');
        case 'RSET':
          to = [];
          return reply('250 2.0.0 OK');
        case 'NOOP':
          return reply('250 2.0.0 OK');
        case 'QUIT':
          reply('221 2.0.0 Bye');
          return socket.end();
        default:
          return reply('502 5.5.2 Command not recognized');
      }
    };
    socket.on('data', (chunk: string) => {
      buffer += chunk;
      for (let nl = buffer.indexOf('\r\n'); nl >= 0; nl = buffer.indexOf('\r\n')) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 2);
        handle(line);
      }
    });
    reply('220 e2e-relay ESMTP');
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return {
    messages,
    close: () =>
      new Promise<void>((resolve) => {
        for (const s of sockets) s.destroy();
        server.close(() => resolve());
      }),
  };
}

/** The header fields of a message (unfolded), by lowercase name. */
export function mailHeaders(data: string): Map<string, string> {
  const head = data.slice(0, data.indexOf('\r\n\r\n')).replace(/\r\n[ \t]+/g, ' ');
  const out = new Map<string, string>();
  for (const line of head.split('\r\n')) {
    const colon = line.indexOf(':');
    if (colon > 0) out.set(line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim());
  }
  return out;
}

/** The parts of a message joined, with quoted-printable and base64 bodies decoded: enough to find the links in it. */
export function mailText(data: string): string {
  return data
    .split(/\r\n--[^\r\n]*\r\n/)
    .map((part) => {
      const end = part.indexOf('\r\n\r\n');
      const encoding = end < 0 ? undefined : /content-transfer-encoding:\s*([\w-]+)/i.exec(part.slice(0, end))?.[1]?.toLowerCase();
      const body = end < 0 ? part : part.slice(end + 4);
      if (encoding === 'base64') return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
      if (encoding !== 'quoted-printable') return body;
      const bytes = body.replace(/=\r\n/g, '').replace(/=([0-9a-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
      return Buffer.from(bytes, 'latin1').toString('utf8');
    })
    .join('\n');
}

export interface CalendarEventInput {
  uid: string;
  title: string;
  start: Date;
  end: Date;
  organizer: string;
  attendees: string[];
  location?: string;
}

const icsTime = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function calendarFile(events: CalendarEventInput[]): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//titoForce//e2e//EN'];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${icsTime(new Date())}`,
      `DTSTART:${icsTime(e.start)}`,
      `DTEND:${icsTime(e.end)}`,
      `SUMMARY:${e.title}`,
      ...(e.location ? [`LOCATION:${e.location}`] : []),
      `ORGANIZER:mailto:${e.organizer}`,
      ...e.attendees.map((a) => `ATTENDEE;PARTSTAT=ACCEPTED:mailto:${a}`),
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

/** Publishes an iCalendar file at a local address, like a calendar's "secret address in iCal format". */
export async function serveCalendar(ics: string): Promise<{ url: string; close(): Promise<void> }> {
  const server = createHttpServer((req, res) => {
    if (req.url !== '/calendar.ics') {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8' }).end(ics);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/calendar.ics`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** The X-Twilio-Signature Twilio sends with a webhook: HMAC-SHA1 of the URL and the sorted form fields. */
export function twilioSignature(url: string, params: Record<string, string>): string {
  const data =
    url +
    Object.keys(params)
      .sort()
      .map((k) => `${k}${params[k]}`)
      .join('');
  return createHmac('sha1', TWILIO.authToken).update(data, 'utf8').digest('base64');
}

interface ImapMessage {
  uid: number;
  raw: Buffer;
  date: Date;
  flags: string[];
}

export type ImapFolder = 'INBOX' | 'Sent';

export interface ImapServer {
  port: number;
  /** Puts a message in a folder, as if it had arrived (INBOX) or been sent from another mail program (Sent). */
  deliver(folder: ImapFolder, raw: string, date?: Date): void;
  /** The messages in a folder, oldest first. */
  messages(folder: ImapFolder): string[];
  close(): Promise<void>;
}

type Token = { kind: 'atom' | 'string'; value: string } | { kind: 'literal'; value: Buffer } | { kind: '(' | ')' };

/** Splits an IMAP command into atoms, quoted strings, literals and parentheses. */
function imapTokens(parts: (string | Buffer)[]): Token[] {
  const out: Token[] = [];
  for (const part of parts) {
    if (Buffer.isBuffer(part)) {
      out.push({ kind: 'literal', value: part });
      continue;
    }
    for (let i = 0; i < part.length; ) {
      const c = part[i]!;
      if (c === ' ') i++;
      else if (c === '(' || c === ')') {
        out.push({ kind: c });
        i++;
      } else if (c === '"') {
        let value = '';
        for (i++; i < part.length && part[i] !== '"'; i++) value += part[i] === '\\' ? part[++i] : part[i];
        out.push({ kind: 'string', value });
        i++;
      } else {
        // Atoms keep their brackets, as in BODY.PEEK[] or BODY[HEADER.FIELDS (DATE)].
        let value = '';
        let depth = 0;
        for (; i < part.length && (depth > 0 || !' ()'.includes(part[i]!)); i++) {
          if (part[i] === '[') depth++;
          else if (part[i] === ']') depth--;
          value += part[i];
        }
        out.push({ kind: 'atom', value });
      }
    }
  }
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');
const imapDate = (d: Date) => `${pad(d.getUTCDate())}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0000`;

/** An IMAP string: quoted, or a literal when it holds line breaks or other than ASCII. */
function imapString(value: string | null | undefined): Buffer {
  if (value === null || value === undefined) return Buffer.from('NIL');
  const bytes = Buffer.from(value, 'utf8');
  if (/[\r\n\u0080-\uffff]/.test(value)) return Buffer.concat([Buffer.from(`{${bytes.length}}\r\n`), bytes]);
  return Buffer.from(`"${value.replace(/[\\"]/g, '\\$&')}"`);
}

/** `Name <user@host>, other@host` as an IMAP address list. */
function imapAddresses(header: string | undefined): Buffer {
  const list = (header ?? '').match(/(?:"[^"]*"|<[^>]*>|[^,])+/g) ?? [];
  const items: Buffer[] = [];
  for (const entry of list) {
    const angle = /^(.*)<([^>]+)>\s*$/.exec(entry.trim());
    const address = (angle ? angle[2]! : entry).trim();
    const name = angle ? angle[1]!.trim().replace(/^"(.*)"$/, '$1') : '';
    const at = address.lastIndexOf('@');
    if (at < 1) continue;
    items.push(Buffer.concat([Buffer.from('('), imapString(name || null), Buffer.from(' NIL '), imapString(address.slice(0, at)), Buffer.from(' '), imapString(address.slice(at + 1)), Buffer.from(')')]));
  }
  return items.length ? Buffer.concat([Buffer.from('('), ...items, Buffer.from(')')]) : Buffer.from('NIL');
}

function imapEnvelope(raw: Buffer): Buffer {
  const h = mailHeaders(raw.toString('utf8'));
  const from = imapAddresses(h.get('from'));
  const fields = [
    imapString(h.get('date')),
    imapString(h.get('subject')),
    from,
    from,
    h.has('reply-to') ? imapAddresses(h.get('reply-to')) : from,
    imapAddresses(h.get('to')),
    imapAddresses(h.get('cc')),
    Buffer.from('NIL'),
    imapString(h.get('in-reply-to')),
    imapString(h.get('message-id')),
  ];
  return Buffer.concat([Buffer.from('ENVELOPE ('), ...fields.flatMap((f, i) => (i ? [Buffer.from(' '), f] : [f])), Buffer.from(')')]);
}

/** The numbers in an IMAP sequence set such as `1,4:6,9:*`, among those given. */
function inSet(set: string, numbers: number[]): number[] {
  const max = numbers.length ? Math.max(...numbers) : 0;
  const ranges = set.split(',').map((part) => {
    const [a, b = a] = part.split(':').map((n) => (n === '*' ? max : Number(n)));
    return [Math.min(a!, b!), Math.max(a!, b!)] as const;
  });
  return numbers.filter((n) => ranges.some(([lo, hi]) => n >= lo && n <= hi));
}

/**
 * A minimal IMAP4rev1 server without TLS, for one user with an INBOX and a Sent folder: enough for the mailbox sync
 * (LIST, EXAMINE, SEARCH, FETCH) and for copies of sent mail (APPEND).
 */
export async function startImapServer(user: string, password: string): Promise<ImapServer> {
  const folders = new Map<ImapFolder, { uidNext: number; messages: ImapMessage[] }>([
    ['INBOX', { uidNext: 1, messages: [] }],
    ['Sent', { uidNext: 1, messages: [] }],
  ]);
  const UID_VALIDITY = 1;
  const add = (folder: ImapFolder, raw: Buffer, date: Date, flags: string[]) => {
    const box = folders.get(folder)!;
    box.messages.push({ uid: box.uidNext++, raw, date, flags });
  };
  const find = (name: string): ImapFolder | null => (name.toUpperCase() === 'INBOX' ? 'INBOX' : name === 'Sent' ? 'Sent' : null);
  const sockets = new Set<Socket>();

  const server = createTcpServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    let signedIn = false;
    let selected: ImapFolder | null = null;
    const send = (...chunks: (string | Buffer)[]) => socket.write(Buffer.concat([...chunks.map((c) => (typeof c === 'string' ? Buffer.from(c) : c)), Buffer.from('\r\n')]));

    const fetch = (tag: string, tokens: Token[], byUid: boolean) => {
      const messages = folders.get(selected!)!.messages;
      const set = tokens[0]?.kind === 'atom' ? tokens[0].value : '';
      const items = tokens
        .slice(1)
        .map((t) => (t.kind === 'atom' ? t.value.toUpperCase() : ''))
        .join(' ');
      const wanted = new Set(inSet(set, byUid ? messages.map((m) => m.uid) : messages.map((_, i) => i + 1)));
      messages.forEach((m, i) => {
        if (!wanted.has(byUid ? m.uid : i + 1)) return;
        const parts: Buffer[] = [Buffer.from(`UID ${m.uid}`)];
        if (/\bFLAGS\b/.test(items)) parts.push(Buffer.from(`FLAGS (${m.flags.join(' ')})`));
        if (/\bINTERNALDATE\b/.test(items)) parts.push(Buffer.from(`INTERNALDATE "${imapDate(m.date)}"`));
        if (/\bRFC822\.SIZE\b/.test(items)) parts.push(Buffer.from(`RFC822.SIZE ${m.raw.length}`));
        if (/\bENVELOPE\b/.test(items)) parts.push(imapEnvelope(m.raw));
        if (/\bBODY(\.PEEK)?\[\]/.test(items)) parts.push(Buffer.concat([Buffer.from(`BODY[] {${m.raw.length}}\r\n`), m.raw]));
        send(`* ${i + 1} FETCH (`, Buffer.concat(parts.flatMap((p, j) => (j ? [Buffer.from(' '), p] : [p]))), ')');
      });
      send(`${tag} OK FETCH completed`);
    };

    const search = (tag: string, tokens: Token[], byUid: boolean) => {
      const messages = folders.get(selected!)!.messages;
      let found = messages.map((m, i) => ({ m, seq: i + 1 }));
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i]!;
        const key = t.kind === 'atom' ? t.value.toUpperCase() : '';
        const arg = tokens[i + 1];
        const value = arg && 'value' in arg ? arg.value.toString() : '';
        if (key === 'SINCE') {
          const since = new Date(`${value.replace(/-/g, ' ')} 00:00:00 UTC`).getTime();
          found = found.filter(({ m }) => m.date.getTime() >= since);
          i++;
        } else if (key === 'UID') {
          const uids = new Set(inSet(value, messages.map((m) => m.uid)));
          found = found.filter(({ m }) => uids.has(m.uid));
          i++;
        } else if (/^[\d*]/.test(key)) {
          const seqs = new Set(inSet(key, messages.map((_, j) => j + 1)));
          found = found.filter(({ seq }) => seqs.has(seq));
        }
      }
      send(`* SEARCH${found.map(({ m, seq }) => ` ${byUid ? m.uid : seq}`).join('')}`);
      send(`${tag} OK SEARCH completed`);
    };

    const handle = (parts: (string | Buffer)[]) => {
      const tokens = imapTokens(parts);
      const tag = tokens[0]?.kind === 'atom' ? tokens[0].value : '*';
      const word = (i: number) => {
        const t = tokens[i];
        return t && 'value' in t ? t.value.toString() : '';
      };
      let command = word(1).toUpperCase();
      let args = tokens.slice(2);
      let byUid = false;
      if (command === 'UID') {
        byUid = true;
        command = word(2).toUpperCase();
        args = tokens.slice(3);
      }
      const needAuth = !['CAPABILITY', 'NOOP', 'LOGOUT', 'LOGIN', 'ID'].includes(command);
      if (needAuth && !signedIn) return send(`${tag} NO Sign in first`);
      if ((command === 'FETCH' || command === 'SEARCH') && !selected) return send(`${tag} BAD No mailbox selected`);
      switch (command) {
        case 'CAPABILITY':
          send('* CAPABILITY IMAP4rev1');
          return send(`${tag} OK CAPABILITY completed`);
        case 'ID':
          send('* ID NIL');
          return send(`${tag} OK ID completed`);
        case 'NOOP':
        case 'CHECK':
        case 'ENABLE':
          return send(`${tag} OK ${command} completed`);
        case 'LOGIN':
          if (word(2) !== user || word(3) !== password) return send(`${tag} NO [AUTHENTICATIONFAILED] Invalid credentials`);
          signedIn = true;
          return send(`${tag} OK [CAPABILITY IMAP4rev1] Signed in`);
        case 'NAMESPACE':
          send('* NAMESPACE (("" "/")) NIL NIL');
          return send(`${tag} OK NAMESPACE completed`);
        case 'LIST':
        case 'LSUB': {
          const pattern = word(3);
          if (!pattern) send(`* ${command} (\\Noselect) "/" ""`);
          else {
            if (pattern === '*' || pattern === '%' || pattern.toUpperCase() === 'INBOX') send(`* ${command} (\\HasNoChildren) "/" INBOX`);
            if (pattern === '*' || pattern === '%' || pattern === 'Sent') send(`* ${command} (\\HasNoChildren \\Sent) "/" Sent`);
          }
          return send(`${tag} OK ${command} completed`);
        }
        case 'SELECT':
        case 'EXAMINE': {
          const folder = find(word(2));
          if (!folder) return send(`${tag} NO [NONEXISTENT] Unknown mailbox`);
          selected = folder;
          const box = folders.get(folder)!;
          send('* FLAGS (\\Answered \\Flagged \\Deleted \\Seen \\Draft)');
          send('* OK [PERMANENTFLAGS ()] No permanent flags');
          send(`* ${box.messages.length} EXISTS`);
          send('* 0 RECENT');
          send(`* OK [UIDVALIDITY ${UID_VALIDITY}] UIDs valid`);
          send(`* OK [UIDNEXT ${box.uidNext}] Predicted next UID`);
          return send(`${tag} OK [${command === 'EXAMINE' ? 'READ-ONLY' : 'READ-WRITE'}] ${command} completed`);
        }
        case 'CLOSE':
        case 'UNSELECT':
          selected = null;
          return send(`${tag} OK ${command} completed`);
        case 'SEARCH':
          return search(tag, args, byUid);
        case 'FETCH':
          return fetch(tag, args, byUid);
        case 'APPEND': {
          const folder = find(word(2));
          const literal = args.find((t) => t.kind === 'literal');
          if (!folder || !literal) return send(`${tag} NO [TRYCREATE] Unknown mailbox`);
          const listStart = args.findIndex((t) => t.kind === '(');
          const listEnd = args.findIndex((t) => t.kind === ')');
          const flags = listStart >= 0 ? args.slice(listStart + 1, listEnd).map((t) => (t.kind === 'atom' ? t.value : '')) : [];
          add(folder, literal.value as Buffer, new Date(), flags);
          if (selected === folder) send(`* ${folders.get(folder)!.messages.length} EXISTS`);
          return send(`${tag} OK APPEND completed`);
        }
        case 'LOGOUT':
          send('* BYE Signing out');
          send(`${tag} OK LOGOUT completed`);
          return socket.end();
        default:
          return send(`${tag} BAD Unknown command`);
      }
    };

    // Commands are lines; a line ending in {n} (or {n+}) is followed by n bytes of literal data, then the rest of the command.
    let buffer = Buffer.alloc(0);
    let parts: (string | Buffer)[] = [];
    let literal: number | null = null;
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        if (literal !== null) {
          if (buffer.length < literal) return;
          parts.push(buffer.subarray(0, literal));
          buffer = buffer.subarray(literal);
          literal = null;
          continue;
        }
        const nl = buffer.indexOf('\r\n');
        if (nl < 0) return;
        const line = buffer.subarray(0, nl).toString('utf8');
        buffer = buffer.subarray(nl + 2);
        const size = /\{(\d+)(\+?)\}$/.exec(line);
        if (size) {
          parts.push(line.slice(0, size.index));
          literal = Number(size[1]);
          if (!size[2]) send('+ Ready for literal data');
          continue;
        }
        parts.push(line);
        const command = parts;
        parts = [];
        handle(command);
      }
    });
    send('* OK e2e IMAP server ready');
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    port: (server.address() as AddressInfo).port,
    deliver: (folder, raw, date = new Date()) => add(folder, Buffer.from(raw.replace(/\r?\n/g, '\r\n'), 'utf8'), date, []),
    messages: (folder) => folders.get(folder)!.messages.map((m) => m.raw.toString('utf8')),
    close: () =>
      new Promise<void>((resolve) => {
        for (const s of sockets) s.destroy();
        server.close(() => resolve());
      }),
  };
}
