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

      // Existing reader+writer sharing BOOTSTRAP_ADMIN_EMAIL gets promoted even with another super_admin present
      const sharedEmail = 'shared-founder@example.test';
      const sharedAuthorId = newUuid();
      db.authors.push({
        id: sharedAuthorId,
        userId: 'shared-founder-user',
        slug: 'shared-founder',
        name: 'Shared Founder',
        headline: 'Founder & Author',
        bio: 'Publishes and administers AQILI.',
        location: 'Nairobi, Kenya',
        initials: 'SF',
        avatarBg: '#B85134',
        ratingAvg: 4.9,
        ratingCount: 1,
        followersCount: 10,
        publicationsCount: 0,
        verified: true,
      });
      db.users.push({
        id: 'shared-founder-user',
        email: sharedEmail,
        name: 'Shared Founder',
        initials: 'SF',
        roles: ['reader', 'writer'],
        status: 'active',
        preferredCurrency: 'USD',
        preferredLanguage: 'English',
        authorId: sharedAuthorId,
        passwordHash: store.hashPassword('ReaderPassword123!'),
        createdAt: new Date().toISOString(),
      });
      process.env.BOOTSTRAP_ADMIN_EMAIL = sharedEmail;
      process.env.BOOTSTRAP_ADMIN_PASSWORD = 'SharedBootstrapPassword!';

      const wrongPassRes = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: sharedEmail, password: 'WrongPassword!' }),
      });
      assert.equal(wrongPassRes.status, 401);

      const sharedLoginRes = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: sharedEmail, password: 'SharedBootstrapPassword!' }),
      });
      assert.equal(sharedLoginRes.status, 200);
      const sharedLoginData = (await sharedLoginRes.json()) as {
        token: string;
        user: { name: string; roles: string[]; authorId?: string };
      };
      assert.equal(sharedLoginData.user.name, 'Shared Founder');
      assert.equal(sharedLoginData.user.authorId, sharedAuthorId);
      assert.ok(sharedLoginData.user.roles.includes('super_admin'));
      assert.ok(sharedLoginData.user.roles.includes('admin'));
      assert.ok(sharedLoginData.user.roles.includes('reader'));
      assert.ok(sharedLoginData.user.roles.includes('writer'));

      const sharedAdminRes = await fetch(`${base}/admin/overview`, {
        headers: { Authorization: `Bearer ${sharedLoginData.token}` },
      });
      assert.equal(sharedAdminRes.status, 200);

      // Unauthenticated advertising submission must return 401
      const unauthAdRes = await fetch(`${base}/ads/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headline: 'Test', targetUrl: 'https://example.com' }),
      });
      assert.equal(unauthAdRes.status, 401);

      // Partner verification application masks IDs to last 4 digits and requires admin approval
      const partnerApplyRes = await fetch(`${base}/partners/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${regData.token}`,
        },
        body: JSON.stringify({
          organizationName: 'Test Literary Partners',
          partnershipType: 'publisher',
          websiteUrl: 'https://partners.example.test',
          country: 'Kenya',
          regionsServed: 'East Africa',
          audienceSize: '25,000 readers',
          proposalSummary: 'Distributing verified human-authored titles across East Africa.',
          registrationId: 'PVT-2026-998877',
          taxId: 'A009876543Z',
          authenticityDeclaration: true,
          termsDeclaration: true,
        }),
      });
      assert.equal(partnerApplyRes.status, 201);
      const partnerApplyData = (await partnerApplyRes.json()) as {
        application: { id: string; status: string; registrationIdLast4?: string; taxIdLast4?: string };
      };
      assert.equal(partnerApplyData.application.status, 'pending_review');
      assert.equal(partnerApplyData.application.registrationIdLast4, '8877');
      assert.equal(partnerApplyData.application.taxIdLast4, '543Z');

      const readerApproveRes = await fetch(`${base}/admin/partners/${partnerApplyData.application.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${regData.token}`,
        },
        body: JSON.stringify({ status: 'approved' }),
      });
      assert.equal(readerApproveRes.status, 403);

      const adminApproveRes = await fetch(`${base}/admin/partners/${partnerApplyData.application.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sharedLoginData.token}`,
        },
        body: JSON.stringify({ status: 'approved', reviewNote: 'Verified organization.' }),
      });
      assert.equal(adminApproveRes.status, 200);
      const approvedData = (await adminApproveRes.json()) as { application: { status: string } };
      assert.equal(approvedData.application.status, 'approved');

      // Profile billing preference accepts airtel_money & buy_goods and masks long numbers
      const prefRes = await fetch(`${base}/auth/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sharedLoginData.token}`,
        },
        body: JSON.stringify({
          billingContact: {
            payoutPreference: 'buy_goods',
            payoutProvider: 'Savannah Books Till',
            payoutMask: '5512349988',
          },
        }),
      });
      assert.equal(prefRes.status, 200);
      const prefData = (await prefRes.json()) as {
        user: { billingContact?: { payoutPreference?: string; payoutProvider?: string; payoutMask?: string } };
      };
      assert.equal(prefData.user.billingContact?.payoutPreference, 'buy_goods');
      assert.equal(prefData.user.billingContact?.payoutProvider, 'Savannah Books Till');
      assert.ok(prefData.user.billingContact?.payoutMask?.endsWith('9988'));
      assert.ok(!prefData.user.billingContact?.payoutMask?.includes('5512349988'));

      // Writer audio upload rejects invalid extensions with 400
      const badAudioRes = await fetch(`${base}/writer/uploads/audio`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sharedLoginData.token}`,
          'Content-Type': 'application/octet-stream',
          'X-File-Name': 'malware.exe',
        },
        body: Buffer.from('not audio'),
      });
      assert.equal(badAudioRes.status, 400);

      // Writer audio upload accepts mp3 and returns /uploads/audio/... URL
      const okAudioRes = await fetch(`${base}/writer/uploads/audio`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sharedLoginData.token}`,
          'Content-Type': 'audio/mpeg',
          'X-File-Name': 'chapter-1.mp3',
        },
        body: Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00mockmp3bytes'),
      });
      assert.equal(okAudioRes.status, 201);
      const okAudioData = (await okAudioRes.json()) as { audioUrl: string; format: string };
      assert.match(okAudioData.audioUrl, /^\/uploads\/audio\/[0-9a-f-]+\.mp3$/i);
      assert.equal(okAudioData.format, 'MP3');

      // Writer manuscript upload extracts plain text from .txt file
      const okDocRes = await fetch(`${base}/writer/uploads/manuscript`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sharedLoginData.token}`,
          'Content-Type': 'text/plain',
          'X-File-Name': 'chapter-1.txt',
        },
        body: Buffer.from('Morning light spilled across Nairobi.'),
      });
      assert.equal(okDocRes.status, 201);
      const okDocData = (await okDocRes.json()) as { extractedText: string; fileUrl: string };
      assert.match(okDocData.fileUrl, /^\/uploads\/manuscripts\/[0-9a-f-]+\.txt$/i);
      assert.equal(okDocData.extractedText, 'Morning light spilled across Nairobi.');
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
