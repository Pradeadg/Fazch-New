import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { useTempDataDir } from './testDataDir.js';
import type { Order, OrderStatus } from '../types/fazch.js';

// Isolate the store before any module that resolves the data dir is loaded (R22.9).
useTempDataDir();

const { db, stockPhaseOf, nextOrderNumber } = await import('./store.js');
const { createApp } = await import('../../server.js');

const SERVER_KEY = 'test-midtrans-server-key';
process.env.MIDTRANS_SERVER_KEY = SERVER_KEY;

const AREA = {
  areaCode: 'jks-kebayoran-baru',
  areaLabel: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)',
  city: 'Jakarta Selatan',
  district: 'Kebayoran Baru',
  postalCode: '12160',
};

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

function json<T>(res: Response): Promise<T> {
  return res.json() as Promise<T>;
}

function variantOf(variantId: string) {
  for (const product of db.getState().products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  throw new Error(`variant ${variantId} not found in store`);
}

async function createOrder(
  base: string,
  variantId: string,
  ip: string,
  qty = 1
): Promise<{ orderNo: string; orderId: string; total: number }> {
  const res = await fetch(`${base}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify({
      items: [{ variantId, qty }],
      checkout: {
        name: 'Pesanan Uji',
        phone: '081234567899',
        ...AREA,
        streetAddress: 'Jl. Uji No. 1, RT 01/RW 02, dekat minimarket',
        shippingRateId: 'jne-reg',
        paymentMethod: 'qris',
      },
    }),
  });
  assert.equal(res.status, 201, `create order failed: ${res.status}`);
  const body = await json<{ order: { id: string; orderNo: string; total: number } }>(res);
  return { orderNo: body.order.orderNo, orderId: body.order.id, total: body.order.total };
}

function signWebhook(orderId: string, statusCode: string, grossAmount: string, key = SERVER_KEY): string {
  return crypto.createHash('sha512').update(`${orderId}${statusCode}${grossAmount}${key}`).digest('hex');
}

async function adminLogin(base: string, ip: string): Promise<string> {
  const res = await fetch(`${base}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify({ password: 'test-admin-password' }),
  });
  assert.equal(res.status, 200);
  return (await json<{ token: string }>(res)).token;
}

async function adminPatchStatus(
  base: string,
  token: string,
  orderId: string,
  status: string
): Promise<Response> {
  return fetch(`${base}/api/admin/orders/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  });
}

// ---------------------------------------------------------------------------
// Unit: stock phase mapping + order number generator (design §7A)
// ---------------------------------------------------------------------------

test('stockPhaseOf maps every OrderStatus to its stock phase', () => {
  const cases: Array<[OrderStatus, string]> = [
    ['pending_payment', 'reserved'],
    ['paid', 'committed'],
    ['processing', 'committed'],
    ['shipped', 'committed'],
    ['delivered', 'committed'],
    ['completed', 'committed'],
    ['expired', 'released'],
    ['cancelled', 'released'],
    ['failed', 'released'],
  ];
  for (const [status, phase] of cases) {
    assert.equal(stockPhaseOf(status), phase, status);
  }
});

test('nextOrderNumber uses highest daily sequence + 1 and survives deleted orders', () => {
  const orders = [
    { orderNo: 'FZC-20261205-001' },
    { orderNo: 'FZC-20261205-003' },
    { orderNo: 'FZC-20261204-009' },
    { orderNo: 'FZC-20261205-002' },
  ];
  assert.equal(nextOrderNumber(orders, '20261205'), 'FZC-20261205-004');
  assert.equal(nextOrderNumber(orders, '20261204'), 'FZC-20261204-010');
  assert.equal(nextOrderNumber(orders, '20261206'), 'FZC-20261206-001');
  assert.equal(nextOrderNumber([], '20261205'), 'FZC-20261205-001');
});

test('nextOrderNumber passes 999 without truncating and skips existing numbers', () => {
  const orders = [{ orderNo: 'FZC-20261205-999' }, { orderNo: 'FZC-20261205-1000' }];
  assert.equal(nextOrderNumber(orders, '20261205'), 'FZC-20261205-1001');
  const collision = [{ orderNo: 'FZC-20261205-005' }, { orderNo: 'FZC-20261205-006' }];
  assert.equal(nextOrderNumber(collision, '20261205'), 'FZC-20261205-007');
});

// ---------------------------------------------------------------------------
// Unit: applyOrderStatusTransition — every row of the design §7A table
// ---------------------------------------------------------------------------

function makeOrder(variantId: string, qty: number, status: OrderStatus): Order {
  return {
    id: `ord-test-${crypto.randomUUID().slice(0, 6)}`,
    orderNo: `FZC-TEST-${crypto.randomUUID().slice(0, 6)}`,
    userId: null,
    customerName: 'Uji',
    customerPhone: '081234567899',
    shippingAddress: { areaCode: AREA.areaCode, areaLabel: AREA.areaLabel, city: AREA.city, district: AREA.district, postalCode: AREA.postalCode, streetAddress: 'Jl. Uji' },
    courier: 'JNE',
    service: 'REG',
    estimatedArrival: '1 hari',
    shippingCost: 14000,
    freeShippingApplied: false,
    bundleDiscount: 0,
    appliedBundles: [],
    subtotal: 0,
    total: 0,
    status,
    paymentStatus: 'pending',
    paymentMethod: 'qris',
    paymentCode: 'VA',
    midtransOrderId: '',
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    trackingNo: null,
    createdAt: new Date().toISOString(),
    items: [
      {
        variantId,
        productId: '',
        productSlug: '',
        nameSnapshot: 'Uji',
        colorName: '',
        size: 'M',
        imageUrl: '',
        priceSnapshot: 0,
        qty,
      },
    ],
    events: [],
  };
}

test('applyOrderStatusTransition follows every row of the §7A stock table', () => {
  const variantId = 'var-arkan-blk-l';
  const { product, variant } = variantOf(variantId);
  const stock0 = variant.stock;
  const reserved0 = variant.reserved;
  const sold0 = product.soldCount;

  // Reserve 2 as if an order was placed.
  assert.ok(db.reserveVariantStock(variantId, 2));
  const order = makeOrder(variantId, 2, 'pending_payment');
  assert.equal(variant.reserved, reserved0 + 2);

  // same phase -> no effect
  assert.equal(db.applyOrderStatusTransition(order, 'pending_payment'), null);
  assert.equal(variant.reserved, reserved0 + 2);

  // reserved -> committed (admin jumps straight to shipped)
  assert.equal(db.applyOrderStatusTransition(order, 'shipped'), 'commit');
  assert.equal(order.status, 'shipped');
  assert.equal(variant.reserved, reserved0);
  assert.equal(variant.stock, stock0 - 2);
  assert.equal(product.soldCount, sold0 + 2);

  // committed -> committed: idempotent
  assert.equal(db.applyOrderStatusTransition(order, 'delivered'), null);
  assert.equal(variant.stock, stock0 - 2);

  // committed -> released: restock
  assert.equal(db.applyOrderStatusTransition(order, 'cancelled'), 'restock');
  assert.equal(variant.stock, stock0);
  assert.equal(product.soldCount, sold0);
  assert.equal(variant.reserved, reserved0);

  // reserved -> released: only release
  assert.ok(db.reserveVariantStock(variantId, 1));
  const pending = makeOrder(variantId, 1, 'pending_payment');
  assert.equal(db.applyOrderStatusTransition(pending, 'cancelled'), 'release');
  assert.equal(variant.reserved, reserved0);
  assert.equal(variant.stock, stock0);
  assert.equal(product.soldCount, sold0);

  // released -> committed (webhook "paid" arriving after a manual expiry) still commits stock
  const closed = makeOrder(variantId, 1, 'expired');
  assert.equal(db.applyOrderStatusTransition(closed, 'paid'), 'commit');
  assert.equal(variant.stock, stock0 - 1);
  assert.equal(variant.reserved, reserved0);
  // restore
  assert.equal(db.applyOrderStatusTransition(closed, 'cancelled'), 'restock');
  assert.equal(variant.stock, stock0);
});

// ---------------------------------------------------------------------------
// Integration: pricing, reservation, webhook, admin transitions, sweeper
// ---------------------------------------------------------------------------

test('POST /api/cart/validate prices items from the server, never from the client', async () => {
  const server = await startTestServer();
  try {
    const variantId = 'var-alfath-ivr-m';
    const { product, variant } = variantOf(variantId);
    const unitPrice = variant.price ?? product.basePrice;
    const res = await fetch(`${server.base}/api/cart/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.9.0.1' },
      body: JSON.stringify({
        items: [{ variantId, qty: 2, unitPrice: 1 }],
        areaCode: AREA.areaCode,
        shippingRateId: 'jne-reg',
      }),
    });
    assert.equal(res.status, 200);
    const body = await json<{
      items: Array<{ variantId: string; unitPrice: number; lineTotal: number; qty: number }>;
      totals: { subtotal: number; shippingCost: number; total: number };
      hasIssues: boolean;
    }>(res);
    assert.equal(body.hasIssues, false);
    assert.equal(body.items[0].unitPrice, unitPrice);
    assert.equal(body.items[0].lineTotal, unitPrice * 2);
    assert.equal(body.totals.subtotal, unitPrice * 2);
  } finally {
    await server.close();
  }
});

test('POST /api/orders reserves stock, prices server-side and issues a unique daily orderNo', async () => {
  const server = await startTestServer();
  try {
    const variantId = 'var-zayd-blk-m';
    const { product, variant } = variantOf(variantId);
    const stockBefore = variant.stock;
    const reservedBefore = variant.reserved;
    const unitPrice = variant.price ?? product.basePrice;

    const created = await createOrder(server.base, variantId, '10.9.0.2');
    assert.match(created.orderNo, /^FZC-\d{8}-\d{3,}$/);
    assert.equal(variant.reserved, reservedBefore + 1);
    assert.equal(variant.stock, stockBefore);
    assert.equal(created.total, unitPrice + 14000);
    assert.ok(
      db.getState().orders.some((o) => o.orderNo === created.orderNo),
      'order persisted in store'
    );

    // A second order must not reuse the number even though orders.length changed by 1
    const second = await createOrder(server.base, variantId, '10.9.0.2');
    assert.notEqual(second.orderNo, created.orderNo);

    // Rejects when requested qty exceeds available stock
    const greedy = await fetch(`${server.base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.9.0.2' },
      body: JSON.stringify({
        items: [{ variantId, qty: 20 }],
        checkout: {
          name: 'Pesanan Uji',
          phone: '081234567899',
          ...AREA,
          streetAddress: 'Jl. Uji No. 1, RT 01/RW 02, dekat minimarket',
          shippingRateId: 'jne-reg',
          paymentMethod: 'qris',
        },
      }),
    });
    assert.equal(greedy.status, 409);
  } finally {
    await server.close();
  }
});

test('POST /api/payments/notify rejects bad signatures and settles idempotently', async () => {
  const server = await startTestServer();
  try {
    const variantId = 'var-haidar-blk-l';
    const { variant } = variantOf(variantId);
    const stockBefore = variant.stock;
    const reservedBefore = variant.reserved;
    const created = await createOrder(server.base, variantId, '10.9.0.3');
    assert.equal(variant.reserved, reservedBefore + 1);

    const bad = await fetch(`${server.base}/api/payments/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: created.orderNo,
        status_code: '200',
        gross_amount: String(created.total),
        signature_key: 'deadbeef',
        transaction_status: 'settlement',
      }),
    });
    assert.equal(bad.status, 401);
    assert.equal(variant.reserved, reservedBefore + 1, 'stock untouched on bad signature');

    const payload = {
      order_id: created.orderNo,
      status_code: '200',
      gross_amount: String(created.total),
      signature_key: signWebhook(created.orderNo, '200', String(created.total)),
      transaction_status: 'settlement',
    };
    const first = await fetch(`${server.base}/api/payments/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(first.status, 200);
    assert.equal(variant.reserved, reservedBefore);
    assert.equal(variant.stock, stockBefore - 1);

    const order = db.getState().orders.find((o) => o.orderNo === created.orderNo)!;
    assert.equal(order.status, 'paid');

    // Replay: idempotent, stock must not be deducted twice
    const replay = await fetch(`${server.base}/api/payments/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(replay.status, 200);
    assert.equal((await json<{ idempotent: boolean }>(replay)).idempotent, true);
    assert.equal(variant.stock, stockBefore - 1);
  } finally {
    await server.close();
  }
});

test('PATCH /api/admin/orders/:id applies every stock transition and blocks closed orders', async () => {
  const server = await startTestServer();
  const previousPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = 'test-admin-password';
  try {
    const token = await adminLogin(server.base, '10.9.1.1');

    // --- reserved -> committed via jump pending_payment -> shipped
    const jump = await createOrder(server.base, 'var-bilal-ivr-4t', '10.9.1.2');
    const jumpVariant = variantOf('var-bilal-ivr-4t');
    const jumpStock = jumpVariant.variant.stock;
    assert.equal(jumpVariant.variant.reserved, 1);
    let res = await adminPatchStatus(server.base, token, jump.orderId, 'shipped');
    assert.equal(res.status, 200);
    assert.equal(jumpVariant.variant.reserved, 0);
    assert.equal(jumpVariant.variant.stock, jumpStock - 1);
    const jumpOrder = db.getState().orders.find((o) => o.id === jump.orderId)!;
    assert.equal(jumpOrder.status, 'shipped');
    assert.equal(jumpOrder.paymentStatus, 'settlement');

    // committed -> committed: no stock change
    res = await adminPatchStatus(server.base, token, jump.orderId, 'delivered');
    assert.equal(res.status, 200);
    assert.equal(jumpVariant.variant.stock, jumpStock - 1);

    // --- reserved -> released via admin cancel
    const cancelPending = await createOrder(server.base, 'var-alfath-ivr-s', '10.9.1.3');
    const cancelVariant = variantOf('var-alfath-ivr-s');
    const cancelStock = cancelVariant.variant.stock;
    assert.equal(cancelVariant.variant.reserved, 1);
    res = await adminPatchStatus(server.base, token, cancelPending.orderId, 'cancelled');
    assert.equal(res.status, 200);
    assert.equal(cancelVariant.variant.reserved, 0);
    assert.equal(cancelVariant.variant.stock, cancelStock);

    // --- committed -> released: restock when cancelling a paid order
    const paidCancel = await createOrder(server.base, 'var-rayyan-brn-6t', '10.9.1.4');
    const paidVariant = variantOf('var-rayyan-brn-6t');
    const paidStock = paidVariant.variant.stock;
    res = await adminPatchStatus(server.base, token, paidCancel.orderId, 'paid');
    assert.equal(res.status, 200);
    assert.equal(paidVariant.variant.stock, paidStock - 1);
    res = await adminPatchStatus(server.base, token, paidCancel.orderId, 'processing');
    assert.equal(res.status, 200);
    assert.equal(paidVariant.variant.stock, paidStock - 1);
    res = await adminPatchStatus(server.base, token, paidCancel.orderId, 'cancelled');
    assert.equal(res.status, 200);
    assert.equal(paidVariant.variant.stock, paidStock);
    const paidOrder = db.getState().orders.find((o) => o.id === paidCancel.orderId)!;
    assert.ok(paidOrder.events.some((e) => e.note === 'Stok dikembalikan ke inventori.'));

    // --- released -> *: 409 ORDER_CLOSED
    res = await adminPatchStatus(server.base, token, cancelPending.orderId, 'processing');
    assert.equal(res.status, 409);
    const closed = await json<{ code: string; message: string }>(res);
    assert.equal(closed.code, 'ORDER_CLOSED');
    assert.ok(closed.message.length > 10);

    // --- unknown order
    res = await adminPatchStatus(server.base, token, 'ord-does-not-exist', 'paid');
    assert.equal(res.status, 404);
  } finally {
    if (previousPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previousPassword;
    await server.close();
  }
});

test('sandbox-action settle/expire/fail and sweepExpiredOrders keep stock consistent', async () => {
  const server = await startTestServer();
  try {
    // settle
    const settle = await createOrder(server.base, 'var-arkan-brn-m', '10.9.2.1');
    const settleVariant = variantOf('var-arkan-brn-m');
    const settleStock = settleVariant.variant.stock;
    let res = await fetch(`${server.base}/api/payments/${settle.orderNo}/sandbox-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '081234567899', action: 'settle' }),
    });
    assert.equal(res.status, 200);
    assert.equal(settleVariant.variant.stock, settleStock - 1);
    assert.equal(settleVariant.variant.reserved, 0);

    // fail
    const fail = await createOrder(server.base, 'var-arkan-brn-l', '10.9.2.2');
    const failVariant = variantOf('var-arkan-brn-l');
    const failStock = failVariant.variant.stock;
    res = await fetch(`${server.base}/api/payments/${fail.orderNo}/sandbox-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '081234567899', action: 'fail' }),
    });
    assert.equal(res.status, 200);
    assert.equal(failVariant.variant.reserved, 0);
    assert.equal(failVariant.variant.stock, failStock);
    const failedOrder = db.getState().orders.find((o) => o.orderNo === fail.orderNo)!;
    assert.equal(failedOrder.status, 'failed');

    // wrong phone cannot act on an order
    res = await fetch(`${server.base}/api/payments/${fail.orderNo}/sandbox-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '089876543210', action: 'expire' }),
    });
    assert.equal(res.status, 404);

    // sweeper releases expired pending orders
    const swept = await createOrder(server.base, 'var-peci-blk-all', '10.9.2.3');
    const sweptVariant = variantOf('var-peci-blk-all');
    const sweptStock = sweptVariant.variant.stock;
    const sweptOrder = db.getState().orders.find((o) => o.orderNo === swept.orderNo)!;
    sweptOrder.expiresAt = new Date(Date.now() - 1000).toISOString();
    db.sweepExpiredOrders(false);
    assert.equal(sweptOrder.status, 'expired');
    assert.equal(sweptVariant.variant.reserved, 0);
    assert.equal(sweptVariant.variant.stock, sweptStock);
  } finally {
    await server.close();
  }
});
