import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateCustomers,
  computeAdminOverviewMetrics,
  isBannerActiveInSlot,
  isPostPubliclyVisible,
} from './adminMetrics';
import type { Banner, BlogPost, Order, Product } from '../types/fazch';

function makeOrder(overrides: Partial<Order> & { id: string; orderNo: string }): Order {
  return {
    id: overrides.id,
    orderNo: overrides.orderNo,
    userId: overrides.userId ?? null,
    customerName: overrides.customerName ?? 'Pembeli Tamu',
    customerPhone: overrides.customerPhone ?? '081234567890',
    shippingAddress: overrides.shippingAddress ?? {
      areaCode: 'jks-tebet',
      areaLabel: 'Tebet, Jakarta Selatan',
      city: 'Jakarta Selatan',
      district: 'Tebet',
      postalCode: '12810',
      streetAddress: 'Jl. Tebet Raya No. 1',
    },
    courier: 'JNE',
    service: 'REG',
    estimatedArrival: 'Besok',
    shippingCost: 14000,
    freeShippingApplied: false,
    subtotal: overrides.subtotal ?? 215000,
    total: overrides.total ?? 229000,
    status: overrides.status ?? 'paid',
    paymentStatus: overrides.paymentStatus ?? 'settlement',
    paymentMethod: 'qris',
    paymentCode: 'QRIS-1',
    midtransOrderId: overrides.orderNo,
    expiresAt: '2026-11-30T00:00:00.000Z',
    trackingNo: null,
    createdAt: overrides.createdAt ?? '2026-11-28T10:00:00.000Z',
    items: overrides.items ?? [
      {
        variantId: 'v1',
        productId: 'prod-1',
        productSlug: 'koko-arkan',
        nameSnapshot: 'Koko Arkan',
        colorName: 'Hitam',
        size: 'L',
        imageUrl: '/src/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg',
        priceSnapshot: 215000,
        qty: 1,
      },
    ],
    events: [],
  };
}

test('isBannerActiveInSlot filters by slot, active flag, and schedule', () => {
  const now = new Date('2026-11-29T12:00:00.000Z').getTime();
  const base: Banner = {
    id: 'b1',
    slot: 'hero',
    eyebrow: 'Koleksi',
    title: 'Hero Utama',
    subtitle: 'Subjudul',
    imageUrl: '/src/assets/images/hero_fazch_editorial_1795944070562.jpg',
    ctaLabel: 'Belanja',
    ctaUrl: '/katalog',
    startsAt: '2026-11-01T00:00:00.000Z',
    endsAt: '2026-12-01T00:00:00.000Z',
    sortOrder: 1,
    isActive: true,
  };

  assert.equal(isBannerActiveInSlot(base, 'hero', now), true);
  assert.equal(isBannerActiveInSlot(base, 'promo', now), false);
  assert.equal(isBannerActiveInSlot({ ...base, isActive: false }, 'hero', now), false);
  assert.equal(
    isBannerActiveInSlot({ ...base, endsAt: '2026-11-20T00:00:00.000Z' }, 'hero', now),
    false
  );
});

test('isPostPubliclyVisible respects draft, scheduled future, and scheduled past posts', () => {
  const now = new Date('2026-11-29T12:00:00.000Z').getTime();
  const base: BlogPost = {
    id: 'p1',
    slug: 'artikel-test',
    title: 'Artikel Test',
    excerpt: 'Ringkasan',
    bodyMd: 'Isi artikel',
    coverUrl: '/src/assets/images/cat_muslim_pria_1795944069844.jpg',
    category: 'Tips',
    status: 'published',
    publishedAt: '2026-11-28T00:00:00.000Z',
    metaTitle: 'Meta',
    metaDesc: 'Desc',
    relatedProductSlugs: [],
  };

  assert.equal(isPostPubliclyVisible(base, now), true);
  assert.equal(isPostPubliclyVisible({ ...base, status: 'draft' }, now), false);
  assert.equal(
    isPostPubliclyVisible({ ...base, status: 'scheduled', publishedAt: '2026-11-29T10:00:00.000Z' }, now),
    true
  );
  assert.equal(
    isPostPubliclyVisible({ ...base, status: 'scheduled', publishedAt: '2026-12-02T00:00:00.000Z' }, now),
    false
  );
});

test('aggregateCustomers merges guest orders by normalized WhatsApp and registered accounts', () => {
  const orders: Order[] = [
    makeOrder({ id: 'o1', orderNo: 'FZC-1', customerPhone: '+62 812-3456-7890', total: 250000, paymentStatus: 'settlement' }),
    makeOrder({ id: 'o2', orderNo: 'FZC-2', customerPhone: '081234567890', total: 180000, paymentStatus: 'pending' }),
    makeOrder({ id: 'o3', orderNo: 'FZC-3', customerName: 'Budi', customerPhone: '081999888777', userId: 'u1', total: 300000, paymentStatus: 'settlement' }),
  ];
  const users = [
    {
      id: 'u1',
      email: 'budi@example.com',
      fullName: 'Budi Santoso',
      phone: '081999888777',
      createdAt: '2026-11-20T00:00:00.000Z',
    },
  ];

  const customers = aggregateCustomers(orders, users);
  assert.equal(customers.length, 2);
  const budi = customers.find((c) => c.phone === '081999888777');
  assert.ok(budi);
  assert.equal(budi.isGuest, false);
  assert.equal(budi.email, 'budi@example.com');
  assert.equal(budi.totalSpend, 300000);

  const guest = customers.find((c) => c.phone === '081234567890');
  assert.ok(guest);
  assert.equal(guest.isGuest, true);
  assert.equal(guest.orderCount, 2);
  assert.equal(guest.paidOrderCount, 1);
  assert.equal(guest.totalSpend, 250000);
});

test('computeAdminOverviewMetrics computes period KPIs, funnel steps, and regional breakdown without PII', () => {
  const nowMs = new Date('2026-11-29T12:00:00.000Z').getTime();
  const products: Product[] = [
    {
      id: 'prod-1',
      categoryId: 'cat-pria',
      categorySlug: 'muslim-pria',
      slug: 'koko-arkan',
      name: 'Koko Arkan',
      collectionLabel: 'Esensial',
      description: 'Desc',
      material: 'Linen',
      care: 'Cuci lembut',
      basePrice: 215000,
      comparePrice: null,
      weightGrams: 300,
      soldCount: 5,
      isActive: true,
      createdAt: '2026-11-01T00:00:00.000Z',
      images: [],
      variants: [
        {
          id: 'v1',
          productId: 'prod-1',
          colorName: 'Hitam',
          colorHex: '#1F1F1F',
          size: 'L',
          sku: 'SKU-1',
          price: null,
          stock: 2,
          reserved: 0,
        },
      ],
      reviews: [],
    },
  ];
  const orders: Order[] = [
    makeOrder({ id: 'o1', orderNo: 'FZC-1', total: 229000, createdAt: '2026-11-28T10:00:00.000Z' }),
    makeOrder({ id: 'o2', orderNo: 'FZC-OLD', total: 999000, createdAt: '2026-10-01T10:00:00.000Z' }),
  ];
  const analytics = [
    { event: 'view_item', payload: {}, timestamp: '2026-11-28T08:00:00.000Z' },
    { event: 'view_item', payload: {}, timestamp: '2026-11-28T08:05:00.000Z' },
    { event: 'add_to_cart', payload: {}, timestamp: '2026-11-28T08:10:00.000Z' },
    { event: 'begin_checkout', payload: {}, timestamp: '2026-11-28T08:15:00.000Z' },
    { event: 'payment_success', payload: {}, timestamp: '2026-11-28T08:20:00.000Z' },
  ];

  const m7 = computeAdminOverviewMetrics({ period: '7d', orders, products, analytics, nowMs });
  assert.equal(m7.totalOrders, 1);
  assert.equal(m7.paidOrders, 1);
  assert.equal(m7.totalRevenue, 229000);
  assert.equal(m7.averageOrderValue, 229000);
  assert.equal(m7.conversionRatePct, 50);
  assert.equal(m7.lowStockVariantsCount, 1);
  assert.equal(m7.funnelSteps.length, 4);
  assert.equal(m7.regions[0].region, 'Jakarta Selatan');

  const m90 = computeAdminOverviewMetrics({ period: '90d', orders, products, analytics, nowMs });
  assert.equal(m90.totalOrders, 2);
  assert.equal(m90.totalRevenue, 1228000);
});
