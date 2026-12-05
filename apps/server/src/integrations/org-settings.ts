import type { Db } from '../db/database.ts';

/** Organization-wide integration settings, kept in the settings table. */
const EMAIL_TRACKING = 'email_tracking';

/** Whether emails may be sent with open and click tracking (off until an administrator turns it on). */
export async function emailTrackingEnabled(db: Db): Promise<boolean> {
  return (await db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [EMAIL_TRACKING]))?.value === '1';
}

export async function setEmailTracking(db: Db, on: boolean): Promise<void> {
  await db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [EMAIL_TRACKING, on ? '1' : '0']);
}
