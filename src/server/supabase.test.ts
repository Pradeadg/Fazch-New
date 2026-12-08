import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { getSupabaseConfig } from './supabase.js';
import { db, hydrateDatabaseState } from './store.js';
import { createApp } from '../../server.js';
import handler from './vercelHandler.js';

let tempDataDir = '';
let prevDataDir: string | undefined;

before(() => {
  prevDataDir = process.env.FAZCH_DATA_DIR;
  tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fazch-supabase-test-'));
  const bundledStore = path.resolve(process.cwd(), 'data', 'fazch-store.json');
  if (fs.existsSync(bundledStore)) {
    fs.copyFileSync(bundledStore, path.join(tempDataDir, 'fazch-store.json'));
  }
  process.env.FAZCH_DATA_DIR = tempDataDir;
  db.reload();
});

after(() => {
  if (prevDataDir !== undefined) process.env.FAZCH_DATA_DIR = prevDataDir;
  else delete process.env.FAZCH_DATA_DIR;
  db.reload();
  if (tempDataDir && fs.existsSync(tempDataDir)) {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
});

test('getSupabaseConfig returns null when unconfigured and prefers service role key when set', () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevService = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevAnon = process.env.SUPABASE_ANON_KEY;
  const prevViteUrl = process.env.VITE_SUPABASE_URL;
  const prevViteAnon = process.env.VITE_SUPABASE_ANON_KEY;

  try {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.VITE_SUPABASE_ANON_KEY;

    assert.equal(getSupabaseConfig(), null);

    process.env.SUPABASE_URL = 'not-a-valid-url';
    process.env.SUPABASE_ANON_KEY = 'anon-key-123';
    assert.equal(getSupabaseConfig(), null);

    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key-123';
    assert.deepEqual(getSupabaseConfig(), {
      url: 'https://example.supabase.co',
      key: 'anon-key-123',
      isServiceRole: false,
    });

    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key-456';
    assert.deepEqual(getSupabaseConfig(), {
      url: 'https://example.supabase.co',
      key: 'service-key-456',
      isServiceRole: true,
    });
  } finally {
    if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl;
    else delete process.env.SUPABASE_URL;
    if (prevService !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevService;
    else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (prevAnon !== undefined) process.env.SUPABASE_ANON_KEY = prevAnon;
    else delete process.env.SUPABASE_ANON_KEY;
    if (prevViteUrl !== undefined) process.env.VITE_SUPABASE_URL = prevViteUrl;
    else delete process.env.VITE_SUPABASE_URL;
    if (prevViteAnon !== undefined) process.env.VITE_SUPABASE_ANON_KEY = prevViteAnon;
    else delete process.env.VITE_SUPABASE_ANON_KEY;
  }
});

test('hydrateDatabaseState normalizes legacy /src/assets/images/ URLs to /assets/images/', () => {
  const hydrated = hydrateDatabaseState({
    categories: [
      {
        id: 'cat-pria',
        slug: 'muslim-pria',
        name: 'Busana Muslim Pria',
        description: 'Koko',
        imageUrl: '/src/assets/images/cat_muslim_pria_1795944069844.jpg',
        sortOrder: 1,
        isActive: true,
      },
    ],
  });

  assert.equal(hydrated.categories[0].imageUrl, '/assets/images/cat_muslim_pria_1795944069844.jpg');
});

test('createApp({ attachFrontend: false }) serves /api/bootstrap with /assets/images/ URLs', async () => {
  const app = await createApp({ attachFrontend: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const res = await fetch(`http://127.0.0.1:${addr.port}/api/bootstrap`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      categories: Array<{ imageUrl: string }>;
      products: Array<{ images: Array<{ url: string }> }>;
      banners: Array<{ imageUrl: string }>;
    };
    assert.ok(body.categories.length >= 2);
    assert.ok(body.categories.every((c) => c.imageUrl.startsWith('/assets/images/')));
    assert.ok(body.products.every((p) => p.images.every((img) => !img.url.startsWith('/src/assets/'))));
    assert.ok(body.banners.some((b) => b.imageUrl.startsWith('/assets/images/')));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('hydrateDatabaseState handles null imageUrl and missing product arrays safely', () => {
  const hydrated = hydrateDatabaseState({
    categories: [
      {
        id: 'cat-null',
        slug: 'test-null',
        name: 'Test',
        description: '',
        imageUrl: null as unknown as string,
        sortOrder: 1,
        isActive: true,
      },
    ],
    products: [
      {
        id: 'prod-partial',
        categoryId: 'cat-null',
        categorySlug: 'test-null',
        slug: 'prod-partial',
        name: 'Produk Partial',
        collectionLabel: 'Test',
        description: 'Deskripsi produk partial.',
        material: 'Katun',
        care: 'Cuci lembut',
        basePrice: 100000,
        comparePrice: null,
        weightGrams: 300,
        occasions: ['harian'],
        soldCount: 0,
        isActive: true,
        createdAt: '2026-11-24T08:00:00.000Z',
        images: undefined as unknown as [],
        variants: undefined as unknown as [],
        reviews: undefined as unknown as [],
      },
    ],
  });

  assert.equal(hydrated.categories[0].imageUrl, '');
  assert.deepEqual(hydrated.products[0].images, []);
  assert.deepEqual(hydrated.products[0].variants, []);
  assert.deepEqual(hydrated.products[0].reviews, []);
});

test('Vercel serverless handler serves /api/bootstrap and 404 routes cleanly under VERCEL=1', async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = '1';

  const server = http.createServer((req, res) => {
    void handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');

    const res = await fetch(`http://127.0.0.1:${addr.port}/api/bootstrap`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { products: unknown[]; categories: unknown[] };
    assert.ok(body.categories.length >= 2);
    assert.ok(body.products.length >= 1);

    const notFound = await fetch(`http://127.0.0.1:${addr.port}/api/does-not-exist`);
    assert.equal(notFound.status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
    else delete process.env.VERCEL;
  }
});

test('POST and DELETE /api/auth/avatar validate magic bytes, max 5MB, and update profile avatarUrl', async () => {
  const app = await createApp({ attachFrontend: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const base = `http://127.0.0.1:${addr.port}`;

    const regRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Avatar Tester',
        email: `avatar-${Date.now()}@fazch.test`,
        phone: '081234567899',
        password: 'Password123!',
      }),
    });
    assert.equal(regRes.status, 201);
    const { token } = (await regRes.json()) as { token: string };

    // Reject spoofed non-PNG bytes
    const badRes = await fetch(`${base}/api/auth/avatar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: 'evil.png',
        mimeType: 'image/png',
        dataBase64: Buffer.from('not-a-png-file').toString('base64'),
      }),
    });
    assert.equal(badRes.status, 400);

    // Accept valid 1x1 PNG magic bytes
    const validPng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const okRes = await fetch(`${base}/api/auth/avatar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: 'avatar.png',
        mimeType: 'image/png',
        dataBase64: `data:image/png;base64,${validPng.toString('base64')}`,
      }),
    });
    assert.equal(okRes.status, 201);
    const okJson = (await okRes.json()) as { profile: { avatarUrl: string | null } };
    assert.ok(okJson.profile.avatarUrl && okJson.profile.avatarUrl.includes('avatar-'));

    // Delete avatar
    const delRes = await fetch(`${base}/api/auth/avatar`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delRes.status, 200);
    const delJson = (await delRes.json()) as { profile: { avatarUrl: string | null } };
    assert.equal(delJson.profile.avatarUrl, null);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.getState().users = db.getState().users.filter((u) => !u.email.endsWith('@fazch.test'));
  }
});

test('POST /api/products/:id/reviews validates, sanitizes, and persists live product reviews', async () => {
  const app = await createApp({ attachFrontend: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  let createdReviewId: string | null = null;
  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const base = `http://127.0.0.1:${addr.port}`;

    const badRes = await fetch(`${base}/api/products/prod-arkan/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorName: 'A', rating: 6, body: 'ok' }),
    });
    assert.equal(badRes.status, 400);

    const notFoundRes = await fetch(`${base}/api/products/prod-does-not-exist/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorName: 'Zaki', rating: 5, body: 'Produk tidak ditemukan test.' }),
    });
    assert.equal(notFoundRes.status, 404);

    const okRes = await fetch(`${base}/api/products/prod-arkan/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorName: 'Zaki <script>Test</script>',
        rating: 5,
        body: 'Kain linennya jatuh rapi dan <b>sejuk</b> dipakai.',
        variantLabel: 'Hitam Arang, L',
      }),
    });
    assert.equal(okRes.status, 201);
    const created = (await okRes.json()) as {
      review: { id: string; authorName: string; body: string; rating: number; verified: boolean };
    };
    createdReviewId = created.review.id;
    assert.equal(created.review.rating, 5);
    assert.equal(created.review.verified, false);
    assert.ok(!created.review.authorName.includes('<'));
    assert.ok(!created.review.body.includes('<'));

    const bootRes = await fetch(`${base}/api/bootstrap`);
    assert.equal(bootRes.status, 200);
    const boot = (await bootRes.json()) as {
      products: Array<{ id: string; reviews: Array<{ id: string }> }>;
    };
    const arkan = boot.products.find((p) => p.id === 'prod-arkan');
    assert.ok(arkan?.reviews.some((r) => r.id === created.review.id));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (createdReviewId) {
      const arkan = db.getState().products.find((p) => p.id === 'prod-arkan');
      if (arkan) arkan.reviews = arkan.reviews.filter((r) => r.id !== createdReviewId);
    }
  }
});
