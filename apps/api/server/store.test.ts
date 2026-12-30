import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { hashPassword, isScryptHash, makeInitials, newUuid, verifyPassword } from './crypto-utils.ts';
import { ensureUuid } from './pg-store.ts';

test('crypto-utils hashes, verifies, generates UUIDs and initials', () => {
  const hash = hashPassword('StrongPass2026!');
  assert.equal(isScryptHash(hash), true);
  assert.equal(verifyPassword('StrongPass2026!', hash), true);
  assert.equal(verifyPassword('WrongPass2026!', hash), false);
  assert.equal(makeInitials('Wanjiku Kamau'), 'WK');
  assert.equal(makeInitials('AQILI'), 'AQ');
  assert.match(newUuid(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test('ensureUuid preserves valid UUIDs and deterministically converts legacy IDs', () => {
  const raw = '550e8400-e29b-41d4-a716-446655440000';
  assert.equal(ensureUuid(raw), raw);
  const convertedA = ensureUuid('pub_crimson');
  const convertedB = ensureUuid('pub_crimson');
  assert.equal(convertedA, convertedB);
  assert.match(convertedA, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test('provisions a bootstrap administrator into an existing store with a usable password', async () => {
  const storageDir = mkdtempSync(path.join(tmpdir(), 'aqili-bootstrap-admin-'));
  const originalEnvironment = new Map(
    [
      'AQILI_STORAGE_DIR',
      'AQILI_STORE_DRIVER',
      'BOOTSTRAP_ADMIN_EMAIL',
      'BOOTSTRAP_ADMIN_PASSWORD',
      'BOOTSTRAP_ADMIN_NAME',
      'REDIS_URL',
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
      'DATABASE_URL',
      'SESSION_SECRET',
      'NODE_ENV',
    ].map((key) => [key, process.env[key]])
  );

  try {
    process.env.AQILI_STORAGE_DIR = storageDir;
    process.env.AQILI_STORE_DRIVER = 'json';
    process.env.NODE_ENV = 'production';
    process.env.SESSION_SECRET = 'a'.repeat(64);
    delete process.env.BOOTSTRAP_ADMIN_EMAIL;
    delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
    delete process.env.BOOTSTRAP_ADMIN_NAME;
    process.env.REDIS_URL = '';
    process.env.UPSTASH_REDIS_REST_URL = '';
    process.env.UPSTASH_REDIS_REST_TOKEN = '';
    process.env.DATABASE_URL = '';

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

    // End-to-end API smoke test against exported Express app
    process.env.SESSION_SECRET = 'a'.repeat(64);
    const { app } = await import('../server.ts');
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}/api/v1`;

    try {
      const healthRes = await fetch(`${base}/health`);
      assert.equal(healthRes.status, 200);
      const health = (await healthRes.json()) as { ok: boolean; storeMode: string };
      assert.equal(health.ok, true);
      assert.equal(health.storeMode, 'json');

      const bootRes = await fetch(`${base}/bootstrap`);
      assert.equal(bootRes.status, 200);
      const boot = (await bootRes.json()) as { publications: unknown[]; authors: unknown[]; packages: unknown[] };
      assert.ok(Array.isArray(boot.publications));
      assert.ok(boot.publications.length > 0);
      assert.ok(boot.authors.length > 0);
      assert.ok(boot.packages.length >= 2);

      const awardsRes = await fetch(`${base}/awards`);
      assert.equal(awardsRes.status, 200);
      const awards = (await awardsRes.json()) as { awards: unknown[] };
      assert.ok(Array.isArray(awards.awards));

      // Unauthorized access to admin route must return 401
      const unauthAdmin = await fetch(`${base}/admin/overview`);
      assert.equal(unauthAdmin.status, 401);

      // Admin login works with provisioned credentials
      const loginRes = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      assert.equal(loginRes.status, 200);
      const loginData = (await loginRes.json()) as { token: string; user: { roles: string[] } };
      assert.ok(loginData.token);
      assert.ok(loginData.user.roles.includes('super_admin'));

      // Admin overview & system status work with valid token
      const overviewRes = await fetch(`${base}/admin/overview`, {
        headers: { Authorization: `Bearer ${loginData.token}` },
      });
      assert.equal(overviewRes.status, 200);

      const sysRes = await fetch(`${base}/admin/system`, {
        headers: { Authorization: `Bearer ${loginData.token}` },
      });
      assert.equal(sysRes.status, 200);
      const sysData = (await sysRes.json()) as { migrations: Array<{ file: string }> };
      assert.ok(sysData.migrations.some((m) => m.file.includes('0011_harden_monetization_rls.sql')));

      // Reader registration & writer RBAC check
      const regRes = await fetch(`${base}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Smoke Reader',
          email: 'reader-smoke@example.test',
          password: 'ReaderSmokePassword1!',
          activateWriter: false,
        }),
      });
      assert.equal(regRes.status, 201);
      const regData = (await regRes.json()) as { token: string; user: { id: string; roles: string[] } };
      assert.match(regData.user.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

      // Reader must receive 403 on admin routes
      const forbiddenRes = await fetch(`${base}/admin/overview`, {
        headers: { Authorization: `Bearer ${regData.token}` },
      });
      assert.equal(forbiddenRes.status, 403);
    } finally {
      server.closeAllConnections?.();
      server.close();
    }
  } finally {
    for (const [key, value] of originalEnvironment) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    rmSync(storageDir, { recursive: true, force: true });
  }
});
