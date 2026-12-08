import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../server.js';
import { db } from './store.js';

let tempDataDir = '';
let prevDataDir: string | undefined;
let prevAdminPass: string | undefined;

function copySeedStoreToTemp(): void {
  const bundledStore = path.resolve(process.cwd(), 'data', 'fazch-store.json');
  if (fs.existsSync(bundledStore)) {
    fs.copyFileSync(bundledStore, path.join(tempDataDir, 'fazch-store.json'));
  }
}

async function startTestServer() {
  const app = await createApp({ attachFrontend: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

before(() => {
  prevDataDir = process.env.FAZCH_DATA_DIR;
  prevAdminPass = process.env.ADMIN_PASSWORD;
  tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fazch-admin-test-'));
  copySeedStoreToTemp();
  process.env.FAZCH_DATA_DIR = tempDataDir;
  process.env.ADMIN_PASSWORD = 'AdminPassword123!';
  db.reload();
});

beforeEach(() => {
  copySeedStoreToTemp();
  db.reload();
});

after(() => {
  if (prevDataDir !== undefined) process.env.FAZCH_DATA_DIR = prevDataDir;
  else delete process.env.FAZCH_DATA_DIR;
  if (prevAdminPass !== undefined) process.env.ADMIN_PASSWORD = prevAdminPass;
  else delete process.env.ADMIN_PASSWORD;
  db.reload();
  if (tempDataDir && fs.existsSync(tempDataDir)) {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
});

test('requireAdmin returns 401 when unauthenticated and 403 for non-admin user tokens', async () => {
  const srv = await startTestServer();
  try {
    const noAuthOverview = await fetch(`${srv.baseUrl}/api/admin/overview`);
    assert.equal(noAuthOverview.status, 401);

    const noAuthUpload = await fetch(`${srv.baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(noAuthUpload.status, 401);

    const badTokenRes = await fetch(`${srv.baseUrl}/api/admin/overview`, {
      headers: { Authorization: 'Bearer not-a-valid-token' },
    });
    assert.equal(badTokenRes.status, 401);

    const regRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Regular Buyer',
        email: 'buyer@fazch.test',
        phone: '081234567895',
        password: 'Password123!',
      }),
    });
    assert.equal(regRes.status, 201);
    const { token: userToken } = (await regRes.json()) as { token: string };

    const userOverviewRes = await fetch(`${srv.baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(userOverviewRes.status, 403);
  } finally {
    await srv.close();
  }
});

test('POST /api/admin/login validates credentials and enforces rate limiting', async () => {
  const srv = await startTestServer();
  try {
    const okRes = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'AdminPassword123!' }),
    });
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as { token: string };
    assert.ok(okBody.token);

    const overviewRes = await fetch(`${srv.baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${okBody.token}` },
    });
    assert.equal(overviewRes.status, 200);

    // Exhaust remaining 9 of 10 allowed attempts in 60s window
    for (let i = 0; i < 9; i++) {
      const badRes = await fetch(`${srv.baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'wrong-password' }),
      });
      assert.equal(badRes.status, 401);
    }

    const rateLimitedRes = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong-password' }),
    });
    assert.equal(rateLimitedRes.status, 429);
    const rateLimitedBody = (await rateLimitedRes.json()) as { code: string };
    assert.equal(rateLimitedBody.code, 'RATE_LIMITED');
  } finally {
    await srv.close();
  }
});

test('POST /api/admin/upload validates MIME type, magic bytes, and size limits in isolated FAZCH_DATA_DIR', async () => {
  const srv = await startTestServer();
  try {
    const loginRes = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'AdminPassword123!' }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };

    // 1. Disallowed MIME type
    const badMimeRes = await fetch(`${srv.baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: 'vector.svg',
        mimeType: 'image/svg+xml',
        dataBase64: Buffer.from('<svg></svg>').toString('base64'),
      }),
    });
    assert.equal(badMimeRes.status, 400);

    // 2. Spoofed magic bytes (claims image/png, actually text)
    const spoofedPngRes = await fetch(`${srv.baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: 'fake.png',
        mimeType: 'image/png',
        dataBase64: Buffer.from('not-actually-a-png').toString('base64'),
      }),
    });
    assert.equal(spoofedPngRes.status, 400);
    const spoofedJson = (await spoofedPngRes.json()) as { code: string };
    assert.equal(spoofedJson.code, 'INVALID_MEDIA_BYTES');

    // 3. Spoofed video/mp4 magic bytes
    const spoofedMp4Res = await fetch(`${srv.baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: 'fake.mp4',
        mimeType: 'video/mp4',
        dataBase64: Buffer.from('000000000000000000000000').toString('base64'),
      }),
    });
    assert.equal(spoofedMp4Res.status, 400);
    assert.equal(((await spoofedMp4Res.json()) as { code: string }).code, 'INVALID_MEDIA_BYTES');

    // 4. Oversized image (> 5 MB)
    const hugePng = Buffer.alloc(5 * 1024 * 1024 + 64, 0);
    hugePng[0] = 0x89;
    hugePng[1] = 0x50;
    hugePng[2] = 0x4e;
    hugePng[3] = 0x47;
    const hugeImgRes = await fetch(`${srv.baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: 'huge.png',
        mimeType: 'image/png',
        dataBase64: hugePng.toString('base64'),
      }),
    });
    assert.equal(hugeImgRes.status, 400);
    assert.equal(((await hugeImgRes.json()) as { code: string }).code, 'FILE_TOO_LARGE');

    // 5. Oversized video (> 15 MB)
    const hugeMp4 = Buffer.alloc(15 * 1024 * 1024 + 64, 0);
    hugeMp4.write('ftyp', 4, 'ascii');
    const hugeVideoRes = await fetch(`${srv.baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: 'huge.mp4',
        mimeType: 'video/mp4',
        dataBase64: hugeMp4.toString('base64'),
      }),
    });
    assert.equal(hugeVideoRes.status, 400);
    assert.equal(((await hugeVideoRes.json()) as { code: string }).code, 'FILE_TOO_LARGE');

    // 6. Valid PNG upload lands inside tempDataDir/uploads
    const validPng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const okUploadRes = await fetch(`${srv.baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: 'valid.png',
        mimeType: 'image/png',
        dataBase64: `data:image/png;base64,${validPng.toString('base64')}`,
      }),
    });
    assert.equal(okUploadRes.status, 201);
    const okUpload = (await okUploadRes.json()) as { url: string; mediaType: string };
    assert.ok(okUpload.url.startsWith('/uploads/fazch-'));
    assert.equal(okUpload.mediaType, 'image');
    const savedFile = path.join(tempDataDir, 'uploads', path.basename(okUpload.url));
    assert.equal(fs.existsSync(savedFile), true);
  } finally {
    await srv.close();
  }
});
