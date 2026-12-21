import { completeCustomerOtp } from './customerOtpFixture.js';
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

const { addTestAccount, authRequest, createAdminTestSession, FIXTURE_PASSWORD, readCookie } = await import('./authTestFixture.js');

interface TestServer {
  base: string;
  close: () => Promise<void>;
}

async function startTestServer(): Promise<TestServer> {
  const app = await createApp({ attachFrontend: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  process.env.FAZCH_AUTH_ORIGIN = base;
  return {
    base,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

test('legacy admin access is closed and all admin routes require email, password and an additional factor', async () => {
  const server = await startTestServer();
  try {
    const anonymous = await fetch(server.base + '/admin?tab=orders', { redirect: 'manual' });
    assert.equal(anonymous.status, 302);
    assert.equal(anonymous.headers.get('location'), '/masuk');
    assert.equal((await authRequest(server.base, '/api/admin/login', { password: FIXTURE_PASSWORD })).status, 410);
    assert.equal((await authRequest(server.base, '/api/admin/bootstrap', { password: FIXTURE_PASSWORD })).status, 410);
    const overview = (headers = {}) => fetch(server.base + '/api/admin/overview', { headers });
    assert.equal((await overview()).status, 403);
    assert.equal((await overview({ Authorization: 'Bearer not-a-real-token' })).status, 403);
    const user = addTestAccount('user');
    const userLogin = await authRequest(server.base, '/api/auth/login', { email: user.email, password: FIXTURE_PASSWORD });
    const customer = readCookie(await completeCustomerOtp(userLogin, dataDir, user.email, body => authRequest(server.base, '/api/auth/customer-otp/verify', body)));
    assert.equal((await overview({ Cookie: customer })).status, 403);
    assert.equal((await fetch(server.base + '/admin', { headers: { Cookie: customer } })).status, 403);
    const admin = addTestAccount('admin');
    const invalid = await authRequest(server.base, '/api/auth/login', { email: admin.email, password: 'wrong-password' });
    assert.equal(invalid.status, 401);
    const pending = await authRequest(server.base, '/api/auth/login', { email: admin.email, password: FIXTURE_PASSWORD, remember: true });
    assert.equal((await pending.json()).status, 'factor');
    assert.doesNotMatch(pending.headers.get('set-cookie') || '', /Max-Age/);
    assert.equal((await overview({ Cookie: readCookie(pending) })).status, 403);
    const session = await createAdminTestSession(server.base);
    assert.equal((await overview({ Cookie: session })).status, 200);
  } finally {
    await server.close();
  }
});
test('POST /api/admin/upload validates MIME, magic bytes and size, then stores inside FAZCH_DATA_DIR', async () => {
  const server = await startTestServer();
  try {
    const cookie = await createAdminTestSession(server.base);
    const upload = (body: unknown) =>
      fetch(`${server.base}/api/admin/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: server.base },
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
    await server.close();
  }
});
