import { randomBytes } from 'node:crypto';
import type { OperatorInfo } from '@titoforce/shared';
import type { Db } from '../db/database.ts';
import { hashToken } from '../platform/challenges.ts';
import { hashPassword, verifyPassword } from '../platform/users.ts';
import { AppError, badRequest, conflict, newId, notFound, nowIso } from '../util.ts';

/** Operator sessions end this long after signing in, however active they are. */
export const OPERATOR_SESSION_TTL_MS = 12 * 3600 * 1000;
export const OPERATOR_PASSWORD_MIN = 12;
// Domain labels exclude dots, so the pattern can't backtrack polynomially.
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

interface OperatorRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: string;
  last_login_at: string | null;
}

const toOperator = (r: OperatorRow): OperatorInfo => ({ id: r.id, email: r.email, name: r.name, createdAt: r.created_at, lastLoginAt: r.last_login_at });

const normalizeEmail = (email: string) => email.trim().toLowerCase();

function checkPassword(password: string): void {
  if (password.length < OPERATOR_PASSWORD_MIN) throw badRequest(`Operator passwords must be at least ${OPERATOR_PASSWORD_MIN} characters`);
  if (password.length > 200) throw badRequest('Operator passwords can be at most 200 characters');
}

/**
 * Operators run the server: they create, suspend, resume and delete organizations in the operator console (/operator).
 * They are not users of any organization; their accounts are in the control plane and are managed with
 * `npm run orgs -- operators`.
 */
export class OperatorStore {
  private db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async list(): Promise<OperatorInfo[]> {
    const rows = await this.db.all<OperatorRow>('SELECT * FROM platform_operators ORDER BY email');
    return rows.map(toOperator);
  }

  async add(input: { email: string; name: string; password: string }): Promise<OperatorInfo> {
    const email = normalizeEmail(input.email);
    if (email.length > 254 || !EMAIL_RE.test(email)) throw badRequest('A valid email is required');
    const name = input.name.trim();
    if (!name || name.length > 80) throw badRequest('Name is required (max 80 characters)');
    checkPassword(input.password);
    if (await this.db.get('SELECT id FROM platform_operators WHERE email = ?', [email])) throw conflict(`An operator with email ${email} already exists`);
    const id = newId('opr');
    try {
      await this.db.run('INSERT INTO platform_operators (id, email, name, password_hash, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, NULL)', [
        id,
        email,
        name,
        await hashPassword(input.password),
        nowIso(),
      ]);
    } catch {
      throw conflict(`An operator with email ${email} already exists`);
    }
    return (await this.byId(id))!;
  }

  /** Removes an operator and signs them out. */
  async remove(email: string): Promise<OperatorInfo> {
    const row = await this.row(email);
    await this.db.run('DELETE FROM platform_operator_sessions WHERE operator_id = ?', [row.id]);
    await this.db.run('DELETE FROM platform_operators WHERE id = ?', [row.id]);
    return toOperator(row);
  }

  /** Sets a new password and signs the operator out everywhere. */
  async setPassword(email: string, password: string): Promise<OperatorInfo> {
    const row = await this.row(email);
    checkPassword(password);
    const hash = await hashPassword(password);
    await this.db.transaction(async (tx) => {
      await tx.run('UPDATE platform_operators SET password_hash = ? WHERE id = ?', [hash, row.id]);
      await tx.run('DELETE FROM platform_operator_sessions WHERE operator_id = ?', [row.id]);
    });
    return toOperator(row);
  }

  /** Checks the password and starts a session. Returns the session token. */
  async login(email: string, password: string): Promise<{ token: string; operator: OperatorInfo; expiresAt: string }> {
    const row = await this.db.get<OperatorRow>('SELECT * FROM platform_operators WHERE email = ?', [normalizeEmail(email)]);
    // Unknown emails take as long to reject as wrong passwords.
    const ok = await verifyPassword(password, row?.password_hash ?? 'scrypt$AAAA$AAAA');
    if (!row || !ok) throw new AppError(401, 'invalid_credentials', 'Invalid email or password');
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OPERATOR_SESSION_TTL_MS).toISOString();
    await this.db.transaction(async (tx) => {
      const { changes } = await tx.run('UPDATE platform_operators SET last_login_at = ? WHERE id = ? AND password_hash = ?', [now.toISOString(), row.id, row.password_hash]);
      if (!changes) throw new AppError(401, 'invalid_credentials', 'Invalid email or password');
      await tx.run('DELETE FROM platform_operator_sessions WHERE expires_at < ?', [now.toISOString()]);
      await tx.run('INSERT INTO platform_operator_sessions (id, operator_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [
        hashToken(token),
        row.id,
        now.toISOString(),
        expiresAt,
      ]);
    });
    return { token, operator: toOperator({ ...row, last_login_at: now.toISOString() }), expiresAt };
  }

  /** The operator a session token belongs to, or null if the session ended. */
  async resolveSession(token: string): Promise<OperatorInfo | null> {
    if (!token) return null;
    const row = await this.db.get<OperatorRow>(
      `SELECT o.* FROM platform_operator_sessions s JOIN platform_operators o ON o.id = s.operator_id WHERE s.id = ? AND s.expires_at > ?`,
      [hashToken(token), nowIso()],
    );
    return row ? toOperator(row) : null;
  }

  async logout(token: string): Promise<void> {
    await this.db.run('DELETE FROM platform_operator_sessions WHERE id = ?', [hashToken(token)]);
  }

  private async byId(id: string): Promise<OperatorInfo | null> {
    const row = await this.db.get<OperatorRow>('SELECT * FROM platform_operators WHERE id = ?', [id]);
    return row ? toOperator(row) : null;
  }

  private async row(email: string): Promise<OperatorRow> {
    const row = await this.db.get<OperatorRow>('SELECT * FROM platform_operators WHERE email = ?', [normalizeEmail(email)]);
    if (!row) throw notFound(`There is no operator with email ${normalizeEmail(email)}`);
    return row;
  }
}
