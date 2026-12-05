import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db/database.ts';
import { insertTenant } from '../src/tenancy/control.ts';
import { Platform } from '../src/tenancy/platform.ts';

const exec = promisify(execFile);

it('manages operators without recovering in-progress organizations', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tf-operator-cli-'));
  const databaseUrl = `sqlite:${join(dir, 'tito.db')}`;
  const run = (...args: string[]) =>
    exec(process.execPath, [join(import.meta.dirname, '../src/cli/orgs.ts'), 'operators', ...args], {
      env: { ...process.env, TITO_DATABASE_URL: databaseUrl, TITO_AI_PROVIDER: 'offline' },
    });

  try {
    await run('add', 'operator@example.test', '--password', 'first-password');
    const db = openDatabase(databaseUrl);
    try {
      const now = '2026-01-01T00:00:00.000Z';
      for (const status of ['provisioning', 'refreshing'] as const) {
        await insertTenant(db, {
          id: status, slug: status, name: status, kind: 'sandbox', sandboxType: 'full', parentId: 'default',
          status, generation: 1, error: null, createdBy: null, createdAt: now, updatedAt: now, refreshedAt: null,
        });
      }
      const before = await db.all('SELECT * FROM platform_tenants ORDER BY id');
      expect((await run('list')).stdout).toContain('operator@example.test');
      await run('add', 'second@example.test', '--password', 'second-password');
      await run('password', 'operator@example.test', '--password', 'changed-password');
      await run('remove', 'second@example.test');
      expect(await db.all('SELECT * FROM platform_tenants ORDER BY id')).toEqual(before);
      expect((await run('list')).stdout).not.toContain('second@example.test');
    } finally {
      await db.close();
    }

    const platform = await Platform.open(loadConfig({ TITO_DATABASE_URL: databaseUrl, TITO_AI_PROVIDER: 'offline' }));
    try {
      const tenants = await platform.listTenants();
      expect(tenants.find((tenant) => tenant.id === 'provisioning')).toMatchObject({ status: 'failed' });
      expect(tenants.find((tenant) => tenant.id === 'refreshing')).toMatchObject({ status: 'active' });
    } finally {
      await platform.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
