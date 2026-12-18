import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

async function listen(t, handler) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

test('built Vercel handler serves stored orders and reservations through the commerce gate', async (t) => {
  for (const key of Object.keys(process.env)) {
    if (/^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|GEMINI_|VERCEL|FAZCH_)/.test(key)) delete process.env[key];
  }
  const dataDir = await mkdtemp(join(tmpdir(), 'fazch-commerce-read-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  process.env.FAZCH_DATA_DIR = dataDir;
  process.env.FAZCH_SYNTHETIC_SEED = '1';
  process.env.VERCEL = '1';
  process.env.VERCEL_ENV = 'preview';

  const phone = '081234567899';
  const createdAt = '2019-12-31T00:00:00.000Z';
  const orders = ['ELAPSED', 'VALID'].map((orderNo, index) => ({
    id: orderNo.toLowerCase(), order_no: orderNo, customer_phone: phone, customer_name: 'Fixture',
    status: 'pending_payment', payment_status: 'pending', shipping_address: {}, subtotal: 100, total: 100,
    created_at: createdAt, expires_at: index ? '2099-01-01T00:00:00.000Z' : '2020-01-01T00:00:00.000Z',
  }));
  const rows = {
    site_settings: [{ key: 'fixture', value: {} }],
    products: [{ id: 'product-fixture', slug: 'product-fixture', name: 'Fixture', base_price: 100 }],
    product_variants: [{ id: 'variant-fixture', product_id: 'product-fixture', stock: 10, reserved: 3 }],
    orders,
    order_items: orders.map(({ id }, index) => ({
      order_id: id, variant_id: 'variant-fixture', product_id: 'product-fixture',
      name_snapshot: 'Fixture', price_snapshot: 100, qty: index ? 1 : 2,
    })),
    order_events: orders.map(({ id }) => ({
      id: `event-${id}`, order_id: id, status: 'pending_payment', title: 'Fixture', created_at: createdAt,
    })),
  };
  const remoteWrites = [];
  let failOrderRead = false;
  let orderReads = 0;
  process.env.SUPABASE_URL = await listen(t, (req, res) => {
    const table = new URL(req.url, 'http://127.0.0.1').pathname.split('/').pop();
    if (req.method !== 'GET') remoteWrites.push(`${req.method} ${table}`);
    if (table === 'orders') orderReads++;
    if (table === 'orders' && failOrderRead) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ message: 'Fixture read failure' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(rows[table] ?? []));
  });
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-loopback-only';
  const { default: handler } = await import('../api/index.js');
  const origin = await listen(t, handler);
  async function get(path) {
    const res = await fetch(`${origin}${path}`);
    assert.equal(res.status, 200, path);
    return res.json();
  }
  const post = (path, body) => fetch(`${origin}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const orderPath = (orderNo) => `/api/orders/${orderNo}/status?phone=${phone}`;

  // Bootstrap exercises a shared getState() path before the order is requested.
  const bootstrap = await get('/api/bootstrap');
  const variant = bootstrap.products.find(({ id }) => id === 'product-fixture').variants[0];
  assert.deepEqual({ stock: variant.stock, reserved: variant.reserved }, { stock: 10, reserved: 3 });
  for (const stored of orders) {
    const { order } = await get(orderPath(stored.order_no));
    assert.equal(order.status, stored.status);
    assert.equal(order.paymentStatus, stored.payment_status);
    assert.equal(order.expiresAt, stored.expires_at);
    assert.deepEqual(order.events, [{
      id: `event-${stored.id}`, status: 'pending_payment', title: 'Fixture', note: '', createdAt,
    }]);
  }

  // A failed refresh must leave the last complete snapshot visible.
  failOrderRead = true;
  const readsBeforeRefresh = orderReads;
  const cartResponse = await post('/api/cart/validate', { items: [{ variantId: variant.id, qty: 1 }] });
  assert.equal(cartResponse.status, 200);
  assert.equal((await cartResponse.json()).items[0].availableStock, 7);
  assert.ok(orderReads > readsBeforeRefresh);
  assert.equal((await get(orderPath('ELAPSED'))).order.status, 'pending_payment');

  for (const path of ['/api/orders', '/api/payments/notify']) {
    const res = await post(path, {});
    assert.equal(res.status, 503, path);
    assert.equal((await res.json()).code, 'COMMERCE_WRITE_UNAVAILABLE');
  }
  assert.deepEqual(remoteWrites, []);
  assert.deepEqual(await readdir(dataDir), []);
});

test('built production handler ignores Preview owner settings and persists legacy commerce', async (t) => {
  const names = /^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|GEMINI_|VERCEL|FAZCH_|ADMIN_PASSWORD$|SESSION_SECRET$)/;
  for (const key of Object.keys(process.env)) {
    if (names.test(key)) delete process.env[key];
  }
  const dataDir = await mkdtemp(join(tmpdir(), 'fazch-item48-production-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const fixtureKey = 'synthetic-webhook-fixture';
  Object.assign(process.env, {
    FAZCH_DATA_DIR: dataDir,
    FAZCH_SYNTHETIC_SEED: '1',
    VERCEL: '1',
    VERCEL_ENV: 'production',
    FAZCH_HOSTED_AUTH: '1',
    FAZCH_AUTH_ORIGIN: 'https://preview.example.test',
    FAZCH_AUTH_RP_ID: 'preview.example.test',
    SESSION_SECRET: 'synthetic-signing-fixture',
    SUPABASE_SERVICE_ROLE_KEY: 'loopback-fixture',
    MIDTRANS_SERVER_KEY: fixtureKey,
  });

  const rows = {
    site_settings: [{ key: 'fixture', value: {} }],
    products: [{ id: 'product-fixture', slug: 'product-fixture', name: 'Fixture', base_price: 100000 }],
    product_variants: [{ id: 'variant-fixture', product_id: 'product-fixture', stock: 10, reserved: 0, size: 'L' }],
  };
  const writes = [];
  process.env.SUPABASE_URL = await listen(t, async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const table = url.pathname.split('/').pop();
    const entries = rows[table] ??= [];
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(entries));
      return;
    }
    writes.push(table);
    const body = [];
    for await (const chunk of req) body.push(chunk);
    if (req.method !== 'POST') {
      res.writeHead(500).end();
      return;
    }
    const json = JSON.parse(Buffer.concat(body).toString());
    const keys = (url.searchParams.get('on_conflict') ?? 'id').split(',');
    for (const entry of Array.isArray(json) ? json : [json]) {
      const index = entries.findIndex((row) => keys.every((key) => row[key] === entry[key]));
      if (index === -1) entries.push(entry);
      else entries[index] = { ...entries[index], ...entry };
    }
    res.writeHead(201).end();
  });

  const { default: handler } = await import('../api/index.js?production');
  const origin = await listen(t, (req, res) => {
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    if (/^\/(?:api|admin)(?:\/|$)/.test(pathname)) {
      void handler(req, res);
      return;
    }
    const types = { js: 'text/javascript', css: 'text/css' };
    const asset = pathname.match(/^\/assets\/([\w.-]+\.(js|css))$/);
    const file = asset ? 'dist/assets/' + asset[1] : 'dist/index.html';
    void readFile(file).then((contents) => {
      res.writeHead(200, { 'Content-Type': asset ? types[asset[2]] : 'text/html' }).end(contents);
    }).catch(() => res.writeHead(404).end());
  });
  async function request(path, { method = 'GET', body, token, status = 200 } = {}) {
    const response = await fetch(origin + path, {
      method, redirect: 'manual',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer '+token } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await response.text();
    assert.equal(response.status, status, path + ' ' + raw.slice(0, 180));
    return response.headers.get('content-type')?.includes('application/json') ? JSON.parse(raw) : raw;
  }

  assert.match(await request('/admin?tab=banners'), /<html/i);
  assert.deepEqual(await request('/api/admin/status'), { ownerMode: false, needsSetup: true });
  await request('/api/admin/overview', { status: 403 });
  const password = 'synthetic-password';
  await request('/api/admin/bootstrap', { method: 'POST', body: { password }, status: 201 });
  const admin = await request('/api/admin/login', { method: 'POST', body: { password } });
  await request('/api/operator/setup', { method: 'POST', body: {}, status: 404 });
  await request('/api/admin/settings', {
    method: 'PATCH', body: { contactMapUrl: 'https://maps.google.com/maps?q=Jakarta' }, token: admin.token,
  });
  assert.ok(rows.site_settings.some(({ key, value }) => key === 'contact' && value.mapUrl.includes('Jakarta')));

  const credentials = { email: 'customer@example.test', password };
  const customer = await request('/api/auth/register', {
    method: 'POST', status: 201,
    body: { ...credentials, fullName: 'Pelanggan Sintetis', phone: '081234567899' },
  });
  assert.equal(customer.status, 'customer');
  const login = await request('/api/auth/login', { method: 'POST', body: {
    ...credentials, pendingWishlistProductId: 'product-fixture', localWishlist: ['product-fixture'], destination: '/produk/product-fixture',
  } });
  assert.deepEqual(login.wishlistProductIds, ['product-fixture']);
  assert.equal(login.destination, '/produk/product-fixture');
  assert.equal((await request('/api/auth/session', { token: login.token })).status, 'customer');
  await request('/api/admin/overview', { token: login.token, status: 403 });
  await request('/api/products/product-fixture/reviews', {
    method: 'POST', body: { rating: 4, body: 'Kainnya nyaman dipakai.' }, token: login.token, status: 201,
  });
  const reviewPage = await request('/api/products/product-fixture/reviews');
  assert.equal(reviewPage.writeMode, 'legacy');
  assert.equal(rows.reviews[0].author_name, 'Pelanggan Sintetis');
  assert.match(reviewPage.reviews[0].authorName, /^Anonim/);

  const { order } = await request('/api/orders', { method: 'POST', status: 201, body: {
    items: [{ variantId: 'variant-fixture', qty: 2 }],
    checkout: {
      name: 'Tamu Sintetis', phone: '081234567890', areaCode: 'jks-kebayoran-baru',
      areaLabel: 'Kebayoran Baru', city: 'Jakarta Selatan', district: 'Kebayoran Baru',
      postalCode: '12160', streetAddress: 'Jalan Pengujian Sintetis No. 1', shippingRateId: 'jne-reg', paymentMethod: 'qris',
    },
  } });
  assert.equal(rows.orders[0].status, 'pending_payment');
  assert.equal(rows.order_items[0].qty, 2);
  assert.equal(rows.product_variants[0].reserved, 2);

  const notification = { order_id: order.midtransOrderId, transaction_status: 'settlement', status_code: '200', gross_amount: String(order.total) };
  const signature = createHash('sha512').update(notification.order_id + notification.status_code + notification.gross_amount + fixtureKey).digest('hex');
  await request('/api/payments/notify', { method: 'POST', body: { ...notification, signature_key: 'invalid' }, status: 401 });
  await request('/api/payments/notify', { method: 'POST', body: { ...notification, signature_key: signature } });
  const writesAfterSettlement = writes.length;
  await request('/api/payments/notify', { method: 'POST', body: { ...notification, signature_key: signature } });
  assert.equal(writes.length, writesAfterSettlement);
  assert.equal(rows.payment_events.length, 1);
  assert.equal(rows.product_variants[0].stock, 8);
  assert.equal(rows.product_variants[0].reserved, 0);
  assert.equal(rows.orders[0].status, 'paid');
  assert.equal((await request('/api/admin/overview', { token: admin.token })).orders[0].status, 'paid');

  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  await t.test('legacy Admin and customer can use the integrated browser UI', { skip: !executablePath }, async () => {
    const { chromium } = await import('playwright-core');
    const browser = await chromium.launch({ executablePath });
    try {
      const page = await browser.newPage();
      await page.route('**/*', (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await page.goto(origin + '/admin?tab=banners');
      await page.getByLabel('Kata Sandi Admin', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Masuk', exact: true }).click();
      await page.getByRole('tab', { name: 'Hero Utama' }).waitFor();
      await page.goto(origin + '/masuk?next=%2Fwishlist');
      await page.getByLabel('Email', { exact: true }).fill(credentials.email);
      await page.getByLabel('Kata sandi', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Masuk', exact: true }).click();
      await page.waitForURL(origin + '/wishlist');
      await page.getByRole('link', { name: 'Fixture', exact: true }).first().waitFor();
    } finally {
      await browser.close();
    }
  });
});
