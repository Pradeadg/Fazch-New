import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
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
