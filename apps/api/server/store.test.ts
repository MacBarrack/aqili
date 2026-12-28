import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

test('provisions a bootstrap administrator into an existing store with a usable password', async () => {
  const storageDir = mkdtempSync(path.join(tmpdir(), 'aqili-bootstrap-admin-'));
  const originalEnvironment = new Map(
    ['AQILI_STORAGE_DIR', 'BOOTSTRAP_ADMIN_EMAIL', 'BOOTSTRAP_ADMIN_PASSWORD', 'BOOTSTRAP_ADMIN_NAME', 'NODE_ENV'].map(
      (key) => [key, process.env[key]]
    )
  );

  try {
    process.env.AQILI_STORAGE_DIR = storageDir;
    process.env.NODE_ENV = 'production';
    delete process.env.BOOTSTRAP_ADMIN_EMAIL;
    delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
    delete process.env.BOOTSTRAP_ADMIN_NAME;

    const store = await import('./store.ts');
    writeFileSync(path.join(storageDir, 'aqili-store.json'), JSON.stringify(store.createSeedDatabase()));

    const email = 'owner@example.test';
    const password = 'deployment-test-password';
    process.env.BOOTSTRAP_ADMIN_EMAIL = email;
    process.env.BOOTSTRAP_ADMIN_PASSWORD = password;
    process.env.BOOTSTRAP_ADMIN_NAME = 'AQILI Owner';

    const db = store.getDb();
    const admin = db.users.find((user) => user.email === email);
    assert.ok(admin);
    assert.ok(admin.roles.includes('super_admin'));
    assert.equal(admin.name, 'AQILI Owner');
    assert.equal(store.verifyPassword(password, admin.passwordHash), true);
    assert.equal(db.users.filter((user) => user.roles.includes('super_admin')).length, 1);
  } finally {
    for (const [key, value] of originalEnvironment) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    rmSync(storageDir, { recursive: true, force: true });
  }
});
