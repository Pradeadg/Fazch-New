import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { useTempDataDir } from './testDataDir.js';

// Isolate the store before any module that resolves the data dir is loaded (R22.9).
const dataDir = useTempDataDir();

const { UPLOADS_DIR } = await import('./store.js');
const { createApp } = await import('../../server.js');

const ADMIN_PASSWORD = 'test-admin-password';

interface TestServer {
  base: string;
  close: () => Promise<void>;
}

async function startTestServer(): Promise<TestServer> {
  const app = await createApp({ attachFrontend: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    base: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

async function loginAdmin(base: string, ip: string, password = ADMIN_PASSWORD): Promise<Response> {
  return fetch(`${base}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify({ password }),
  });
}

test('admin login rejects wrong passwords and honours ADMIN_PASSWORD', async () => {
  const server = await startTestServer();
  const previous = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  try {
    const bad = await loginAdmin(server.base, '10.8.0.1', 'wrong-password');
    assert.equal(bad.status, 401);
    assert.equal((await bad.json() as { code: string }).code, 'INVALID_CREDENTIALS');

    const malformed = await fetch(`${server.base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.8.0.1' },
      body: JSON.stringify({}),
    });
    assert.equal(malformed.status, 400);

    const ok = await loginAdmin(server.base, '10.8.0.1');
    assert.equal(ok.status, 200);
    const { token } = (await ok.json()) as { token: string };
    assert.ok(token.length > 20);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous;
    await server.close();
  }
});

test('admin login is rate limited to 10 attempts per minute per IP', async () => {
  const server = await startTestServer();
  const previous = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  try {
    let lastStatus = 0;
    for (let i = 0; i < 11; i += 1) {
      const res = await loginAdmin(server.base, '10.8.0.2', 'wrong-password');
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
    // A different IP is unaffected
    const other = await loginAdmin(server.base, '10.8.0.3');
    assert.equal(other.status, 200);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous;
    await server.close();
  }
});

test('admin endpoints require an admin session (RBAC)', async () => {
  const server = await startTestServer();
  try {
    const anonymous = await fetch(`${server.base}/api/admin/overview`);
    assert.equal(anonymous.status, 403);

    const forged = await fetch(`${server.base}/api/admin/overview`, {
      headers: { Authorization: 'Bearer not-a-real-token' },
    });
    assert.equal(forged.status, 403);

    // A regular customer token is still forbidden
    const email = `rbac-${Date.now()}@fazch.test`;
    const reg = await fetch(`${server.base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.8.0.4' },
      body: JSON.stringify({
        fullName: 'Pembeli Uji',
        email,
        phone: '081234567899',
        password: 'Password123!',
      }),
    });
    assert.equal(reg.status, 201);
    const { token: userToken } = (await reg.json()) as { token: string };
    const asUser = await fetch(`${server.base}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(asUser.status, 403);

    const uploadAsUser = await fetch(`${server.base}/api/admin/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ filename: 'x.png', mimeType: 'image/png', dataBase64: VALID_PNG.toString('base64') }),
    });
    assert.equal(uploadAsUser.status, 403);
  } finally {
    await server.close();
  }
});

test('POST /api/admin/upload validates MIME, magic bytes and size, then stores inside FAZCH_DATA_DIR', async () => {
  const server = await startTestServer();
  const previous = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  try {
    const login = await loginAdmin(server.base, '10.8.0.5');
    const { token } = (await login.json()) as { token: string };
    const upload = (body: unknown) =>
      fetch(`${server.base}/api/admin/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });

    // Unsupported MIME type fails schema validation
    const badMime = await upload({ filename: 'x.exe', mimeType: 'application/octet-stream', dataBase64: VALID_PNG.toString('base64') });
    assert.equal(badMime.status, 400);

    // Spoofed bytes: claims PNG but is text
    const spoofed = await upload({ filename: 'evil.png', mimeType: 'image/png', dataBase64: Buffer.from('not-a-png').toString('base64') });
    assert.equal(spoofed.status, 400);
    assert.equal((await spoofed.json() as { code: string }).code, 'INVALID_MEDIA_BYTES');

    // Over 5 MB image
    const big = Buffer.concat([VALID_PNG, Buffer.alloc(5 * 1024 * 1024 + 10)]);
    const tooLarge = await upload({ filename: 'big.png', mimeType: 'image/png', dataBase64: big.toString('base64') });
    assert.equal(tooLarge.status, 400);
    assert.equal((await tooLarge.json() as { code: string }).code, 'FILE_TOO_LARGE');

    // Empty payload
    const empty = await upload({ filename: 'empty.png', mimeType: 'image/png', dataBase64: Buffer.alloc(2).toString('base64') });
    assert.equal(empty.status, 400);

    // Valid PNG is stored under the isolated data dir, never the workspace
    const ok = await upload({ filename: 'ok.png', mimeType: 'image/png', dataBase64: VALID_PNG.toString('base64') });
    assert.equal(ok.status, 201);
    const created = (await ok.json()) as { url: string; size: number; mediaType: string };
    assert.equal(created.mediaType, 'image');
    const storedPath = path.resolve(UPLOADS_DIR, path.basename(created.url));
    assert.ok(storedPath.startsWith(path.resolve(dataDir)), 'file written inside FAZCH_DATA_DIR');
    assert.ok(fs.existsSync(storedPath));
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous;
    await server.close();
  }
});
