import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { getSupabaseConfig } from './supabase.js';
import { hydrateDatabaseState } from './store.js';
import { createApp } from '../../server.js';
import handler from './vercelHandler.js';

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
