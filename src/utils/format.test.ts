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
  computeBundlePricingSummary,
  calculateBundleDiscounts,
  filterProductsByOccasion,
  resolveAnnouncementText,
  isValidContactMapUrl,
  resolveContactMapEmbed,
} from './format.js';
import { classifyReviewTopics } from './reviews.js';
import { hydrateDatabaseState } from '../server/store.js';
import {
  detectMediaExtension,
  isValidVideoUrl,
  optionalVideoUrlSchema,
  reviewCreateSchema,
  VIDEO_UPLOAD_MAX_BYTES,
} from './schemas.js';
import type { Banner, Bundle, LookbookItem, Product, SiteSettings } from '../types/fazch.js';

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

test('computeBundlePricingSummary and calculateBundleDiscounts compute savings & server-side totals accurately (R5.3, R19.6)', () => {
  const products = [
    makeProduct({ id: 'prod-a', basePrice: 215000 }),
    makeProduct({ id: 'prod-b', basePrice: 165000 }),
    makeProduct({ id: 'prod-c', basePrice: 55000 }),
  ];

  const pctBundle: Bundle = {
    id: 'bnd-pct',
    slug: 'ayah-anak',
    title: 'Set Ayah & Anak',
    subtitle: 'Arkan + Rayyan',
    description: 'Set serasi',
    imageUrl: '',
    items: [
      { productId: 'prod-a', qty: 1 },
      { productId: 'prod-b', qty: 1 },
    ],
    discountPercent: 10,
    bundlePrice: null,
    sortOrder: 1,
    isActive: true,
    createdAt: '2026-11-29T00:00:00Z',
  };

  const fixedBundle: Bundle = {
    id: 'bnd-fixed',
    slug: 'hemat-peci',
    title: 'Paket Ibadah',
    subtitle: 'Arkan + Peci',
    description: 'Paket lengkap',
    imageUrl: '',
    items: [
      { productId: 'prod-a', qty: 1 },
      { productId: 'prod-c', qty: 1 },
    ],
    discountPercent: null,
    bundlePrice: 240000,
    sortOrder: 2,
    isActive: true,
    createdAt: '2026-11-29T00:00:00Z',
  };

  const summaryPct = computeBundlePricingSummary(pctBundle, products);
  assert.equal(summaryPct.normalTotal, 380000);
  assert.equal(summaryPct.finalPrice, 342000);
  assert.equal(summaryPct.savings, 38000);
  assert.equal(summaryPct.discountPct, 10);

  const summaryFixed = computeBundlePricingSummary(fixedBundle, products);
  assert.equal(summaryFixed.normalTotal, 270000);
  assert.equal(summaryFixed.finalPrice, 240000);
  assert.equal(summaryFixed.savings, 30000);

  // Cart contains 2x prod-a, 1x prod-b, 1x prod-c -> applies both bundles cleanly
  const discountResult = calculateBundleDiscounts({
    items: [
      { productId: 'prod-a', unitPrice: 215000, qty: 2 },
      { productId: 'prod-b', unitPrice: 165000, qty: 1 },
      { productId: 'prod-c', unitPrice: 55000, qty: 1 },
    ],
    bundles: [pctBundle, fixedBundle],
  });
  assert.equal(discountResult.bundleDiscount, 68000);
  assert.equal(discountResult.appliedBundles.length, 2);

  // Order total respects bundleDiscount before free-shipping threshold check
  const orderTotals = calculateOrderTotals({
    items: [
      { unitPrice: 215000, qty: 1 },
      { unitPrice: 55000, qty: 1 },
    ],
    bundleDiscount: 30000, // discountedSubtotal = 240000 (< 250000 threshold)
    shippingCost: 15000,
    freeShippingThreshold: 250000,
    freeShippingEnabled: true,
  });
  assert.equal(orderTotals.subtotal, 270000);
  assert.equal(orderTotals.bundleDiscount, 30000);
  assert.equal(orderTotals.discountedSubtotal, 240000);
  assert.equal(orderTotals.freeShippingApplied, false);
  assert.equal(orderTotals.total, 255000);
});

test('filterProductsByOccasion and resolveAnnouncementText behave reliably', () => {
  const products = [
    { ...makeProduct({ id: 'p1', isActive: true }), occasions: ['harian', 'shalat'] as const },
    { ...makeProduct({ id: 'p2', isActive: true }), occasions: ['formal', 'couple'] as const },
    { ...makeProduct({ id: 'p3', isActive: false }), occasions: ['shalat'] as const },
  ] as unknown as Product[];

  assert.deepEqual(
    filterProductsByOccasion(products, 'shalat').map((p) => p.id),
    ['p1']
  );
  assert.deepEqual(
    filterProductsByOccasion(products, 'couple').map((p) => p.id),
    ['p2']
  );

  const settingsBase: SiteSettings = {
    freeShippingThreshold: 250000,
    freeShippingEnabled: true,
    exchangePolicyEnabled: true,
    exchangePolicyDays: 7,
    exchangePolicySummary: 'Tukar 7 Hari',
    exchangePolicyTerms: '',
    contactEmail: 'halo@fazch.id',
    contactWhatsapp: '62812345',
    contactAddress: '',
    contactHours: '',
  };
  assert.match(resolveAnnouncementText(settingsBase), /Rp 250\.000/);
  assert.equal(
    resolveAnnouncementText({ ...settingsBase, announcementText: 'Koleksi Lebaran Kini Tersedia' }),
    'Koleksi Lebaran Kini Tersedia'
  );
});

test('hydrateDatabaseState preserves existing store records while hydrating new bundles, lookbooks & occasions', () => {
  const legacyProduct = makeProduct({ id: 'prod-arkan', name: 'Koko Arkan Legacy' });
  delete legacyProduct.occasions;

  const hydrated = hydrateDatabaseState({
    products: [legacyProduct],
    settings: {
      freeShippingThreshold: 300000,
      freeShippingEnabled: true,
      exchangePolicyEnabled: false,
      exchangePolicyDays: 7,
      exchangePolicySummary: 'Tukar',
      exchangePolicyTerms: '',
      contactEmail: 'halo@fazch.id',
      contactWhatsapp: '628111',
      contactAddress: 'Bandung',
      contactHours: '09-17',
    },
  });

  assert.equal(hydrated.settings.freeShippingThreshold, 300000);
  assert.ok(hydrated.settings.materialHighlight?.title);
  assert.ok(hydrated.bundles.length >= 2);
  assert.ok(hydrated.lookbooks.length >= 3);
  assert.ok(Array.isArray(hydrated.products[0].occasions));
  assert.ok(hydrated.products[0].occasions!.length > 0);
});

test('optionalVideoUrlSchema & detectMediaExtension validate video URLs and magic bytes safely', () => {
  assert.equal(isValidVideoUrl('/uploads/fazch-clip.mp4'), true);
  assert.equal(isValidVideoUrl('/uploads/fazch-clip.webm'), true);
  assert.equal(isValidVideoUrl('https://cdn.fazch.id/lookbook/friday.mp4?v=1'), true);
  assert.equal(isValidVideoUrl('/uploads/evil.svg'), false);
  assert.equal(isValidVideoUrl('http://insecure.example.com/clip.mp4'), false);
  assert.equal(isValidVideoUrl('javascript:alert(1)'), false);

  assert.equal(optionalVideoUrlSchema.parse(undefined), undefined);
  assert.equal(optionalVideoUrlSchema.parse(''), null);
  assert.equal(optionalVideoUrlSchema.parse('  /uploads/hero.mp4  '), '/uploads/hero.mp4');
  assert.equal(optionalVideoUrlSchema.safeParse('ftp://bad.example/a.mp4').success, false);

  // MP4 magic bytes: 4-byte size + 'ftyp' + 'isom'
  const mp4Buf = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  const mp4Detected = detectMediaExtension(mp4Buf, 'video/mp4');
  assert.ok(mp4Detected);
  assert.equal(mp4Detected.ext, 'mp4');
  assert.equal(mp4Detected.mediaType, 'video');
  assert.equal(mp4Detected.maxBytes, VIDEO_UPLOAD_MAX_BYTES);

  // WebM magic bytes: EBML 0x1A 0x45 0xDF 0xA3
  const webmBuf = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
  const webmDetected = detectMediaExtension(webmBuf, 'video/webm');
  assert.ok(webmDetected);
  assert.equal(webmDetected.ext, 'webm');
  assert.equal(webmDetected.mediaType, 'video');

  // Spoofed text masquerading as MP4 must be rejected
  const fakeBuf = new Uint8Array(Buffer.from('<html><script>alert(1)</script></html>'));
  assert.equal(detectMediaExtension(fakeBuf, 'video/mp4'), null);
  assert.equal(detectMediaExtension(fakeBuf, 'video/webm'), null);
});

test('hydrateDatabaseState preserves backward compatibility for legacy banners and lookbooks without videoUrl', () => {
  const legacyBanner: Banner = {
    id: 'ban-legacy-1',
    slot: 'hero',
    title: 'Hero Lama',
    subtitle: 'Tanpa videoUrl',
    imageUrl: '/assets/images/hero_fazch_editorial_1795944070562.jpg',
    ctaLabel: 'Belanja',
    ctaUrl: '/katalog',
    startsAt: '2026-01-01T00:00:00.000Z',
    endsAt: '2028-12-31T23:59:59.000Z',
    sortOrder: 1,
    isActive: true,
  };
  const videoBanner: Banner = {
    ...legacyBanner,
    id: 'ban-video-1',
    slot: 'promo',
    videoUrl: '/uploads/fazch-promo.mp4',
  };
  const legacyLookbook: LookbookItem = {
    id: 'look-legacy-1',
    title: 'Look Lama',
    caption: 'Tanpa videoUrl',
    imageUrl: '/assets/images/cat_muslim_pria_1795944069844.jpg',
    productIds: ['prod-arkan'],
    sortOrder: 1,
    isActive: true,
    createdAt: '2026-11-01T00:00:00.000Z',
  };
  const videoLookbook: LookbookItem = {
    ...legacyLookbook,
    id: 'look-video-1',
    videoUrl: '/uploads/fazch-look.webm',
  };

  const hydrated = hydrateDatabaseState({
    banners: [legacyBanner, videoBanner],
    lookbooks: [legacyLookbook, videoLookbook],
  });

  const hLegacyBan = hydrated.banners.find((b) => b.id === 'ban-legacy-1');
  const hVideoBan = hydrated.banners.find((b) => b.id === 'ban-video-1');
  assert.ok(hLegacyBan);
  assert.equal(hLegacyBan.videoUrl, undefined);
  assert.equal(hVideoBan?.videoUrl, '/uploads/fazch-promo.mp4');

  const hLegacyLook = hydrated.lookbooks.find((l) => l.id === 'look-legacy-1');
  const hVideoLook = hydrated.lookbooks.find((l) => l.id === 'look-video-1');
  assert.ok(hLegacyLook);
  assert.equal(hLegacyLook.videoUrl, undefined);
  assert.equal(hVideoLook?.videoUrl, '/uploads/fazch-look.webm');
});

test('reviewCreateSchema requires one valid rating and accepts optional text and photos', () => {
  const preview = 'f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1';
  for (const rating of [1, 5]) assert.ok(reviewCreateSchema.safeParse({ preview, rating }).success);
  for (const rating of [0, 6, 3.5, [1, 5], undefined]) {
    assert.equal(reviewCreateSchema.safeParse({ preview, rating }).success, false);
  }
  const valid = { preview, rating: 5, body: 'Bahannya adem sekali.' };
  assert.ok(reviewCreateSchema.safeParse(valid).success);
  assert.ok(reviewCreateSchema.safeParse({ ...valid, topics: ['Kualitas barang'] }).success);
  assert.equal(reviewCreateSchema.safeParse({ ...valid, authorName: 'Nama palsu' }).success, false);
  assert.equal(reviewCreateSchema.safeParse({ ...valid, variantLabel: 'Palsu' }).success, false);
  assert.equal(reviewCreateSchema.safeParse({ ...valid, body: '<>Ok' }).success, false);
});

test('classifyReviewTopics maps Indonesian positive and negative context locally (R28.1)', () => {
  assert.deepEqual(classifyReviewTopics(''), []);
  assert.deepEqual(classifyReviewTopics('Mantap banget, suka sekali!'), []);
  assert.deepEqual(classifyReviewTopics('Ulasan sintetis'), []);
  assert.deepEqual(classifyReviewTopics('Bahan linen adem dan kurir cepat sampai'), ['Kualitas barang', 'Pengiriman']);
  assert.deepEqual(classifyReviewTopics('Kain panas, jahitan lepas, kurir lambat dan paket telat'), ['Kualitas barang', 'Pengiriman']);
  assert.deepEqual(classifyReviewTopics('Packing kardus penyok dan plastik sobek'), ['Kemasan barang']);
  assert.deepEqual(classifyReviewTopics('Admin slow respon saat dichat'), ['Pelayanan penjual']);
  assert.deepEqual(classifyReviewTopics('Warna beda dengan foto di deskripsi, ukuran kekecilan'), ['Sesuai deskripsi']);
  assert.deepEqual(
    classifyReviewTopics('Bahan katun adem, admin ramah, packing rapi pakai box, ukuran sesuai foto, kurir J&T cepat'),
    ['Kualitas barang', 'Pelayanan penjual', 'Kemasan barang', 'Sesuai deskripsi', 'Pengiriman']
  );
});

test('resolveContactMapEmbed validates sources and falls back cleanly without guessing (R28.3)', () => {
  assert.equal(isValidContactMapUrl(''), true);
  assert.equal(isValidContactMapUrl('https://maps.google.com/?q=Jl.+Cisangkuy+No.+48,+Bandung'), true);
  assert.equal(isValidContactMapUrl('https://maps.app.goo.gl/abc123'), true);
  assert.equal(isValidContactMapUrl('javascript:alert(1)'), false);
  assert.equal(isValidContactMapUrl('http://maps.google.com/?q=Bandung'), false);
  assert.equal(isValidContactMapUrl('https://evil.example/maps'), false);

  const configured = resolveContactMapEmbed(
    'https://maps.google.com/?q=Jl.+Cisangkuy+No.+48,+Bandung',
    'Jl. Cisangkuy No. 48, Bandung'
  );
  assert.equal(configured.isInvalidUrl, false);
  assert.equal(
    configured.embedUrl,
    'https://www.google.com/maps?q=Jl.%20Cisangkuy%20No.%2048%2C%20Bandung&output=embed'
  );
  assert.equal(configured.openUrl, 'https://maps.google.com/?q=Jl.+Cisangkuy+No.+48,+Bandung');

  const directEmbed = resolveContactMapEmbed('https://www.google.com/maps/embed?pb=!1m18!1m12', 'Bandung');
  assert.equal(directEmbed.embedUrl, 'https://www.google.com/maps/embed?pb=!1m18!1m12');
  assert.equal(directEmbed.isInvalidUrl, false);

  const shortNoAddr = resolveContactMapEmbed('https://maps.app.goo.gl/xyz', '');
  assert.equal(shortNoAddr.embedUrl, null);
  assert.equal(shortNoAddr.openUrl, 'https://maps.app.goo.gl/xyz');

  const emptyBoth = resolveContactMapEmbed('', '');
  assert.deepEqual(emptyBoth, { embedUrl: null, openUrl: null, isInvalidUrl: false });

  const untrusted = resolveContactMapEmbed('https://evil.example/embed', 'Jl. Merdeka 1');
  assert.equal(untrusted.isInvalidUrl, true);
  assert.equal(untrusted.embedUrl, null);
  assert.equal(untrusted.openUrl, 'https://maps.google.com/?q=Jl.%20Merdeka%201');
});
