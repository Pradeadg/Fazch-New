import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../server.js';
import type { Order, OrderStatus, Product } from '../types/fazch.js';
import {
  applyOrderStatusTransition,
  db,
  nextOrderNo,
  OrderClosedError,
  restockOrder,
  stockPhaseOf,
} from './store.js';

let tempDataDir = '';
let prevDataDir: string | undefined;
let prevMidtransKey: string | undefined;
let prevAdminPass: string | undefined;

function copySeedStoreToTemp(): void {
  const bundledStore = path.resolve(process.cwd(), 'data', 'fazch-store.json');
  if (fs.existsSync(bundledStore)) {
    fs.copyFileSync(bundledStore, path.join(tempDataDir, 'fazch-store.json'));
  }
}

function makeSampleProducts(): Product[] {
  return [
    {
      id: 'prod-test-1',
      categoryId: 'cat-pria',
      categorySlug: 'muslim-pria',
      slug: 'test-kurta',
      name: 'Test Kurta',
      collectionLabel: 'Esensial',
      description: 'Kurta uji coba.',
      material: 'Katun Linen',
      care: 'Cuci lembut',
      basePrice: 200000,
      comparePrice: null,
      weightGrams: 300,
      occasions: ['harian'],
      soldCount: 10,
      isActive: true,
      createdAt: '2026-12-01T08:00:00.000Z',
      images: [],
      variants: [
        {
          id: 'var-test-1',
          productId: 'prod-test-1',
          colorName: 'Hitam',
          colorHex: '#1F1F1F',
          size: 'L',
          sku: 'TST-001',
          price: null,
          stock: 10,
          reserved: 2,
        },
      ],
      reviews: [],
    },
  ];
}

function makeSampleOrder(status: OrderStatus = 'pending_payment', qty = 2): Order {
  return {
    id: 'ord-unit-1',
    orderNo: 'FZC-20261209-001',
    userId: null,
    customerName: 'Fulan',
    customerPhone: '081234567890',
    shippingAddress: {
      areaCode: 'jks-kebayoran-baru',
      areaLabel: 'Kebayoran Baru, Jakarta Selatan',
      city: 'Jakarta Selatan',
      district: 'Kebayoran Baru',
      postalCode: '12160',
      streetAddress: 'Jl. Wijaya IX No. 18, Kebayoran Baru',
    },
    courier: 'JNE',
    service: 'REG',
    estimatedArrival: 'Estimasi tiba 10 Des',
    shippingCost: 14000,
    freeShippingApplied: false,
    subtotal: 400000,
    total: 414000,
    status,
    paymentStatus: status === 'pending_payment' ? 'pending' : status === 'expired' ? 'expired' : status === 'failed' ? 'failed' : 'settlement',
    paymentMethod: 'qris',
    paymentCode: 'ID.FAZCH.QRIS.FZC-20261209-001',
    midtransOrderId: 'FZC-20261209-001',
    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    trackingNo: null,
    createdAt: new Date().toISOString(),
    items: [
      {
        variantId: 'var-test-1',
        productId: 'prod-test-1',
        productSlug: 'test-kurta',
        nameSnapshot: 'Test Kurta',
        colorName: 'Hitam',
        size: 'L',
        imageUrl: '',
        priceSnapshot: 200000,
        qty,
      },
    ],
    events: [],
  };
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

function signMidtrans(orderId: string, statusCode: string, grossAmount: string, serverKey: string): string {
  return crypto.createHash('sha512').update(`${orderId}${statusCode}${grossAmount}${serverKey}`).digest('hex');
}

before(() => {
  prevDataDir = process.env.FAZCH_DATA_DIR;
  prevMidtransKey = process.env.MIDTRANS_SERVER_KEY;
  prevAdminPass = process.env.ADMIN_PASSWORD;
  tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fazch-orders-test-'));
  copySeedStoreToTemp();
  process.env.FAZCH_DATA_DIR = tempDataDir;
  process.env.MIDTRANS_SERVER_KEY = 'test-midtrans-server-key';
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
  if (prevMidtransKey !== undefined) process.env.MIDTRANS_SERVER_KEY = prevMidtransKey;
  else delete process.env.MIDTRANS_SERVER_KEY;
  if (prevAdminPass !== undefined) process.env.ADMIN_PASSWORD = prevAdminPass;
  else delete process.env.ADMIN_PASSWORD;
  db.reload();
  if (tempDataDir && fs.existsSync(tempDataDir)) {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
});

test('stockPhaseOf maps every OrderStatus to reserved, committed, or released', () => {
  assert.equal(stockPhaseOf('pending_payment'), 'reserved');
  for (const s of ['paid', 'processing', 'shipped', 'delivered', 'completed'] as const) {
    assert.equal(stockPhaseOf(s), 'committed');
  }
  for (const s of ['expired', 'cancelled', 'failed'] as const) {
    assert.equal(stockPhaseOf(s), 'released');
  }
});

test('applyOrderStatusTransition covers every row of design §7A stock state machine', () => {
  // 1. reserved -> committed (e.g. Admin jump pending_payment -> shipped)
  {
    const products = makeSampleProducts();
    const order = makeSampleOrder('pending_payment', 2);
    const res = applyOrderStatusTransition(order, 'shipped', { products });
    assert.equal(res.prevPhase, 'reserved');
    assert.equal(res.nextPhase, 'committed');
    assert.equal(res.effect, 'commit');
    assert.equal(res.restocked, false);
    assert.equal(order.status, 'shipped');
    assert.equal(order.paymentStatus, 'settlement');
    assert.equal(products[0].variants[0].reserved, 0);
    assert.equal(products[0].variants[0].stock, 8);
    assert.equal(products[0].soldCount, 12);
  }

  // 2. reserved -> released (expired / cancelled / failed before payment)
  for (const target of ['expired', 'cancelled', 'failed'] as const) {
    const products = makeSampleProducts();
    const order = makeSampleOrder('pending_payment', 2);
    const res = applyOrderStatusTransition(order, target, { products });
    assert.equal(res.prevPhase, 'reserved');
    assert.equal(res.nextPhase, 'released');
    assert.equal(res.effect, 'release');
    assert.equal(res.restocked, false);
    assert.equal(order.status, target);
    assert.equal(products[0].variants[0].reserved, 0);
    assert.equal(products[0].variants[0].stock, 10);
    assert.equal(products[0].soldCount, 10);
  }

  // 3. committed -> released (restockOrder: stock += qty, soldCount -= qty min 0)
  {
    const products = makeSampleProducts();
    products[0].soldCount = 1; // test clamping min 0 when qty=2
    const order = makeSampleOrder('processing', 2);
    const res = applyOrderStatusTransition(order, 'cancelled', { products });
    assert.equal(res.prevPhase, 'committed');
    assert.equal(res.nextPhase, 'released');
    assert.equal(res.effect, 'restock');
    assert.equal(res.restocked, true);
    assert.equal(order.status, 'cancelled');
    assert.equal(products[0].variants[0].stock, 12);
    assert.equal(products[0].variants[0].reserved, 2); // reserved untouched
    assert.equal(products[0].soldCount, 0);
  }

  // 3b. restockOrder direct call
  {
    const products = makeSampleProducts();
    const order = makeSampleOrder('paid', 3);
    restockOrder(order, products);
    assert.equal(products[0].variants[0].stock, 13);
    assert.equal(products[0].soldCount, 7);
  }

  // 4. same -> same (idempotent: paid -> processing -> shipped)
  {
    const products = makeSampleProducts();
    const order = makeSampleOrder('paid', 2);
    const r1 = applyOrderStatusTransition(order, 'processing', { products });
    const r2 = applyOrderStatusTransition(order, 'shipped', { products });
    assert.equal(r1.effect, 'none');
    assert.equal(r2.effect, 'none');
    assert.equal(order.status, 'shipped');
    assert.equal(products[0].variants[0].stock, 10);
    assert.equal(products[0].variants[0].reserved, 2);
    assert.equal(products[0].soldCount, 10);
  }

  // 5. released -> * rejected with 409 ORDER_CLOSED
  for (const closedStatus of ['expired', 'cancelled', 'failed'] as const) {
    for (const targetStatus of ['pending_payment', 'paid', 'processing', 'shipped'] as const) {
      const products = makeSampleProducts();
      const order = makeSampleOrder(closedStatus, 2);
      assert.throws(
        () => applyOrderStatusTransition(order, targetStatus, { products }),
        (err: unknown) =>
          err instanceof OrderClosedError &&
          err.statusCode === 409 &&
          err.code === 'ORDER_CLOSED' &&
          !/\bAnda\b/i.test(err.message)
      );
      assert.equal(order.status, closedStatus);
    }
  }
});

test('nextOrderNo avoids collisions when middle orders are deleted and supports > 999', () => {
  const date = new Date(2026, 11, 9, 10, 0, 0); // 2026-12-09 local time
  const emptyNext = nextOrderNo(date, []);
  assert.equal(emptyNext, 'FZC-20261209-001');

  // Deleted middle order (002 deleted, 001 & 003 remain) -> must produce 004, not 003!
  const withGap = nextOrderNo(date, [
    { orderNo: 'FZC-20261209-001' },
    { orderNo: 'FZC-20261209-003' },
    { orderNo: 'FZC-20261208-099' },
  ]);
  assert.equal(withGap, 'FZC-20261209-004');

  // > 999 stays valid without truncation
  const over999 = nextOrderNo(date, [
    { orderNo: 'FZC-20261209-999' },
    { orderNo: 'FZC-20261209-002' },
  ]);
  assert.equal(over999, 'FZC-20261209-1000');

  const after1000 = nextOrderNo(date, [
    { orderNo: 'FZC-20261209-1000' },
  ]);
  assert.equal(after1000, 'FZC-20261209-1001');
});

test('POST /api/cart/validate computes server-side prices, bundles, and stock issues', async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/cart/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          { variantId: 'var-arkan-blk-m', qty: 1, unitPrice: 1, price: 1 },
          { variantId: 'var-rayyan-brn-6t', qty: 1, unitPrice: 1 },
        ],
        areaCode: 'jks-kebayoran-baru',
        shippingRateId: 'jne-reg',
      }),
    });
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      items: Array<{ variantId: string; unitPrice: number; qty: number }>;
      hasIssues: boolean;
      appliedBundles: Array<{ bundleId: string; discountAmount: number }>;
      totals: { subtotal: number; bundleDiscount: number; effectiveShippingCost: number; total: number };
    };
    assert.equal(data.hasIssues, false);
    assert.equal(data.items[0].unitPrice, 215000);
    assert.equal(data.items[1].unitPrice, 165000);
    assert.equal(data.totals.subtotal, 215000 + 165000);
    assert.ok(data.appliedBundles.some((b) => b.bundleId === 'bnd-ayah-anak-harmoni'));
    assert.ok(data.totals.bundleDiscount > 0);
    assert.equal(data.totals.effectiveShippingCost, 0); // > 250k free shipping threshold
    assert.equal(data.totals.total, data.totals.subtotal - data.totals.bundleDiscount);

    // Out-of-stock variant (var-arkan-blk-xl has stock 0)
    const oosRes = await fetch(`${srv.baseUrl}/api/cart/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ variantId: 'var-arkan-blk-xl', qty: 1 }] }),
    });
    assert.equal(oosRes.status, 200);
    const oosData = (await oosRes.json()) as { hasIssues: boolean; items: Array<{ issue?: string; qty: number }> };
    assert.equal(oosData.hasIssues, true);
    assert.equal(oosData.items[0].issue, 'out_of_stock');
    assert.equal(oosData.items[0].qty, 0);
  } finally {
    await srv.close();
  }
});

test('POST /api/orders reserves stock synchronously and handles webhook signature + idempotency', async () => {
  const srv = await startTestServer();
  try {
    const arkanBefore = db.getState().products.find((p) => p.id === 'prod-arkan')!;
    const variantBefore = arkanBefore.variants.find((v) => v.id === 'var-arkan-blk-m')!;
    const initialStock = variantBefore.stock;
    const initialReserved = variantBefore.reserved;
    const initialSold = arkanBefore.soldCount;

    const createRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ variantId: 'var-arkan-blk-m', qty: 2 }],
        checkout: {
          name: 'Ahmad Fauzi',
          phone: '081234567891',
          areaCode: 'jks-kebayoran-baru',
          areaLabel: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)',
          city: 'Jakarta Selatan',
          district: 'Kebayoran Baru',
          postalCode: '12160',
          streetAddress: 'Jl. Wijaya IX No. 18, RT 04/RW 02, Melawai',
          shippingRateId: 'jne-reg',
          paymentMethod: 'qris',
          remember: true,
        },
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { order: Order; snapToken: string };
    assert.match(created.order.orderNo, /^FZC-\d{8}-\d{3,}$/);
    assert.equal(created.order.status, 'pending_payment');
    assert.equal(variantBefore.reserved, initialReserved + 2);
    assert.equal(variantBefore.stock, initialStock);

    // Invalid webhook signature -> 401
    const badSigRes = await fetch(`${srv.baseUrl}/api/payments/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: created.order.midtransOrderId,
        status_code: '200',
        gross_amount: String(created.order.total),
        signature_key: 'invalid-signature',
        transaction_status: 'settlement',
      }),
    });
    assert.equal(badSigRes.status, 401);
    const liveOrder = db.getState().orders.find((o) => o.id === created.order.id)!;
    assert.equal(liveOrder.status, 'pending_payment');

    // Valid webhook signature -> commits stock
    const validSig = signMidtrans(
      created.order.midtransOrderId,
      '200',
      String(created.order.total),
      'test-midtrans-server-key'
    );
    const okNotifyRes = await fetch(`${srv.baseUrl}/api/payments/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: created.order.midtransOrderId,
        status_code: '200',
        gross_amount: String(created.order.total),
        signature_key: validSig,
        transaction_status: 'settlement',
      }),
    });
    assert.equal(okNotifyRes.status, 200);
    const okBody = (await okNotifyRes.json()) as { ok: boolean; idempotent?: boolean };
    assert.equal(okBody.ok, true);
    assert.equal(liveOrder.status, 'paid');
    assert.equal(liveOrder.paymentStatus, 'settlement');
    assert.equal(variantBefore.reserved, initialReserved);
    assert.equal(variantBefore.stock, initialStock - 2);
    assert.equal(arkanBefore.soldCount, initialSold + 2);

    // Duplicate webhook -> idempotent, no double stock deduction
    const dupNotifyRes = await fetch(`${srv.baseUrl}/api/payments/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: created.order.midtransOrderId,
        status_code: '200',
        gross_amount: String(created.order.total),
        signature_key: validSig,
        transaction_status: 'settlement',
      }),
    });
    assert.equal(dupNotifyRes.status, 200);
    const dupBody = (await dupNotifyRes.json()) as { ok: boolean; idempotent?: boolean };
    assert.equal(dupBody.idempotent, true);
    assert.equal(variantBefore.stock, initialStock - 2);
    assert.equal(arkanBefore.soldCount, initialSold + 2);

    // Second order expired via webhook -> releases reserved stock
    const createRes2 = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ variantId: 'var-arkan-blk-m', qty: 1 }],
        checkout: {
          name: 'Ahmad Fauzi 2',
          phone: '081234567891',
          areaCode: 'jks-kebayoran-baru',
          areaLabel: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)',
          city: 'Jakarta Selatan',
          district: 'Kebayoran Baru',
          postalCode: '12160',
          streetAddress: 'Jl. Wijaya IX No. 18, RT 04/RW 02, Melawai',
          shippingRateId: 'jne-reg',
          paymentMethod: 'qris',
          remember: true,
        },
      }),
    });
    assert.equal(createRes2.status, 201);
    const created2 = (await createRes2.json()) as { order: Order };
    assert.equal(variantBefore.reserved, initialReserved + 1);
    const expSig = signMidtrans(
      created2.order.midtransOrderId,
      '202',
      String(created2.order.total),
      'test-midtrans-server-key'
    );
    const expNotifyRes = await fetch(`${srv.baseUrl}/api/payments/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: created2.order.midtransOrderId,
        status_code: '202',
        gross_amount: String(created2.order.total),
        signature_key: expSig,
        transaction_status: 'expire',
      }),
    });
    assert.equal(expNotifyRes.status, 200);
    const liveOrder2 = db.getState().orders.find((o) => o.id === created2.order.id)!;
    assert.equal(liveOrder2.status, 'expired');
    assert.equal(variantBefore.reserved, initialReserved);
  } finally {
    await srv.close();
  }
});

test('sandbox-action expire, recreate, settle and sweeper maintain accurate stock', async () => {
  const srv = await startTestServer();
  try {
    const arkan = db.getState().products.find((p) => p.id === 'prod-arkan')!;
    const variant = arkan.variants.find((v) => v.id === 'var-arkan-blk-m')!;
    const startStock = variant.stock;
    const startReserved = variant.reserved;
    const startSold = arkan.soldCount;

    const createRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ variantId: 'var-arkan-blk-m', qty: 1 }],
        checkout: {
          name: 'Tariq Ramadhan',
          phone: '081234567892',
          areaCode: 'jks-kebayoran-baru',
          areaLabel: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)',
          city: 'Jakarta Selatan',
          district: 'Kebayoran Baru',
          postalCode: '12160',
          streetAddress: 'Jl. Kemang Raya No. 12, Jakarta Selatan',
          shippingRateId: 'jne-reg',
          paymentMethod: 'va_bca',
          remember: true,
        },
      }),
    });
    assert.equal(createRes.status, 201);
    const { order } = (await createRes.json()) as { order: Order };
    assert.equal(variant.reserved, startReserved + 1);

    // Expire via sandbox-action -> releases reserved stock
    const expireRes = await fetch(`${srv.baseUrl}/api/payments/${order.orderNo}/sandbox-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '081234567892', action: 'expire' }),
    });
    assert.equal(expireRes.status, 200);
    const expiredJson = (await expireRes.json()) as { order: Order };
    assert.equal(expiredJson.order.status, 'expired');
    assert.equal(variant.reserved, startReserved);

    // Settle on expired order -> 409 ORDER_NOT_PENDING
    const settleExpired = await fetch(`${srv.baseUrl}/api/payments/${order.orderNo}/sandbox-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '081234567892', action: 'settle' }),
    });
    assert.equal(settleExpired.status, 409);

    // Recreate -> re-reserves stock
    const recreateRes = await fetch(`${srv.baseUrl}/api/payments/${order.orderNo}/sandbox-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '081234567892', action: 'recreate', paymentMethod: 'qris' }),
    });
    assert.equal(recreateRes.status, 200);
    const recreatedJson = (await recreateRes.json()) as { order: Order };
    assert.equal(recreatedJson.order.status, 'pending_payment');
    assert.equal(variant.reserved, startReserved + 1);

    // Settle -> commits stock
    const settleRes = await fetch(`${srv.baseUrl}/api/payments/${order.orderNo}/sandbox-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '081234567892', action: 'settle' }),
    });
    assert.equal(settleRes.status, 200);
    const settledJson = (await settleRes.json()) as { order: Order };
    assert.equal(settledJson.order.status, 'paid');
    assert.equal(variant.reserved, startReserved);
    assert.equal(variant.stock, startStock - 1);
    assert.equal(arkan.soldCount, startSold + 1);

    // Sweeper expires past-due pending_payment order and releases stock
    const createRes2 = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ variantId: 'var-arkan-blk-m', qty: 1 }],
        checkout: {
          name: 'Zaidan',
          phone: '081234567893',
          areaCode: 'jks-kebayoran-baru',
          areaLabel: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)',
          city: 'Jakarta Selatan',
          district: 'Kebayoran Baru',
          postalCode: '12160',
          streetAddress: 'Jl. Antasari No. 9, Jakarta Selatan',
          shippingRateId: 'jne-reg',
          paymentMethod: 'qris',
          remember: true,
        },
      }),
    });
    assert.equal(createRes2.status, 201);
    const { order: order2 } = (await createRes2.json()) as { order: Order };
    assert.equal(variant.reserved, startReserved + 1);

    const liveOrder2 = db.getState().orders.find((o) => o.id === order2.id)!;
    liveOrder2.expiresAt = new Date(Date.now() - 10_000).toISOString();
    db.sweepExpiredOrders(true);
    assert.equal(liveOrder2.status, 'expired');
    assert.equal(liveOrder2.paymentStatus, 'expired');
    assert.equal(variant.reserved, startReserved);
    assert.ok(liveOrder2.events.some((e) => e.status === 'expired' && !/\bAnda\b/i.test(e.note)));
  } finally {
    await srv.close();
  }
});

test('PATCH /api/admin/orders/:id enforces stock state machine, restock note, and 409 ORDER_CLOSED', async () => {
  const srv = await startTestServer();
  try {
    const loginRes = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'AdminPassword123!' }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };

    const arkan = db.getState().products.find((p) => p.id === 'prod-arkan')!;
    const variant = arkan.variants.find((v) => v.id === 'var-arkan-blk-m')!;
    const startStock = variant.stock;
    const startSold = arkan.soldCount;

    const createRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ variantId: 'var-arkan-blk-m', qty: 2 }],
        checkout: {
          name: 'Admin Transition Test',
          phone: '081234567894',
          areaCode: 'jks-kebayoran-baru',
          areaLabel: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)',
          city: 'Jakarta Selatan',
          district: 'Kebayoran Baru',
          postalCode: '12160',
          streetAddress: 'Jl. Panglima Polim No. 7, Jakarta Selatan',
          shippingRateId: 'jne-reg',
          paymentMethod: 'qris',
          remember: true,
        },
      }),
    });
    assert.equal(createRes.status, 201);
    const { order } = (await createRes.json()) as { order: Order };

    // Jump pending_payment -> shipped (reserved -> committed)
    const shipRes = await fetch(`${srv.baseUrl}/api/admin/orders/${order.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: 'shipped', trackingNo: 'JNE999888' }),
    });
    assert.equal(shipRes.status, 200);
    const shippedJson = (await shipRes.json()) as { order: Order };
    assert.equal(shippedJson.order.status, 'shipped');
    assert.equal(shippedJson.order.paymentStatus, 'settlement');
    assert.equal(variant.reserved, 0);
    assert.equal(variant.stock, startStock - 2);
    assert.equal(arkan.soldCount, startSold + 2);

    // Cancel shipped order (committed -> released -> restock + event note)
    const cancelRes = await fetch(`${srv.baseUrl}/api/admin/orders/${order.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelledJson = (await cancelRes.json()) as { order: Order };
    assert.equal(cancelledJson.order.status, 'cancelled');
    assert.equal(variant.stock, startStock);
    assert.equal(arkan.soldCount, startSold);
    const lastEvt = cancelledJson.order.events[cancelledJson.order.events.length - 1];
    assert.ok(lastEvt.note.includes('Stok dikembalikan ke inventori.'));

    // Reopen cancelled order -> 409 ORDER_CLOSED
    const reopenRes = await fetch(`${srv.baseUrl}/api/admin/orders/${order.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: 'paid' }),
    });
    assert.equal(reopenRes.status, 409);
    const reopenJson = (await reopenRes.json()) as { code: string; message: string };
    assert.equal(reopenJson.code, 'ORDER_CLOSED');
    assert.ok(!/\bAnda\b/i.test(reopenJson.message));
  } finally {
    await srv.close();
  }
});
