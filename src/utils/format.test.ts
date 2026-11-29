import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRupiah,
  normalizeWhatsapp,
  isValidWhatsapp,
  computeFreeShippingProgress,
  calculateOrderTotals,
  selectRecommendations,
  selectCartAddons,
  mergeLocalAndServerCart,
  mergeLocalAndServerWishlist,
  parseVersionedPayload,
  recommendSizeFromFit,
} from './format';
import type { Product } from '../types/fazch';

function makeProduct(overrides: Partial<Product> & { id: string }): Product {
  return {
    id: overrides.id,
    categoryId: overrides.categoryId ?? 'cat-pria',
    categorySlug: overrides.categorySlug ?? 'muslim-pria',
    slug: overrides.slug ?? overrides.id,
    name: overrides.name ?? `Produk ${overrides.id}`,
    collectionLabel: overrides.collectionLabel ?? 'Koleksi',
    description: 'Deskripsi',
    material: 'Katun Linen',
    care: 'Cuci lembut',
    basePrice: overrides.basePrice ?? 185000,
    comparePrice: null,
    weightGrams: 300,
    soldCount: overrides.soldCount ?? 10,
    isActive: overrides.isActive ?? true,
    createdAt: '2026-11-01T00:00:00.000Z',
    images: [],
    variants: overrides.variants ?? [
      {
        id: `${overrides.id}-v1`,
        productId: overrides.id,
        colorName: 'Hitam',
        colorHex: '#1F1F1F',
        size: 'M',
        sku: `SKU-${overrides.id}`,
        price: null,
        stock: 5,
        reserved: 0,
      },
    ],
    reviews: [],
  };
}

test('formatRupiah formats Indonesian currency consistently (R17.7)', () => {
  assert.equal(formatRupiah(125000), 'Rp 125.000');
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah(1250000), 'Rp 1.250.000');
  assert.equal(formatRupiah(45000.4), 'Rp 45.000');
});

test('WhatsApp normalization and Indonesian validation (R10.7)', () => {
  assert.equal(normalizeWhatsapp('+62 812-3456-7890'), '081234567890');
  assert.equal(normalizeWhatsapp('628123456789'), '08123456789');
  assert.equal(normalizeWhatsapp('0812 3456 7890'), '081234567890');
  assert.equal(isValidWhatsapp('081234567890'), true);
  assert.equal(isValidWhatsapp('+6281234567890'), true);
  assert.equal(isValidWhatsapp('0812345'), false); // too short
  assert.equal(isValidWhatsapp('0215551234'), false); // not mobile 08
  assert.equal(isValidWhatsapp('abc12345678'), false);
});

test('Free shipping progress and order totals stay consistent between cart & checkout (R9.5, R9.10)', () => {
  const below = computeFreeShippingProgress(185000, 250000, true);
  assert.equal(below.reached, false);
  assert.equal(below.remaining, 65000);
  assert.equal(below.percent, 74);

  const reached = computeFreeShippingProgress(260000, 250000, true);
  assert.equal(reached.reached, true);
  assert.equal(reached.remaining, 0);
  assert.equal(reached.percent, 100);

  const totalsBelow = calculateOrderTotals({
    items: [{ unitPrice: 185000, qty: 1 }],
    shippingCost: 15000,
    freeShippingThreshold: 250000,
    freeShippingEnabled: true,
  });
  assert.equal(totalsBelow.subtotal, 185000);
  assert.equal(totalsBelow.effectiveShippingCost, 15000);
  assert.equal(totalsBelow.freeShippingApplied, false);
  assert.equal(totalsBelow.total, 200000);

  const totalsFree = calculateOrderTotals({
    items: [{ unitPrice: 185000, qty: 2 }],
    shippingCost: 18000,
    freeShippingThreshold: 250000,
    freeShippingEnabled: true,
  });
  assert.equal(totalsFree.subtotal, 370000);
  assert.equal(totalsFree.effectiveShippingCost, 0);
  assert.equal(totalsFree.freeShippingApplied, true);
  assert.equal(totalsFree.total, 370000);
});

test('selectRecommendations prioritizes recent category and excludes cart items (R5)', () => {
  const products = [
    makeProduct({ id: 'p1', categorySlug: 'muslim-pria', soldCount: 50 }),
    makeProduct({ id: 'p2', categorySlug: 'muslim-anak', soldCount: 20 }),
    makeProduct({ id: 'p3', categorySlug: 'muslim-anak', soldCount: 15 }),
    makeProduct({ id: 'p4', categorySlug: 'muslim-pria', soldCount: 90 }),
  ];

  // With recent in muslim-anak, muslim-anak products rank first; p4 in cart is excluded
  const recs = selectRecommendations({
    products,
    recentIds: ['p2'],
    cartProductIds: ['p4'],
    excludeProductId: 'p2',
    max: 3,
  });
  assert.deepEqual(
    recs.map((p) => p.id),
    ['p3', 'p1']
  );

  // Without recent history, fallback to highest soldCount
  const fallback = selectRecommendations({
    products,
    recentIds: [],
    cartProductIds: [],
    max: 2,
  });
  assert.deepEqual(
    fallback.map((p) => p.id),
    ['p4', 'p1']
  );
});

test('selectCartAddons picks affordable items to close free-shipping gap (R5.6)', () => {
  const products = [
    makeProduct({ id: 'expensive', basePrice: 320000 }),
    makeProduct({ id: 'peci', basePrice: 45000 }),
    makeProduct({ id: 'sarung', basePrice: 89000 }),
  ];
  const addons = selectCartAddons({
    products,
    cartProductIds: [],
    remainingForFreeShipping: 65000,
    max: 2,
  });
  assert.deepEqual(
    addons.map((p) => p.id),
    ['peci', 'sarung']
  );
});

test('mergeLocalAndServerCart and wishlist merge without duplication (R14.5)', () => {
  const merged = mergeLocalAndServerCart(
    [
      { variantId: 'v1', qty: 3 },
      { variantId: 'v2', qty: 1 },
    ],
    [
      { variantId: 'v1', qty: 1 },
      { variantId: 'v3', qty: 2 },
    ]
  );
  const byId = Object.fromEntries(merged.map((m) => [m.variantId, m.qty]));
  assert.deepEqual(byId, { v1: 3, v2: 1, v3: 2 });

  const wishlist = mergeLocalAndServerWishlist(['p2', 'p1'], ['p1', 'p3']);
  assert.deepEqual(wishlist, ['p1', 'p3', 'p2']);
});

test('parseVersionedPayload handles valid, stale, and malformed payloads safely (R11.8)', () => {
  const valid = JSON.stringify({ version: 1, updatedAt: '2026-11-29T00:00:00Z', data: ['p1'] });
  assert.deepEqual(parseVersionedPayload(valid, 1, []), ['p1']);

  const stale = JSON.stringify({ version: 0, updatedAt: '2025-01-01T00:00:00Z', data: ['p1'] });
  assert.deepEqual(parseVersionedPayload(stale, 1, ['fallback']), ['fallback']);

  assert.deepEqual(parseVersionedPayload('{broken json', 1, ['fallback']), ['fallback']);
});

test('recommendSizeFromFit recommends reasonable adult and kids sizes (R8.9)', () => {
  assert.equal(recommendSizeFromFit(176, 70, false), 'L');
  assert.equal(recommendSizeFromFit(162, 55, false), 'S');
  assert.equal(recommendSizeFromFit(118, 22, true), '6T');
});
