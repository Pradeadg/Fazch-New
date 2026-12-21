// server.ts
import "dotenv/config";
import crypto7 from "node:crypto";
import fs5 from "node:fs";
import path4 from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { z as z6 } from "zod";

// src/utils/reviews.ts
var REVIEW_TOPICS = [
  "Kualitas barang",
  "Pelayanan penjual",
  "Kemasan barang",
  "Sesuai deskripsi",
  "Pengiriman"
];
var REVIEW_PHOTO_LIMIT = 3;
var REVIEW_PHOTO_BYTES = 5 * 1024 * 1024;
var REVIEW_SORTS = {
  helpful: "Paling membantu",
  newest: "Terbaru",
  highest: "Rating tertinggi",
  lowest: "Rating terendah"
};
var TOPIC_RULES = [
  {
    topic: "Kualitas barang",
    patterns: [
      /\b(bahan|bahannya|kain|kainnya|katun|linen|toyobo|madinah|serat|adem|sejuk|dingin|nyaman|lembut|halus|tebal|tipis|panas|gerah|kasar|kaku|nerawang|menerawang|jahitan|jahitannya|jahit|benang|obras|luntur|susut|mengecil|kusut|awet|kualitas|kualitasnya|murahan|premium|kancing|kancingnya|kerah|resleting|saku|kantong)\b/,
      /\bjahitan(?:nya)?\s+(?:rapi|rapih|kuat|bagus|jelek|kurang|lepas|berantakan)\b/,
      /\b(?:enak|nyaman|panas|gerah|gatal)\s+(?:dipakai|dipakainya|dipake|dipakenya|dikenakan)\b/,
      /\b(?:tidak|tak|gak|ga|nggak|kurang)\s+(?:adem|nyaman|lembut|halus|tebal|awet)\b/,
      /\b(?:baju|bajunya|kemeja|koko|kurta|celana|peci)\w*\s+(?:sobek|robek|cacat|bolong)\b/
    ]
  },
  {
    topic: "Pelayanan penjual",
    patterns: [
      /\b(penjual|penjualnya|seller|sellernya|admin|adminnya|cs|pelayanan|pelayanannya|layanan|layanannya|respon|respons|responnya|responsif|fast\s*respon|slow\s*respon|balas|membalas|balasannya|chat|dichat|komunikatif|ramah|sopan|judes|ketus|cuek|cepat\s+tanggap|tanggap|membantu|dibantu|amanah|penukaran|tukar\s+ukuran|retur)\b/,
      /\b(?:tidak|tak|gak|ga|nggak|kurang)\s+(?:ramah|sopan|responsif|membantu|tanggap)\b/
    ]
  },
  {
    topic: "Kemasan barang",
    patterns: [
      /\b(kemasan|kemasannya|kemas|dikemas|pengemasan|packaging|packing|packingnya|dipacking|kardus|kardusnya|dus|dusnya|box|kotak|plastik|polymailer|bubble\s*wrap|bubblewrap|bungkus|bungkusnya|dibungkus|pembungkus|terbungkus|segel|disegel|penyok|penyek|hangtag)\b/,
      /\b(?:paket|bungkus|kemasan|plastik|kardus|dus|box)\w*\s+(?:rapi|rapih|aman|tebal|bagus|penyok|sobek|robek|rusak|basah|terbuka|berantakan)\b/
    ]
  },
  {
    topic: "Sesuai deskripsi",
    patterns: [
      /\b(sesuai\s+(?:deskripsi|gambar|foto|iklan|katalog|pesanan|order|orderan|ekspektasi|harapan|ukuran|warna|model)|real\s*pict?|persis\s+(?:foto|gambar)|mirip\s+(?:foto|gambar)|sama\s+(?:seperti|dengan)\s+(?:foto|gambar|deskripsi)|deskripsi|ekspektasi|panduan\s+ukuran|size\s*chart)\b/,
      /\b(?:(?:tidak|tak|gak|ga|nggak|kurang)\s+sesuai|beda\s+(?:sama|dengan)\s+(?:foto|gambar|deskripsi|warna|ukuran)|warna\s+beda|ukuran\s+beda|salah\s+(?:kirim|ukuran|size|warna|barang)|keliru|kebesaran|kekecilan|kesempitan|kependekan|kepanjangan)\b/,
      /\b(?:ukuran|ukurannya|size|sizenya|warna|warnanya|model|modelnya)\s+(?:pas|sesuai|cocok|tepat|beda|salah|melenceng)\b/,
      /\bpas\s+(?:di\s+badan|dibadan|ukurannya|sizenya)\b/
    ]
  },
  {
    topic: "Pengiriman",
    patterns: [
      /\b(pengiriman|pengirimannya|kirim|dikirim|dikirimnya|pengantaran|diantar|kurir|kurirnya|ekspedisi|ekspedisinya|jne|jnt|sicepat|anteraja|pos\s+indonesia|ninja|gosend|grab|ongkir|ongkos\s+kirim|resi|fast\s+delivery|on\s*time|tepat\s+waktu)\b/,
      /\b(?:paket|barang|pesanan|orderan)\w*\s+(?:cepat\s+sampai|sampai\s+cepat|cepat\s+datang|cepat\s+nyampe|lama\s+sampai|lambat|telat|terlambat|molor|tertahan|nyasar|hilang|aman\s+sampai)\b/,
      /\b(?:sampai|sampainya|nyampe|nyampenya|datang|datangnya)\s+(?:cepat|cepet|kilat|lama|lambat|telat|terlambat|tepat\s+waktu)\b/,
      /\b(?:cepat|cepet)\s+(?:sampai|nyampe|dikirim|pengirimannya|datang)\b/,
      /\b(?:pengiriman|ekspedisi|kurir)\w*\s+(?:cepat|cepet|kilat|lama|lambat|telat|terlambat|molor|ramah|buruk)\b/
    ]
  }
];
function classifyReviewTopics(body) {
  const lower = body.toLowerCase();
  const normalized = lower.replace(/j\s*&\s*t/g, " jnt ").replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  return TOPIC_RULES.filter(({ patterns }) => patterns.some((pattern) => pattern.test(normalized))).map(
    ({ topic }) => topic
  );
}
function validPublicRating(review) {
  return (review.status === void 0 || review.status === "published") && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5;
}
function reviewSummary(reviews) {
  const ratings = reviews.filter(validPublicRating);
  const count = ratings.length;
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const review of ratings) distribution[review.rating]++;
  if (!count) return { count, avg: 0, percentage: null, category: null, distribution };
  const avg = Math.round(ratings.reduce((total, review) => total + review.rating, 0) * 10 / count) / 10;
  const percentage = Math.round(ratings.filter((review) => review.rating >= 4).length * 100 / count);
  const category = percentage >= 90 ? "Sangat puas" : percentage >= 70 ? "Puas" : percentage >= 55 ? "Cukup puas" : percentage >= 40 ? "Tidak puas" : percentage >= 30 ? "Mengecewakan" : "Sangat mengecewakan";
  return { count, avg, percentage, category, distribution };
}
function filterReviews(reviews, filters) {
  return reviews.filter(
    (review) => (!filters.photos || Boolean(review.photos?.length)) && (!filters.stars.length || filters.stars.includes(review.rating)) && (!filters.topics.length || filters.topics.some((topic) => review.topics?.includes(topic)))
  ).sort((a, b) => {
    const priority = {
      helpful: (b.helpful ?? 0) - (a.helpful ?? 0),
      newest: 0,
      highest: b.rating - a.rating,
      lowest: a.rating - b.rating
    }[filters.sort];
    return priority || Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id);
  });
}

// src/utils/format.ts
function normalizeWhatsapp(input) {
  const digits = input.replace(/[^\d+]/g, "").trim();
  if (digits.startsWith("+62")) {
    return `0${digits.slice(3).replace(/\D/g, "")}`;
  }
  if (digits.startsWith("62")) {
    return `0${digits.slice(2).replace(/\D/g, "")}`;
  }
  return digits.replace(/\D/g, "");
}
function isValidWhatsapp(input) {
  const normalized = normalizeWhatsapp(input);
  return /^08\d{8,11}$/.test(normalized);
}
function calculateOrderTotals(params) {
  const subtotal = params.items.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.unitPrice)) * Math.max(0, Math.floor(item.qty)),
    0
  );
  const bundleDiscount = Math.min(subtotal, Math.max(0, Math.round(params.bundleDiscount ?? 0)));
  const discountedSubtotal = Math.max(0, subtotal - bundleDiscount);
  const rawShipping = params.shippingCost !== null ? Math.max(0, Math.round(params.shippingCost)) : 0;
  const freeShippingApplied = params.freeShippingEnabled && params.freeShippingThreshold > 0 && discountedSubtotal >= params.freeShippingThreshold && params.shippingCost !== null;
  const effectiveShippingCost = freeShippingApplied ? 0 : rawShipping;
  const total = discountedSubtotal + effectiveShippingCost;
  return {
    subtotal,
    bundleDiscount,
    discountedSubtotal,
    shippingCost: rawShipping,
    effectiveShippingCost,
    freeShippingApplied,
    total
  };
}
function calculateBundleDiscounts(params) {
  const activeBundles = params.bundles.filter((b) => b.isActive && b.items.length > 0).slice().sort((a, b) => a.sortOrder - b.sortOrder);
  if (activeBundles.length === 0 || params.items.length === 0) {
    return { bundleDiscount: 0, appliedBundles: [] };
  }
  const unitPool = /* @__PURE__ */ new Map();
  for (const item of params.items) {
    if (item.qty <= 0) continue;
    const list = unitPool.get(item.productId) ?? [];
    for (let i = 0; i < item.qty; i += 1) {
      list.push(Math.max(0, Math.round(item.unitPrice)));
    }
    list.sort((a, b) => b - a);
    unitPool.set(item.productId, list);
  }
  const appliedBundles = [];
  let totalDiscount = 0;
  for (const bundle of activeBundles) {
    const reqCounts = /* @__PURE__ */ new Map();
    for (const bi of bundle.items) {
      reqCounts.set(bi.productId, (reqCounts.get(bi.productId) ?? 0) + Math.max(1, bi.qty));
    }
    let applications = 0;
    let bundleSavingsTotal = 0;
    while (true) {
      let canApply = true;
      for (const [pid, need] of reqCounts.entries()) {
        if ((unitPool.get(pid)?.length ?? 0) < need) {
          canApply = false;
          break;
        }
      }
      if (!canApply) break;
      let normalSetSum = 0;
      for (const [pid, need] of reqCounts.entries()) {
        const pool = unitPool.get(pid);
        for (let i = 0; i < need; i += 1) {
          normalSetSum += pool.shift() ?? 0;
        }
      }
      let singleSavings = 0;
      if (bundle.bundlePrice !== null && bundle.bundlePrice > 0 && bundle.bundlePrice < normalSetSum) {
        singleSavings = Math.max(0, normalSetSum - Math.round(bundle.bundlePrice));
      } else if (bundle.discountPercent !== null && bundle.discountPercent > 0) {
        const pct = Math.min(80, Math.max(1, bundle.discountPercent));
        singleSavings = Math.round(normalSetSum * pct / 100);
      }
      if (singleSavings <= 0) break;
      applications += 1;
      bundleSavingsTotal += singleSavings;
    }
    if (applications > 0 && bundleSavingsTotal > 0) {
      totalDiscount += bundleSavingsTotal;
      appliedBundles.push({
        bundleId: bundle.id,
        title: bundle.title,
        discountAmount: bundleSavingsTotal,
        applications
      });
    }
  }
  return { bundleDiscount: totalDiscount, appliedBundles };
}
function selectRecommendations(params) {
  const max = params.max ?? 6;
  const excluded = new Set(params.cartProductIds);
  if (params.excludeProductId) {
    excluded.add(params.excludeProductId);
  }
  const activeProducts = params.products.filter((p) => {
    if (!p.isActive || excluded.has(p.id)) return false;
    const totalAvailable = p.variants.reduce((sum, v) => sum + Math.max(0, v.stock - v.reserved), 0);
    return totalAvailable > 0;
  });
  const preferredCategories = /* @__PURE__ */ new Set();
  if (params.preferredCategorySlug) {
    preferredCategories.add(params.preferredCategorySlug);
  } else {
    for (const recentId of params.recentIds.slice(0, 3)) {
      const found = params.products.find((p) => p.id === recentId);
      if (found) preferredCategories.add(found.categorySlug);
    }
  }
  const prioritized = activeProducts.filter((p) => preferredCategories.has(p.categorySlug));
  const others = activeProducts.filter((p) => !preferredCategories.has(p.categorySlug));
  const byPopularity = (a, b) => b.soldCount - a.soldCount;
  prioritized.sort(byPopularity);
  others.sort(byPopularity);
  return [...prioritized, ...others].slice(0, max);
}
function mergeLocalAndServerCart(localItems, serverItems) {
  const map = /* @__PURE__ */ new Map();
  for (const item of serverItems) {
    if (item.qty > 0) map.set(item.variantId, Math.max(map.get(item.variantId) ?? 0, item.qty));
  }
  for (const item of localItems) {
    if (item.qty <= 0) continue;
    const prev = map.get(item.variantId) ?? 0;
    map.set(item.variantId, Math.max(prev, item.qty));
  }
  return Array.from(map.entries()).map(([variantId, qty]) => ({ variantId, qty }));
}
function mergeLocalAndServerWishlist(localIds, serverIds) {
  return Array.from(/* @__PURE__ */ new Set([...serverIds, ...localIds]));
}
var EMBED_MAP_HOSTS = /* @__PURE__ */ new Set([
  "google.com",
  "www.google.com",
  "maps.google.com",
  "maps.google.co.id",
  "www.google.co.id"
]);
var SHORT_MAP_HOSTS = /* @__PURE__ */ new Set(["maps.app.goo.gl", "goo.gl"]);
function parseGoogleMapsUrl(raw) {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (EMBED_MAP_HOSTS.has(host)) {
      if (host === "google.com" || host === "www.google.com" || host === "www.google.co.id") {
        if (!parsed.pathname.startsWith("/maps")) return null;
      }
      return { url: parsed, kind: "full" };
    }
    if (SHORT_MAP_HOSTS.has(host)) {
      if (host === "goo.gl" && !parsed.pathname.startsWith("/maps")) return null;
      if (host === "maps.app.goo.gl" && (!parsed.pathname || parsed.pathname === "/")) return null;
      return { url: parsed, kind: "short" };
    }
    return null;
  } catch {
    return null;
  }
}
function isValidContactMapUrl(value) {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return parseGoogleMapsUrl(trimmed) !== null;
}

// src/utils/adminMetrics.ts
var PERIOD_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90
};
var ALL_FUNNEL_KEYS = [
  "view_item",
  "add_to_cart",
  "wishlist_add",
  "view_cart",
  "begin_checkout",
  "add_shipping_info",
  "payment_initiated",
  "payment_success",
  "payment_expired",
  "promo_banner_click",
  "blog_view"
];
function isBannerActiveInSlot(banner, slot, nowMs = Date.now()) {
  if (slot && (banner.slot || "promo") !== slot) return false;
  if (!banner.isActive) return false;
  if (banner.startsAt) {
    const start = new Date(banner.startsAt).getTime();
    if (!Number.isNaN(start) && nowMs < start) return false;
  }
  if (banner.endsAt) {
    const end = new Date(banner.endsAt).getTime();
    if (!Number.isNaN(end) && nowMs > end) return false;
  }
  return true;
}
function isPostPubliclyVisible(post, nowMs = Date.now()) {
  if (post.status === "draft") return false;
  const pubMs = new Date(post.publishedAt).getTime();
  if (!Number.isNaN(pubMs) && pubMs > nowMs) return false;
  return post.status === "published" || post.status === "scheduled";
}
function aggregateCustomers(orders, users) {
  const map = /* @__PURE__ */ new Map();
  const userById = new Map(users.map((u) => [u.id, u]));
  const userByPhone = new Map(
    users.filter((u) => Boolean(u.phone)).map((u) => [normalizeWhatsapp(u.phone), u])
  );
  for (const user of users) {
    const normPhone = user.phone ? normalizeWhatsapp(user.phone) : "";
    const key = normPhone ? `phone:${normPhone}` : `user:${user.id}`;
    map.set(key, {
      key,
      userId: user.id,
      name: user.fullName || user.email,
      phone: normPhone || "-",
      email: user.email,
      isGuest: false,
      orderCount: 0,
      paidOrderCount: 0,
      totalSpend: 0,
      lastOrderAt: user.createdAt,
      lastOrderNo: "\u2014",
      orders: []
    });
  }
  for (const order of orders) {
    const normPhone = normalizeWhatsapp(order.customerPhone);
    const linkedUser = (order.userId ? userById.get(order.userId) : void 0) ?? userByPhone.get(normPhone);
    const key = normPhone ? `phone:${normPhone}` : order.userId ? `user:${order.userId}` : `order:${order.id}`;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        key,
        userId: linkedUser?.id ?? order.userId ?? null,
        name: linkedUser?.fullName || order.customerName,
        phone: normPhone || order.customerPhone,
        email: linkedUser?.email ?? null,
        isGuest: !linkedUser,
        orderCount: 0,
        paidOrderCount: 0,
        totalSpend: 0,
        lastOrderAt: order.createdAt,
        lastOrderNo: order.orderNo,
        orders: []
      };
      map.set(key, entry);
    }
    entry.orderCount += 1;
    const isPaid = order.paymentStatus === "settlement";
    if (isPaid) {
      entry.paidOrderCount += 1;
      entry.totalSpend += order.total;
    }
    if (new Date(order.createdAt).getTime() >= new Date(entry.lastOrderAt).getTime() || entry.lastOrderNo === "\u2014") {
      entry.lastOrderAt = order.createdAt;
      entry.lastOrderNo = order.orderNo;
      if (!entry.name || entry.name === entry.email) {
        entry.name = order.customerName;
      }
    }
    entry.orders.push({
      id: order.id,
      orderNo: order.orderNo,
      total: order.total,
      status: order.status,
      paymentStatus: order.paymentStatus,
      createdAt: order.createdAt
    });
  }
  const list = Array.from(map.values());
  for (const c of list) {
    c.orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  return list.sort((a, b) => {
    const spendDiff = b.totalSpend - a.totalSpend;
    if (spendDiff !== 0) return spendDiff;
    return new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime();
  });
}
function computeAdminOverviewMetrics(params) {
  const days = PERIOD_DAYS[params.period] ?? 30;
  const nowMs = params.nowMs ?? Date.now();
  const cutoffMs = nowMs - days * 864e5;
  const periodAnalytics = params.analytics.filter((rec) => {
    const ts = new Date(rec.timestamp).getTime();
    return Number.isNaN(ts) || ts >= cutoffMs;
  });
  const periodOrders = params.orders.filter((ord) => {
    const ts = new Date(ord.createdAt).getTime();
    return Number.isNaN(ts) || ts >= cutoffMs;
  });
  const counts = Object.fromEntries(ALL_FUNNEL_KEYS.map((k) => [k, 0]));
  for (const rec of periodAnalytics) {
    counts[rec.event] = (counts[rec.event] ?? 0) + 1;
  }
  const paidOrdersList = periodOrders.filter((o) => o.paymentStatus === "settlement");
  const totalRevenue = paidOrdersList.reduce((sum, o) => sum + o.total, 0);
  const paidOrders = paidOrdersList.length;
  const averageOrderValue = paidOrders > 0 ? Math.round(totalRevenue / paidOrders) : 0;
  const views = counts.view_item;
  const checkouts = counts.begin_checkout;
  const paidEvents = Math.max(counts.payment_success, paidOrders);
  const conversionRatePct = views > 0 ? Number((paidEvents / views * 100).toFixed(1)) : 0;
  const cartAbandonmentRatePct = checkouts > 0 ? Number((Math.max(0, (checkouts - paidEvents) / checkouts) * 100).toFixed(1)) : 0;
  const funnelRaw = [
    { event: "view_item", label: "Lihat Produk", count: counts.view_item },
    { event: "add_to_cart", label: "Tambah Keranjang", count: counts.add_to_cart },
    { event: "begin_checkout", label: "Mulai Checkout", count: counts.begin_checkout },
    { event: "payment_success", label: "Pembayaran Sukses", count: paidEvents }
  ];
  const funnelSteps = funnelRaw.map((step, idx) => {
    const prev = idx === 0 ? Math.max(1, step.count) : Math.max(1, funnelRaw[idx - 1].count);
    const rate = idx === 0 ? step.count > 0 ? 100 : 0 : Math.min(100, Math.round(step.count / prev * 100));
    return {
      ...step,
      stepRatePct: rate
    };
  });
  const bucketCount = params.period === "7d" ? 7 : 14;
  const bucketDays = params.period === "90d" ? Math.ceil(90 / bucketCount) : params.period === "30d" ? Math.ceil(30 / bucketCount) : 1;
  const trend = [];
  const fmtShort = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
  for (let i = bucketCount - 1; i >= 0; i--) {
    const bucketEnd = nowMs - i * bucketDays * 864e5;
    const bucketStart = bucketEnd - bucketDays * 864e5;
    const bucketOrders = periodOrders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return t >= bucketStart && t <= bucketEnd;
    });
    const bucketPaid = bucketOrders.filter((o) => o.paymentStatus === "settlement");
    trend.push({
      date: new Date(bucketEnd).toISOString().slice(0, 10),
      label: fmtShort.format(new Date(bucketEnd)),
      orders: bucketOrders.length,
      paidOrders: bucketPaid.length,
      revenue: bucketPaid.reduce((s, o) => s + o.total, 0)
    });
  }
  const productAgg = /* @__PURE__ */ new Map();
  for (const p of params.products) {
    productAgg.set(p.id, {
      productId: p.id,
      name: p.name,
      categorySlug: p.categorySlug,
      unitsSold: 0,
      revenue: 0,
      imageUrl: p.images[0]?.url || ""
    });
  }
  for (const order of paidOrdersList) {
    for (const item of order.items) {
      const existing = productAgg.get(item.productId) ?? {
        productId: item.productId,
        name: item.nameSnapshot,
        categorySlug: "muslim-pria",
        unitsSold: 0,
        revenue: 0,
        imageUrl: item.imageUrl
      };
      existing.unitsSold += item.qty;
      existing.revenue += item.priceSnapshot * item.qty;
      productAgg.set(item.productId, existing);
    }
  }
  const topProducts = Array.from(productAgg.values()).map((agg) => {
    const catalogProd = params.products.find((p) => p.id === agg.productId);
    if (agg.unitsSold === 0 && catalogProd && catalogProd.soldCount > 0) {
      return {
        ...agg,
        unitsSold: catalogProd.soldCount,
        revenue: catalogProd.soldCount * catalogProd.basePrice
      };
    }
    return agg;
  }).sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold).slice(0, 5);
  const regionMap = /* @__PURE__ */ new Map();
  for (const ord of periodOrders) {
    const city = ord.shippingAddress?.city?.trim() || "Lainnya";
    const cur = regionMap.get(city) ?? { orders: 0, revenue: 0 };
    cur.orders += 1;
    if (ord.paymentStatus === "settlement") cur.revenue += ord.total;
    regionMap.set(city, cur);
  }
  const totalRegionOrders = Math.max(1, periodOrders.length);
  const regions = Array.from(regionMap.entries()).map(([region, stat]) => ({
    region,
    orders: stat.orders,
    revenue: stat.revenue,
    sharePct: Math.round(stat.orders / totalRegionOrders * 100)
  })).sort((a, b) => b.orders - a.orders || b.revenue - a.revenue).slice(0, 6);
  const pendingOrders = params.orders.filter(
    (o) => o.status === "pending_payment" || o.status === "paid" || o.status === "processing"
  ).length;
  let lowStockVariantsCount = 0;
  for (const p of params.products) {
    if (!p.isActive) continue;
    for (const v of p.variants) {
      if (Math.max(0, v.stock - v.reserved) <= 3) lowStockVariantsCount += 1;
    }
  }
  return {
    period: params.period,
    counts,
    conversionRatePct,
    cartAbandonmentRatePct,
    totalOrders: periodOrders.length,
    paidOrders,
    totalRevenue,
    averageOrderValue,
    pendingOrders,
    lowStockVariantsCount,
    funnelSteps,
    trend,
    topProducts,
    regions
  };
}

// src/utils/schemas.ts
import { z } from "zod";
var whatsappSchema = z.string().trim().min(1, "Nomor WhatsApp wajib diisi").refine(isValidWhatsapp, "Gunakan nomor WhatsApp Indonesia yang valid (10\u201313 digit, mis. 081234567890)").transform(normalizeWhatsapp);
function isValidMediaUrl(url) {
  const u = url.trim();
  return u.startsWith("/assets/images/") || u.startsWith("/src/assets/images/") || u.startsWith("/uploads/") || u.startsWith("https://");
}
var mediaUrlSchema = z.string().trim().refine(isValidMediaUrl, "URL gambar harus berasal dari upload studio (/uploads/), aset lokal (/assets/images/), atau https://");
function isValidVideoUrl(url) {
  const u = url.trim();
  if (!u || /\s/.test(u)) return false;
  if (u.startsWith("/uploads/") || u.startsWith("/assets/") || u.startsWith("/src/assets/")) {
    return /\.(mp4|webm)(\?.*)?$/i.test(u);
  }
  if (u.startsWith("https://")) {
    try {
      const parsed = new URL(u);
      return parsed.protocol === "https:";
    } catch {
      return false;
    }
  }
  return false;
}
var optionalVideoUrlSchema = z.union([
  z.literal(""),
  z.null(),
  z.string().trim().refine(
    isValidVideoUrl,
    "URL video harus berformat .mp4 / .webm dari /uploads/ atau URL https:// yang valid"
  )
]).optional().transform((val) => {
  if (val === void 0) return void 0;
  if (val === null) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
});
var IMAGE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
var VIDEO_UPLOAD_MAX_BYTES = 15 * 1024 * 1024;
function detectMediaExtension(buf, mimeType) {
  if (mimeType === "image/jpeg" && buf.length >= 3 && buf[0] === 255 && buf[1] === 216 && buf[2] === 255) {
    return { ext: "jpg", mediaType: "image", maxBytes: IMAGE_UPLOAD_MAX_BYTES };
  }
  if (mimeType === "image/png" && buf.length >= 8 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71) {
    return { ext: "png", mediaType: "image", maxBytes: IMAGE_UPLOAD_MAX_BYTES };
  }
  if (mimeType === "image/webp" && buf.length >= 12 && String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) === "RIFF" && String.fromCharCode(buf[8], buf[9], buf[10], buf[11]) === "WEBP") {
    return { ext: "webp", mediaType: "image", maxBytes: IMAGE_UPLOAD_MAX_BYTES };
  }
  if (mimeType === "video/mp4" && buf.length >= 12 && String.fromCharCode(buf[4], buf[5], buf[6], buf[7]) === "ftyp") {
    return { ext: "mp4", mediaType: "video", maxBytes: VIDEO_UPLOAD_MAX_BYTES };
  }
  if (mimeType === "video/webm" && buf.length >= 8 && buf[0] === 26 && buf[1] === 69 && buf[2] === 223 && buf[3] === 163) {
    return { ext: "webm", mediaType: "video", maxBytes: VIDEO_UPLOAD_MAX_BYTES };
  }
  return null;
}
var checkoutFormSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(80, "Nama terlalu panjang"),
  phone: whatsappSchema,
  areaCode: z.string().trim().min(1, "Pilih kelurahan/kecamatan/kota tujuan"),
  areaLabel: z.string().trim().min(1, "Pilih kelurahan/kecamatan/kota tujuan"),
  city: z.string().trim().min(1),
  district: z.string().trim().min(1),
  postalCode: z.string().trim().min(4),
  streetAddress: z.string().trim().min(10, "Masukkan alamat lengkap (jalan, nomor rumah, RT/RW, patokan)").max(300, "Alamat terlalu panjang"),
  shippingRateId: z.string().trim().min(1, "Pilih metode pengiriman"),
  paymentMethod: z.enum([
    "qris",
    "va_bca",
    "va_mandiri",
    "va_bri",
    "va_bni",
    "ewallet_gopay",
    "ewallet_shopeepay",
    "ewallet_dana"
  ]),
  remember: z.boolean().default(true)
});
var trackOrderSchema = z.object({
  orderNo: z.string().trim().min(4, "Masukkan nomor pesanan yang valid").max(40),
  phone: whatsappSchema
});
var registerSchema = z.object({
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  phone: whatsappSchema,
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(72)
});
var loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  password: z.string().min(1, "Kata sandi wajib diisi")
});
var changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Kata sandi lama wajib diisi"),
  newPassword: z.string().min(8, "Kata sandi baru minimal 8 karakter").max(72),
  confirmPassword: z.string().min(1, "Konfirmasi kata sandi wajib diisi")
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Konfirmasi kata sandi tidak cocok",
  path: ["confirmPassword"]
});
var newsletterSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid").toLowerCase()
});
var photoSchema = z.object({
  data: z.string().max(4 * Math.ceil(REVIEW_PHOTO_BYTES / 3)).regex(/^[A-Za-z0-9+/]+={0,2}$/)
});
var reviewCreateSchema = z.object({
  preview: z.uuid(),
  rating: z.number().int().min(1).max(5),
  // Client-supplied topics are accepted only to be ignored; server derives canonical topics from body (R28.1).
  topics: z.unknown().optional(),
  body: z.string().max(2e3).default("").transform((value) => value.replace(/[\0<>]/g, "").trim()).refine((value) => !value.length || value.length >= 5 && value.length <= 1e3),
  photos: z.array(photoSchema).max(REVIEW_PHOTO_LIMIT).default([])
}).strict();

// src/server/shipping.ts
var AREAS = [
  { code: "jks-kebayoran-baru", label: "Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)", subdistrict: "Melawai", district: "Kebayoran Baru", city: "Jakarta Selatan", province: "DKI Jakarta", postalCode: "12160", zone: "jabodetabek" },
  { code: "jks-tebet", label: "Tebet, Jakarta Selatan, DKI Jakarta (12810)", subdistrict: "Tebet Barat", district: "Tebet", city: "Jakarta Selatan", province: "DKI Jakarta", postalCode: "12810", zone: "jabodetabek" },
  { code: "jkp-menteng", label: "Menteng, Jakarta Pusat, DKI Jakarta (10310)", subdistrict: "Menteng", district: "Menteng", city: "Jakarta Pusat", province: "DKI Jakarta", postalCode: "10310", zone: "jabodetabek" },
  { code: "jkb-kebon-jeruk", label: "Kebon Jeruk, Jakarta Barat, DKI Jakarta (11530)", subdistrict: "Kebon Jeruk", district: "Kebon Jeruk", city: "Jakarta Barat", province: "DKI Jakarta", postalCode: "11530", zone: "jabodetabek" },
  { code: "jkt-rawamangun", label: "Pulo Gadung, Jakarta Timur, DKI Jakarta (13220)", subdistrict: "Rawamangun", district: "Pulo Gadung", city: "Jakarta Timur", province: "DKI Jakarta", postalCode: "13220", zone: "jabodetabek" },
  { code: "dpk-margonda", label: "Beji, Kota Depok, Jawa Barat (16424)", subdistrict: "Kemiri Muka", district: "Beji", city: "Kota Depok", province: "Jawa Barat", postalCode: "16424", zone: "jabodetabek" },
  { code: "tng-bsd", label: "Serpong, Tangerang Selatan, Banten (15310)", subdistrict: "Rawa Buntu", district: "Serpong", city: "Tangerang Selatan", province: "Banten", postalCode: "15310", zone: "jabodetabek" },
  { code: "bks-bekasi-selatan", label: "Bekasi Selatan, Kota Bekasi, Jawa Barat (17141)", subdistrict: "Pekayon Jaya", district: "Bekasi Selatan", city: "Kota Bekasi", province: "Jawa Barat", postalCode: "17141", zone: "jabodetabek" },
  { code: "bgr-bogor-tengah", label: "Bogor Tengah, Kota Bogor, Jawa Barat (16122)", subdistrict: "Pabaton", district: "Bogor Tengah", city: "Kota Bogor", province: "Jawa Barat", postalCode: "16122", zone: "jabodetabek" },
  { code: "bdg-bandung-wetan", label: "Bandung Wetan, Kota Bandung, Jawa Barat (40114)", subdistrict: "Cihapit", district: "Bandung Wetan", city: "Kota Bandung", province: "Jawa Barat", postalCode: "40114", zone: "jawa" },
  { code: "bdg-coblong", label: "Coblong, Kota Bandung, Jawa Barat (40132)", subdistrict: "Dago", district: "Coblong", city: "Kota Bandung", province: "Jawa Barat", postalCode: "40132", zone: "jawa" },
  { code: "smg-semarang-tengah", label: "Semarang Tengah, Kota Semarang, Jawa Tengah (50132)", subdistrict: "Pekunden", district: "Semarang Tengah", city: "Kota Semarang", province: "Jawa Tengah", postalCode: "50132", zone: "jawa" },
  { code: "yog-sleman", label: "Depok, Kabupaten Sleman, DI Yogyakarta (55281)", subdistrict: "Caturtunggal", district: "Depok", city: "Kab. Sleman", province: "DI Yogyakarta", postalCode: "55281", zone: "jawa" },
  { code: "sby-gubeng", label: "Gubeng, Kota Surabaya, Jawa Timur (60281)", subdistrict: "Airlangga", district: "Gubeng", city: "Kota Surabaya", province: "Jawa Timur", postalCode: "60281", zone: "jawa" },
  { code: "mlg-klojen", label: "Klojen, Kota Malang, Jawa Timur (65111)", subdistrict: "Kauman", district: "Klojen", city: "Kota Malang", province: "Jawa Timur", postalCode: "65111", zone: "jawa" },
  { code: "dps-denpasar-selatan", label: "Denpasar Selatan, Kota Denpasar, Bali (80224)", subdistrict: "Sanur", district: "Denpasar Selatan", city: "Kota Denpasar", province: "Bali", postalCode: "80224", zone: "sumatra_bali" },
  { code: "mdn-medan-baru", label: "Medan Baru, Kota Medan, Sumatera Utara (20154)", subdistrict: "Petisah Hulu", district: "Medan Baru", city: "Kota Medan", province: "Sumatera Utara", postalCode: "20154", zone: "sumatra_bali" },
  { code: "plg-ilir-timur", label: "Ilir Timur I, Kota Palembang, Sumatera Selatan (30126)", subdistrict: "20 Ilir D-I", district: "Ilir Timur I", city: "Kota Palembang", province: "Sumatera Selatan", postalCode: "30126", zone: "sumatra_bali" },
  { code: "mks-panakkukang", label: "Panakkukang, Kota Makassar, Sulawesi Selatan (90231)", subdistrict: "Masale", district: "Panakkukang", city: "Kota Makassar", province: "Sulawesi Selatan", postalCode: "90231", zone: "luar_jawa" },
  { code: "bpn-balikpapan-selatan", label: "Balikpapan Selatan, Kota Balikpapan, Kalimantan Timur (76114)", subdistrict: "Sepinggan", district: "Balikpapan Selatan", city: "Kota Balikpapan", province: "Kalimantan Timur", postalCode: "76114", zone: "luar_jawa" },
  // EC-8 remote area example returning alternative postal service
  { code: "natuna-bunguran", label: "Bunguran Timur, Kab. Natuna, Kepulauan Riau (29783)", subdistrict: "Ranai", district: "Bunguran Timur", city: "Kab. Natuna", province: "Kepulauan Riau", postalCode: "29783", zone: "terpencil" }
];
function formatArrivalRange(minDays, maxDays) {
  const now = /* @__PURE__ */ new Date();
  const minDate = new Date(now.getTime() + minDays * 864e5);
  const maxDate = new Date(now.getTime() + maxDays * 864e5);
  const fmtDay = (d) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(d);
  if (minDays === maxDays) {
    return `Estimasi tiba ${fmtDay(minDate)}`;
  }
  return `Estimasi tiba ${fmtDay(minDate)} \u2013 ${fmtDay(maxDate)}`;
}
var IndonesiaShippingProvider = class {
  async searchAreas(query) {
    const q = query.trim().toLowerCase();
    if (!q) return AREAS.slice(0, 8);
    return AREAS.filter(
      (a) => a.label.toLowerCase().includes(q) || a.district.toLowerCase().includes(q) || a.city.toLowerCase().includes(q) || a.postalCode.includes(q) || a.province.toLowerCase().includes(q)
    ).slice(0, 10);
  }
  async getAreaByCode(code) {
    return AREAS.find((a) => a.code === code) ?? null;
  }
  async getRates(areaCode, weightGrams) {
    const area = await this.getAreaByCode(areaCode);
    if (!area) {
      throw new Error("AREA_NOT_FOUND");
    }
    const kg = Math.max(1, Math.ceil(weightGrams / 1e3));
    if (area.zone === "terpencil") {
      return {
        area,
        outOfStandardCoverage: true,
        rates: [
          {
            id: "pos-reguler",
            courier: "Pos Indonesia",
            service: "Pos Reguler (Layanan Alternatif)",
            description: "Layanan jangkauan pulau terluar, lacak resi penuh.",
            cost: 42e3 * kg,
            etdMinDays: 6,
            etdMaxDays: 9,
            estimatedArrivalLabel: formatArrivalRange(6, 9),
            isFallback: true
          }
        ]
      };
    }
    const baseByZone = {
      jabodetabek: { reg: 14e3, fast: 24e3, eco: 1e4, etdReg: [1, 2], etdFast: [1, 1] },
      jawa: { reg: 16e3, fast: 28e3, eco: 12e3, etdReg: [2, 3], etdFast: [1, 2] },
      sumatra_bali: { reg: 26e3, fast: 42e3, eco: 19e3, etdReg: [3, 4], etdFast: [2, 3] },
      luar_jawa: { reg: 35e3, fast: 54e3, eco: 27e3, etdReg: [4, 6], etdFast: [2, 3] }
    };
    const z7 = baseByZone[area.zone];
    const rates = [
      {
        id: "jne-reg",
        courier: "JNE",
        service: "REG",
        description: "Pengiriman standar terpercaya dengan pelacakan penuh.",
        cost: z7.reg * kg,
        etdMinDays: z7.etdReg[0],
        etdMaxDays: z7.etdReg[1],
        estimatedArrivalLabel: formatArrivalRange(z7.etdReg[0], z7.etdReg[1])
      },
      {
        id: "jnt-ez",
        courier: "J&T Express",
        service: "EZ",
        description: "Pick-up harian setiap sore, cocok untuk pengiriman rutin.",
        cost: (z7.reg + 1e3) * kg,
        etdMinDays: z7.etdReg[0],
        etdMaxDays: z7.etdReg[1],
        estimatedArrivalLabel: formatArrivalRange(z7.etdReg[0], z7.etdReg[1])
      },
      {
        id: "sicepat-best",
        courier: "SiCepat",
        service: "BEST",
        description: "Prioritas cepat untuk kebutuhan mendesak.",
        cost: z7.fast * kg,
        etdMinDays: z7.etdFast[0],
        etdMaxDays: z7.etdFast[1],
        estimatedArrivalLabel: formatArrivalRange(z7.etdFast[0], z7.etdFast[1])
      },
      {
        id: "anteraja-eco",
        courier: "AnterAja",
        service: "Economy",
        description: "Tarif hemat untuk pengiriman non-mendesak.",
        cost: z7.eco * kg,
        etdMinDays: z7.etdReg[0] + 2,
        etdMaxDays: z7.etdReg[1] + 2,
        estimatedArrivalLabel: formatArrivalRange(z7.etdReg[0] + 2, z7.etdReg[1] + 2)
      }
    ];
    return { area, rates, outOfStandardCoverage: false };
  }
};
var shippingProvider = new IndonesiaShippingProvider();

// src/server/store.ts
import crypto3 from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// src/server/seedData.ts
var IMG = {
  hero: "/assets/images/hero_fazch_editorial_1795944070562.jpg",
  catPria: "/assets/images/cat_muslim_pria_1795944069844.jpg",
  catAnak: "/assets/images/cat_muslim_anak_1795944071571.jpg",
  kurtaCharcoal: "/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg",
  kokoIvory: "/assets/images/prod_koko_linen_ivory_1795944073519.jpg",
  anakTaupe: "/assets/images/prod_koko_anak_taupe_1795944073224.jpg"
};
function createSeedCategories() {
  return [
    {
      id: "cat-pria",
      slug: "muslim-pria",
      name: "Busana Muslim Pria",
      description: "Koko modern, kurta linen, dan jubah berpotongan bersih untuk ibadah serta aktivitas harian.",
      imageUrl: IMG.catPria,
      sortOrder: 1,
      isActive: true
    },
    {
      id: "cat-anak",
      slug: "muslim-anak",
      name: "Busana Muslim Anak",
      description: "Setelan koko dan kurta anak berbahan katun lembut yang sejuk dan nyaman bergerak.",
      imageUrl: IMG.catAnak,
      sortOrder: 2,
      isActive: true
    }
  ];
}
function createSeedProducts() {
  return [
    {
      id: "prod-arkan",
      categoryId: "cat-pria",
      categorySlug: "muslim-pria",
      slug: "koko-kurta-linen-arkan",
      name: "Koko Kurta Linen Arkan",
      collectionLabel: "Esensial Pria",
      description: "Kurta pria berpotongan minimalis dengan kerah mandarin rendah dan kancing tersembunyi. Dirancang untuk siluet rapi dari ibadah harian hingga silaturahmi formal.",
      material: "100% Katun Linen Jepang 165 GSM \u2014 ringan, menyerap keringat, bertekstur halus.",
      care: "Cuci terpisah dengan air dingin dan deterjen lembut. Jemur di tempat teduh, setrika suhu sedang dari sisi dalam.",
      modelNote: "Model TB 176 cm / BB 70 kg memakai size L",
      basePrice: 215e3,
      comparePrice: 245e3,
      weightGrams: 340,
      occasions: ["shalat", "formal", "couple"],
      soldCount: 148,
      isActive: true,
      createdAt: "2026-11-24T08:00:00.000Z",
      images: [
        { id: "img-arkan-1", url: IMG.kurtaCharcoal, alt: "Koko Kurta Linen Arkan warna Hitam Arang tampak depan", sortOrder: 1 },
        { id: "img-arkan-2", url: IMG.catPria, alt: "Koko Kurta Linen Arkan dikenakan model studio", sortOrder: 2 },
        { id: "img-arkan-3", url: IMG.kokoIvory, alt: "Koko Kurta Linen Arkan varian Putih Tulang", sortOrder: 3 }
      ],
      variants: [
        { id: "var-arkan-blk-s", productId: "prod-arkan", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "S", sku: "FZC-ARK-BLK-S", price: null, stock: 8, reserved: 0 },
        { id: "var-arkan-blk-m", productId: "prod-arkan", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "M", sku: "FZC-ARK-BLK-M", price: null, stock: 12, reserved: 0 },
        { id: "var-arkan-blk-l", productId: "prod-arkan", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "L", sku: "FZC-ARK-BLK-L", price: null, stock: 3, reserved: 0 },
        { id: "var-arkan-blk-xl", productId: "prod-arkan", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "XL", sku: "FZC-ARK-BLK-XL", price: null, stock: 0, reserved: 0 },
        { id: "var-arkan-brn-m", productId: "prod-arkan", colorName: "Cokelat Tanah", colorHex: "#96734F", size: "M", sku: "FZC-ARK-BRN-M", price: null, stock: 7, reserved: 0 },
        { id: "var-arkan-brn-l", productId: "prod-arkan", colorName: "Cokelat Tanah", colorHex: "#96734F", size: "L", sku: "FZC-ARK-BRN-L", price: null, stock: 2, reserved: 0 }
      ],
      reviews: [
        {
          id: "rev-1",
          productId: "prod-arkan",
          authorName: "Rizky Pratama",
          verified: true,
          rating: 5,
          body: "Bahannya jatuh dan adem dipakai shalat Jumat siang. Potongan kerahnya rapi tidak mencekik.",
          variantLabel: "Hitam Arang \xB7 L",
          createdAt: "2026-11-18T10:15:00.000Z"
        },
        {
          id: "rev-2",
          productId: "prod-arkan",
          authorName: "Hendra Wijaya",
          verified: true,
          rating: 5,
          body: "Panduan ukurannya akurat. Pengiriman ke Bandung cepat, kemasan rapi.",
          variantLabel: "Hitam Arang \xB7 M",
          createdAt: "2026-11-21T14:30:00.000Z"
        },
        {
          id: "rev-3",
          productId: "prod-arkan",
          authorName: "Fauzan Hakim",
          verified: true,
          rating: 4,
          body: "Kain linennya nyaman dan tidak mudah kusut. Warna cokelat tanahnya kalem.",
          variantLabel: "Cokelat Tanah \xB7 M",
          createdAt: "2026-11-25T09:05:00.000Z"
        }
      ]
    },
    {
      id: "prod-alfath",
      categoryId: "cat-pria",
      categorySlug: "muslim-pria",
      slug: "koko-lengan-panjang-al-fath",
      name: "Koko Lengan Panjang Al-Fath",
      collectionLabel: "Seri Formal",
      description: "Kemeja koko lengan panjang bernuansa putih tulang dengan detail bordir geometris halus di bagian kerah. Cocok untuk akad, pengajian, dan pertemuan resmi.",
      material: "Katun Toyobo Fodu Premium \u2014 permukaan lembut, tidak menerawang, rapi sepanjang hari.",
      care: "Cuci mesin mode lembut atau cuci tangan. Hindari pemutih klorin.",
      modelNote: "Model TB 178 cm / BB 72 kg memakai size L",
      basePrice: 235e3,
      comparePrice: null,
      weightGrams: 320,
      occasions: ["formal", "shalat"],
      soldCount: 112,
      isActive: true,
      createdAt: "2026-11-22T08:00:00.000Z",
      images: [
        { id: "img-alfath-1", url: IMG.kokoIvory, alt: "Koko Lengan Panjang Al-Fath Putih Tulang", sortOrder: 1 },
        { id: "img-alfath-2", url: IMG.kurtaCharcoal, alt: "Koko Lengan Panjang Al-Fath detail potongan", sortOrder: 2 }
      ],
      variants: [
        { id: "var-alfath-ivr-s", productId: "prod-alfath", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "S", sku: "FZC-ALF-IVR-S", price: null, stock: 6, reserved: 0 },
        { id: "var-alfath-ivr-m", productId: "prod-alfath", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "M", sku: "FZC-ALF-IVR-M", price: null, stock: 9, reserved: 0 },
        { id: "var-alfath-ivr-l", productId: "prod-alfath", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "L", sku: "FZC-ALF-IVR-L", price: null, stock: 5, reserved: 0 },
        { id: "var-alfath-ivr-xl", productId: "prod-alfath", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "XL", sku: "FZC-ALF-IVR-XL", price: null, stock: 2, reserved: 0 },
        { id: "var-alfath-grn-m", productId: "prod-alfath", colorName: "Hijau Sage", colorHex: "#58BD7F", size: "M", sku: "FZC-ALF-GRN-M", price: null, stock: 4, reserved: 0 },
        { id: "var-alfath-grn-l", productId: "prod-alfath", colorName: "Hijau Sage", colorHex: "#58BD7F", size: "L", sku: "FZC-ALF-GRN-L", price: null, stock: 6, reserved: 0 }
      ],
      reviews: [
        {
          id: "rev-4",
          productId: "prod-alfath",
          authorName: "Bagus Santoso",
          verified: true,
          rating: 5,
          body: "Putih tulangnya bersih dan tidak nerawang sama sekali. Jahitan manset sangat rapi.",
          variantLabel: "Putih Tulang \xB7 L",
          createdAt: "2026-11-20T16:40:00.000Z"
        }
      ]
    },
    {
      id: "prod-rayyan",
      categoryId: "cat-anak",
      categorySlug: "muslim-anak",
      slug: "setelan-koko-anak-rayyan",
      name: "Setelan Koko Anak Rayyan",
      collectionLabel: "Koleksi Anak",
      description: "Setelan baju koko lengan pendek dan celana panjang anak dengan pinggang karet elastis. Ringan, tidak panas, dan bebas bergerak untuk anak aktif usia 3\u201311 tahun.",
      material: "100% Katun Madinah Combed \u2014 super lembut di kulit anak dan sangat breathable.",
      care: "Cuci lembut dengan deterjen ramah anak. Tidak perlu diperas keras.",
      modelNote: "Model anak TB 124 cm / BB 23 kg memakai size 6T",
      basePrice: 165e3,
      comparePrice: 189e3,
      weightGrams: 260,
      occasions: ["harian", "shalat", "couple"],
      soldCount: 134,
      isActive: true,
      createdAt: "2026-11-23T08:00:00.000Z",
      images: [
        { id: "img-rayyan-1", url: IMG.anakTaupe, alt: "Setelan Koko Anak Rayyan warna Cokelat Taupe", sortOrder: 1 },
        { id: "img-rayyan-2", url: IMG.catAnak, alt: "Setelan Koko Anak Rayyan dipakai model anak", sortOrder: 2 }
      ],
      variants: [
        { id: "var-rayyan-brn-4t", productId: "prod-rayyan", colorName: "Cokelat Taupe", colorHex: "#96734F", size: "4T", sku: "FZC-RAY-BRN-4T", price: null, stock: 9, reserved: 0 },
        { id: "var-rayyan-brn-6t", productId: "prod-rayyan", colorName: "Cokelat Taupe", colorHex: "#96734F", size: "6T", sku: "FZC-RAY-BRN-6T", price: null, stock: 11, reserved: 0 },
        { id: "var-rayyan-brn-8t", productId: "prod-rayyan", colorName: "Cokelat Taupe", colorHex: "#96734F", size: "8T", sku: "FZC-RAY-BRN-8T", price: null, stock: 3, reserved: 0 },
        { id: "var-rayyan-brn-10t", productId: "prod-rayyan", colorName: "Cokelat Taupe", colorHex: "#96734F", size: "10T", sku: "FZC-RAY-BRN-10T", price: null, stock: 5, reserved: 0 },
        { id: "var-rayyan-ivr-6t", productId: "prod-rayyan", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "6T", sku: "FZC-RAY-IVR-6T", price: null, stock: 7, reserved: 0 },
        { id: "var-rayyan-ivr-8t", productId: "prod-rayyan", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "8T", sku: "FZC-RAY-IVR-8T", price: null, stock: 0, reserved: 0 }
      ],
      reviews: [
        {
          id: "rev-5",
          productId: "prod-rayyan",
          authorName: "Nadia Kusuma",
          verified: true,
          rating: 5,
          body: "Anak saya betah pakai seharian waktu acara keluarga, tidak mengeluh gerah.",
          variantLabel: "Cokelat Taupe \xB7 6T",
          createdAt: "2026-11-26T11:20:00.000Z"
        }
      ]
    },
    {
      id: "prod-haidar",
      categoryId: "cat-pria",
      categorySlug: "muslim-pria",
      slug: "kurta-pakistan-haidar",
      name: "Kurta Haidar Kerah Shanghai",
      collectionLabel: "Esensial Pria",
      description: "Kurta panjang selutut bagian atas dengan belahan samping fungsional dan saku tersembunyi di sisi kanan-kiri untuk menyimpan ponsel maupun dompet.",
      material: "Katun Slub Linen \u2014 jatuhnya tegas namun tetap sejuk di iklim tropis.",
      care: "Cuci terpisah, setrika uap suhu rendah.",
      modelNote: "Model TB 176 cm / BB 70 kg memakai size L",
      basePrice: 229e3,
      comparePrice: null,
      weightGrams: 360,
      occasions: ["shalat", "harian"],
      soldCount: 86,
      isActive: true,
      createdAt: "2026-11-20T08:00:00.000Z",
      images: [
        { id: "img-haidar-1", url: IMG.catPria, alt: "Kurta Haidar Kerah Shanghai tampak depan", sortOrder: 1 },
        { id: "img-haidar-2", url: IMG.kurtaCharcoal, alt: "Kurta Haidar detail kerah", sortOrder: 2 }
      ],
      variants: [
        { id: "var-haidar-blk-m", productId: "prod-haidar", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "M", sku: "FZC-HDR-BLK-M", price: null, stock: 7, reserved: 0 },
        { id: "var-haidar-blk-l", productId: "prod-haidar", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "L", sku: "FZC-HDR-BLK-L", price: null, stock: 8, reserved: 0 },
        { id: "var-haidar-blk-xl", productId: "prod-haidar", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "XL", sku: "FZC-HDR-BLK-XL", price: null, stock: 4, reserved: 0 },
        { id: "var-haidar-red-m", productId: "prod-haidar", colorName: "Marun Redup", colorHex: "#F46A6C", size: "M", sku: "FZC-HDR-RED-M", price: null, stock: 3, reserved: 0 }
      ],
      reviews: []
      // Intentionally empty to satisfy D7 (hide reviews when none exist)
    },
    {
      id: "prod-bilal",
      categoryId: "cat-anak",
      categorySlug: "muslim-anak",
      slug: "kemeja-koko-anak-bilal",
      name: "Kemeja Koko Linen Anak Bilal",
      collectionLabel: "Koleksi Anak",
      description: "Atasan koko lengan panjang anak bernuansa putih tulang dengan kancing kayu natural yang mudah dipasang sendiri oleh anak.",
      material: "Katun Linen Ramah Kulit \u2014 halus setelah pencucian pertama.",
      care: "Cuci dengan air dingin, keringkan di permukaan datar.",
      modelNote: "Model anak TB 126 cm / BB 24 kg memakai size 6T",
      basePrice: 139e3,
      comparePrice: null,
      weightGrams: 210,
      occasions: ["formal", "couple"],
      soldCount: 97,
      isActive: true,
      createdAt: "2026-11-19T08:00:00.000Z",
      images: [
        { id: "img-bilal-1", url: IMG.catAnak, alt: "Kemeja Koko Linen Anak Bilal Putih Tulang", sortOrder: 1 },
        { id: "img-bilal-2", url: IMG.anakTaupe, alt: "Kemeja Koko Linen Anak Bilal varian Cokelat", sortOrder: 2 }
      ],
      variants: [
        { id: "var-bilal-ivr-4t", productId: "prod-bilal", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "4T", sku: "FZC-BLL-IVR-4T", price: null, stock: 10, reserved: 0 },
        { id: "var-bilal-ivr-6t", productId: "prod-bilal", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "6T", sku: "FZC-BLL-IVR-6T", price: null, stock: 6, reserved: 0 },
        { id: "var-bilal-ivr-8t", productId: "prod-bilal", colorName: "Putih Tulang", colorHex: "#EFECE6", size: "8T", sku: "FZC-BLL-IVR-8T", price: null, stock: 2, reserved: 0 },
        { id: "var-bilal-prp-6t", productId: "prod-bilal", colorName: "Ungu Plum", colorHex: "#7054F1", size: "6T", sku: "FZC-BLL-PRP-6T", price: null, stock: 5, reserved: 0 }
      ],
      reviews: []
    },
    {
      id: "prod-zayd",
      categoryId: "cat-pria",
      categorySlug: "muslim-pria",
      slug: "kemko-modern-zayd",
      name: "Kemko Modern Lengan Pendek Zayd",
      collectionLabel: "Harian Pria",
      description: "Kemeja koko lengan pendek berpotongan regular-fit untuk penggunaan kantor hingga shalat berjamaah tanpa perlu berganti pakaian.",
      material: "Katun Oxford Ringan \u2014 tidak kaku dan mudah disetrika.",
      care: "Cuci mesin suhu maks. 30\xB0C.",
      modelNote: "Model TB 175 cm / BB 68 kg memakai size M",
      basePrice: 179e3,
      comparePrice: 199e3,
      weightGrams: 280,
      occasions: ["harian", "formal"],
      soldCount: 121,
      isActive: true,
      createdAt: "2026-11-17T08:00:00.000Z",
      images: [
        { id: "img-zayd-1", url: IMG.kurtaCharcoal, alt: "Kemko Modern Lengan Pendek Zayd", sortOrder: 1 },
        { id: "img-zayd-2", url: IMG.kokoIvory, alt: "Kemko Modern Lengan Pendek Zayd varian terang", sortOrder: 2 }
      ],
      variants: [
        { id: "var-zayd-blk-s", productId: "prod-zayd", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "S", sku: "FZC-ZYD-BLK-S", price: null, stock: 8, reserved: 0 },
        { id: "var-zayd-blk-m", productId: "prod-zayd", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "M", sku: "FZC-ZYD-BLK-M", price: null, stock: 10, reserved: 0 },
        { id: "var-zayd-blk-l", productId: "prod-zayd", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "L", sku: "FZC-ZYD-BLK-L", price: null, stock: 7, reserved: 0 },
        { id: "var-zayd-brn-l", productId: "prod-zayd", colorName: "Cokelat Tanah", colorHex: "#96734F", size: "L", sku: "FZC-ZYD-BRN-L", price: null, stock: 5, reserved: 0 }
      ],
      reviews: [
        {
          id: "rev-6",
          productId: "prod-zayd",
          authorName: "Dwi Saputra",
          verified: true,
          rating: 5,
          body: "Dipakai ke kantor tetap terlihat seperti kemeja rapi. Bahannya ringan.",
          variantLabel: "Hitam Arang \xB7 M",
          createdAt: "2026-11-22T08:10:00.000Z"
        }
      ]
    },
    {
      id: "prod-peci-sulaiman",
      categoryId: "cat-pria",
      categorySlug: "muslim-pria",
      slug: "peci-mikihat-katun-sulaiman",
      name: "Peci Katun Minimalis Sulaiman",
      collectionLabel: "Pelengkap Ibadah",
      description: "Peci berbahan katun kanvas lembut yang menjaga bentuk kepala dengan sirkulasi udara baik. Ringan dilipat dan pas dipadukan dengan seluruh koleksi FAZCH.",
      material: "Katun Twill 100% dengan lapisan dalam katun tipis penyerap keringat.",
      care: "Cuci tangan perlahan, jangan diperas, keringkan dengan posisi berdiri.",
      basePrice: 55e3,
      comparePrice: null,
      weightGrams: 90,
      occasions: ["shalat", "harian", "couple"],
      soldCount: 164,
      isActive: true,
      createdAt: "2026-11-16T08:00:00.000Z",
      images: [
        { id: "img-sulaiman-1", url: IMG.hero, alt: "Peci Katun Minimalis Sulaiman dalam koleksi FAZCH", sortOrder: 1 }
      ],
      variants: [
        { id: "var-peci-blk-all", productId: "prod-peci-sulaiman", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "All Size", sku: "FZC-PCI-BLK-ALL", price: null, stock: 25, reserved: 0 },
        { id: "var-peci-brn-all", productId: "prod-peci-sulaiman", colorName: "Cokelat Tanah", colorHex: "#96734F", size: "All Size", sku: "FZC-PCI-BRN-ALL", price: null, stock: 14, reserved: 0 }
      ],
      reviews: []
    },
    {
      id: "prod-peci-anak",
      categoryId: "cat-anak",
      categorySlug: "muslim-anak",
      slug: "peci-rajut-anak-umar",
      name: "Peci Rajut Lembut Anak Umar",
      collectionLabel: "Pelengkap Anak",
      description: "Peci rajut katun elastis khusus lingkar kepala anak (usia 3\u201310 tahun), tidak menekan dahi dan nyaman dipakai mengaji.",
      material: "Benang Katun Rajut Halus (Anti-Gatal).",
      care: "Cuci tangan dengan air dingin.",
      basePrice: 42e3,
      comparePrice: null,
      weightGrams: 70,
      occasions: ["shalat", "harian", "couple"],
      soldCount: 118,
      isActive: true,
      createdAt: "2026-11-15T08:00:00.000Z",
      images: [
        { id: "img-umar-1", url: IMG.anakTaupe, alt: "Peci Rajut Lembut Anak Umar", sortOrder: 1 }
      ],
      variants: [
        { id: "var-umar-brn-all", productId: "prod-peci-anak", colorName: "Cokelat Taupe", colorHex: "#96734F", size: "All Size", sku: "FZC-UMR-BRN-ALL", price: null, stock: 20, reserved: 0 },
        { id: "var-umar-blk-all", productId: "prod-peci-anak", colorName: "Hitam Arang", colorHex: "#1F1F1F", size: "All Size", sku: "FZC-UMR-BLK-ALL", price: null, stock: 18, reserved: 0 }
      ],
      reviews: []
    }
  ];
}
function createSeedSizeCharts() {
  return [
    {
      id: "sc-pria",
      categorySlug: "muslim-pria",
      title: "Panduan Ukuran Busana Muslim Pria",
      note: "Toleransi jahitan \xB1 1\u20132 cm. Ukur lebar dada dari ketiak kiri ke kanan pada baju yang biasa pas di badan.",
      rows: [
        { size: "S", chestCm: "51 cm", lengthCm: "72 cm", shoulderCm: "44 cm", recommendedHeightCm: "158\u2013168 cm", recommendedWeightKg: "50\u201360 kg" },
        { size: "M", chestCm: "54 cm", lengthCm: "75 cm", shoulderCm: "46 cm", recommendedHeightCm: "165\u2013174 cm", recommendedWeightKg: "60\u201370 kg" },
        { size: "L", chestCm: "57 cm", lengthCm: "78 cm", shoulderCm: "48 cm", recommendedHeightCm: "172\u2013180 cm", recommendedWeightKg: "70\u201382 kg" },
        { size: "XL", chestCm: "60 cm", lengthCm: "81 cm", shoulderCm: "50 cm", recommendedHeightCm: "176\u2013186 cm", recommendedWeightKg: "82\u201395 kg" }
      ]
    },
    {
      id: "sc-anak",
      categorySlug: "muslim-anak",
      title: "Panduan Ukuran Busana Muslim Anak",
      note: "Pilih ukuran berdasarkan tinggi & berat badan anak, bukan usia saja, agar ruang gerak tetap lega.",
      rows: [
        { size: "4T", chestCm: "34 cm", lengthCm: "46 cm", shoulderCm: "29 cm", recommendedHeightCm: "98\u2013110 cm", recommendedWeightKg: "14\u201318 kg" },
        { size: "6T", chestCm: "37 cm", lengthCm: "51 cm", shoulderCm: "32 cm", recommendedHeightCm: "112\u2013125 cm", recommendedWeightKg: "19\u201324 kg" },
        { size: "8T", chestCm: "41 cm", lengthCm: "56 cm", shoulderCm: "35 cm", recommendedHeightCm: "126\u2013138 cm", recommendedWeightKg: "25\u201331 kg" },
        { size: "10T", chestCm: "44 cm", lengthCm: "61 cm", shoulderCm: "38 cm", recommendedHeightCm: "139\u2013148 cm", recommendedWeightKg: "32\u201340 kg" }
      ]
    }
  ];
}
function createSeedBanners() {
  return [
    {
      id: "ban-hero-1",
      slot: "hero",
      eyebrow: "Koleksi Terbaru FAZCH",
      title: "Tampil Rapi & Modern Bersama Fazch",
      subtitle: "Busana muslim pria dan anak berdesain monokrom bersih dengan kain katun linen pilihan yang sejuk untuk ibadah dan keseharian keluarga.",
      imageUrl: IMG.hero,
      ctaLabel: "Belanja Sekarang",
      ctaUrl: "/katalog",
      metadata: { imagePosition: "70% 18%" },
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2028-12-31T23:59:59.000Z",
      sortOrder: 1,
      isActive: true
    },
    {
      id: "ban-hero-2",
      slot: "hero",
      eyebrow: "Busana Muslim Pria",
      title: "Potongan Kurta & Koko Linen Minimalis",
      subtitle: "Jahitan rapi, bahan ringan tidak mudah kusut, dan warna netral yang mudah dipadukan dari Jumat hingga acara formal.",
      imageUrl: IMG.catPria,
      ctaLabel: "Lihat Koleksi Pria",
      ctaUrl: "/katalog?kategori=muslim-pria",
      metadata: { imagePosition: "center" },
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2028-12-31T23:59:59.000Z",
      sortOrder: 2,
      isActive: true
    },
    {
      id: "ban-hero-3",
      slot: "hero",
      eyebrow: "Busana Muslim Anak",
      title: "Nyaman & Sejuk untuk Aktivitas Si Kecil",
      subtitle: "Setelan koko anak berbahan katun lembut yang ramah kulit, tersedia serasi untuk momen kompak ayah dan anak.",
      imageUrl: IMG.catAnak,
      ctaLabel: "Lihat Koleksi Anak",
      ctaUrl: "/katalog?kategori=muslim-anak",
      metadata: { imagePosition: "center" },
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2028-12-31T23:59:59.000Z",
      sortOrder: 3,
      isActive: true
    },
    {
      id: "ban-1",
      slot: "promo",
      eyebrow: "Penawaran Koleksi FAZCH",
      title: "Koleksi Harmoni Ayah & Anak",
      subtitle: "Padukan Koko Kurta Linen Arkan dan Setelan Rayyan \u2014 gratis ongkir otomatis untuk belanja mulai Rp 250.000.",
      imageUrl: IMG.hero,
      ctaLabel: "Lihat Koleksi",
      ctaUrl: "/katalog",
      metadata: {},
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2027-12-31T23:59:59.000Z",
      sortOrder: 1,
      isActive: true
    },
    {
      id: "ban-2",
      slot: "promo",
      eyebrow: "Penawaran Koleksi FAZCH",
      title: "Seri Formal Al-Fath Kembali Tersedia",
      subtitle: "Katun Toyobo Fodu lembut yang tetap rapi dari pagi hingga malam. Pesan sebelum pukul 15.00 WIB, dikirim hari yang sama.",
      imageUrl: IMG.catPria,
      ctaLabel: "Belanja Muslim Pria",
      ctaUrl: "/katalog?kategori=muslim-pria",
      metadata: {},
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2027-12-31T23:59:59.000Z",
      sortOrder: 2,
      isActive: true
    },
    {
      id: "ban-3",
      slot: "promo",
      eyebrow: "Kurasi Ibadah & Harian",
      title: "Kurta Linen Sejuk untuk Jumat & Kajian",
      subtitle: "Siluet modern berkerah mandarin rendah dengan serat linen 165 GSM yang menyerap keringat.",
      imageUrl: IMG.kurtaCharcoal,
      ctaLabel: "Lihat Koleksi Shalat",
      ctaUrl: "/katalog?momen=shalat",
      metadata: {},
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2027-12-31T23:59:59.000Z",
      sortOrder: 3,
      isActive: true
    },
    {
      id: "ban-tile-pria",
      slot: "category_tile",
      eyebrow: "Koleksi Dewasa",
      title: "Busana Muslim Pria",
      subtitle: "Koko modern, kurta linen, dan jubah berpotongan bersih untuk ibadah serta aktivitas harian.",
      imageUrl: IMG.catPria,
      ctaLabel: "Lihat Koleksi",
      ctaUrl: "/katalog?kategori=muslim-pria",
      metadata: { categorySlug: "muslim-pria" },
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2028-12-31T23:59:59.000Z",
      sortOrder: 1,
      isActive: true
    },
    {
      id: "ban-tile-anak",
      slot: "category_tile",
      eyebrow: "Koleksi Anak",
      title: "Busana Muslim Anak",
      subtitle: "Setelan koko dan kurta anak berbahan katun lembut yang sejuk dan nyaman bergerak.",
      imageUrl: IMG.catAnak,
      ctaLabel: "Lihat Koleksi",
      ctaUrl: "/katalog?kategori=muslim-anak",
      metadata: { categorySlug: "muslim-anak" },
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2028-12-31T23:59:59.000Z",
      sortOrder: 2,
      isActive: true
    }
  ];
}
function createSeedPosts() {
  return [
    {
      id: "post-1",
      slug: "cara-memilih-bahan-koko-yang-sejuk-untuk-iklim-tropis",
      title: "Cara Memilih Bahan Koko yang Sejuk untuk Iklim Tropis",
      excerpt: "Kenali perbedaan Katun Linen Jepang, Toyobo Fodu, dan Katun Madinah agar ibadah dan aktivitas seharian tetap nyaman.",
      bodyMd: `Memilih baju koko tidak hanya soal potongan yang rapi, tetapi juga kenyamanan kain saat dipakai berjam-jam di cuaca tropis Indonesia.

## 1. Katun Linen Jepang untuk Sirkulasi Udara Maksimal
Serat linen memiliki rongga alami yang mengalirkan udara lebih cepat dibanding poliester. Ketika dipadukan dengan katun, teksturnya menjadi lebih lembut di kulit dan tidak kaku.

## 2. Katun Toyobo Fodu untuk Tampilan Formal
Jika kamu membutuhkan koko yang jatuh rapi tanpa mudah kusut untuk acara akad atau rapat, Toyobo Fodu memberikan ketebalan ideal yang tidak menerawang.

## 3. Perhatikan Detail Kerah dan Jahitan Dalam
Kerah mandarin yang terlalu tinggi sering menimbulkan rasa gerah di leher. Pilih kerah dengan tinggi proporsional 2,5\u20133 cm dan jahitan obras dalam yang halus.`,
      coverUrl: IMG.catPria,
      category: "Panduan Bahan",
      status: "published",
      publishedAt: "2026-11-24T09:00:00.000Z",
      metaTitle: "Cara Memilih Bahan Koko yang Sejuk \u2014 Jurnal FAZCH",
      metaDesc: "Perbandingan Katun Linen Jepang, Toyobo Fodu, dan Katun Madinah untuk busana muslim pria.",
      relatedProductSlugs: ["koko-kurta-linen-arkan", "koko-lengan-panjang-al-fath"]
    },
    {
      id: "post-2",
      slug: "panduan-memilih-ukuran-baju-muslim-anak-tanpa-salah-ukur",
      title: "Panduan Memilih Ukuran Baju Muslim Anak Tanpa Salah Ukur",
      excerpt: "Mengapa patokan usia saja sering meleset, dan 3 langkah cepat mengukur lebar dada anak di rumah dalam dua menit.",
      bodyMd: `Setiap anak memiliki laju pertumbuhan yang berbeda. Dua anak berusia 6 tahun bisa membutuhkan ukuran baju yang berbeda satu hingga dua tingkat.

## Ukur Baju Favorit Anak, Bukan Langsung ke Tubuh
Bentangkan kemeja atau kaos yang paling nyaman dipakai anak di atas permukaan rata, lalu ukur dari ketiak kiri ke ketiak kanan menggunakan penggaris atau meteran kain.

## Sisakan Ruang Gerak 2\u20133 cm
Untuk bahan non-stretch seperti katun tenun dan linen, tambahkan kelonggaran 2\u20133 cm pada lebar dada agar anak tetap leluasa mengangkat tangan dan berlari.

## Cek Pinggang Karet pada Setelan Celana
Pastikan celana setelan menggunakan karet pinggang fleksibel yang tidak meninggalkan bekas merah setelah dipakai berjam-jam.`,
      coverUrl: IMG.catAnak,
      category: "Panduan Ukuran",
      status: "published",
      publishedAt: "2026-11-19T10:00:00.000Z",
      metaTitle: "Panduan Ukuran Baju Muslim Anak \u2014 Jurnal FAZCH",
      metaDesc: "Langkah praktis mengukur baju koko anak agar pas dan nyaman dipakai seharian.",
      relatedProductSlugs: ["setelan-koko-anak-rayyan", "kemeja-koko-anak-bilal"]
    },
    {
      id: "post-3",
      slug: "merawat-kemeja-koko-putih-tulang-agar-tidak-menguning",
      title: "Merawat Kemeja Koko Putih Tulang Agar Tetap Cerah Bertahun-tahun",
      excerpt: "Kebiasaan kecil saat mencuci dan menjemur yang menjaga serat katun tetap bersih tanpa merusak warna alami.",
      bodyMd: `Warna putih tulang adalah pilihan paling serbaguna dalam lemari busana muslim pria, namun sering berubah kusam karena cara pencucian yang keliru.

## Pisahkan dari Pakaian Berwarna Gelap
Sekalipun baju gelap sudah sering dicuci, residu pewarna mikroskopis dapat menempel pada serat katun terang dan membuatnya tampak keabu-abuan.

## Hindari Pemutih Berbasis Klorin
Pemutih keras memang memutihkan sesaat, tetapi mengikis lapisan serat alami katun dan justru memicu warna kekuningan saat terkena sinar matahari.

## Jemur Terbalik di Tempat Teduh
Angin-anginkan baju koko putih tulang di ruang teduh berventilasi baik agar serat tetap lembut dan bentuk kerah terjaga.`,
      coverUrl: IMG.kokoIvory,
      category: "Perawatan Kain",
      status: "published",
      publishedAt: "2026-11-12T08:30:00.000Z",
      metaTitle: "Tips Merawat Kemeja Koko Putih Tulang \u2014 Jurnal FAZCH",
      metaDesc: "Cara mencuci, menjemur, dan menyetrika kemeja koko putih agar awet dan tidak menguning.",
      relatedProductSlugs: ["koko-lengan-panjang-al-fath", "kemko-modern-zayd"]
    }
  ];
}
function createSeedFaqs() {
  return [
    {
      id: "faq-1",
      question: "Bahan apa yang digunakan pada koleksi FAZCH?",
      answer: "Kami menggunakan bahan serat alami pilihan seperti Katun Linen Jepang, Katun Toyobo Fodu, dan Katun Madinah Combed yang menyerap keringat, halus di kulit, serta nyaman untuk iklim tropis.",
      sortOrder: 1,
      isActive: true
    },
    {
      id: "faq-2",
      question: "Bagaimana cara memastikan ukuran yang pas sebelum membeli?",
      answer: "Setiap halaman produk dilengkapi tombol Panduan Ukuran berisi tabel ukuran dalam sentimeter (lebar dada, panjang baju, bahu) beserta rekomendasi tinggi dan berat badan.",
      sortOrder: 2,
      isActive: true
    },
    {
      id: "faq-3",
      question: "Apakah tersedia metode pembayaran COD (Bayar di Tempat)?",
      answer: "Saat ini FAZCH belum melayani COD agar proses verifikasi dan pengiriman dalam 24 jam tetap cepat. Kamu dapat membayar instan dan aman via QRIS, Virtual Account (BCA, Mandiri, BRI, BNI), GoPay, ShopeePay, atau DANA.",
      sortOrder: 3,
      isActive: true
    },
    {
      id: "faq-4",
      question: "Apakah harus membuat akun dulu untuk berbelanja?",
      answer: "Tidak perlu. Kamu dapat langsung berbelanja sebagai tamu cukup dengan nama, nomor WhatsApp untuk update resi, dan alamat pengiriman. Data kamu dapat disimpan secara lokal di perangkat agar belanja berikutnya lebih cepat.",
      sortOrder: 4,
      isActive: true
    },
    {
      id: "faq-5",
      question: "Bagaimana kebijakan tukar ukuran jika kebesaran atau kekecilan?",
      answer: "Kamu dapat mengajukan tukar ukuran maksimal 7 hari sejak paket diterima selama hangtag masih terpasang, pakaian belum dicuci/dipakai, dan stok ukuran pengganti tersedia. Hubungi CS WhatsApp kami dengan menyertakan nomor pesanan.",
      sortOrder: 5,
      isActive: true
    }
  ];
}
var DEFAULT_MATERIAL_HIGHLIGHT = {
  eyebrow: "Material & Jahitan Studio FAZCH",
  title: "Serat Alami Bernapas untuk Iklim Tropis",
  subtitle: "Setiap potongan koko dan kurta FAZCH dijahit menggunakan Katun Linen Jepang, Toyobo Fodu, dan Madinah Combed yang lembut, sejuk, dan tidak menerawang.",
  body: "Kami mengutamakan kenyamanan kulit saat beribadah maupun beraktivitas seharian. Kerah mandarin rendah berjahitan presisi dan saku tersembunyi dirancang fungsional tanpa mengganggu siluet monokrom yang bersih.",
  imageUrl: IMG.catPria,
  highlights: [
    "Katun Linen Jepang & Toyobo Fodu 165 GSM \u2014 menyerap keringat & tidak mudah kusut",
    "Jahitan obras dalam halus, nyaman di leher anak maupun dewasa",
    "Kontrol kualitas 2 tahap sebelum pengiriman dalam 24 jam dari Bandung"
  ],
  ctaLabel: "Pelajari Filosofi Bahan",
  ctaUrl: "/tentang"
};
function createSeedBundles() {
  return [
    {
      id: "bnd-ayah-anak-harmoni",
      slug: "set-koko-ayah-anak-harmoni",
      title: "Set Koko Ayah & Anak Harmoni",
      subtitle: "Koko Kurta Linen Arkan + Setelan Koko Anak Rayyan",
      description: "Kombinasi serasi untuk shalat berjamaah dan silaturahmi keluarga. Pilih warna dan ukuran masing-masing dalam satu klik.",
      imageUrl: IMG.hero,
      items: [
        { productId: "prod-arkan", qty: 1 },
        { productId: "prod-rayyan", qty: 1 }
      ],
      discountPercent: 12,
      bundlePrice: null,
      sortOrder: 1,
      isActive: true,
      createdAt: "2026-11-25T08:00:00.000Z"
    },
    {
      id: "bnd-ibadah-minimalis",
      slug: "paket-ibadah-minimalis-pria",
      title: "Paket Ibadah Minimalis Pria",
      subtitle: "Kurta Haidar Kerah Shanghai + Peci Katun Sulaiman",
      description: "Paket siap pakai untuk shalat Jumat dan kajian akhir pekan dengan harga paket spesial yang otomatis terhitung di keranjang.",
      imageUrl: IMG.kurtaCharcoal,
      items: [
        { productId: "prod-haidar", qty: 1 },
        { productId: "prod-peci-sulaiman", qty: 1 }
      ],
      discountPercent: null,
      bundlePrice: 255e3,
      sortOrder: 2,
      isActive: true,
      createdAt: "2026-11-25T08:30:00.000Z"
    },
    {
      id: "bnd-formal-raya",
      slug: "set-formal-hari-raya-ayah-anak",
      title: "Set Formal Hari Raya Ayah & Anak",
      subtitle: "Koko Al-Fath Putih Tulang + Kemeja Koko Anak Bilal",
      description: "Tampilan serasi bernuansa putih tulang bersih untuk akad, pengajian keluarga, dan momen Hari Raya.",
      imageUrl: IMG.kokoIvory,
      items: [
        { productId: "prod-alfath", qty: 1 },
        { productId: "prod-bilal", qty: 1 }
      ],
      discountPercent: 10,
      bundlePrice: null,
      sortOrder: 3,
      isActive: true,
      createdAt: "2026-11-25T09:00:00.000Z"
    }
  ];
}
function createSeedLookbooks() {
  return [
    {
      id: "look-1",
      title: "Jumat Minimalis di Studio",
      caption: "Siluet monokrom hitam arang dengan kurta linen bernapas & peci twill katun.",
      imageUrl: IMG.kurtaCharcoal,
      productIds: ["prod-arkan", "prod-peci-sulaiman"],
      sortOrder: 1,
      isActive: true,
      createdAt: "2026-11-26T08:00:00.000Z"
    },
    {
      id: "look-2",
      title: "Harmoni Ayah & Anak",
      caption: "Paduan serasi untuk perjalanan akhir pekan, kajian keluarga, dan momen silaturahmi.",
      imageUrl: IMG.hero,
      productIds: ["prod-arkan", "prod-rayyan", "prod-peci-anak"],
      sortOrder: 2,
      isActive: true,
      createdAt: "2026-11-26T08:15:00.000Z"
    },
    {
      id: "look-3",
      title: "Putih Tulang Seremonial",
      caption: "Potongan lengan panjang Toyobo Fodu yang tetap rapi untuk akad dan acara resmi.",
      imageUrl: IMG.kokoIvory,
      productIds: ["prod-alfath", "prod-bilal"],
      sortOrder: 3,
      isActive: true,
      createdAt: "2026-11-26T08:30:00.000Z"
    },
    {
      id: "look-4",
      title: "Nyaman Mengaji Seharian",
      caption: "Katun Madinah lembut dan peci rajut ringan agar anak bebas bergerak tanpa gerah.",
      imageUrl: IMG.anakTaupe,
      productIds: ["prod-rayyan", "prod-peci-anak", "prod-bilal"],
      sortOrder: 4,
      isActive: true,
      createdAt: "2026-11-26T08:45:00.000Z"
    }
  ];
}
function createSeedSettings() {
  return {
    freeShippingThreshold: 25e4,
    freeShippingEnabled: true,
    announcementText: "",
    materialHighlight: DEFAULT_MATERIAL_HIGHLIGHT,
    exchangePolicyEnabled: true,
    exchangePolicyDays: 7,
    exchangePolicySummary: "Garansi Tukar Ukuran 7 Hari",
    exchangePolicyTerms: "Berlaku maksimal 7 hari kalender sejak status pesanan Sampai Tujuan. Produk harus dalam kondisi baru, belum dicuci, tidak berbau parfum, dan label hangtag masih utuh. Ongkir pengiriman balik ditanggung pembeli kecuali terdapat kesalahan kirim dari FAZCH.",
    contactEmail: "halo@fazch.id",
    contactWhatsapp: "6281288004420",
    contactAddress: "Jl. Cisangkuy No. 48, Cihapit, Kec. Bandung Wetan, Kota Bandung, Jawa Barat 40114",
    contactHours: "Senin \u2013 Sabtu, 09.00 \u2013 18.00 WIB",
    contactMapUrl: "https://maps.google.com/?q=Jl.+Cisangkuy+No.+48,+Bandung",
    shippingProviderMode: "mock"
  };
}
function createSeedOrders() {
  return [
    {
      id: "ord-demo-1",
      orderNo: "FZC-20261128-001",
      userId: null,
      customerName: "Rizky Pratama",
      customerPhone: "081234567890",
      shippingAddress: {
        areaCode: "jks-kebayoran-baru",
        areaLabel: "Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)",
        city: "Jakarta Selatan",
        district: "Kebayoran Baru",
        postalCode: "12160",
        streetAddress: "Jl. Wijaya IX No. 18, RT 04/RW 02, Melawai"
      },
      courier: "JNE",
      service: "REG",
      estimatedArrival: "Tiba 30 Nov \u2013 1 Des",
      shippingCost: 14e3,
      freeShippingApplied: true,
      subtotal: 38e4,
      total: 38e4,
      status: "shipped",
      paymentStatus: "settlement",
      paymentMethod: "qris",
      paymentCode: "QRIS-FZC-20261128-001",
      midtransOrderId: "FZC-20261128-001",
      expiresAt: "2026-11-28T09:30:00.000Z",
      trackingNo: "JNE042611289014",
      createdAt: "2026-11-28T08:45:00.000Z",
      items: [
        {
          variantId: "var-arkan-blk-l",
          productId: "prod-arkan",
          productSlug: "koko-kurta-linen-arkan",
          nameSnapshot: "Koko Kurta Linen Arkan",
          colorName: "Hitam Arang",
          size: "L",
          imageUrl: IMG.kurtaCharcoal,
          priceSnapshot: 215e3,
          qty: 1
        },
        {
          variantId: "var-rayyan-brn-6t",
          productId: "prod-rayyan",
          productSlug: "setelan-koko-anak-rayyan",
          nameSnapshot: "Setelan Koko Anak Rayyan",
          colorName: "Cokelat Taupe",
          size: "6T",
          imageUrl: IMG.anakTaupe,
          priceSnapshot: 165e3,
          qty: 1
        }
      ],
      events: [
        {
          id: "evt-1",
          status: "paid",
          title: "Pembayaran Terverifikasi",
          note: "Pembayaran QRIS diterima otomatis.",
          createdAt: "2026-11-28T08:47:00.000Z"
        },
        {
          id: "evt-2",
          status: "processing",
          title: "Barang Terverifikasi & Dikemas",
          note: "Tim gudang Bandung selesai melakukan QC jahitan dan pengemasan.",
          createdAt: "2026-11-28T11:20:00.000Z"
        },
        {
          id: "evt-3",
          status: "shipped",
          title: "Permintaan Pickup & Transit Kurir",
          note: "Paket diserahkan ke kurir JNE REG dengan resi JNE042611289014.",
          createdAt: "2026-11-28T15:10:00.000Z"
        }
      ]
    }
  ];
}

// src/server/supabase.ts
import crypto2 from "node:crypto";
import { createClient } from "@supabase/supabase-js";
function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }
  if (serviceKey) return { url, key: serviceKey, isServiceRole: true };
  if (anonKey) return { url, key: anonKey, isServiceRole: false };
  return null;
}
var cachedClient = null;
var cachedConfigKey = "";
function getSupabaseClient() {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const key = `${cfg.url}|${cfg.key}`;
  if (!cachedClient || cachedConfigKey !== key) {
    try {
      cachedClient = createClient(cfg.url, cfg.key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      });
      cachedConfigKey = key;
    } catch (err) {
      console.warn("[FAZCH][Supabase] Failed to initialize client, falling back to local store:", err);
      return null;
    }
  }
  return cachedClient;
}
function normalizeAssetUrl(url) {
  const value = (url || "").trim();
  if (value.startsWith("/src/assets/images/")) {
    return value.replace("/src/assets/images/", "/assets/images/");
  }
  return value;
}
function diffById(prev, next, getId) {
  const prevMap = /* @__PURE__ */ new Map();
  for (const item of prev) {
    prevMap.set(getId(item), JSON.stringify(item));
  }
  const nextIds = /* @__PURE__ */ new Set();
  const upserts = [];
  for (const item of next) {
    const id = getId(item);
    nextIds.add(id);
    const prevJson = prevMap.get(id);
    if (prevJson === void 0 || prevJson !== JSON.stringify(item)) {
      upserts.push(item);
    }
  }
  const deletedIds = [];
  for (const item of prev) {
    const id = getId(item);
    if (!nextIds.has(id)) deletedIds.push(id);
  }
  return { upserts, deletedIds };
}
async function loadStateFromSupabase(client, options = {}) {
  const { separateAuth = false, strict = false } = options;
  const settingsQuery = client.from("site_settings").select("*");
  const excluded = { data: [], error: null };
  const [
    categoriesRes,
    productsRes,
    imagesRes,
    variantsRes,
    reviewsRes,
    sizeChartsRes,
    bannersRes,
    bundlesRes,
    lookbooksRes,
    postsRes,
    faqsRes,
    settingsRes,
    ordersRes,
    orderItemsRes,
    orderEventsRes,
    paymentEventsRes,
    profilesRes,
    addressesRes,
    wishlistsRes,
    analyticsRes,
    newsletterRes
  ] = await Promise.all([
    client.from("categories").select("*").order("sort_order", { ascending: true }),
    client.from("products").select("*").order("created_at", { ascending: false }),
    client.from("product_images").select("*").order("sort_order", { ascending: true }),
    client.from("product_variants").select("*"),
    client.from("reviews").select("*").order("created_at", { ascending: false }),
    client.from("size_charts").select("*"),
    client.from("banners").select("*").order("sort_order", { ascending: true }),
    client.from("bundles").select("*").order("sort_order", { ascending: true }),
    client.from("lookbooks").select("*").order("sort_order", { ascending: true }),
    client.from("posts").select("*").order("published_at", { ascending: false }),
    client.from("faqs").select("*").order("sort_order", { ascending: true }),
    separateAuth ? settingsQuery.neq("key", "admin_credential") : settingsQuery,
    client.from("orders").select("*").order("created_at", { ascending: false }),
    client.from("order_items").select("*"),
    client.from("order_events").select("*").order("created_at", { ascending: true }),
    client.from("payment_events").select("idempotency_key"),
    separateAuth ? excluded : client.from("profiles").select("*").order("created_at", { ascending: true }),
    separateAuth ? excluded : client.from("addresses").select("*"),
    separateAuth ? excluded : client.from("wishlists").select("*"),
    client.from("analytics_events").select("*").order("created_at", { ascending: true }).limit(2e3),
    client.from("newsletter_subscribers").select("*").order("created_at", { ascending: true })
  ]);
  if (strict && [
    categoriesRes,
    productsRes,
    imagesRes,
    variantsRes,
    reviewsRes,
    sizeChartsRes,
    bannersRes,
    bundlesRes,
    lookbooksRes,
    postsRes,
    faqsRes,
    settingsRes,
    ordersRes,
    orderItemsRes,
    orderEventsRes,
    paymentEventsRes,
    analyticsRes,
    newsletterRes
  ].some(({ error }) => error)) return null;
  if (categoriesRes.error || productsRes.error || settingsRes.error) {
    const err = categoriesRes.error || productsRes.error || settingsRes.error;
    console.warn("[FAZCH][Supabase] Fallback to local store \u2014 query failed:", err?.message);
    return null;
  }
  const catRows = categoriesRes.data ?? [];
  const prodRows = productsRes.data ?? [];
  const bannerRows = bannersRes.data ?? [];
  const settingRows = settingsRes.data ?? [];
  if (catRows.length === 0 && prodRows.length === 0 && bannerRows.length === 0 && settingRows.length === 0) {
    return null;
  }
  const imagesByProduct = /* @__PURE__ */ new Map();
  for (const row of imagesRes.data ?? []) {
    const list = imagesByProduct.get(row.product_id) ?? [];
    list.push({
      id: row.id,
      url: normalizeAssetUrl(row.url),
      alt: row.alt ?? "",
      sortOrder: row.sort_order ?? 0
    });
    imagesByProduct.set(row.product_id, list);
  }
  const variantsByProduct = /* @__PURE__ */ new Map();
  for (const row of variantsRes.data ?? []) {
    const list = variantsByProduct.get(row.product_id) ?? [];
    list.push({
      id: row.id,
      productId: row.product_id,
      colorName: row.color_name,
      colorHex: row.color_hex,
      size: row.size,
      sku: row.sku,
      price: row.price ?? null,
      stock: row.stock ?? 0,
      reserved: row.reserved ?? 0
    });
    variantsByProduct.set(row.product_id, list);
  }
  const reviewsByProduct = /* @__PURE__ */ new Map();
  for (const row of reviewsRes.data ?? []) {
    if (row.status !== "published") continue;
    const list = reviewsByProduct.get(row.product_id) ?? [];
    list.push({
      id: row.id,
      productId: row.product_id,
      authorName: row.author_name || "Pembeli FAZCH",
      verified: Boolean(row.verified),
      rating: row.rating,
      body: row.body,
      variantLabel: row.variant_label ?? "",
      createdAt: row.created_at
    });
    reviewsByProduct.set(row.product_id, list);
  }
  const categories = catRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
    imageUrl: normalizeAssetUrl(row.image_url),
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false
  }));
  const catSlugById = new Map(categories.map((c) => [c.id, c.slug]));
  const products = prodRows.map((row) => ({
    id: row.id,
    categoryId: row.category_id ?? "",
    categorySlug: row.category_slug || catSlugById.get(row.category_id) || "muslim-pria",
    slug: row.slug,
    name: row.name,
    collectionLabel: row.collection_label ?? "",
    description: row.description ?? "",
    material: row.material ?? "",
    care: row.care ?? "",
    ...row.model_note ? { modelNote: row.model_note } : {},
    basePrice: row.base_price,
    comparePrice: row.compare_price ?? null,
    weightGrams: row.weight_grams ?? 300,
    occasions: Array.isArray(row.occasions) && row.occasions.length > 0 ? row.occasions : ["harian"],
    soldCount: row.sold_count ?? 0,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    images: imagesByProduct.get(row.id) ?? [],
    variants: variantsByProduct.get(row.id) ?? [],
    reviews: reviewsByProduct.get(row.id) ?? []
  }));
  const sizeCharts = (sizeChartsRes.data ?? []).map((row) => ({
    id: row.id,
    categorySlug: row.category_slug || catSlugById.get(row.category_id) || "muslim-pria",
    title: row.title,
    note: row.note ?? "",
    rows: Array.isArray(row.rows) ? row.rows : []
  }));
  const banners = bannerRows.map((row) => ({
    id: row.id,
    slot: row.slot ?? "promo",
    eyebrow: row.eyebrow ?? "",
    title: row.title,
    subtitle: row.subtitle ?? "",
    imageUrl: normalizeAssetUrl(row.image_url),
    ...row.video_url ? { videoUrl: row.video_url } : {},
    ctaLabel: row.cta_label ?? "",
    ctaUrl: row.cta_url ?? "/katalog",
    metadata: row.metadata ?? {},
    startsAt: row.starts_at ?? "2026-01-01T00:00:00.000Z",
    endsAt: row.ends_at ?? "",
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false
  }));
  const bundles = (bundlesRes.data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle ?? "",
    description: row.description ?? "",
    imageUrl: normalizeAssetUrl(row.image_url),
    items: Array.isArray(row.items) ? row.items : [],
    discountPercent: row.discount_percent ?? null,
    bundlePrice: row.bundle_price ?? null,
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false,
    createdAt: row.created_at
  }));
  const lookbooks = (lookbooksRes.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    caption: row.caption ?? "",
    imageUrl: normalizeAssetUrl(row.image_url),
    ...row.video_url ? { videoUrl: row.video_url } : {},
    productIds: Array.isArray(row.product_ids) ? row.product_ids : [],
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false,
    createdAt: row.created_at
  }));
  const posts = (postsRes.data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? "",
    bodyMd: row.body_md ?? "",
    coverUrl: normalizeAssetUrl(row.cover_url),
    category: row.category ?? "",
    status: row.status ?? "draft",
    publishedAt: row.published_at ?? row.created_at,
    metaTitle: row.meta_title ?? "",
    metaDesc: row.meta_desc ?? "",
    relatedProductSlugs: Array.isArray(row.related_product_slugs) ? row.related_product_slugs : []
  }));
  const faqs = (faqsRes.data ?? []).map((row) => ({
    id: row.id,
    question: row.question,
    answer: row.answer,
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false
  }));
  const defaultSettings = createSeedSettings();
  const settingMap = new Map(
    settingRows.map((r) => [r.key, r.value ?? {}])
  );
  const freeShipping = settingMap.get("free_shipping") ?? {};
  const announcement = settingMap.get("announcement") ?? {};
  const materialHighlightRaw = settingMap.get("material_highlight");
  const exchangePolicy = settingMap.get("exchange_policy") ?? {};
  const contact = settingMap.get("contact") ?? {};
  const shippingProvider2 = settingMap.get("shipping_provider") ?? {};
  const adminCredential = settingMap.get("admin_credential");
  const settings = {
    freeShippingThreshold: typeof freeShipping.threshold === "number" ? freeShipping.threshold : defaultSettings.freeShippingThreshold,
    freeShippingEnabled: typeof freeShipping.enabled === "boolean" ? freeShipping.enabled : defaultSettings.freeShippingEnabled,
    announcementText: typeof announcement.announcementText === "string" ? announcement.announcementText : defaultSettings.announcementText,
    materialHighlight: materialHighlightRaw ? {
      ...DEFAULT_MATERIAL_HIGHLIGHT,
      ...materialHighlightRaw,
      imageUrl: normalizeAssetUrl(
        materialHighlightRaw.imageUrl ?? DEFAULT_MATERIAL_HIGHLIGHT.imageUrl
      )
    } : DEFAULT_MATERIAL_HIGHLIGHT,
    exchangePolicyEnabled: typeof exchangePolicy.enabled === "boolean" ? exchangePolicy.enabled : defaultSettings.exchangePolicyEnabled,
    exchangePolicyDays: typeof exchangePolicy.days === "number" ? exchangePolicy.days : defaultSettings.exchangePolicyDays,
    exchangePolicySummary: typeof exchangePolicy.summary === "string" ? exchangePolicy.summary : defaultSettings.exchangePolicySummary,
    exchangePolicyTerms: typeof exchangePolicy.terms === "string" ? exchangePolicy.terms : defaultSettings.exchangePolicyTerms,
    contactEmail: typeof contact.email === "string" ? contact.email : defaultSettings.contactEmail,
    contactWhatsapp: typeof contact.whatsapp === "string" ? contact.whatsapp : defaultSettings.contactWhatsapp,
    contactAddress: typeof contact.address === "string" ? contact.address : defaultSettings.contactAddress,
    contactHours: typeof contact.hours === "string" ? contact.hours : defaultSettings.contactHours,
    contactMapUrl: typeof contact.mapUrl === "string" ? contact.mapUrl : defaultSettings.contactMapUrl,
    shippingProviderMode: shippingProvider2.mode ?? defaultSettings.shippingProviderMode
  };
  const itemsByOrder = /* @__PURE__ */ new Map();
  for (const row of orderItemsRes.data ?? []) {
    const list = itemsByOrder.get(row.order_id) ?? [];
    list.push({
      variantId: row.variant_id ?? "",
      productId: row.product_id ?? "",
      productSlug: row.product_slug ?? "",
      nameSnapshot: row.name_snapshot,
      colorName: row.color_name ?? "",
      size: row.size ?? "",
      imageUrl: normalizeAssetUrl(row.image_url),
      priceSnapshot: row.price_snapshot,
      qty: row.qty
    });
    itemsByOrder.set(row.order_id, list);
  }
  const eventsByOrder = /* @__PURE__ */ new Map();
  for (const row of orderEventsRes.data ?? []) {
    const list = eventsByOrder.get(row.order_id) ?? [];
    list.push({
      id: row.id,
      status: row.status,
      title: row.title ?? "",
      note: row.note ?? "",
      createdAt: row.created_at
    });
    eventsByOrder.set(row.order_id, list);
  }
  const orders = (ordersRes.data ?? []).map((row) => ({
    id: row.id,
    orderNo: row.order_no,
    userId: row.user_id ?? null,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    shippingAddress: row.shipping_address ?? {
      areaCode: row.area_code ?? "",
      areaLabel: "",
      city: "",
      district: "",
      postalCode: "",
      streetAddress: ""
    },
    courier: row.courier,
    service: row.service,
    estimatedArrival: row.estimated_arrival ?? "",
    shippingCost: row.shipping_cost ?? 0,
    freeShippingApplied: Boolean(row.free_shipping_applied),
    bundleDiscount: row.bundle_discount ?? 0,
    appliedBundles: Array.isArray(row.applied_bundles) ? row.applied_bundles : [],
    subtotal: row.subtotal,
    total: row.total,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    paymentCode: row.payment_code ?? "",
    midtransOrderId: row.midtrans_order_id,
    expiresAt: row.expires_at,
    trackingNo: row.tracking_no ?? null,
    createdAt: row.created_at,
    items: itemsByOrder.get(row.id) ?? [],
    events: eventsByOrder.get(row.id) ?? []
  }));
  const addressesByUser = /* @__PURE__ */ new Map();
  for (const row of addressesRes.data ?? []) {
    const addrJson = row.address ?? {};
    const list = addressesByUser.get(row.user_id) ?? [];
    list.push({
      id: row.id,
      label: row.label,
      recipientName: row.recipient_name || addrJson.recipientName || "",
      phone: row.phone || addrJson.phone || "",
      areaCode: row.area_code || addrJson.areaCode || "",
      areaLabel: row.area_label || addrJson.areaLabel || "",
      city: row.city || addrJson.city || "",
      district: row.district || addrJson.district || "",
      postalCode: row.postal_code || addrJson.postalCode || "",
      streetAddress: row.street_address || addrJson.streetAddress || "",
      isDefault: Boolean(row.is_default)
    });
    addressesByUser.set(row.user_id, list);
  }
  const wishlistByUser = /* @__PURE__ */ new Map();
  for (const row of wishlistsRes.data ?? []) {
    const list = wishlistByUser.get(row.user_id) ?? [];
    list.push(row.product_id);
    wishlistByUser.set(row.user_id, list);
  }
  const users = (profilesRes.data ?? []).map((row) => ({
    id: row.id,
    email: row.email ?? "",
    fullName: row.full_name ?? "",
    phone: row.phone ?? "",
    avatarUrl: row.avatar_url ?? null,
    role: row.role === "admin" ? "admin" : "user",
    passwordHash: row.password_hash ?? "",
    addresses: addressesByUser.get(row.id) ?? [],
    wishlistProductIds: wishlistByUser.get(row.id) ?? [],
    cartItems: Array.isArray(row.cart_items) ? row.cart_items : [],
    createdAt: row.created_at
  }));
  const analytics = (analyticsRes.data ?? []).map((row) => ({
    event: row.event_name,
    payload: row.payload ?? {},
    timestamp: row.created_at
  }));
  const newsletterSubscribers = (newsletterRes.data ?? []).map((row) => ({
    email: row.email,
    createdAt: row.created_at
  }));
  const processedWebhookKeys = (paymentEventsRes.data ?? []).map((r) => r.idempotency_key).filter((k) => Boolean(k));
  return {
    categories,
    products,
    sizeCharts,
    banners,
    bundles,
    lookbooks,
    posts,
    faqs,
    settings,
    orders,
    users,
    adminCredentialHash: adminCredential && typeof adminCredential.hash === "string" ? adminCredential.hash : null,
    newsletterSubscribers,
    analytics,
    processedWebhookKeys
  };
}
function logSupabaseError(scope, error) {
  if (error) {
    console.warn(`[FAZCH][Supabase] ${scope} failed:`, error.message);
  }
}
async function syncStateToSupabase(client, prev, next) {
  const catDiff = diffById(prev.categories, next.categories, (c) => c.id);
  if (catDiff.upserts.length > 0) {
    const { error } = await client.from("categories").upsert(
      catDiff.upserts.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        image_url: c.imageUrl,
        sort_order: c.sortOrder,
        is_active: c.isActive
      })),
      { onConflict: "id" }
    );
    logSupabaseError("categories.upsert", error);
  }
  if (catDiff.deletedIds.length > 0) {
    const { error } = await client.from("categories").delete().in("id", catDiff.deletedIds);
    logSupabaseError("categories.delete", error);
  }
  const prevProdMap = new Map(prev.products.map((p) => [p.id, p]));
  const prodDiff = diffById(prev.products, next.products, (p) => p.id);
  if (prodDiff.upserts.length > 0) {
    const { error } = await client.from("products").upsert(
      prodDiff.upserts.map((p) => ({
        id: p.id,
        category_id: p.categoryId || null,
        category_slug: p.categorySlug,
        slug: p.slug,
        name: p.name,
        collection_label: p.collectionLabel,
        description: p.description,
        material: p.material,
        care: p.care,
        model_note: p.modelNote ?? null,
        base_price: p.basePrice,
        compare_price: p.comparePrice,
        weight_grams: p.weightGrams,
        occasions: p.occasions ?? ["harian"],
        sold_count: p.soldCount,
        is_active: p.isActive,
        created_at: p.createdAt
      })),
      { onConflict: "id" }
    );
    logSupabaseError("products.upsert", error);
    for (const prod of prodDiff.upserts) {
      const oldProd = prevProdMap.get(prod.id);
      const imgDiff = diffById(oldProd?.images ?? [], prod.images, (img) => img.id);
      if (imgDiff.upserts.length > 0) {
        const { error: imgErr } = await client.from("product_images").upsert(
          imgDiff.upserts.map((img) => ({
            id: img.id,
            product_id: prod.id,
            url: img.url,
            alt: img.alt,
            sort_order: img.sortOrder
          })),
          { onConflict: "id" }
        );
        logSupabaseError("product_images.upsert", imgErr);
      }
      if (imgDiff.deletedIds.length > 0) {
        const { error: imgDelErr } = await client.from("product_images").delete().in("id", imgDiff.deletedIds);
        logSupabaseError("product_images.delete", imgDelErr);
      }
      const varDiff = diffById(oldProd?.variants ?? [], prod.variants, (v) => v.id);
      if (varDiff.upserts.length > 0) {
        const { error: varErr } = await client.from("product_variants").upsert(
          varDiff.upserts.map((v) => ({
            id: v.id,
            product_id: prod.id,
            color_name: v.colorName,
            color_hex: v.colorHex,
            size: v.size,
            sku: v.sku,
            price: v.price,
            stock: v.stock,
            reserved: v.reserved
          })),
          { onConflict: "id" }
        );
        logSupabaseError("product_variants.upsert", varErr);
      }
      if (varDiff.deletedIds.length > 0) {
        const { error: varDelErr } = await client.from("product_variants").delete().in("id", varDiff.deletedIds);
        logSupabaseError("product_variants.delete", varDelErr);
      }
      const revDiff = diffById(oldProd?.reviews ?? [], prod.reviews, (r) => r.id);
      if (revDiff.upserts.length > 0) {
        const { error: revErr } = await client.from("reviews").upsert(
          revDiff.upserts.map((r) => ({
            id: r.id,
            product_id: prod.id,
            author_name: r.authorName || "Pembeli FAZCH",
            verified: r.verified,
            rating: r.rating,
            body: r.body,
            variant_label: r.variantLabel,
            status: "published",
            created_at: r.createdAt
          })),
          { onConflict: "id" }
        );
        logSupabaseError("reviews.upsert", revErr);
      }
      if (revDiff.deletedIds.length > 0) {
        const { error: revDelErr } = await client.from("reviews").delete().in("id", revDiff.deletedIds);
        logSupabaseError("reviews.delete", revDelErr);
      }
    }
  }
  if (prodDiff.deletedIds.length > 0) {
    const { error } = await client.from("products").delete().in("id", prodDiff.deletedIds);
    logSupabaseError("products.delete", error);
  }
  const banDiff = diffById(prev.banners, next.banners, (b) => b.id);
  if (banDiff.upserts.length > 0) {
    const { error } = await client.from("banners").upsert(
      banDiff.upserts.map((b) => ({
        id: b.id,
        slot: b.slot,
        eyebrow: b.eyebrow ?? "",
        title: b.title,
        subtitle: b.subtitle,
        image_url: b.imageUrl,
        video_url: b.videoUrl ?? null,
        cta_label: b.ctaLabel,
        cta_url: b.ctaUrl,
        metadata: b.metadata ?? {},
        starts_at: b.startsAt || null,
        ends_at: b.endsAt || null,
        sort_order: b.sortOrder,
        is_active: b.isActive
      })),
      { onConflict: "id" }
    );
    logSupabaseError("banners.upsert", error);
  }
  if (banDiff.deletedIds.length > 0) {
    const { error } = await client.from("banners").delete().in("id", banDiff.deletedIds);
    logSupabaseError("banners.delete", error);
  }
  const bndDiff = diffById(prev.bundles, next.bundles, (b) => b.id);
  if (bndDiff.upserts.length > 0) {
    const { error } = await client.from("bundles").upsert(
      bndDiff.upserts.map((b) => ({
        id: b.id,
        slug: b.slug,
        title: b.title,
        subtitle: b.subtitle,
        description: b.description,
        image_url: b.imageUrl,
        items: b.items,
        discount_percent: b.discountPercent,
        bundle_price: b.bundlePrice,
        sort_order: b.sortOrder,
        is_active: b.isActive,
        created_at: b.createdAt
      })),
      { onConflict: "id" }
    );
    logSupabaseError("bundles.upsert", error);
  }
  if (bndDiff.deletedIds.length > 0) {
    const { error } = await client.from("bundles").delete().in("id", bndDiff.deletedIds);
    logSupabaseError("bundles.delete", error);
  }
  const lookDiff = diffById(prev.lookbooks, next.lookbooks, (l) => l.id);
  if (lookDiff.upserts.length > 0) {
    const { error } = await client.from("lookbooks").upsert(
      lookDiff.upserts.map((l) => ({
        id: l.id,
        title: l.title,
        caption: l.caption,
        image_url: l.imageUrl,
        video_url: l.videoUrl ?? null,
        product_ids: l.productIds,
        sort_order: l.sortOrder,
        is_active: l.isActive,
        created_at: l.createdAt
      })),
      { onConflict: "id" }
    );
    logSupabaseError("lookbooks.upsert", error);
  }
  if (lookDiff.deletedIds.length > 0) {
    const { error } = await client.from("lookbooks").delete().in("id", lookDiff.deletedIds);
    logSupabaseError("lookbooks.delete", error);
  }
  const postDiff = diffById(prev.posts, next.posts, (p) => p.id);
  if (postDiff.upserts.length > 0) {
    const { error } = await client.from("posts").upsert(
      postDiff.upserts.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        excerpt: p.excerpt,
        body_md: p.bodyMd,
        cover_url: p.coverUrl,
        category: p.category,
        status: p.status,
        published_at: p.publishedAt || null,
        meta_title: p.metaTitle,
        meta_desc: p.metaDesc,
        related_product_slugs: p.relatedProductSlugs
      })),
      { onConflict: "id" }
    );
    logSupabaseError("posts.upsert", error);
  }
  if (postDiff.deletedIds.length > 0) {
    const { error } = await client.from("posts").delete().in("id", postDiff.deletedIds);
    logSupabaseError("posts.delete", error);
  }
  const faqDiff = diffById(prev.faqs, next.faqs, (f) => f.id);
  if (faqDiff.upserts.length > 0) {
    const { error } = await client.from("faqs").upsert(
      faqDiff.upserts.map((f) => ({
        id: f.id,
        question: f.question,
        answer: f.answer,
        sort_order: f.sortOrder,
        is_active: f.isActive
      })),
      { onConflict: "id" }
    );
    logSupabaseError("faqs.upsert", error);
  }
  if (faqDiff.deletedIds.length > 0) {
    const { error } = await client.from("faqs").delete().in("id", faqDiff.deletedIds);
    logSupabaseError("faqs.delete", error);
  }
  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings) || prev.adminCredentialHash !== next.adminCredentialHash) {
    const s = next.settings;
    const rows = [
      { key: "free_shipping", value: { enabled: s.freeShippingEnabled, threshold: s.freeShippingThreshold } },
      { key: "announcement", value: { announcementText: s.announcementText ?? "" } },
      { key: "material_highlight", value: s.materialHighlight ?? DEFAULT_MATERIAL_HIGHLIGHT },
      {
        key: "exchange_policy",
        value: {
          enabled: s.exchangePolicyEnabled,
          days: s.exchangePolicyDays,
          summary: s.exchangePolicySummary,
          terms: s.exchangePolicyTerms
        }
      },
      {
        key: "contact",
        value: {
          email: s.contactEmail,
          whatsapp: s.contactWhatsapp,
          address: s.contactAddress,
          hours: s.contactHours,
          mapUrl: s.contactMapUrl ?? ""
        }
      },
      { key: "shipping_provider", value: { mode: s.shippingProviderMode ?? "mock" } }
    ];
    if (next.adminCredentialHash) {
      rows.push({ key: "admin_credential", value: { hash: next.adminCredentialHash } });
    }
    const { error } = await client.from("site_settings").upsert(rows, { onConflict: "key" });
    logSupabaseError("site_settings.upsert", error);
  }
  const prevOrderMap = new Map(prev.orders.map((o) => [o.id, o]));
  const orderDiff = diffById(prev.orders, next.orders, (o) => o.id);
  if (orderDiff.upserts.length > 0) {
    const { error } = await client.from("orders").upsert(
      orderDiff.upserts.map((o) => ({
        id: o.id,
        order_no: o.orderNo,
        user_id: o.userId,
        customer_name: o.customerName,
        customer_phone: o.customerPhone,
        shipping_address: o.shippingAddress,
        area_code: o.shippingAddress.areaCode,
        courier: o.courier,
        service: o.service,
        estimated_arrival: o.estimatedArrival,
        shipping_cost: o.shippingCost,
        free_shipping_applied: o.freeShippingApplied,
        bundle_discount: o.bundleDiscount ?? 0,
        applied_bundles: o.appliedBundles ?? [],
        subtotal: o.subtotal,
        total: o.total,
        status: o.status,
        payment_status: o.paymentStatus,
        payment_method: o.paymentMethod,
        payment_code: o.paymentCode,
        midtrans_order_id: o.midtransOrderId,
        expires_at: o.expiresAt,
        tracking_no: o.trackingNo,
        created_at: o.createdAt
      })),
      { onConflict: "id" }
    );
    logSupabaseError("orders.upsert", error);
    for (const ord of orderDiff.upserts) {
      const oldOrd = prevOrderMap.get(ord.id);
      if (!oldOrd || JSON.stringify(oldOrd.items) !== JSON.stringify(ord.items)) {
        const { error: itemErr } = await client.from("order_items").upsert(
          ord.items.map((item, idx) => ({
            id: `oi-${ord.id}-${idx + 1}`,
            order_id: ord.id,
            variant_id: item.variantId || null,
            product_id: item.productId,
            product_slug: item.productSlug,
            name_snapshot: item.nameSnapshot,
            color_name: item.colorName,
            size: item.size,
            image_url: item.imageUrl,
            price_snapshot: item.priceSnapshot,
            qty: item.qty
          })),
          { onConflict: "id" }
        );
        logSupabaseError("order_items.upsert", itemErr);
      }
      const evtDiff = diffById(oldOrd?.events ?? [], ord.events, (e) => e.id);
      if (evtDiff.upserts.length > 0) {
        const { error: evtErr } = await client.from("order_events").upsert(
          evtDiff.upserts.map((e) => ({
            id: e.id,
            order_id: ord.id,
            status: e.status,
            title: e.title,
            note: e.note,
            created_at: e.createdAt
          })),
          { onConflict: "id" }
        );
        logSupabaseError("order_events.upsert", evtErr);
      }
    }
  }
  const prevUserMap = new Map(prev.users.map((u) => [u.id, u]));
  const userDiff = diffById(prev.users, next.users, (u) => u.id);
  if (userDiff.upserts.length > 0) {
    const profilePayload = userDiff.upserts.map((u) => ({
      id: u.id,
      email: u.email,
      full_name: u.fullName,
      phone: u.phone,
      avatar_url: u.avatarUrl ?? null,
      role: u.role,
      password_hash: u.passwordHash,
      cart_items: u.cartItems,
      created_at: u.createdAt
    }));
    const { error } = await client.from("profiles").upsert(profilePayload, { onConflict: "id" });
    if (error && error.message.toLowerCase().includes("avatar_url")) {
      const { error: retryErr } = await client.from("profiles").upsert(
        userDiff.upserts.map((u) => ({
          id: u.id,
          email: u.email,
          full_name: u.fullName,
          phone: u.phone,
          role: u.role,
          password_hash: u.passwordHash,
          cart_items: u.cartItems,
          created_at: u.createdAt
        })),
        { onConflict: "id" }
      );
      logSupabaseError("profiles.upsert", retryErr);
    } else {
      logSupabaseError("profiles.upsert", error);
    }
    for (const user of userDiff.upserts) {
      const oldUser = prevUserMap.get(user.id);
      const addrDiff = diffById(oldUser?.addresses ?? [], user.addresses, (a) => a.id);
      if (addrDiff.upserts.length > 0) {
        const { error: addrErr } = await client.from("addresses").upsert(
          addrDiff.upserts.map((a) => ({
            id: a.id,
            user_id: user.id,
            label: a.label,
            recipient_name: a.recipientName,
            phone: a.phone,
            area_code: a.areaCode,
            area_label: a.areaLabel,
            city: a.city,
            district: a.district,
            postal_code: a.postalCode,
            street_address: a.streetAddress,
            address: a,
            is_default: a.isDefault
          })),
          { onConflict: "id" }
        );
        logSupabaseError("addresses.upsert", addrErr);
      }
      if (addrDiff.deletedIds.length > 0) {
        const { error: addrDelErr } = await client.from("addresses").delete().in("id", addrDiff.deletedIds);
        logSupabaseError("addresses.delete", addrDelErr);
      }
      const oldWish = new Set(oldUser?.wishlistProductIds ?? []);
      const newWish = new Set(user.wishlistProductIds);
      const addedWish = user.wishlistProductIds.filter((pid) => !oldWish.has(pid));
      const removedWish = (oldUser?.wishlistProductIds ?? []).filter((pid) => !newWish.has(pid));
      if (addedWish.length > 0) {
        const { error: wErr } = await client.from("wishlists").upsert(
          addedWish.map((productId) => ({ user_id: user.id, product_id: productId })),
          { onConflict: "user_id,product_id" }
        );
        logSupabaseError("wishlists.upsert", wErr);
      }
      if (removedWish.length > 0) {
        const { error: wDelErr } = await client.from("wishlists").delete().eq("user_id", user.id).in("product_id", removedWish);
        logSupabaseError("wishlists.delete", wDelErr);
      }
    }
  }
  const prevAnalyticsKeys = new Set(prev.analytics.map((a) => `${a.timestamp}|${a.event}`));
  const addedAnalytics = next.analytics.filter(
    (a) => !prevAnalyticsKeys.has(`${a.timestamp}|${a.event}`)
  );
  if (addedAnalytics.length > 0) {
    const { error } = await client.from("analytics_events").insert(
      addedAnalytics.map((a) => ({
        id: `ana-${crypto2.randomUUID().slice(0, 10)}`,
        event_name: a.event,
        payload: a.payload,
        created_at: a.timestamp
      }))
    );
    logSupabaseError("analytics_events.insert", error);
  }
  const prevEmails = new Set(prev.newsletterSubscribers.map((s) => s.email));
  const newSubscribers = next.newsletterSubscribers.filter((s) => !prevEmails.has(s.email));
  if (newSubscribers.length > 0) {
    const { error } = await client.from("newsletter_subscribers").upsert(
      newSubscribers.map((s) => ({ email: s.email, created_at: s.createdAt })),
      { onConflict: "email" }
    );
    logSupabaseError("newsletter_subscribers.upsert", error);
  }
  const prevKeys = new Set(prev.processedWebhookKeys);
  const newKeys = next.processedWebhookKeys.filter((k) => !prevKeys.has(k));
  if (newKeys.length > 0) {
    const { error } = await client.from("payment_events").upsert(
      newKeys.map((key) => ({
        id: `pay-${crypto2.randomUUID().slice(0, 10)}`,
        idempotency_key: key,
        raw: {},
        signature_ok: true
      })),
      { onConflict: "idempotency_key" }
    );
    logSupabaseError("payment_events.upsert", error);
  }
}
var AVATAR_BUCKET = "avatars";
async function uploadAvatarToSupabaseStorage(client, userId, fileName, buffer, mimeType) {
  const { data: buckets } = await client.storage.listBuckets();
  const hasBucket = Array.isArray(buckets) && buckets.some((b) => b.id === AVATAR_BUCKET || b.name === AVATAR_BUCKET);
  if (!hasBucket) {
    const { error: createErr } = await client.storage.createBucket(AVATAR_BUCKET, {
      public: true,
      fileSizeLimit: 5 * 1024 * 1024,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"]
    });
    if (createErr && !createErr.message.toLowerCase().includes("already exists")) {
      throw new Error(`Supabase Storage bucket error: ${createErr.message}`);
    }
  }
  const objectPath = `${userId}/${fileName}`;
  const { error: uploadErr } = await client.storage.from(AVATAR_BUCKET).upload(objectPath, buffer, {
    contentType: mimeType,
    upsert: true,
    cacheControl: "3600"
  });
  if (uploadErr) {
    throw new Error(`Gagal mengunggah avatar ke Supabase Storage: ${uploadErr.message}`);
  }
  const { data } = client.storage.from(AVATAR_BUCKET).getPublicUrl(objectPath);
  return data.publicUrl;
}
async function deleteAvatarFromSupabaseStorage(client, avatarUrl) {
  if (!avatarUrl) return;
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return;
  const objectPath = decodeURIComponent(avatarUrl.slice(idx + marker.length).split("?")[0]);
  if (!objectPath) return;
  const { error } = await client.storage.from(AVATAR_BUCKET).remove([objectPath]);
  logSupabaseError("avatars.remove", error);
}

// src/server/hostedAuth.ts
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import pg from "pg";

// src/server/authState.ts
var MINUTE = 6e4;
var DAY = 24 * 60 * MINUTE;
var RECOVERY_WINDOW = 15 * MINUTE;
var SESSION_LIMITS = {
  customer: { idle: 30 * MINUTE, absolute: 12 * 60 * MINUTE },
  persistent: { idle: 7 * DAY, absolute: 30 * DAY },
  pending: { idle: 5 * MINUTE, absolute: 5 * MINUTE },
  admin: { idle: 15 * MINUTE, absolute: 8 * 60 * MINUTE }
};
function expiresAt(session) {
  const limits = SESSION_LIMITS[session.kind];
  return Math.min(session.createdAt + limits.absolute, session.activeAt + limits.idle);
}
function emptyAuthState() {
  return { sessions: {}, links: {}, factors: {}, ownerGrants: {}, audit: [] };
}
function revokeSessions(state, userId) {
  for (const [key, session] of Object.entries(state.sessions)) {
    if (session.userId === userId) delete state.sessions[key];
  }
}

// src/server/hostedMail.ts
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
function resendSender(from, apiKey, transport = fetch) {
  return async (id, entry) => {
    try {
      const response = await transport("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(4e3),
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": id },
        body: JSON.stringify({
          from,
          to: [entry.email],
          subject: entry.subject,
          text: [entry.message, entry.url].filter(Boolean).join("\n\n")
        })
      });
      await response.body?.cancel();
      if (response.ok) return "sent";
      return response.status >= 500 || [408, 409, 429].includes(response.status) ? "retry" : "rejected";
    } catch {
      return "retry";
    }
  };
}
function associatedData(installation, id) {
  return Buffer.from(`${installation}/${id}`, "utf8");
}
function sealMail(key, installation, entry, expiresAt2) {
  const id = randomUUID();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv).setAAD(associatedData(installation, id));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(entry), "utf8"), cipher.final()]);
  return { id, expiresAt: expiresAt2, payload: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url") };
}
function openMail(key, installation, id, payload) {
  const bytes = Buffer.from(payload, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(associatedData(installation, id));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8"));
}
async function deliverNextMail(pool, installation, key, send) {
  const lease = randomUUID();
  const expired = await pool.query(`
    with discarded as (
      delete from fazch_auth.outbox where installation_id = $1
        and (lease is null or available_at <= now())
        and (expires_at <= now() or attempts >= 6)
      returning case when expires_at <= now() then 'expired' else 'attempts_exhausted' end as reason
    )
    insert into fazch_auth.mail_failure (installation_id, day, reason, total)
    select $1, (now() at time zone 'UTC')::date, reason, count(*) from discarded group by reason
    on conflict (installation_id, day, reason) do update
      set total = fazch_auth.mail_failure.total + excluded.total`, [installation]);
  const { rows: [mail] } = await pool.query(`
    update fazch_auth.outbox set lease = $2, available_at = now() + interval '1 minute', attempts = attempts + 1
    where id = (
      select id from fazch_auth.outbox
      where installation_id = $1 and available_at <= now() and expires_at > now() and attempts < 6
      order by available_at, id limit 1 for update skip locked
    ) returning id, payload, attempts`, [installation, lease]);
  if (!mail) return expired.rowCount ? "failed" : "empty";
  let entry;
  try {
    entry = openMail(key, installation, mail.id, mail.payload);
  } catch {
    await discardFailure("invalid_payload");
    return "failed";
  }
  let result;
  try {
    result = await send(mail.id, entry);
  } catch {
    result = "retry";
  }
  if (result === "retry" && mail.attempts < 6) {
    await pool.query(`update fazch_auth.outbox set lease = null, available_at = now() + $4 * interval '1 second'
      where installation_id = $1 and id = $2 and lease = $3`, [installation, mail.id, lease, 15 * 2 ** mail.attempts]);
    return "retry";
  }
  if (result === "sent") {
    await pool.query("delete from fazch_auth.outbox where installation_id = $1 and id = $2 and lease = $3", [installation, mail.id, lease]);
    return "sent";
  }
  await discardFailure(result === "retry" ? "attempts_exhausted" : "rejected");
  return "failed";
  async function discardFailure(reason) {
    await pool.query(`
      with discarded as (
        delete from fazch_auth.outbox where installation_id = $1 and id = $2 and lease = $3
        returning installation_id
      )
      insert into fazch_auth.mail_failure (installation_id, day, reason, total)
      select installation_id, (now() at time zone 'UTC')::date, $4, 1 from discarded
      on conflict (installation_id, day, reason) do update
        set total = fazch_auth.mail_failure.total + excluded.total`, [installation, mail.id, lease, reason]);
  }
}

// src/server/hostedAuth.ts
var RUNTIME_ROLE = "fazch_auth_runtime";
var TOKEN = /^[A-Za-z0-9_-]{43}$/;
var DIGEST = /^[a-f0-9]{64}$/;
var UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
var hostedCookie = "__Host-fazch_session";
var context = new AsyncLocalStorage();
function isGuardedPreview(env = process.env) {
  return env.VERCEL_ENV === "preview";
}
function hostedMode() {
  return context.getStore() !== void 0;
}
function hostedOrigin() {
  return context.getStore()?.config?.origin ?? null;
}
function hostedCommerceRequired() {
  return isGuardedPreview() || context.getStore()?.config?.requireCommerce === true;
}
function hostedTransaction() {
  const transaction = context.getStore()?.transaction;
  return transaction?.active ? transaction : void 0;
}
function canonicalHttpsOrigin(raw, rpId) {
  try {
    const origin = new URL(raw ?? "");
    if (raw !== origin.origin || origin.protocol !== "https:" || origin.port || rpId !== origin.hostname || !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(origin.hostname) || origin.hostname.endsWith(".localhost")) return null;
    return origin;
  } catch {
    return null;
  }
}
function configureHostedAuth(env = process.env) {
  if (env.FAZCH_HOSTED_AUTH !== "1" || env.VERCEL_ENV === "production" || env.VERCEL && env.VERCEL_ENV !== "preview") return null;
  const origin = canonicalHttpsOrigin(env.FAZCH_AUTH_ORIGIN, env.FAZCH_AUTH_RP_ID);
  const installationId = env.FAZCH_AUTH_INSTALLATION_ID ?? "";
  const operatorDigest = env.FAZCH_AUTH_OPERATOR_DIGEST ?? "";
  const recoveryDigest = env.FAZCH_AUTH_RECOVERY_DIGEST || void 0;
  const mailWorkerDigest = env.FAZCH_AUTH_MAIL_WORKER_DIGEST ?? "";
  const encodedKey = env.FAZCH_AUTH_OUTBOX_KEY ?? "";
  const apiKey = env.FAZCH_AUTH_RESEND_KEY;
  const from = env.FAZCH_AUTH_MAIL_FROM;
  if (!origin || !UUID.test(installationId) || !DIGEST.test(operatorDigest) || !DIGEST.test(mailWorkerDigest) || recoveryDigest && (!DIGEST.test(recoveryDigest) || recoveryDigest === operatorDigest || recoveryDigest === mailWorkerDigest) || operatorDigest === mailWorkerDigest || !TOKEN.test(encodedKey) || env.FAZCH_AUTH_MAIL_PROVIDER !== "resend" || !apiKey || !/^re_[A-Za-z0-9_-]+$/.test(apiKey) || !from || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from) || !env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return null;
  try {
    const api = new URL(env.SUPABASE_URL ?? "");
    const project = api.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1];
    const db2 = new URL(env.FAZCH_AUTH_DATABASE_URL ?? "");
    if (!project || api.origin !== env.SUPABASE_URL || api.protocol !== "https:" || !db2.password || db2.search || db2.hash || db2.protocol !== "postgresql:" || db2.pathname !== "/postgres") return null;
    const direct = db2.hostname === `db.${project}.supabase.co` && db2.port === "5432" && db2.username === RUNTIME_ROLE;
    const pooled = db2.hostname.endsWith(".pooler.supabase.com") && db2.port === "6543" && db2.username === `${RUNTIME_ROLE}.${project}`;
    if (!direct && !pooled) return null;
    const pool = new pg.Pool({
      connectionString: db2.href,
      ssl: { rejectUnauthorized: true, ca: env.FAZCH_AUTH_DATABASE_CA || void 0 },
      max: 2,
      idleTimeoutMillis: 1e4,
      connectionTimeoutMillis: 3e3,
      query_timeout: 6e3,
      allowExitOnIdle: true
    });
    pool.on("error", () => console.error("[FAZCH][Auth] Idle database connection failed"));
    return {
      origin,
      installationId,
      operatorDigest,
      recoveryDigest,
      mailWorkerDigest,
      mailKey: Buffer.from(encodedKey, "base64url"),
      send: resendSender(from, apiKey),
      pool,
      requireCommerce: true
    };
  } catch {
    return null;
  }
}
function bearerMatches(req, digest) {
  const token = req.headers.authorization?.split(" ");
  return Boolean(digest && token?.length === 2 && token[0] === "Bearer" && TOKEN.test(token[1]) && timingSafeEqual(Buffer.from(digest, "hex"), createHash("sha256").update(token[1]).digest()));
}
function hostedOperatorAuthorized(req, recovery = false) {
  const config = context.getStore()?.config;
  return bearerMatches(req, recovery ? config?.recoveryDigest : config?.operatorDigest);
}
function enqueueHostedMail(entry, expiresAt2) {
  const scope = context.getStore();
  const transaction = hostedTransaction();
  if (!scope?.config || !transaction) throw new Error("Hosted auth transaction unavailable");
  transaction.outbox.push(sealMail(scope.config.mailKey, transaction.binding.id, entry, expiresAt2));
}
function hostedRateLimit(req, action, limit) {
  const transaction = hostedTransaction();
  if (!transaction) return false;
  const limits = transaction.document.limits ??= {};
  const now = Date.now();
  const forwarded = req.headers["x-vercel-forwarded-for"];
  const ip = typeof forwarded === "string" && isIP(forwarded) ? forwarded : req.socket.remoteAddress ?? "unknown";
  const key = createHash("sha256").update(`${action}:${ip}`).digest("hex");
  for (const [entry, value] of Object.entries(limits)) if (value.until <= now) delete limits[entry];
  if (!limits[key] && Object.keys(limits).length >= 5e3) return false;
  const bucket = limits[key] ??= { count: 0, until: now + MINUTE };
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}
var guardedPage = /^\/admin(?:\/|$)/i;
var guardedApi = /^\/api\/(?:auth|admin|operator)(?:\/|$)/i;
var optionalApi = /^\/api\/(?:orders(?:\/|$)|products\/[^/]+\/reviews(?:\/|$))/i;
var setupApi = /^\/api\/(?:operator\/setup(?:\/reissue)?|auth\/owner\/setup\/(?:inspect|prepare|(?:totp|passkey)\/(?:options|verify)))\/?$/i;
var drainApi = /^\/api\/operator\/mail\/drain\/?$/i;
function unavailable(req, res) {
  res.set({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
  if (guardedPage.test(req.path)) {
    res.redirect(302, "/masuk");
    return;
  }
  res.status(503).json({ code: "AUTH_UNAVAILABLE", message: "Layanan akun sedang tidak tersedia." });
}
function validTransport(req, config) {
  return req.headers.host === config.origin.host && req.headers["x-forwarded-proto"] === "https";
}
var BINDING = `i.id = $1 and i.origin = $2
  and current_user = 'fazch_auth_runtime' and session_user = 'fazch_auth_runtime'`;
var ACTIVE = `i.legacy_closed_at is not null and i.legacy_retired_at is not null
  and exists (select 1 from pg_catalog.pg_proc p
    where p.oid = pg_catalog.to_regprocedure('public.is_admin()')
      and not p.prosecdef and trim(p.prosrc) = 'select false')`;
var PREPARING = `i.setup_preparation_open and i.legacy_closed_at is null and i.legacy_retired_at is null`;
async function publicHostedStoreName(req) {
  const config = context.getStore()?.config;
  if (!config || !validTransport(req, config)) return void 0;
  try {
    const { rows: [row] } = await config.pool.query(
      `select i.store_name from fazch_auth.installation i where ${BINDING}`,
      [config.installationId, config.origin.origin]
    );
    return row?.store_name;
  } catch {
    return void 0;
  }
}
function acknowledgeResetOnFailure(message) {
  const transaction = hostedTransaction();
  if (transaction) transaction.resetAcknowledgement = { document: JSON.stringify(transaction.document), message };
}
function hostedAuthMiddleware(config) {
  return (req, res, next) => {
    const guarded = guardedPage.test(req.path) || guardedApi.test(req.path);
    const withCookie = optionalApi.test(req.path) && req.headers.cookie?.includes(`${hostedCookie}=`);
    const scope = { config };
    context.run(scope, () => {
      if (!config || !guarded && !withCookie) return next();
      res.set({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
      if (!validTransport(req, config) || !["GET", "HEAD", "OPTIONS"].includes(req.method) && req.headers.origin !== config.origin.origin) {
        res.status(403).json({ code: "INVALID_ORIGIN", message: "Permintaan tidak diizinkan." });
        return;
      }
      const binding = [config.installationId, config.origin.origin];
      if (drainApi.test(req.path) && req.method === "POST") {
        if (!bearerMatches(req, config.mailWorkerDigest)) return void res.sendStatus(403);
        void config.pool.query(`select 1 from fazch_auth.installation i where ${BINDING} and ((${ACTIVE}) or (${PREPARING}))`, binding).then(async ({ rowCount }) => {
          if (!rowCount) return unavailable(req, res);
          const result = await deliverNextMail(config.pool, config.installationId, config.mailKey, config.send);
          res.json({ status: result });
        }).catch(() => unavailable(req, res));
        return;
      }
      void begin();
      async function begin() {
        let client;
        try {
          client = await config.pool.connect();
          await client.query("begin");
          await client.query("set local statement_timeout = '5s'; set local idle_in_transaction_session_timeout = '20s'");
          const { rows: [state] } = await client.query(
            "select document from fazch_auth.state where installation_id = $1 for update",
            [binding[0]]
          );
          const { rows: [row] } = await client.query(`
            select i.id, i.origin, i.store_name, i.setup_email, (${ACTIVE}) as active, (${PREPARING}) as preparing
            from fazch_auth.installation i where ${BINDING}`, binding);
          const installation = state?.document.auth.installation;
          const permitted = row?.active || row?.preparing && req.method === "POST" && setupApi.test(req.path);
          if (!row || !state || !permitted || res.destroyed || installation && (installation.origin !== row.origin || installation.id !== row.id)) {
            throw new Error("Installation unavailable");
          }
          const transaction = { binding: row, document: state.document, outbox: [], active: true, preparing: row.preparing };
          scope.transaction = transaction;
          runWithCommit(req, res, client, transaction);
        } catch {
          if (client) {
            await client.query("rollback").catch(() => void 0);
            client.release(true);
          }
          if (res.destroyed) return;
          if (!guarded) return next();
          return unavailable(req, res);
        }
        next();
      }
    });
  };
}
function runWithCommit(req, res, client, transaction) {
  const initial = JSON.stringify(transaction.document);
  const end = res.end;
  const write = res.write;
  const writeHead = res.writeHead;
  const flushHeaders = res.flushHeaders;
  let ending = false;
  const unexpectedStream = () => {
    throw new Error("Protected response must be buffered");
  };
  res.write = unexpectedStream;
  res.writeHead = unexpectedStream;
  res.flushHeaders = unexpectedStream;
  res.once("close", () => {
    if (ending) return;
    ending = true;
    transaction.active = false;
    void client.query("rollback").then(() => client.release(), () => client.release(true));
  });
  res.end = ((...args) => {
    if (ending) return res;
    ending = true;
    transaction.active = false;
    void finish(args);
    return res;
  });
  async function finish(args) {
    const reset = transaction.resetAcknowledgement;
    let acknowledgeReset = false;
    try {
      if (reset) await client.query("savepoint reset_delivery");
      try {
        if (res.statusCode >= 500) throw new Error("Handler rolled back");
        await saveDocument(JSON.stringify(transaction.document));
        for (const item of transaction.outbox) {
          await client.query(
            "insert into fazch_auth.outbox (id, installation_id, payload, expires_at) values ($1, $2, $3, $4)",
            [item.id, transaction.binding.id, item.payload, new Date(item.expiresAt)]
          );
        }
      } catch (error) {
        if (!reset) throw error;
        console.error("[FAZCH][Auth] Reset delivery storage failed");
        await client.query("rollback to savepoint reset_delivery");
        await saveDocument(reset.document);
        acknowledgeReset = true;
      }
      await client.query("commit");
      client.release();
    } catch {
      await client.query("rollback").catch(() => void 0);
      client.release(true);
      restore();
      for (const header of ["Set-Cookie", "Content-Length", "Content-Type", "Location", "ETag"]) res.removeHeader(header);
      if (!res.destroyed && reset) {
        console.error("[FAZCH][Auth] Reset transaction failed");
        res.status(202).json({ message: reset.message });
      } else if (!res.destroyed) unavailable(req, res);
      return;
    }
    restore();
    if (res.destroyed) return;
    if (acknowledgeReset && reset) {
      for (const header of ["Content-Length", "ETag"]) res.removeHeader(header);
      res.status(202).json({ message: reset.message });
    } else Reflect.apply(end, res, args);
  }
  async function saveDocument(updated) {
    if (updated === initial) return;
    const result = await client.query("update fazch_auth.state set document = $2 where installation_id = $1", [transaction.binding.id, updated]);
    if (result.rowCount !== 1) throw new Error("Installation no longer writable");
  }
  function restore() {
    res.end = end;
    res.write = write;
    res.writeHead = writeHead;
    res.flushHeaders = flushHeaders;
  }
}

// src/server/reviewData.ts
import { createHash as createHash2, randomBytes as randomBytes2, randomUUID as randomUUID2 } from "node:crypto";
import { parseCookie, stringifySetCookie } from "cookie";
function availableAlias(taken) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  for (let length = 4; ; length++) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const chars = [...randomBytes2(length)].map((byte) => alphabet[byte % alphabet.length]).join("");
      const alias = `Anonim \xB7 FZ-${chars}`;
      if (!taken.has(alias)) return alias;
    }
  }
}
function purchaseProof(state, accountId, productId, orderId) {
  if (!accountId) return;
  for (const order of state.orders) {
    if (orderId && order.id !== orderId) continue;
    if (state.reviewPurchaseAccounts?.[order.id] !== accountId || order.userId !== accountId || order.paymentStatus !== "settlement" || order.status === "cancelled") continue;
    const item = order.items.find((candidate) => candidate.productId === productId);
    if (item) return { orderId: order.id, variantLabel: [item.colorName, item.size].filter(Boolean).join(" / ") };
  }
}
function migrateReviews(state) {
  const taken = new Set(state.products.flatMap((product) => product.reviews.map((review) => review.authorName ?? "")));
  for (const product of state.products) {
    for (const review of product.reviews) {
      if (!validPublicRating(review) || state.reviewData?.[review.id]) continue;
      const alias = availableAlias(taken);
      taken.add(alias);
      review.authorName = alias;
      review.verified = false;
      review.variantLabel = "";
      review.topics = [];
      (state.reviewData ??= {})[review.id] = { photos: [], voters: [] };
    }
  }
}
function photoUrl(id) {
  return `/api/review-media/${id}`;
}
function publicReviews(state, product, voter) {
  return product.reviews.filter(validPublicRating).map((review) => {
    const stored = state.reviewData?.[review.id];
    const proof = stored?.purchaseOrderId ? purchaseProof(state, stored.authorAccountId, product.id, stored.purchaseOrderId) : void 0;
    const authorName = stored && review.authorName ? review.authorName : `Anonim \xB7 FZ-${createHash2("sha256").update(review.id).digest("hex").slice(0, 10).toUpperCase()}`;
    return {
      id: review.id,
      productId: product.id,
      authorName,
      verified: Boolean(proof),
      rating: review.rating,
      body: review.body,
      variantLabel: proof?.variantLabel ?? "",
      createdAt: review.createdAt,
      topics: stored && Array.isArray(review.topics) ? review.topics.filter((topic) => REVIEW_TOPICS.includes(topic)) : [],
      photos: (stored?.photos ?? []).filter((photo) => photo.status === "approved").map((photo) => ({ id: photo.id, url: photoUrl(photo.id) })),
      helpful: stored?.voters.length ?? 0,
      helped: Boolean(voter && stored?.voters.includes(voter))
    };
  });
}
function projectProduct(state, product) {
  return { ...product, reviews: publicReviews(state, product) };
}
function accountVoter(accountId) {
  return `account:${accountId}`;
}
function mergeReviewVotes(state, guest, accountId) {
  if (!guest) return;
  const changes = Object.entries(state.reviewData ?? {}).filter(([, review]) => review.voters.includes(guest));
  if (!changes.length) return;
  state.reviewData = { ...state.reviewData };
  for (const [id, review] of changes) {
    const voters = [...new Set(review.voters.map((voter) => voter === guest ? accountVoter(accountId) : voter))];
    state.reviewData[id] = { ...review, voters };
  }
}
function guestReviewVoter(req, origin, res) {
  const installation = createHash2("sha256").update(origin?.origin ?? "standalone").digest("hex").slice(0, 12);
  const name = `fazch_review_device_${installation}`;
  const existing = parseCookie(req.headers.cookie || "")[name];
  if (existing && /^[0-9a-f-]{36}$/.test(existing)) return `guest:${existing}`;
  if (!res) return;
  const id = randomUUID2();
  res.append("Set-Cookie", stringifySetCookie({
    name,
    value: id,
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
    httpOnly: true,
    sameSite: "lax",
    secure: origin?.protocol === "https:"
  }));
  return `guest:${id}`;
}

// src/server/store.ts
function stockPhaseOf(status) {
  switch (status) {
    case "pending_payment":
      return "reserved";
    case "paid":
    case "processing":
    case "shipped":
    case "delivered":
    case "completed":
      return "committed";
    default:
      return "released";
  }
}
function nextOrderNumber(orders, dateStamp) {
  const prefix = `FZC-${dateStamp}-`;
  let max = 0;
  const used = /* @__PURE__ */ new Set();
  for (const order of orders) {
    const no = String(order.orderNo || "").toUpperCase();
    used.add(no);
    if (no.startsWith(prefix)) {
      const seq = Number.parseInt(no.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > max) max = seq;
    }
  }
  let candidate = max + 1;
  let orderNo = `${prefix}${String(candidate).padStart(3, "0")}`;
  while (used.has(orderNo)) {
    candidate += 1;
    orderNo = `${prefix}${String(candidate).padStart(3, "0")}`;
  }
  return orderNo;
}
var BUNDLED_DATA_DIR = path.resolve(process.cwd(), "data");
var BUNDLED_STORE_PATH = path.resolve(BUNDLED_DATA_DIR, "fazch-store.json");
var OVERRIDE_DATA_DIR = process.env.FAZCH_DATA_DIR ? path.resolve(process.env.FAZCH_DATA_DIR) : null;
var WRITABLE_DATA_DIR = OVERRIDE_DATA_DIR ?? (process.env.VERCEL ? path.resolve("/tmp", "fazch-data") : BUNDLED_DATA_DIR);
var STORE_PATH = path.resolve(WRITABLE_DATA_DIR, "fazch-store.json");
var LOCAL_DATA_DIR = WRITABLE_DATA_DIR;
var UPLOADS_DIR = path.resolve(WRITABLE_DATA_DIR, "uploads");
var AVATARS_DIR = path.resolve(UPLOADS_DIR, "avatars");
var SESSION_SECRET = process.env.SESSION_SECRET || crypto3.randomBytes(32).toString("hex");
function hashPassword(password) {
  const salt = crypto3.randomBytes(16).toString("hex");
  const derived = crypto3.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto3.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto3.timingSafeEqual(derived, storedBuf);
}
function signSessionToken(payload, ttlSeconds = 60 * 60 * 24) {
  const full = {
    ...payload,
    exp: Math.floor(Date.now() / 1e3) + ttlSeconds
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto3.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySessionToken(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto3.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto3.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (parsed.exp < Math.floor(Date.now() / 1e3)) return null;
    return parsed;
  } catch {
    return null;
  }
}
function verifyMidtransSignature(params) {
  const raw = `${params.orderId}${params.statusCode}${params.grossAmount}${params.serverKey}`;
  const expected = crypto3.createHash("sha512").update(raw).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.signatureKey, "utf8");
  if (a.length !== b.length) return false;
  return crypto3.timingSafeEqual(a, b);
}
function toPublicProfile(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    addresses: user.addresses
  };
}
function createFreshSeedState() {
  const settings = createSeedSettings();
  const orders = createSeedOrders();
  if (process.env.FAZCH_SYNTHETIC_SEED === "1") {
    Object.assign(settings, { contactEmail: "halo@toko.test", contactWhatsapp: "", contactAddress: "Alamat demo", contactMapUrl: "" });
    for (const order of orders) {
      order.customerName = "Pembeli Demo";
      order.shippingAddress.streetAddress = "Alamat pengiriman demo";
    }
  }
  return {
    categories: createSeedCategories(),
    products: createSeedProducts(),
    sizeCharts: createSeedSizeCharts(),
    banners: createSeedBanners(),
    bundles: createSeedBundles(),
    lookbooks: createSeedLookbooks(),
    posts: createSeedPosts(),
    faqs: createSeedFaqs(),
    settings,
    orders,
    users: [],
    adminCredentialHash: null,
    newsletterSubscribers: [],
    analytics: [
      { event: "view_item", payload: { productId: "prod-arkan" }, timestamp: "2026-11-28T08:00:00.000Z" },
      { event: "add_to_cart", payload: { productId: "prod-arkan" }, timestamp: "2026-11-28T08:15:00.000Z" },
      { event: "begin_checkout", payload: { itemCount: 2 }, timestamp: "2026-11-28T08:40:00.000Z" },
      { event: "payment_initiated", payload: { method: "qris" }, timestamp: "2026-11-28T08:45:00.000Z" },
      { event: "payment_success", payload: { method: "qris" }, timestamp: "2026-11-28T08:47:00.000Z" }
    ],
    processedWebhookKeys: []
  };
}
function normalizePublicAssetUrl(url) {
  const value = (url || "").trim();
  return value.startsWith("/src/assets/images/") ? value.replace("/src/assets/images/", "/assets/images/") : value;
}
function normalizeBanners(rawBanners, fallbackBanners) {
  const normalized = rawBanners.map((b) => {
    const cleanVideoUrl = typeof b.videoUrl === "string" && b.videoUrl.trim() ? b.videoUrl.trim() : void 0;
    return {
      ...b,
      imageUrl: normalizePublicAssetUrl(b.imageUrl),
      slot: b.slot ?? "promo",
      eyebrow: b.eyebrow ?? "",
      metadata: b.metadata ?? {},
      endsAt: b.endsAt ?? "",
      ...cleanVideoUrl ? { videoUrl: cleanVideoUrl } : { videoUrl: void 0 }
    };
  });
  const hasHero = normalized.some((b) => b.slot === "hero");
  const hasTiles = normalized.some((b) => b.slot === "category_tile");
  const additions = [];
  if (!hasHero) {
    additions.push(...fallbackBanners.filter((b) => b.slot === "hero"));
  }
  if (!hasTiles) {
    additions.push(...fallbackBanners.filter((b) => b.slot === "category_tile"));
  }
  return [...normalized, ...additions];
}
function normalizeLookbooks(rawLookbooks) {
  return rawLookbooks.map((l) => {
    const cleanVideoUrl = typeof l.videoUrl === "string" && l.videoUrl.trim() ? l.videoUrl.trim() : void 0;
    return {
      ...l,
      imageUrl: normalizePublicAssetUrl(l.imageUrl),
      productIds: Array.isArray(l.productIds) ? l.productIds : [],
      ...cleanVideoUrl ? { videoUrl: cleanVideoUrl } : { videoUrl: void 0 }
    };
  });
}
function hydrateDatabaseState(parsed) {
  const fresh = createFreshSeedState();
  const seedOccasionById = new Map(
    fresh.products.map((p) => [p.id, p.occasions ?? ["harian"]])
  );
  const categories = (Array.isArray(parsed.categories) ? parsed.categories : fresh.categories).map((c) => ({
    ...c,
    imageUrl: normalizePublicAssetUrl(c.imageUrl)
  }));
  const products = (Array.isArray(parsed.products) ? parsed.products : fresh.products).map((p) => ({
    ...p,
    images: (Array.isArray(p.images) ? p.images : []).map((img) => ({
      ...img,
      url: normalizePublicAssetUrl(img.url)
    })),
    variants: Array.isArray(p.variants) ? p.variants : [],
    reviews: Array.isArray(p.reviews) ? p.reviews : [],
    occasions: Array.isArray(p.occasions) && p.occasions.length > 0 ? p.occasions : seedOccasionById.get(p.id) ?? ["harian"]
  }));
  const bundles = (Array.isArray(parsed.bundles) ? parsed.bundles : fresh.bundles).map((b) => ({
    ...b,
    imageUrl: normalizePublicAssetUrl(b.imageUrl)
  }));
  const posts = (Array.isArray(parsed.posts) ? parsed.posts : fresh.posts).map((p) => ({
    ...p,
    coverUrl: normalizePublicAssetUrl(p.coverUrl)
  }));
  const lookbooks = normalizeLookbooks(Array.isArray(parsed.lookbooks) ? parsed.lookbooks : fresh.lookbooks);
  const parsedSettings = parsed.settings ?? {};
  const materialHighlight = parsedSettings.materialHighlight ? {
    ...DEFAULT_MATERIAL_HIGHLIGHT,
    ...parsedSettings.materialHighlight,
    imageUrl: normalizePublicAssetUrl(
      parsedSettings.materialHighlight.imageUrl || DEFAULT_MATERIAL_HIGHLIGHT.imageUrl
    )
  } : DEFAULT_MATERIAL_HIGHLIGHT;
  return {
    ...fresh,
    ...parsed,
    categories,
    products,
    bundles,
    lookbooks,
    posts,
    banners: normalizeBanners(Array.isArray(parsed.banners) ? parsed.banners : fresh.banners, fresh.banners),
    settings: {
      ...fresh.settings,
      ...parsedSettings,
      announcementText: parsedSettings.announcementText ?? fresh.settings.announcementText ?? "",
      materialHighlight
    }
  };
}
var FazchStore = class {
  constructor() {
    this.lastSyncedState = null;
    this.lastRefreshAt = 0;
    this.initPromise = null;
    this.persistQueue = Promise.resolve();
    this.rateLimits = /* @__PURE__ */ new Map();
    this.state = this.loadInitialState();
  }
  isUsingSupabase() {
    return Boolean(getSupabaseClient());
  }
  async init(readOnly = hostedCommerceRequired()) {
    if (!this.initPromise) {
      if (!readOnly) this.sweepExpiredOrders(false);
      this.initPromise = this.refresh(true, readOnly).then(() => {
        if (readOnly || this.isUsingSupabase()) return;
        const before = Object.keys(this.state.reviewData ?? {}).length;
        migrateReviews(this.state);
        if (Object.keys(this.state.reviewData ?? {}).length !== before && OVERRIDE_DATA_DIR && fs.existsSync(STORE_PATH)) {
          const backup = `${STORE_PATH}.before-review-migration`;
          if (!fs.existsSync(backup)) {
            fs.writeFileSync(backup, fs.readFileSync(STORE_PATH), { flag: "wx", mode: 384, flush: true });
          }
          this.writeLocalState();
        }
      });
    }
    return this.initPromise;
  }
  async refresh(force = false, readOnly = hostedCommerceRequired()) {
    if (!force && Date.now() - this.lastRefreshAt < 2e3) return;
    try {
      const client = getSupabaseClient();
      if (!client) return;
      const remote = await loadStateFromSupabase(client, { separateAuth: readOnly, strict: readOnly });
      this.lastRefreshAt = Date.now();
      if (remote) {
        this.state = hydrateDatabaseState(remote);
        this.lastSyncedState = structuredClone(this.state);
        if (!readOnly) this.sweepExpiredOrders();
      }
    } catch (err) {
      console.warn("[FAZCH][Supabase] refresh failed, continuing with local/memory state:", err);
    }
  }
  async refreshHostedAdmin() {
    try {
      const client = getSupabaseClient();
      if (!client) return false;
      const access = await client.rpc("fazch_hosted_store_access");
      if (access.error || access.data !== true) return false;
      const remote = await loadStateFromSupabase(client, { separateAuth: true, strict: true });
      if (!remote) return false;
      this.lastRefreshAt = Date.now();
      this.state = hydrateDatabaseState(remote);
      this.lastSyncedState = structuredClone(this.state);
      return true;
    } catch {
      return false;
    }
  }
  loadInitialState() {
    const candidates = [
      { dir: WRITABLE_DATA_DIR, filePath: STORE_PATH }
    ];
    if (BUNDLED_STORE_PATH !== STORE_PATH && process.env.FAZCH_SYNTHETIC_SEED !== "1") {
      candidates.push({ dir: BUNDLED_DATA_DIR, filePath: BUNDLED_STORE_PATH });
    }
    for (const candidate of candidates) {
      try {
        if (candidate.filePath.startsWith(candidate.dir + path.sep) && fs.existsSync(candidate.filePath)) {
          const raw = fs.readFileSync(candidate.filePath, "utf8");
          const parsed = JSON.parse(raw);
          return hydrateDatabaseState(hostedCommerceRequired() ? { ...parsed, users: [], auth: void 0, adminCredentialHash: null } : parsed);
        }
      } catch (error) {
        if (OVERRIDE_DATA_DIR && candidate.filePath === STORE_PATH) throw error;
      }
    }
    return createFreshSeedState();
  }
  async persist() {
    if (hostedCommerceRequired()) throw new Error("Hosted commerce writes require a transactional adapter");
    try {
      this.writeLocalState();
    } catch {
    }
    try {
      const client = getSupabaseClient();
      if (!client) return Promise.resolve();
      const prevSnapshot = this.lastSyncedState ?? createFreshSeedState();
      const nextSnapshot = structuredClone(this.state);
      this.lastSyncedState = nextSnapshot;
      this.persistQueue = this.persistQueue.then(() => syncStateToSupabase(client, prevSnapshot, nextSnapshot)).catch((err) => {
        console.warn("[FAZCH][Supabase] sync failed:", err);
      });
      return this.persistQueue;
    } catch (err) {
      console.warn("[FAZCH][Supabase] persist skipped:", err);
      return Promise.resolve();
    }
  }
  writeLocalState() {
    fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true, mode: 448 });
    const temporary = `${STORE_PATH}.next`;
    fs.writeFileSync(temporary, JSON.stringify(this.state, null, 2), { mode: 384, flush: true });
    fs.renameSync(temporary, STORE_PATH);
  }
  commitLocalAuth(update) {
    if (process.env.VERCEL || this.isUsingSupabase()) throw new Error("Transactional auth store unavailable");
    const previousUsers = structuredClone(this.state.users);
    const previousAuth = structuredClone(this.state.auth);
    const previousBootstrapHash = this.state.adminCredentialHash;
    const previousReviewData = this.state.reviewData;
    try {
      const result = update(this.state);
      this.writeLocalState();
      return result;
    } catch (error) {
      this.state.users = previousUsers;
      this.state.auth = previousAuth;
      this.state.adminCredentialHash = previousBootstrapHash;
      this.state.reviewData = previousReviewData;
      throw error;
    }
  }
  commitLocalReviews(update) {
    if (process.env.VERCEL || this.isUsingSupabase()) throw new Error("Transactional review store unavailable");
    const previousProducts = structuredClone(this.state.products);
    const previousData = structuredClone(this.state.reviewData);
    const previousAudit = structuredClone(this.state.reviewAudit);
    try {
      const result = update(this.state);
      this.writeLocalState();
      return result;
    } catch (error) {
      this.state.products = previousProducts;
      this.state.reviewData = previousData;
      this.state.reviewAudit = previousAudit;
      throw error;
    }
  }
  getState() {
    if (!hostedCommerceRequired()) this.sweepExpiredOrders();
    return this.state;
  }
  checkRateLimit(bucketKey, limit, windowMs) {
    const now = Date.now();
    const existing = this.rateLimits.get(bucketKey);
    if (!existing || existing.resetAt <= now) {
      this.rateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (existing.count >= limit) {
      return false;
    }
    existing.count += 1;
    return true;
  }
  /**
   * Releases reserved stock for expired pending_payment orders (R12.6).
   */
  sweepExpiredOrders(persistChanges = true) {
    const now = Date.now();
    let changed = false;
    for (const order of this.state.orders) {
      if (order.status === "pending_payment" && new Date(order.expiresAt).getTime() <= now) {
        order.paymentStatus = "expired";
        this.applyOrderStatusTransition(order, "expired");
        order.events.push({
          id: `evt-${crypto3.randomUUID().slice(0, 8)}`,
          status: "expired",
          title: "Batas Waktu Pembayaran Berakhir",
          note: "Reservasi stok dilepas otomatis. Kamu dapat membuat kode bayar baru.",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        changed = true;
      }
    }
    if (changed && persistChanges) this.persist();
  }
  reserveVariantStock(variantId, qty) {
    for (const product of this.state.products) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (variant) {
        const available = variant.stock - variant.reserved;
        if (available < qty) return false;
        variant.reserved += qty;
        return true;
      }
    }
    return false;
  }
  releaseOrderStock(order) {
    for (const item of order.items) {
      for (const product of this.state.products) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (variant) {
          variant.reserved = Math.max(0, variant.reserved - item.qty);
        }
      }
    }
  }
  commitOrderStock(order) {
    for (const item of order.items) {
      for (const product of this.state.products) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (variant) {
          variant.reserved = Math.max(0, variant.reserved - item.qty);
          variant.stock = Math.max(0, variant.stock - item.qty);
          product.soldCount += item.qty;
        }
      }
    }
  }
  /**
   * Returns committed stock to inventory when a paid/processing order is
   * cancelled (R22.1, design §7A: committed → released).
   */
  restockOrder(order) {
    for (const item of order.items) {
      for (const product of this.state.products) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (variant) {
          variant.stock += item.qty;
          product.soldCount = Math.max(0, product.soldCount - item.qty);
        }
      }
    }
  }
  /**
   * Single stock state engine (R22.1, design §7A). Applies stock effects based
   * on the phase change between the current and next status. Returns the
   * applied effect so callers can annotate order_events.
   */
  applyOrderStatusTransition(order, nextStatus) {
    const from = stockPhaseOf(order.status);
    const to = stockPhaseOf(nextStatus);
    let effect = null;
    if (from !== to) {
      if (to === "committed") {
        this.commitOrderStock(order);
        effect = "commit";
      } else if (to === "released") {
        if (from === "committed") {
          this.restockOrder(order);
          effect = "restock";
        } else {
          this.releaseOrderStock(order);
          effect = "release";
        }
      } else if (from === "released" && to === "reserved") {
        effect = null;
      }
    }
    order.status = nextStatus;
    return effect;
  }
  computeFunnelMetrics(period = "30d") {
    return computeAdminOverviewMetrics({
      period,
      orders: this.state.orders,
      products: this.state.products,
      analytics: this.state.analytics
    });
  }
  getCustomerSummaries() {
    return aggregateCustomers(this.state.orders, this.state.users);
  }
  getAdminUsers() {
    return this.state.users.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      role: u.role,
      createdAt: u.createdAt
    }));
  }
};
var db = new FazchStore();

// src/server/legacyAuth.ts
import crypto4 from "node:crypto";
import { z as z2 } from "zod";

// src/utils/authNavigation.ts
var ADMIN_TABS = [
  "overview",
  "orders",
  "products",
  "bundles",
  "categories",
  "customers",
  "review-photos",
  "banners",
  "lookbooks",
  "blog",
  "settings"
];
function adminTab(value) {
  return ADMIN_TABS.find((tab) => tab === value) ?? "overview";
}
var STOREFRONT = /* @__PURE__ */ new Map([
  ["/", []],
  ["/checkout", []],
  ["/wishlist", []],
  ["/lacak", []],
  ["/tentang", []],
  ["/kontak", []],
  ["/privasi", []],
  ["/akun", ["tab"]],
  ["/blog", ["kategori", "hal"]],
  ["/katalog", ["kategori", "momen", "warna", "ukuran", "harga", "urut", "q", "hal"]]
]);
function storefrontDestination(raw) {
  if (typeof raw !== "string" || raw.length > 1200 || !raw.startsWith("/") || /^\/[\/\\]/.test(raw)) return "/akun";
  const origin = "https://fazch.invalid";
  const url = new URL(raw, origin);
  if (url.origin !== origin) return "/akun";
  const detail = /^\/(produk|blog)\/[a-z0-9-]+$/.test(url.pathname);
  const query = STOREFRONT.get(url.pathname);
  if (!query && !detail) return "/akun";
  const params = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (query?.includes(key) && value.length <= 120 && !params.has(key)) params.set(key, value);
  }
  if (url.pathname === "/akun" && !["profile", "orders", "wishlist", "addresses", "password"].includes(params.get("tab") ?? "")) {
    params.delete("tab");
  }
  const hash = (detail || url.pathname === "/tentang" || url.pathname === "/" || url.pathname === "/katalog") && /^#[\w-]{1,80}$/.test(url.hash) ? url.hash : "";
  return `${url.pathname}${params.size ? `?${params}` : ""}${hash}`;
}

// src/server/legacyAuth.ts
function isLegacyAuth(req) {
  return req.app.locals.legacyAuth === true;
}
function legacySession(req) {
  const header = req.headers.authorization;
  return verifySessionToken(header?.startsWith("Bearer ") ? header.slice(7).trim() : void 0);
}
var legacyAdminGuard = (req, res, next) => {
  const session = legacySession(req);
  if (session?.role !== "admin") {
    res.status(403).json({ code: "FORBIDDEN", message: "Akses khusus admin FAZCH." });
    return;
  }
  req.session = session;
  next();
};
var returnFields = { destination: z2.string().max(1600).optional(), pendingWishlistProductId: z2.string().max(160).optional() };
var cartSchema = z2.array(z2.object({ variantId: z2.string(), qty: z2.number().int().min(1) })).optional();
function activeWishlist(input) {
  const active = new Set(db.getState().products.filter((product) => product.isActive).map((product) => product.id));
  return [.../* @__PURE__ */ new Set([...input.localWishlist ?? [], input.pendingWishlistProductId ?? ""])].filter((id) => active.has(id));
}
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd.split(",")[0].trim();
  return req.socket.remoteAddress || "local";
}
function getSafeAdminConfigured() {
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 8);
  const claimed = Boolean(db.getState().adminCredentialHash);
  return { envConfigured, claimed };
}
function formatZodError(err) {
  const fields = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "form";
    if (!fields[key]) fields[key] = issue.message;
  }
  return {
    code: "VALIDATION_ERROR",
    message: err.issues[0]?.message || "Periksa kembali data yang dimasukkan.",
    fields
  };
}
function installLegacyAuthRoutes(app) {
  app.use(["/api/admin", "/api/auth"], (_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });
  app.get("/api/auth/session", (req, res) => {
    const session = legacySession(req);
    const user = session && db.getState().users.find(({ id }) => id === session.sub);
    if (!user) return void res.json({ status: "guest", verificationRequired: false });
    res.json({
      status: "customer",
      verificationRequired: false,
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems
    });
  });
  app.post("/api/auth/logout", (_req, res) => res.json({ ok: true }));
  app.get("/api/auth/admin-navigation", (_req, res) => res.json({ allowed: false, legacyMode: true }));
  app.get("/api/auth/factor", (_req, res) => res.json({ pending: false, passkey: false, totp: false, enrollment: false }));
  app.post("/api/auth/register", async (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`auth:${ip}`, 15, 6e4)) {
      res.status(429).json({ code: "RATE_LIMITED", message: "Terlalu banyak percobaan. Coba lagi nanti." });
      return;
    }
    const parsed = registerSchema.extend(returnFields).extend({ localWishlist: z2.array(z2.string()).optional(), localCart: cartSchema }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    if (state.users.some((u) => u.email === parsed.data.email)) {
      res.status(409).json({
        code: "EMAIL_EXISTS",
        message: "Email sudah terdaftar. Silakan masuk dengan kata sandi kamu.",
        fields: { email: "Email sudah terdaftar." }
      });
      return;
    }
    const user = {
      id: `usr-${crypto4.randomUUID().slice(0, 10)}`,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      role: "user",
      passwordHash: hashPassword(parsed.data.password),
      addresses: [],
      wishlistProductIds: activeWishlist(parsed.data),
      cartItems: parsed.data.localCart ?? [],
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    state.users.push(user);
    for (const ord of state.orders) {
      if (!ord.userId && normalizeWhatsapp(ord.customerPhone) === user.phone) {
        ord.userId = user.id;
      }
    }
    await db.persist();
    const token = signSessionToken({ sub: user.id, role: "user", email: user.email });
    res.status(201).json({
      token,
      status: "customer",
      destination: storefrontDestination(parsed.data.destination),
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems
    });
  });
  app.post("/api/auth/login", async (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`auth:${ip}`, 15, 6e4)) {
      res.status(429).json({ code: "RATE_LIMITED", message: "Terlalu banyak percobaan masuk. Coba lagi nanti." });
      return;
    }
    const parsed = loginSchema.extend({
      ...returnFields,
      localWishlist: z2.array(z2.string()).optional(),
      localCart: cartSchema
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.email === parsed.data.email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ code: "INVALID_CREDENTIALS", message: "Email atau kata sandi salah." });
      return;
    }
    if (parsed.data.localWishlist || parsed.data.pendingWishlistProductId) {
      user.wishlistProductIds = mergeLocalAndServerWishlist(
        activeWishlist(parsed.data),
        user.wishlistProductIds
      );
    }
    if (parsed.data.localCart) {
      user.cartItems = mergeLocalAndServerCart(parsed.data.localCart, user.cartItems);
    }
    await db.persist();
    const token = signSessionToken({ sub: user.id, role: user.role, email: user.email });
    res.json({
      token,
      status: "customer",
      destination: storefrontDestination(parsed.data.destination),
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems
    });
  });
  app.get("/api/admin/status", (_req, res) => {
    const { envConfigured, claimed } = getSafeAdminConfigured();
    res.json({ needsSetup: !envConfigured && !claimed, ownerMode: false });
  });
  app.post("/api/admin/bootstrap", async (req, res) => {
    const { envConfigured, claimed } = getSafeAdminConfigured();
    if (envConfigured || claimed) {
      res.status(403).json({
        code: "ALREADY_CONFIGURED",
        message: "Akses admin sudah dikonfigurasi. Silakan masuk dengan kata sandi admin."
      });
      return;
    }
    const schema = z2.object({
      password: z2.string().min(8, "Kata sandi admin minimal 8 karakter").max(72)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    db.getState().adminCredentialHash = hashPassword(parsed.data.password);
    await db.persist();
    const token = signSessionToken({ sub: "admin-root", role: "admin", email: "admin@fazch.id" });
    res.status(201).json({ token });
  });
  app.post("/api/admin/login", (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`admin-login:${ip}`, 10, 6e4)) {
      res.status(429).json({ code: "RATE_LIMITED", message: "Terlalu banyak percobaan masuk admin." });
      return;
    }
    const schema = z2.object({ password: z2.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const envPass = process.env.ADMIN_PASSWORD?.trim();
    let valid = false;
    if (envPass && envPass.length >= 8) {
      const a = Buffer.from(parsed.data.password, "utf8");
      const b = Buffer.from(envPass, "utf8");
      valid = a.length === b.length && crypto4.timingSafeEqual(a, b);
    } else if (db.getState().adminCredentialHash) {
      valid = verifyPassword(parsed.data.password, db.getState().adminCredentialHash);
    }
    if (!valid) {
      res.status(401).json({ code: "INVALID_CREDENTIALS", message: "Kata sandi admin tidak valid." });
      return;
    }
    const token = signSessionToken({ sub: "admin-root", role: "admin", email: "admin@fazch.id" });
    res.json({ token });
  });
  app.patch("/api/admin/users/:id/role", legacyAdminGuard, async (req, res) => {
    const schema = z2.object({
      role: z2.enum(["user", "admin"])
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const users = db.getState().users;
    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ code: "NOT_FOUND", message: "Pengguna tidak ditemukan." });
      return;
    }
    if (req.session?.sub === target.id && parsed.data.role !== "admin") {
      res.status(409).json({
        code: "CANNOT_SELF_DEMOTE",
        message: "Kamu tidak dapat menurunkan peran admin milik akun kamu sendiri."
      });
      return;
    }
    if (parsed.data.role === "user" && target.role === "admin") {
      const otherAdmins = users.filter((u) => u.id !== target.id && u.role === "admin").length;
      const { envConfigured, claimed } = getSafeAdminConfigured();
      if (otherAdmins === 0 && !envConfigured && !claimed) {
        res.status(409).json({
          code: "LAST_ADMIN",
          message: "Minimal satu akun admin harus tetap aktif."
        });
        return;
      }
    }
    target.role = parsed.data.role;
    await db.persist();
    res.json({ user: toPublicProfile(target) });
  });
}

// src/server/auth.ts
import crypto5 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import { parseCookie as parseCookie2, stringifySetCookie as stringifySetCookie2 } from "cookie";
import { z as z3 } from "zod";

// src/server/authFactors.ts
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { Secret, TOTP } from "otpauth";
var FAILURE = "Verifikasi belum berhasil. Coba lagi atau gunakan metode yang sudah kamu daftarkan.";
function factorsFor(userId) {
  return accountState().auth?.factors[userId] ?? { passkeys: [] };
}
function canEnroll(active, now = Date.now()) {
  return active.session.kind === "admin" && now - active.session.provedAt < 5 * MINUTE;
}
function authenticator(secret, label) {
  return new TOTP({ issuer: accountState().auth?.installation?.name || "FAZCH", label, secret: Secret.fromBase32(secret) });
}
function verifyTotp(secret, code, lastStep, now) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const offset = authenticator(secret, "").validate({ token: code, timestamp: now, window: 1 });
  if (offset === null) return null;
  const step = Math.floor(now / 3e4) + offset;
  return step > lastStep ? step : null;
}
function finishFactor(auth, active, res, now, passwordAt) {
  const recoveryKey = active.session.recoveryKey;
  const recovery = recoveryKey && auth.sessions[recoveryKey];
  const tab = adminTab(active.session.kind === "admin" ? active.session.tab : recovery && recovery.userId === active.user.id && expiresAt(recovery) + RECOVERY_WINDOW > now ? recovery.tab : void 0);
  if (recoveryKey) delete auth.sessions[recoveryKey];
  issueSession(auth, res, {
    userId: active.user.id,
    kind: "admin",
    tab,
    createdAt: active.session.kind === "admin" ? active.session.createdAt : now,
    activeAt: now,
    provedAt: passwordAt
  }, active.key);
  return `/admin?tab=${tab}`;
}
function finishEnrollment(auth, active, factors, now) {
  auth.factors[active.user.id] = factors;
  revokeSessions(auth, active.user.id);
  auth.audit.push({ userId: active.user.id, action: "factor_enrolled", at: now });
}
function factorSession(req, res) {
  const active = activeSession(req);
  if (active?.owner) return active;
  res.status(403).json({ message: "Masuk kembali untuk memverifikasi akses admin." });
  return null;
}
function reject(res) {
  res.status(400).json({ message: FAILURE });
}
function sameChallenge(req, active, challenge) {
  const latest = activeSession(req);
  return latest?.key === active.key && Boolean(challenge && challenge.expiresAt > Date.now());
}
function installFactorRoutes(app) {
  app.get("/api/auth/factor", (req, res) => {
    const active = activeSession(req);
    if (!active?.owner) return void res.json({ pending: false });
    const factors = factorsFor(active.user.id);
    res.json({ pending: active.session.kind === "pending", passkey: factors.passkeys.length > 0, totp: Boolean(factors.totp), enrollment: canEnroll(active) });
  });
  app.post("/api/auth/factor/passkey/options", async (req, res, next) => {
    const active = factorSession(req, res);
    if (!active || !rateLimit(req, res, "passkey-options")) return;
    const enroll = req.body?.enroll === true;
    const reauth = active.session.kind === "admin" && !enroll;
    const factors = factorsFor(active.user.id);
    if (enroll && !canEnroll(active) || !enroll && factors.passkeys.length === 0) return reject(res);
    if (reauth && (typeof req.body?.password !== "string" || req.body.password.length > 72 || !verifyPassword(req.body.password, active.user.passwordHash))) return reject(res);
    const passwordAt = reauth ? Date.now() : active.session.provedAt;
    const { hostname } = configuredOrigin();
    const credentials = factors.passkeys.map(({ id, transports }) => ({ id, transports }));
    try {
      const options = enroll ? await generateRegistrationOptions({
        rpName: accountState().auth?.installation?.name || "FAZCH",
        rpID: hostname,
        userName: active.user.email,
        userID: Buffer.from(active.user.id),
        excludeCredentials: credentials,
        authenticatorSelection: { residentKey: "preferred", userVerification: "required" }
      }) : await generateAuthenticationOptions({ rpID: hostname, allowCredentials: credentials, userVerification: "required" });
      if (activeSession(req)?.key !== active.key || enroll && !canEnroll(active)) return reject(res);
      authChange((auth) => {
        auth.sessions[active.key].webauthn = {
          challenge: options.challenge,
          purpose: enroll ? "enroll" : reauth ? "reauth" : "login",
          expiresAt: Date.now() + 5 * MINUTE,
          passwordAt
        };
      });
      res.json(options);
    } catch (error) {
      next(error);
    }
  });
  app.post("/api/auth/factor/passkey/verify", async (req, res, next) => {
    const active = factorSession(req, res);
    if (!active || !rateLimit(req, res, "passkey-verify")) return;
    const challenge = active.session.webauthn;
    if (!challenge || challenge.expiresAt <= Date.now()) return reject(res);
    const enroll = challenge.purpose === "enroll";
    if (enroll && !canEnroll(active)) return reject(res);
    const origin = configuredOrigin();
    const response = req.body?.credential;
    if (!response || typeof response !== "object") return reject(res);
    const expected = { expectedChallenge: challenge.challenge, expectedOrigin: origin.origin, expectedRPID: origin.hostname, requireUserVerification: true };
    authChange((auth) => {
      delete auth.sessions[active.key].webauthn;
    });
    try {
      if (enroll) {
        const result2 = await verifyRegistrationResponse({ response, ...expected });
        if (!result2.verified || !sameChallenge(req, active, challenge) || !canEnroll(active)) return reject(res);
        const credential = result2.registrationInfo.credential;
        if (Object.values(accountState().auth?.factors ?? {}).some((factor) => factor.passkeys.some((key2) => key2.id === credential.id))) return reject(res);
        const current = factorsFor(active.user.id);
        authChange((auth) => finishEnrollment(auth, active, {
          ...current,
          passkeys: [...current.passkeys, { ...credential, publicKey: Buffer.from(credential.publicKey).toString("base64url") }]
        }, Date.now()));
        return void res.json({ enrolled: true });
      }
      const key = factorsFor(active.user.id).passkeys.find((item) => item.id === response.id);
      if (!key) return reject(res);
      const result = await verifyAuthenticationResponse({ response, ...expected, credential: { ...key, publicKey: Buffer.from(key.publicKey, "base64url") } });
      if (!result.verified || !sameChallenge(req, active, challenge)) return reject(res);
      const latest = factorsFor(active.user.id).passkeys.find((item) => item.id === key.id);
      if (!latest || latest.counter > 0 && result.authenticationInfo.newCounter <= latest.counter) return reject(res);
      const destination = authChange((auth) => {
        const stored = auth.factors[active.user.id].passkeys.find((item) => item.id === key.id);
        stored.counter = result.authenticationInfo.newCounter;
        return finishFactor(auth, active, res, Date.now(), challenge.passwordAt);
      });
      sendIssuedCookie(res);
      res.json({ destination });
    } catch (error) {
      if (error instanceof Error && error.name === "Error") return reject(res);
      next(error);
    }
  });
  app.post("/api/auth/factor/totp/options", (req, res) => {
    const active = factorSession(req, res);
    if (!active || !rateLimit(req, res, "totp-options")) return;
    if (!canEnroll(active)) return reject(res);
    const secret = new Secret({ size: 20 }).base32;
    authChange((auth) => {
      auth.sessions[active.key].pendingTotp = secret;
    });
    res.json({ secret, uri: authenticator(secret, active.user.email).toString() });
  });
  app.post("/api/auth/factor/totp/verify", (req, res) => {
    const active = factorSession(req, res);
    if (!active || !rateLimit(req, res, "totp-verify", 8)) return;
    const now = Date.now();
    const factors = factorsFor(active.user.id);
    if (req.body?.enroll === true) {
      const secret = active.session.pendingTotp;
      if (!secret || !canEnroll(active)) return reject(res);
      const step2 = verifyTotp(secret, req.body.code, -1, now);
      if (step2 === null) return reject(res);
      authChange((auth) => finishEnrollment(auth, active, { ...factors, totp: { secret, lastStep: step2 } }, now));
      return void res.json({ enrolled: true });
    }
    if (!factors.totp) return reject(res);
    if (active.session.kind === "admin" && (typeof req.body?.password !== "string" || req.body.password.length > 72 || !verifyPassword(req.body.password, active.user.passwordHash))) return reject(res);
    const step = verifyTotp(factors.totp.secret, req.body?.code, factors.totp.lastStep, now);
    if (step === null) return reject(res);
    const destination = authChange((auth) => {
      auth.factors[active.user.id].totp.lastStep = step;
      return finishFactor(auth, active, res, now, active.session.kind === "admin" ? now : active.session.provedAt);
    });
    sendIssuedCookie(res);
    res.json({ destination });
  });
}

// src/server/auth.ts
var COOKIE = "fazch_session";
var tokenSchema = z3.string().regex(/^[A-Za-z0-9_-]{43}$/);
var emailSchema = z3.string().trim().max(254).email().toLowerCase();
var INVALID_LINK = "Tautan ini tidak valid atau sudah kedaluwarsa.";
var DUMMY_PASSWORD = hashPassword(crypto5.randomUUID());
var newToken = () => crypto5.randomBytes(32).toString("base64url");
var digestToken = (token) => crypto5.createHash("sha256").update(token).digest("hex");
function cookieName() {
  if (hostedMode()) return hostedCookie;
  const origin = configuredOrigin();
  return origin ? `${COOKIE}_${digestToken(origin.origin).slice(0, 16)}` : COOKIE;
}
function sessionKey(req) {
  const parsed = tokenSchema.safeParse(parseCookie2(req.headers.cookie || "")[cookieName()]);
  return parsed.success ? digestToken(parsed.data) : void 0;
}
function configuredOrigin() {
  if (hostedMode()) return hostedOrigin();
  try {
    const configured = new URL(process.env.FAZCH_AUTH_ORIGIN || "");
    const local = ["localhost", "127.0.0.1"].includes(configured.hostname);
    const protocol = ["http:", "https:"].includes(configured.protocol);
    if (!local || !protocol || configured.href !== `${configured.origin}/`) return null;
    return configured;
  } catch {
    return null;
  }
}
function authAvailable() {
  if (hostedMode()) return Boolean(hostedTransaction());
  const origin = configuredOrigin();
  if (process.env.VERCEL || db.isUsingSupabase() || !origin || !process.env.FAZCH_DATA_DIR || LOCAL_DATA_DIR === path2.resolve("data")) return false;
  const installation = db.getState().auth?.installation;
  return !installation || installation.origin === origin.origin;
}
function cookies(res, token, session) {
  res.append("Set-Cookie", stringifySetCookie2({
    name: cookieName(),
    value: token,
    httpOnly: true,
    secure: configuredOrigin()?.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: !token ? 0 : session?.kind === "persistent" ? SESSION_LIMITS.persistent.absolute / 1e3 : void 0
  }));
}
function noStore(res) {
  res.set({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
}
function authChange(fn) {
  if (hostedMode()) {
    const transaction = hostedTransaction();
    if (!transaction) throw new Error("Hosted auth transaction unavailable");
    const previous = structuredClone(transaction.document);
    const outboxLength = transaction.outbox.length;
    const state = accountState();
    try {
      const result = fn(state.auth, state);
      transaction.document.auth = state.auth;
      transaction.document.users = state.users;
      return result;
    } catch (error) {
      transaction.document = previous;
      transaction.outbox.length = outboxLength;
      throw error;
    }
  }
  return db.commitLocalAuth((state) => fn(state.auth ??= emptyAuthState(), state));
}
function accountState() {
  const state = db.getState();
  if (!hostedMode()) return state;
  const document = hostedTransaction()?.document;
  return { ...state, users: document?.users ?? [], auth: document?.auth, adminCredentialHash: null };
}
function isOwner(state, user) {
  const assignment = state.auth?.installation?.owner;
  return assignment?.userId === user.id && assignment.email === user.email.toLowerCase() && user.emailVerifiedAt !== void 0;
}
function customerProfile(user) {
  return { ...toPublicProfile(user), role: "user" };
}
function activeSession(req, at = Date.now()) {
  if (!authAvailable() || req.headers.host !== configuredOrigin()?.host) return null;
  const key = sessionKey(req);
  const state = accountState();
  const session = key && state.auth?.sessions[key];
  if (!key || !session || expiresAt(session) <= at) return null;
  const user = state.users.find((entry) => entry.id === session.userId);
  if (!user || user.emailVerifiedAt === void 0) return null;
  const owner = isOwner(state, user);
  const admin = session.kind === "admin" || session.kind === "pending";
  const factors = state.auth?.factors[user.id];
  if (admin !== owner || owner && (state.auth?.installation?.owner?.recovering || hostedMode() && !factors?.totp && !factors?.passkeys.length) || !hostedMode() && !owner && user.role !== "user") return null;
  return { key, session, user, owner };
}
function rememberActivity(key, session) {
  const now = Date.now();
  if (now > session.activeAt) authChange((auth) => {
    auth.sessions[key].activeAt = now;
  });
}
function optionalAuth(req, _res, next) {
  if (isLegacyAuth(req)) {
    req.session = legacySession(req) ?? void 0;
    return next();
  }
  const active = activeSession(req);
  if (active && active.session.kind !== "pending") {
    req.session = { sub: active.user.id, role: active.owner ? "admin" : "user" };
    if (!active.owner) rememberActivity(active.key, active.session);
  }
  next();
}
function requireAuth(req, res, next) {
  optionalAuth(req, res, () => {
    if (req.session && (isLegacyAuth(req) || req.session.role === "user")) next();
    else res.status(401).json({ code: "UNAUTHORIZED", message: "Silakan masuk ke akun terlebih dahulu." });
  });
}
function requireAdmin(req, res, next) {
  if (isLegacyAuth(req)) return legacyAdminGuard(req, res, next);
  const active = activeSession(req);
  if (active?.session.kind === "admin" && hostedCommerceRequired()) {
    void db.refreshHostedAdmin().then((ready) => {
      if (ready) authorize(activeSession(req));
      else res.status(503).json({ message: "Data toko sedang tidak tersedia." });
    }).catch(next);
    return;
  }
  authorize(active);
  function authorize(session) {
    if (session?.session.kind !== "admin") {
      res.status(403).json({ code: "FORBIDDEN", message: "Akses khusus admin FAZCH." });
      return;
    }
    req.session = { sub: session.user.id, role: "admin" };
    rememberActivity(session.key, session.session);
    next();
  }
}
function authBoundary(req, res, next) {
  const protectedPath = /^\/api\/(auth|admin|operator)(\/|$)/i.test(req.path);
  if (protectedPath) noStore(res);
  if (protectedPath && authAvailable() && req.headers.host !== configuredOrigin()?.host) {
    res.status(403).json({ message: "Alamat pemasangan tidak sesuai." });
    return;
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && (protectedPath || sessionKey(req))) {
    if (!authAvailable()) {
      if (!protectedPath) return next();
      res.status(503).json({ code: "AUTH_UNAVAILABLE", message: "Layanan akun sedang tidak tersedia." });
      return;
    }
    if (req.headers.origin !== configuredOrigin()?.origin) {
      res.status(403).json({ code: "INVALID_ORIGIN", message: "Permintaan tidak diizinkan." });
      return;
    }
  }
  next();
}
function issueSession(auth, res, session, oldKey) {
  const now = Date.now();
  for (const [key, current] of Object.entries(auth.sessions)) {
    const grace = current.kind === "admin" ? RECOVERY_WINDOW : 0;
    if (expiresAt(current) + grace <= now) delete auth.sessions[key];
  }
  if (oldKey) delete auth.sessions[oldKey];
  const token = newToken();
  auth.sessions[digestToken(token)] = session;
  res.locals.issueAuthCookie = () => cookies(res, token, session);
}
function sendIssuedCookie(res) {
  res.locals.issueAuthCookie?.();
}
function revokePassword(userId, password) {
  authChange((auth, state) => {
    const user = state.users.find((entry) => entry.id === userId);
    if (!user) throw new Error("Account no longer exists");
    user.passwordHash = hashPassword(password);
    revokeSessions(auth, userId);
    for (const [key, link] of Object.entries(auth.links)) {
      if (link.userId === userId && link.purpose === "reset") delete auth.links[key];
    }
  });
}
function sendAuthMail(entry, expiresAt2) {
  if (hostedMode()) return enqueueHostedMail(entry, expiresAt2);
  fs2.mkdirSync(LOCAL_DATA_DIR, { recursive: true, mode: 448 });
  fs2.appendFileSync(path2.join(LOCAL_DATA_DIR, "auth-mail.jsonl"), `${JSON.stringify(entry)}
`, { mode: 384 });
}
function queueLink(email, purpose) {
  if (!authAvailable()) return;
  const origin = configuredOrigin();
  const queue = () => {
    const token = newToken();
    const destination = new URL(purpose === "reset" ? "/atur-ulang-sandi" : "/verifikasi-email", origin);
    destination.hash = token;
    const now = Date.now();
    const expiresAt2 = now + (purpose === "verify" ? DAY : 30 * MINUTE);
    const user = accountState().users.find((entry) => entry.email.toLowerCase() === email);
    if (!user || purpose === "verify" && user.emailVerifiedAt !== void 0) return;
    authChange((auth) => {
      for (const [key, link] of Object.entries(auth.links)) {
        if (link.expiresAt <= now || purpose === "verify" && link.userId === user.id && link.purpose === purpose) {
          delete auth.links[key];
        }
      }
      auth.links[digestToken(token)] = { userId: user.id, purpose, expiresAt: expiresAt2 };
    });
    sendAuthMail({
      email,
      url: destination.href,
      subject: purpose === "reset" ? "Atur ulang kata sandi FAZCH" : "Verifikasi email FAZCH",
      message: purpose === "reset" ? "Tautan berlaku 30 menit. Abaikan email ini jika kamu tidak meminta pengaturan ulang." : "Buka tautan untuk mengaktifkan akun. Tautan berlaku 24 jam."
    }, expiresAt2);
  };
  if (hostedMode()) return queue();
  setImmediate(() => {
    try {
      queue();
    } catch {
      console.error("[FAZCH][Auth] Local mail sink write failed");
    }
  });
}
function getLink(raw, purpose) {
  const result = tokenSchema.safeParse(raw);
  if (!authAvailable() || !result.success) return null;
  const key = digestToken(result.data);
  const link = accountState().auth?.links[key];
  return link && link.purpose === purpose && link.expiresAt > Date.now() ? { key, link } : null;
}
function rateLimit(req, res, action, limit = 12) {
  if (hostedMode() ? hostedRateLimit(req, action, limit) : db.checkRateLimit(`account:${action}:${req.ip}`, limit, MINUTE)) return true;
  res.status(429).json({ code: "RATE_LIMITED", message: "Terlalu banyak percobaan. Coba lagi nanti." });
  return false;
}
function expiredAdmin(req) {
  const key = sessionKey(req);
  if (!authAvailable() || !key) return null;
  const state = accountState();
  const session = state.auth?.sessions[key];
  const now = Date.now();
  if (session?.kind !== "admin" || expiresAt(session) > now || expiresAt(session) + RECOVERY_WINDOW <= now) return null;
  return state.users.some((user) => user.id === session.userId && isOwner(state, user)) && !state.auth?.installation?.owner?.recovering ? { key, session } : null;
}
function dashboardGuard(req, res, next) {
  noStore(res);
  const active = activeSession(req);
  if (active?.session.kind === "admin") {
    const tab = req.query.tab;
    const pathname = req.path.toLowerCase().replace(/\/$/, "");
    if (tab === void 0 || pathname !== "/admin") {
      res.redirect(302, `/admin?tab=${adminTab(active.session.tab)}`);
      return;
    }
    const target = adminTab(typeof tab === "string" ? tab : void 0);
    if (tab !== target) {
      res.redirect(302, "/admin?tab=overview");
      return;
    }
    if (target !== active.session.tab) authChange((auth) => {
      auth.sessions[active.key].tab = target;
    });
    next();
    return;
  }
  const expired = expiredAdmin(req);
  if (expired && req.path.toLowerCase().replace(/\/$/, "") === "/admin" && typeof req.query.tab === "string") {
    const tab = adminTab(req.query.tab);
    authChange((auth) => {
      auth.sessions[expired.key].tab = tab;
    });
  }
  if (active && !active.owner) {
    res.status(403).send('<!doctype html><html lang="id"><meta charset="utf-8"><title>Akses ditolak</title><p>Akses khusus admin FAZCH.</p><a href="/akun">Akun Saya</a>');
    return;
  }
  res.redirect(302, expired ? "/masuk?admin=expired" : active ? "/masuk?admin=factor" : "/masuk");
}
function installAuthRoutes(app) {
  app.post("/api/auth/register", (req, res) => {
    if (!rateLimit(req, res, "register")) return;
    const parsed = (hostedMode() ? registerSchema : registerSchema.extend({ phone: registerSchema.shape.phone.optional() })).safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ message: parsed.error.issues[0].message });
    const { password, ...profile } = parsed.data;
    if (accountState().users.some((user) => user.email.toLowerCase() === profile.email)) {
      return void res.status(409).json({ code: "EMAIL_EXISTS", message: "Email sudah terdaftar. Silakan masuk dengan kata sandi kamu." });
    }
    authChange((_auth, state) => state.users.push({
      phone: "",
      ...profile,
      id: `usr-${crypto5.randomUUID()}`,
      role: "user",
      passwordHash: hashPassword(password),
      addresses: [],
      wishlistProductIds: [],
      cartItems: [],
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    }));
    queueLink(profile.email, "verify");
    res.status(201).json({ status: "verify_email" });
  });
  app.post("/api/auth/login", (req, res) => {
    if (!rateLimit(req, res, "login")) return;
    const parsed = loginSchema.extend({
      email: emailSchema,
      password: z3.string().min(1).max(72),
      remember: z3.boolean().optional(),
      destination: z3.string().max(1600).optional(),
      pendingWishlistProductId: z3.string().max(160).optional(),
      localWishlist: z3.array(z3.string().max(160)).max(500).optional(),
      localCart: z3.array(z3.object({ variantId: z3.string().max(160), qty: z3.number().int().min(1).max(20) })).max(500).optional()
    }).safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ message: parsed.error.issues[0].message });
    const input = parsed.data;
    const state = accountState();
    const user = state.users.find((entry) => entry.email.toLowerCase() === input.email);
    if (!verifyPassword(input.password, user?.passwordHash || DUMMY_PASSWORD) || !user || !hostedMode() && user.role !== "user" && !isOwner(state, user)) {
      return void res.status(401).json({ message: "Email atau kata sandi salah. Coba lagi." });
    }
    if (user.emailVerifiedAt === void 0) {
      queueLink(input.email, "verify");
      return void res.json({ status: "verify_email" });
    }
    if (!hostedMode() && !isOwner(state, user)) {
      const { password, email, ...options } = input;
      return startChallenge(res, user, options);
    }
    completeLogin(req, res, user, input);
  });
  const challenges = /* @__PURE__ */ new Map();
  function startChallenge(res, user, options, prior) {
    const now = Date.now();
    if (!db.checkRateLimit("customer-login-mail:" + user.id, 5, 10 * MINUTE)) {
      res.status(429).json({ message: "Batas kirim tercapai. Coba lagi dalam 10 menit." });
      return;
    }
    for (const [id2, item] of challenges) {
      if (item.userId === user.id || item.deadline <= now) challenges.delete(id2);
    }
    const id = newToken();
    const deadline = prior?.deadline ?? now + 10 * MINUTE;
    let code;
    do {
      code = Buffer.from(String(crypto5.randomInt(1e6)).padStart(6, "0"));
    } while (prior?.code.equals(code));
    const expires = Math.min(deadline, now + 5 * MINUTE);
    try {
      sendAuthMail({ email: user.email, subject: "Kode masuk FAZCH", message: code.toString() }, expires);
    } catch {
      return void res.status(503).json({ message: "Kode gagal dikirim. Kembali ke Masuk dan mulai lagi." });
    }
    challenges.set(id, {
      id,
      userId: user.id,
      email: user.email,
      version: digestToken(user.passwordHash),
      deadline,
      expires,
      tries: prior?.tries ?? 5,
      code,
      options
    });
    res.json({ status: "otp", challenge: id });
  }
  for (const action of ["verify", "resend"]) {
    app.post("/api/auth/customer-otp/" + action, (req, res) => {
      if (hostedMode() || !authAvailable()) return void res.sendStatus(404);
      if (!rateLimit(req, res, "customer-otp-" + action)) return;
      const item = challenges.get(req.body?.challenge);
      const state = accountState();
      const user = state.users.find((entry) => entry.id === item?.userId);
      if (!item || !user || user.role !== "user" || isOwner(state, user) || user.emailVerifiedAt === void 0 || user.email !== item.email || digestToken(user.passwordHash) !== item.version || item.deadline <= Date.now()) {
        if (item) challenges.delete(item.id);
        return void res.status(400).json({ message: "Permintaan tidak berlaku. Kembali ke Masuk." });
      }
      if (action === "resend") return startChallenge(res, user, item.options, item);
      if (item.expires <= Date.now()) {
        return void res.status(400).json({ message: "Kode kedaluwarsa. Kirim ulang kode." });
      }
      const code = req.body?.code;
      if (typeof code !== "string" || !/^[0-9]{6}$/.test(code) || !crypto5.timingSafeEqual(item.code, Buffer.from(code))) {
        if (--item.tries === 0) challenges.delete(item.id);
        return void res.status(400).json({ message: item.tries ? "Kode salah. Coba lagi." : "Batas percobaan tercapai. Kembali ke Masuk." });
      }
      challenges.delete(item.id);
      try {
        completeLogin(req, res, user, item.options);
      } catch (error) {
        if (res.headersSent) throw error;
        delete res.locals.issueAuthCookie;
        res.status(503).json({ message: "Sesi gagal disimpan. Kembali ke Masuk dan mulai lagi." });
      }
    });
  }
  function completeLogin(req, res, user, input) {
    const state = accountState();
    const now = Date.now();
    const oldKey = sessionKey(req);
    const old = expiredAdmin(req);
    const isAdmin = isOwner(state, user);
    if (isAdmin && state.auth?.installation?.owner?.recovering) {
      return void res.status(403).json({ message: "Pemulihan faktor sedang berlangsung. Gunakan tautan pemulihan yang dikirim ke email pemilik." });
    }
    const session = {
      userId: user.id,
      kind: isAdmin ? "pending" : input.remember ? "persistent" : "customer",
      createdAt: now,
      activeAt: now,
      provedAt: now
    };
    if (!isAdmin && !hostedMode()) session.customerProof = "email-otp";
    authChange((auth, currentState) => {
      if (isAdmin && old?.session.userId === user.id) session.recoveryKey = old.key;
      if (!isAdmin) {
        if (!hostedMode()) mergeReviewVotes(currentState, guestReviewVoter(req, configuredOrigin()), user.id);
        const validPending = input.pendingWishlistProductId && currentState.products.some((p) => p.id === input.pendingWishlistProductId && p.isActive) ? [input.pendingWishlistProductId] : [];
        const validLocal = (input.localWishlist ?? []).filter(
          (id) => currentState.products.some((p) => p.id === id && p.isActive)
        );
        if (validLocal.length || validPending.length) {
          user.wishlistProductIds = mergeLocalAndServerWishlist([...validLocal, ...validPending], user.wishlistProductIds);
        }
        if (input.localCart) user.cartItems = mergeLocalAndServerCart(input.localCart, user.cartItems);
      }
      issueSession(auth, res, session, session.recoveryKey ? void 0 : oldKey);
    });
    sendIssuedCookie(res);
    if (isAdmin) return void res.json({ status: "factor" });
    res.json({ status: "customer", destination: storefrontDestination(input.destination), profile: customerProfile(user), cartItems: user.cartItems, wishlistProductIds: user.wishlistProductIds });
  }
  app.get("/api/auth/session", (req, res) => {
    const active = activeSession(req);
    if (active && !active.owner) {
      const { user } = active;
      return void res.json({ status: "customer", ...!hostedMode() && { customerOtp: true }, profile: customerProfile(user), cartItems: user.cartItems, wishlistProductIds: user.wishlistProductIds });
    }
    res.json(hostedMode() ? { status: "guest" } : { status: "guest", customerOtp: true });
  });
  app.get("/api/auth/admin-navigation", (req, res) => {
    const active = activeSession(req);
    res.json({ allowed: active?.session.kind === "admin" });
  });
  app.post("/api/auth/admin-tab", (req, res) => {
    const active = activeSession(req);
    if (active?.session.kind !== "admin") return void res.sendStatus(403);
    authChange((auth) => {
      auth.sessions[active.key].tab = adminTab(req.body?.tab);
    });
    res.sendStatus(204);
  });
  app.post("/api/auth/logout", (req, res) => {
    const key = sessionKey(req);
    if (key) authChange((auth) => {
      const recoveryKey = auth.sessions[key]?.recoveryKey;
      if (recoveryKey) delete auth.sessions[recoveryKey];
      delete auth.sessions[key];
    });
    cookies(res, "");
    res.sendStatus(204);
  });
  for (const purpose of ["reset", "verify"]) {
    app.post(`/api/auth/${purpose}/request`, (req, res) => {
      if (!rateLimit(req, res, `${purpose}-request`, 6)) return;
      const email = emailSchema.safeParse(req.body?.email);
      if (!email.success) return void res.status(400).json({ message: "Masukkan alamat email yang valid." });
      const message = purpose === "reset" ? "Jika email terdaftar, kami akan mengirim tautan untuk mengatur ulang kata sandi. Periksa kotak masuk dan folder spam." : "Jika email perlu diverifikasi, kami akan mengirim tautan baru. Periksa kotak masuk dan folder spam.";
      if (purpose === "reset") acknowledgeResetOnFailure(message);
      queueLink(email.data, purpose);
      res.status(202).json({ message });
    });
    app.post(`/api/auth/${purpose}/inspect`, (req, res) => {
      if (!rateLimit(req, res, `${purpose}-inspect`)) return;
      if (purpose === "verify" && !hostedMode() && authAvailable()) {
        const receipt = activeSession(req)?.session.onboardingLink;
        const token = tokenSchema.safeParse(req.body?.token);
        if (receipt && token.success && receipt.expiresAt > Date.now() && receipt.digest === digestToken(token.data)) {
          return void res.json({ currentAccount: true });
        }
      }
      if (!getLink(req.body?.token, purpose)) return void res.status(400).json({ message: INVALID_LINK });
      res.sendStatus(204);
    });
    app.post(`/api/auth/${purpose}/redeem`, (req, res) => {
      if (!rateLimit(req, res, `${purpose}-redeem`)) return;
      const match = getLink(req.body?.token, purpose);
      if (!match) return void res.status(400).json({ message: INVALID_LINK });
      if (purpose === "verify" && !hostedMode()) {
        const active = activeSession(req);
        if (active && (active.owner || active.user.id !== match.link.userId)) {
          return void res.status(409).json({ message: "Akun lain sedang aktif. Keluar dari akun tersebut lalu buka kembali tautan dari email." });
        }
        if (active) return void res.json({ currentAccount: true });
      }
      if (purpose === "reset") {
        const password = z3.string().min(8).max(72).safeParse(req.body?.password);
        if (!password.success) return void res.status(400).json({ message: "Kata sandi baru harus 8\u201372 karakter." });
        revokePassword(match.link.userId, password.data);
        cookies(res, "");
      } else {
        authChange((auth, state) => {
          const user = state.users.find((entry) => entry.id === match.link.userId);
          if (user && user.emailVerifiedAt === void 0) {
            const now = Date.now();
            user.emailVerifiedAt = now;
            if (!hostedMode() && user.role === "user" && !isOwner(state, user)) {
              issueSession(auth, res, {
                userId: user.id,
                kind: "customer",
                createdAt: now,
                activeAt: now,
                provedAt: 0,
                customerProof: "onboarding",
                onboardingLink: { digest: match.key, expiresAt: match.link.expiresAt }
              }, sessionKey(req));
            }
          }
          delete auth.links[match.key];
        });
      }
      sendIssuedCookie(res);
      res.json(res.locals.issueAuthCookie ? { ok: true, onboarding: true } : { ok: true });
    });
  }
  installFactorRoutes(app);
}

// src/server/owner.ts
import crypto6 from "node:crypto";
import fs3 from "node:fs";
import { generateRegistrationOptions as generateRegistrationOptions2, verifyRegistrationResponse as verifyRegistrationResponse2 } from "@simplewebauthn/server";
import { Secret as Secret2 } from "otpauth";
import { z as z4 } from "zod";
var OwnerError = class extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var INVALID = "Tautan atau sesi persiapan sudah tidak berlaku. Minta undangan baru kepada pengirim.";
var PASSWORD = z4.string().min(8).max(72);
var LOCAL_EMAIL = emailSchema.refine((email) => email.endsWith(".test"));
var REFERENCE = z4.string().trim().regex(/^[a-zA-Z0-9_-]{3,80}$/);
var SETUP = z4.object({
  name: z4.string().trim().min(2).max(100),
  email: emailSchema,
  legacy: z4.object({
    ids: z4.array(z4.string().min(1).max(160)).max(500),
    approval: REFERENCE,
    bootstrap: z4.boolean().optional(),
    profileId: z4.string().min(1).max(160).optional()
  }).optional()
});
var RECOVERY = z4.object({ evidence: REFERENCE, approvals: z4.tuple([REFERENCE, REFERENCE]) });
function invalid() {
  throw new OwnerError(400, INVALID);
}
function route(handler2) {
  return (req, res, next) => {
    const fail = (error) => {
      if (error instanceof OwnerError) {
        res.status(error.status).json({ message: error.message, code: error.code });
      } else next(error);
    };
    try {
      if (!authAvailable()) throw new OwnerError(503, "Layanan pemilik sedang tidak tersedia.");
      Promise.resolve(handler2(req, res)).catch(fail);
    } catch (error) {
      fail(error);
    }
  };
}
function checkOperator(req, recovery = false) {
  if (hostedMode()) {
    if (hostedOperatorAuthorized(req, recovery)) return;
    throw new OwnerError(403, "Hanya operator pemasangan yang berwenang.");
  }
  const file = process.env.FAZCH_OPERATOR_KEY_FILE;
  const supplied = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (file && supplied) {
    const expected = fs3.readFileSync(file, "utf8").trim();
    if (tokenSchema.safeParse(expected).success && crypto6.timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))) return;
  }
  throw new OwnerError(403, "Hanya operator pemasangan yang berwenang.");
}
function ownerSession(req, fresh = false) {
  const active = activeSession(req);
  if (active?.session.kind !== "admin") throw new OwnerError(403, "Masuk sebagai Pemilik Toko.");
  if (fresh && Date.now() - active.session.provedAt >= 5 * MINUTE) {
    throw new OwnerError(403, "Verifikasi ulang kata sandi dan faktor untuk melanjutkan.", "REAUTH_REQUIRED");
  }
  return active;
}
function legacyIds(state) {
  const auth = state.auth;
  return [.../* @__PURE__ */ new Set([
    ...state.users.filter((user) => user.role === "admin" || user.id === "admin-root").map(({ id }) => id),
    ...Object.keys(auth?.factors ?? {}),
    ...Object.values(auth?.enrollment ?? {}).map(({ userId }) => userId),
    ...Object.values(auth?.sessions ?? {}).filter(({ kind }) => kind === "admin" || kind === "pending").map(({ userId }) => userId)
  ])].sort();
}
function validateLegacy(state, legacy) {
  if (hostedMode()) {
    if (!hostedTransaction()?.preparing || !legacy || legacy.bootstrap === void 0 || new Set(legacy.ids).size !== legacy.ids.length) {
      throw new OwnerError(409, "Persiapan cutover memerlukan inventaris dan persetujuan pemetaan.");
    }
    return;
  }
  const ids = legacyIds(state);
  if (JSON.stringify(ids) !== JSON.stringify([...legacy?.ids ?? []].sort()) || (state.adminCredentialHash || process.env.ADMIN_PASSWORD) && !legacy) {
    throw new OwnerError(409, "Inventaris legacy berubah atau belum disetujui. Periksa pemetaan sebelum melanjutkan.");
  }
}
function openGrant(auth, installation, purpose, email) {
  const token = newToken();
  const grants = auth.ownerGrants ??= {};
  for (const [key, grant] of Object.entries(grants)) {
    if (grant.purpose === purpose || grant.expiresAt <= Date.now()) delete grants[key];
  }
  grants[digestToken(token)] = {
    installationId: installation.id,
    purpose,
    email,
    fromOwner: installation.owner?.userId,
    expiresAt: Date.now() + (purpose === "transfer" ? DAY : 30 * MINUTE)
  };
  return token;
}
function deliverInvite(purpose, email, token) {
  const path5 = { setup: "/setup-pemilik", transfer: "/calon-pemilik", recovery: "/pemulihan-pemilik" }[purpose];
  const url = new URL(path5, configuredOrigin());
  url.hash = token;
  const subject = { setup: "Aktivasi Pemilik Toko", transfer: "Undangan serah terima Pemilik Toko", recovery: "Pemulihan faktor Pemilik Toko" }[purpose];
  const message = purpose === "recovery" ? "Sesi dan faktor lama sudah dicabut. Buka tautan untuk mendaftarkan faktor pengganti." : "Buka tautan untuk memverifikasi email dan mendaftarkan faktor.";
  sendAuthMail({ email, subject, message, url: url.href }, Date.now() + (purpose === "transfer" ? DAY : 30 * MINUTE));
}
function usableGrant(auth, key, purpose) {
  const grant = auth?.ownerGrants?.[key];
  const installation = auth?.installation;
  if (!installation || !grant || grant.installationId !== installation.id || grant.purpose !== purpose || grant.expiresAt <= Date.now()) return invalid();
  const owner = installation.owner;
  if (purpose === "setup" && (owner || installation.setupEmail !== grant.email)) return invalid();
  if (purpose !== "setup" && (!owner || owner.userId !== grant.fromOwner)) return invalid();
  if (purpose === "transfer" && owner?.recovering) return invalid();
  if (purpose === "recovery" && (!owner?.recovering || owner.email !== grant.email)) return invalid();
  return grant;
}
function accountByEmail(state, email) {
  const matches = state.users.filter((user) => user.email.toLowerCase() === email);
  if (matches.length > 1 || matches.length === 1 && state.users.filter(({ id }) => id === matches[0].id).length > 1) {
    throw new OwnerError(409, "Alamat email cocok dengan data akun yang ambigu. Minta operator memeriksa data.");
  }
  return matches[0];
}
function candidateAccount(state, grant) {
  const candidate = grant.candidate;
  const existing = accountByEmail(state, grant.email);
  if (candidate.existing ? existing?.id !== candidate.userId || existing.passwordHash !== candidate.passwordHash : existing) {
    throw new OwnerError(409, "Akun berubah selama persiapan. Minta undangan baru.");
  }
  return existing;
}
function activateCandidate(state, grant, now) {
  const candidate = grant.candidate;
  const existing = candidateAccount(state, grant);
  const user = existing ?? {
    id: candidate.userId,
    email: grant.email,
    fullName: "Pemilik Toko",
    phone: "",
    role: "user",
    passwordHash: candidate.passwordHash,
    createdAt: new Date(now).toISOString(),
    addresses: [],
    wishlistProductIds: [],
    cartItems: []
  };
  if (!existing) state.users.push(user);
  user.emailVerifiedAt ??= now;
  return user;
}
function revokeAccountAccess(auth, userId) {
  revokeSessions(auth, userId);
  delete auth.factors[userId];
  for (const [key, link] of Object.entries(auth.links)) {
    if (link.userId === userId) delete auth.links[key];
  }
}
function checkCredential(auth, factors) {
  if (factors.passkeys.some(({ id }) => Object.values(auth.factors).some((registered) => registered.passkeys.some((key) => key.id === id)))) {
    throw new OwnerError(409, "Passkey sudah terdaftar. Daftarkan passkey lain.");
  }
}
function finishPreparation(auth, state, key, purpose, factors) {
  const grant = usableGrant(auth, key, purpose);
  if (!grant.candidate || grant.ready) return invalid();
  candidateAccount(state, grant);
  checkCredential(auth, factors);
  if (purpose === "transfer") {
    grant.ready = factors;
    grant.expiresAt = grant.inviteExpiresAt ?? grant.expiresAt;
    delete grant.pendingTotp;
    delete grant.challenge;
    return;
  }
  const now = Date.now();
  const installation = auth.installation;
  if (purpose === "setup") validateLegacy(state, installation.legacy);
  if (purpose === "setup" && hostedTransaction()?.preparing) {
    const legacy2 = installation.legacy;
    installation.preparedOwner = { ...grant.candidate, email: grant.email, verifiedAt: now, factors };
    auth.audit.push({
      installationId: installation.id,
      userId: grant.candidate.userId,
      at: now,
      action: "legacy_owner_prepared",
      approvals: [legacy2.approval],
      legacyIds: legacy2.ids,
      legacyBootstrap: legacy2.bootstrap,
      legacyProfileId: legacy2.profileId
    });
    auth.ownerGrants = {};
    return;
  }
  const user = activateCandidate(state, grant, now);
  if (purpose === "setup") {
    for (const id of installation.legacy?.ids ?? []) {
      revokeAccountAccess(auth, id);
      const legacy2 = state.users.find((entry) => entry.id === id);
      if (legacy2 && legacy2.id !== user.id) {
        legacy2.role = "user";
        legacy2.passwordHash = "";
      }
    }
    state.adminCredentialHash = null;
    delete auth.enrollment;
  }
  revokeAccountAccess(auth, user.id);
  user.role = "admin";
  auth.factors[user.id] = factors;
  installation.owner = { userId: user.id, email: grant.email };
  const legacy = installation.legacy;
  auth.audit.push({
    installationId: installation.id,
    userId: user.id,
    at: now,
    action: purpose === "recovery" ? "owner_recovered" : legacy ? "legacy_owner_mapped" : "owner_activated",
    ...legacy ? { approvals: [legacy.approval], legacyIds: legacy.ids } : {}
  });
  delete installation.legacy;
  auth.ownerGrants = {};
}
function installOwnerRoutes(app) {
  app.get("/api/operator/legacy", route((req, res) => {
    checkOperator(req);
    if (hostedMode()) throw new OwnerError(409, "Inventaris hosted memerlukan prosedur cutover.");
    const state = accountState();
    if (state.auth?.installation?.owner) throw new OwnerError(409, "Setup pemilik sudah ditutup.");
    res.json({ ids: legacyIds(state), bootstrap: Boolean(state.adminCredentialHash || process.env.ADMIN_PASSWORD) });
  }));
  app.post("/api/operator/setup", route((req, res) => {
    checkOperator(req);
    const input = SETUP.safeParse(req.body);
    if (!input.success) throw new OwnerError(400, "Isi nama toko, email dan persetujuan mapping jika diperlukan.");
    const { name, email, legacy } = input.data;
    const binding = hostedTransaction()?.binding;
    if (binding ? binding.store_name !== name || binding.setup_email !== email : !LOCAL_EMAIL.safeParse(email).success) {
      throw new OwnerError(400, "Nama toko atau email tidak sesuai dengan konfigurasi pemasangan.");
    }
    const token = authChange((auth, state) => {
      if (auth.installation?.owner) throw new OwnerError(409, "Setup pemilik sudah ditutup.");
      validateLegacy(state, legacy);
      const installation = auth.installation ??= { id: binding?.id ?? crypto6.randomUUID(), origin: configuredOrigin().origin, name, setupEmail: email };
      if (installation.preparedOwner) {
        if (legacy?.approval === installation.legacy?.approval) {
          throw new OwnerError(409, "Pemilik sudah siap. Pemetaan baru memerlukan persetujuan baru.");
        }
        delete installation.preparedOwner;
      }
      Object.assign(installation, { name, setupEmail: email, legacy });
      return openGrant(auth, installation, "setup", email);
    });
    deliverInvite("setup", email, token);
    res.status(202).json({ status: hostedMode() ? "queued" : "sent" });
  }));
  app.post("/api/operator/setup/reissue", route((req, res) => {
    checkOperator(req);
    const invite = authChange((auth, state) => {
      const installation = auth.installation;
      if (!installation || installation.owner || installation.preparedOwner) {
        throw new OwnerError(409, "Setup belum dikonfigurasi atau sudah selesai.");
      }
      validateLegacy(state, installation.legacy);
      const email = installation.setupEmail;
      return { email, token: openGrant(auth, installation, "setup", email) };
    });
    deliverInvite("setup", invite.email, invite.token);
    res.status(202).json({ status: hostedMode() ? "queued" : "sent" });
  }));
  app.post("/api/operator/recovery", route((req, res) => {
    checkOperator(req, true);
    const approval = RECOVERY.safeParse(req.body);
    if (!approval.success || (/* @__PURE__ */ new Set([approval.data.evidence, ...approval.data.approvals])).size !== 3) {
      throw new OwnerError(400, "Catat satu bukti identitas dan dua persetujuan independen.");
    }
    const { token, email } = authChange((auth) => {
      const installation = auth.installation;
      const owner = installation?.owner;
      if (!installation || !owner) throw new OwnerError(409, "Pemilik belum aktif.");
      owner.recovering = true;
      revokeAccountAccess(auth, owner.userId);
      auth.ownerGrants = {};
      auth.audit.push({
        installationId: installation.id,
        userId: owner.userId,
        action: "owner_recovery_authorized",
        at: Date.now(),
        approvals: [approval.data.evidence, ...approval.data.approvals]
      });
      return { token: openGrant(auth, installation, "recovery", owner.email), email: owner.email };
    });
    deliverInvite("recovery", email, token);
    res.status(202).json({ status: hostedMode() ? "queued" : "sent" });
  }));
  app.get("/api/admin/owner-transfer", route((req, res) => {
    ownerSession(req);
    const grant = Object.values(accountState().auth?.ownerGrants ?? {}).find((entry) => entry.purpose === "transfer" && entry.expiresAt > Date.now());
    res.json({ pending: grant ? { email: grant.email, expiresAt: grant.expiresAt, ready: Boolean(grant.ready) } : null });
  }));
  app.post("/api/admin/owner-transfer", route((req, res) => {
    const active = ownerSession(req, true);
    if (!rateLimit(req, res, "transfer-invite", 6)) return;
    const target = (hostedMode() ? emailSchema : LOCAL_EMAIL).safeParse(req.body?.email);
    if (!target.success || target.data === active.user.email.toLowerCase()) throw new OwnerError(400, "Masukkan email calon pemilik yang berbeda.");
    const token = authChange((auth) => openGrant(auth, auth.installation, "transfer", target.data));
    deliverInvite("transfer", target.data, token);
    res.status(202).json({ status: hostedMode() ? "queued" : "sent" });
  }));
  app.post("/api/admin/owner-transfer/cancel", route((req, res) => {
    ownerSession(req, true);
    authChange((auth) => {
      for (const [key, grant] of Object.entries(auth.ownerGrants ?? {})) {
        if (grant.purpose === "transfer") delete auth.ownerGrants[key];
      }
    });
    res.json({ status: "cancelled" });
  }));
  app.post("/api/admin/owner-transfer/complete", route((req, res) => {
    const active = ownerSession(req, true);
    const target = (hostedMode() ? emailSchema : LOCAL_EMAIL).safeParse(req.body?.email);
    authChange((auth, state) => {
      const key = Object.keys(auth.ownerGrants ?? {}).find((id) => auth.ownerGrants[id].purpose === "transfer");
      if (!key) throw new OwnerError(409, "Tidak ada serah terima aktif.");
      const grant = usableGrant(auth, key, "transfer");
      if (!target.success || target.data !== grant.email || !grant.ready || !grant.candidate || grant.fromOwner !== active.user.id) throw new OwnerError(409, "Calon pemilik belum siap atau emailnya tidak cocok.");
      const now = Date.now();
      checkCredential(auth, grant.ready);
      const user = activateCandidate(state, grant, now);
      revokeAccountAccess(auth, active.user.id);
      revokeAccountAccess(auth, user.id);
      active.user.role = "user";
      user.role = "admin";
      auth.factors[user.id] = grant.ready;
      const installation = auth.installation;
      installation.owner = { userId: user.id, email: grant.email };
      installation.setupEmail = grant.email;
      auth.ownerGrants = {};
      auth.audit.push({
        installationId: installation.id,
        userId: user.id,
        previousUserId: active.user.id,
        at: now,
        action: "owner_transferred"
      });
    });
    res.json({ destination: "/masuk" });
  }));
  for (const purpose of ["setup", "transfer", "recovery"]) {
    const base = "/api/auth/owner/" + purpose;
    const getKey = (req, action, res) => {
      const token = tokenSchema.safeParse(req.body?.token);
      if (!rateLimit(req, res, `owner-${purpose}-${action}`)) return null;
      return token.success ? digestToken(token.data) : invalid();
    };
    app.post(base + "/inspect", route((req, res) => {
      const key = getKey(req, "inspect", res);
      if (!key) return;
      const state = accountState();
      const grant = usableGrant(state.auth, key, purpose);
      if (grant.candidate) return invalid();
      res.json({
        store: state.auth.installation.name,
        email: grant.email,
        existing: Boolean(accountByEmail(state, grant.email))
      });
    }));
    app.post(base + "/prepare", route((req, res) => {
      const key = getKey(req, "prepare", res);
      if (!key) return;
      const password = z4.string().min(1).max(72).safeParse(req.body?.password);
      if (!password.success) throw new OwnerError(400, "Masukkan kata sandi.");
      const preparation = newToken();
      authChange((auth, state) => {
        const grant = usableGrant(auth, key, purpose);
        if (grant.candidate || emailSchema.safeParse(req.body?.email).data !== grant.email) return invalid();
        const user = accountByEmail(state, grant.email);
        const profileId = purpose === "setup" && hostedTransaction()?.preparing ? auth.installation?.legacy?.profileId : void 0;
        if (profileId && (user ? user.id !== profileId : state.users.some(({ id }) => id === profileId))) {
          throw new OwnerError(409, "ID profil hasil pemetaan bertentangan dengan akun yang ada.");
        }
        if (purpose === "recovery" && user?.id !== grant.fromOwner) return invalid();
        if (user && !verifyPassword(password.data, user.passwordHash)) throw new OwnerError(401, "Kata sandi akun tidak cocok.");
        if (!user && !PASSWORD.safeParse(password.data).success) throw new OwnerError(400, "Gunakan kata sandi 8\u201372 karakter.");
        const candidate = {
          userId: user?.id ?? profileId ?? `usr-${crypto6.randomUUID()}`,
          existing: Boolean(user),
          passwordHash: user?.passwordHash ?? hashPassword(password.data)
        };
        delete auth.ownerGrants[key];
        auth.ownerGrants[digestToken(preparation)] = {
          ...grant,
          candidate,
          inviteExpiresAt: grant.expiresAt,
          expiresAt: Math.min(grant.expiresAt, Date.now() + 15 * MINUTE)
        };
      });
      res.json({ preparation });
    }));
    app.post(base + "/totp/options", route((req, res) => {
      const key = getKey(req, "totp-options", res);
      if (!key) return;
      const secret = new Secret2({ size: 20 }).base32;
      authChange((auth) => {
        const grant = usableGrant(auth, key, purpose);
        if (!grant.candidate || grant.ready) return invalid();
        grant.pendingTotp = secret;
      });
      res.json({ secret });
    }));
    app.post(base + "/totp/verify", route((req, res) => {
      const key = getKey(req, "totp-verify", res);
      if (!key) return;
      authChange((auth, state) => {
        const grant = usableGrant(auth, key, purpose);
        const secret = grant.pendingTotp;
        const step = secret ? verifyTotp(secret, req.body?.code, -1, Date.now()) : null;
        if (!secret || step === null) throw new OwnerError(400, "Kode autentikator belum cocok.");
        finishPreparation(auth, state, key, purpose, { passkeys: [], totp: { secret, lastStep: step } });
      });
      res.json({ status: "complete" });
    }));
    app.post(base + "/passkey/options", route(async (req, res) => {
      const key = getKey(req, "passkey-options", res);
      if (!key) return;
      const auth = accountState().auth;
      const grant = usableGrant(auth, key, purpose);
      if (!grant.candidate || grant.ready) return invalid();
      const options = await generateRegistrationOptions2({
        rpName: auth.installation.name,
        rpID: configuredOrigin().hostname,
        userName: grant.email,
        userID: Buffer.from(grant.candidate.userId),
        authenticatorSelection: { residentKey: "preferred", userVerification: "required" }
      });
      authChange((latest) => {
        const pending = usableGrant(latest, key, purpose);
        if (pending.ready) return invalid();
        pending.challenge = options.challenge;
      });
      res.json(options);
    }));
    app.post(base + "/passkey/verify", route(async (req, res) => {
      const key = getKey(req, "passkey-verify", res);
      if (!key) return;
      const challenge = authChange((auth) => {
        const grant = usableGrant(auth, key, purpose);
        if (!grant.challenge || grant.ready || !req.body?.credential) return invalid();
        const expected = grant.challenge;
        delete grant.challenge;
        return expected;
      });
      const origin = configuredOrigin();
      const result = await verifyRegistrationResponse2({
        response: req.body.credential,
        expectedChallenge: challenge,
        expectedOrigin: origin.origin,
        expectedRPID: origin.hostname,
        requireUserVerification: true
      }).catch(() => null);
      if (!result?.verified) throw new OwnerError(400, "Passkey belum terverifikasi. Coba daftarkan kembali.");
      const credential = result.registrationInfo.credential;
      authChange((auth, state) => finishPreparation(auth, state, key, purpose, {
        passkeys: [{ ...credential, publicKey: Buffer.from(credential.publicKey).toString("base64url") }]
      }));
      res.json({ status: "complete" });
    }));
  }
}

// src/server/reviews.ts
import { randomUUID as randomUUID3 } from "node:crypto";
import fs4 from "node:fs";
import path3 from "node:path";
import { z as z5 } from "zod";
var mediaDir = path3.join(LOCAL_DATA_DIR, "private-review-media");
var idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
function writable(req, res) {
  noStore(res);
  if (process.env.VERCEL || db.isUsingSupabase()) {
    res.status(503).json({ message: "Pengiriman ulasan sedang tidak tersedia." });
    return false;
  }
  const origin = configuredOrigin();
  if (origin && (req.headers.origin !== origin.origin || req.headers.host !== origin.host)) {
    res.status(403).json({ message: "Alamat pemasangan tidak sesuai." });
    return false;
  }
  return true;
}
function customer(req) {
  if (req.session?.role !== "user") return void 0;
  return db.getState().users.find((user) => user.id === req.session?.sub);
}
function findProduct(id) {
  return db.getState().products.find((product) => product.isActive && (product.id === id || product.slug === id));
}
function findPhoto(id) {
  if (!idPattern.test(id)) return;
  const state = db.getState();
  for (const product of state.products) {
    for (const review of product.reviews) {
      const photo = state.reviewData?.[review.id]?.photos.find((candidate) => candidate.id === id);
      if (photo) return { photo, product, review };
    }
  }
}
async function normalizePhoto(data) {
  const input = Buffer.from(data, "base64");
  if (input.length > REVIEW_PHOTO_BYTES || input.toString("base64") !== data) throw new Error("File tidak valid");
  const { default: sharp } = await import("sharp");
  const image = sharp(input, { limitInputPixels: 25e6, failOn: "warning" });
  const metadata = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(metadata.format ?? "") || (metadata.pages ?? 1) !== 1) {
    throw new Error("Format tidak valid");
  }
  return image.autoOrient().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
}
var legacyReviewSchema = z5.object({
  authorName: z5.string().trim().min(2, "Nama minimal 2 karakter").max(80, "Nama maksimal 80 karakter").optional(),
  rating: z5.number().int("Rating harus berupa bilangan bulat").min(1, "Pilih rating 1\u20135 bintang").max(5, "Rating maksimal 5 bintang"),
  body: z5.string().trim().min(5, "Komentar minimal 5 karakter").max(1e3, "Komentar maksimal 1000 karakter"),
  variantLabel: z5.string().trim().max(80).optional().default("")
});
function installReviewRoutes(app) {
  const previews = /* @__PURE__ */ new Map();
  const productRoute = "/api/products/:id/reviews";
  const sanitizePlainText = (input) => input.replace(/\0/g, "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  app.post(productRoute, optionalAuth, async (req, res, next) => {
    if (!isLegacyAuth(req)) return next();
    const ip = req.ip;
    if (!db.checkRateLimit(`reviews:${ip}`, 10, 6e4)) {
      res.status(429).json({
        code: "RATE_LIMITED",
        message: "Terlalu banyak ulasan dikirim. Tunggu sebentar lalu coba lagi."
      });
      return;
    }
    const parsed = legacyReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0].message });
      return;
    }
    const state = db.getState();
    const product = state.products.find(
      (p) => p.isActive && (p.id === req.params.id || p.slug === req.params.id)
    );
    if (!product) {
      res.status(404).json({ code: "NOT_FOUND", message: "Produk tidak ditemukan." });
      return;
    }
    const authUser = req.session && req.session.role === "user" ? state.users.find((u) => u.id === req.session.sub) : void 0;
    const cleanBody = sanitizePlainText(parsed.data.body);
    if (cleanBody.length < 5) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: "Komentar minimal 5 karakter yang valid.",
        fields: { body: "Komentar minimal 5 karakter yang valid." }
      });
      return;
    }
    const rawAuthor = parsed.data.authorName ?? authUser?.fullName ?? "Pembeli FAZCH";
    const cleanAuthor = sanitizePlainText(rawAuthor);
    if (cleanAuthor.length < 2) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: "Nama minimal 2 karakter yang valid.",
        fields: { authorName: "Nama minimal 2 karakter yang valid." }
      });
      return;
    }
    const cleanVariant = sanitizePlainText(parsed.data.variantLabel || "");
    const isVerifiedBuyer = Boolean(
      authUser && state.orders.some(
        (o) => (o.userId === authUser.id || normalizeWhatsapp(o.customerPhone) === normalizeWhatsapp(authUser.phone)) && o.paymentStatus === "settlement" && o.items.some((item) => item.productId === product.id)
      )
    );
    const review = {
      id: `rev-${crypto.randomUUID().slice(0, 10)}`,
      productId: product.id,
      authorName: cleanAuthor,
      verified: isVerifiedBuyer,
      rating: parsed.data.rating,
      body: cleanBody,
      topics: classifyReviewTopics(cleanBody),
      variantLabel: cleanVariant || "Pengunjung FAZCH",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    product.reviews.unshift(review);
    await db.persist();
    res.status(201).json({ review });
  });
  app.get(productRoute, optionalAuth, (req, res) => {
    noStore(res);
    const product = findProduct(req.params.id);
    if (!product) return void res.sendStatus(404);
    const user = customer(req);
    const voter = user ? accountVoter(user.id) : guestReviewVoter(req, configuredOrigin(), res);
    const all = publicReviews(db.getState(), product, voter);
    const stars = String(req.query.stars ?? "").split(",").map(Number).filter((star) => Number.isInteger(star) && star >= 1 && star <= 5);
    const rawTopics = String(req.query.topics ?? "").split(",");
    const topics = REVIEW_TOPICS.filter((topic) => rawTopics.includes(topic));
    const sort = Object.keys(REVIEW_SORTS).find((key) => key === req.query.sort);
    const requestedPage = z5.coerce.number().int().min(1).max(1e5).catch(1).parse(req.query.page);
    const matches = filterReviews(all, { stars, topics, photos: req.query.photos === "1", sort: sort ?? "helpful" });
    const position = matches.findIndex((review) => review.id === req.query.locate);
    const page = position >= 0 ? Math.floor(position / 6) + 1 : requestedPage;
    const gallery = all.flatMap((review) => (review.photos ?? []).map((photo) => ({ ...photo, reviewId: review.id, authorName: review.authorName })));
    const writeMode = isLegacyAuth(req) ? "legacy" : process.env.VERCEL || db.isUsingSupabase() ? "closed" : "local";
    res.json({ writeMode, reviews: matches.slice((page - 1) * 6, page * 6), total: matches.length, page, summary: reviewSummary(all), gallery });
  });
  app.post(`${productRoute}/preview`, optionalAuth, (req, res) => {
    if (!writable(req, res)) return;
    const product = findProduct(req.params.id);
    if (!product) return void res.sendStatus(404);
    if (!db.checkRateLimit(`review-preview:${req.ip}`, 40, 6e4)) {
      return void res.status(429).json({ message: "Tunggu sebentar lalu buka kembali formulir." });
    }
    const now = Date.now();
    for (const [token2, preview] of previews) if (preview.expires <= now) previews.delete(token2);
    if (previews.size >= 1e4) return void res.status(429).json({ message: "Tunggu sebentar lalu coba lagi." });
    const user = customer(req);
    const voter = user ? accountVoter(user.id) : guestReviewVoter(req, configuredOrigin(), res);
    const taken = /* @__PURE__ */ new Set([
      ...db.getState().products.flatMap((entry) => entry.reviews.map((review) => review.authorName ?? "")),
      ...[...previews.values()].map((preview) => preview.name)
    ]);
    const name = user?.fullName ?? availableAlias(taken);
    const token = randomUUID3();
    previews.set(token, { productId: product.id, voter, name, expires: now + 30 * 6e4 });
    res.json({ token, name });
  });
  app.post(productRoute, optionalAuth, async (req, res, next) => {
    if (!writable(req, res)) return;
    const product = findProduct(req.params.id);
    if (!product) return void res.sendStatus(404);
    if (!db.checkRateLimit(`review-create:${req.ip}`, 10, 6e4)) {
      return void res.status(429).json({ message: "Terlalu banyak ulasan dikirim. Tunggu sebentar lalu coba lagi." });
    }
    const parsed = reviewCreateSchema.safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ message: "Pilih 1\u20135 bintang, isi teks 5\u20131.000 karakter jika perlu, dan gunakan maksimal 3 foto berukuran 5 MB." });
    const user = customer(req);
    const voter = user ? accountVoter(user.id) : guestReviewVoter(req, configuredOrigin());
    const { preview: token, rating, body } = parsed.data;
    const topics = classifyReviewTopics(body);
    const preview = previews.get(token);
    const validPreview = () => preview && previews.get(token) === preview && preview.expires > Date.now() && preview.productId === product.id && preview.voter === voter && (!user || customer(req)?.fullName === preview.name);
    const expired = () => res.status(409).json({ code: "REVIEW_PREVIEW_EXPIRED", message: "Nama pratinjau perlu diperbarui. Tinjau nama dan kirim ulang." });
    if (!preview || !validPreview()) return void expired();
    const normalized = [];
    try {
      for (const photo of parsed.data.photos) normalized.push(await normalizePhoto(photo.data));
    } catch {
      return void res.status(400).json({ message: "Foto gagal diproses. Ganti atau hapus foto. Gunakan JPEG, PNG, atau WebP hingga 5 MB." });
    }
    if (!validPreview() || findProduct(req.params.id) !== product) return void expired();
    const photos = [];
    try {
      if (normalized.length) fs4.mkdirSync(mediaDir, { recursive: true, mode: 448 });
      for (const bytes of normalized) {
        const id = randomUUID3();
        fs4.writeFileSync(path3.join(mediaDir, id), bytes, { flag: "wx", mode: 384 });
        photos.push({ id, status: "pending" });
      }
      db.commitLocalReviews((state) => {
        const proof = purchaseProof(state, user?.id, product.id);
        const review = {
          id: randomUUID3(),
          productId: product.id,
          authorName: preview.name,
          rating,
          body,
          topics,
          status: "published",
          verified: Boolean(proof),
          variantLabel: proof?.variantLabel ?? "",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        product.reviews.unshift(review);
        (state.reviewData ??= {})[review.id] = {
          authorAccountId: user?.id,
          purchaseOrderId: proof?.orderId,
          photos,
          voters: []
        };
      });
    } catch (error) {
      for (const photo of photos) fs4.rmSync(path3.join(mediaDir, photo.id), { force: true });
      return next(error);
    }
    previews.delete(token);
    res.status(201).json({ photoPending: photos.length > 0 });
  });
  app.put(`${productRoute}/:reviewId/helpful`, optionalAuth, (req, res) => {
    if (!writable(req, res)) return;
    const product = findProduct(req.params.id);
    const state = db.getState();
    const review = product && publicReviews(state, product).find((entry) => entry.id === req.params.reviewId);
    const stored = review && state.reviewData?.[review.id];
    if (!stored) return void res.sendStatus(404);
    const selected = req.body?.selected;
    if (typeof selected !== "boolean") return void res.sendStatus(400);
    const user = customer(req);
    const voter = user ? accountVoter(user.id) : guestReviewVoter(req, configuredOrigin());
    if (!voter) return void res.status(409).json({ message: "Muat ulang ulasan sebelum memilih." });
    if (!db.checkRateLimit(`review-vote-ip:${req.ip}`, 240, 6e4) || !db.checkRateLimit(`review-vote:${voter}`, 60, 6e4)) {
      return void res.status(429).json({ message: "Tunggu sebentar sebelum memilih lagi." });
    }
    if (stored.voters.includes(voter) !== selected) {
      db.commitLocalReviews(() => {
        stored.voters = selected ? [...stored.voters, voter] : stored.voters.filter((entry) => entry !== voter);
      });
    }
    res.json({ helped: selected, helpful: stored.voters.length });
  });
  app.get("/api/review-media/:id", (req, res) => {
    noStore(res);
    const result = findPhoto(req.params.id);
    if (!result || !result.product.isActive || result.photo.status !== "approved" || !publicReviews(db.getState(), result.product).some((review) => review.id === result.review.id)) return void res.sendStatus(404);
    res.type("image/webp").sendFile(path3.join(mediaDir, result.photo.id), { cacheControl: false });
  });
  app.get("/api/admin/review-photos", requireAdmin, (_req, res) => {
    const state = db.getState();
    res.json({ photos: state.products.flatMap((product) => product.reviews.flatMap(
      (review) => (state.reviewData?.[review.id]?.photos ?? []).map((photo) => ({
        ...photo,
        productName: product.name,
        authorName: review.authorName,
        url: photo.status === "rejected" ? void 0 : `/api/admin/review-photos/${photo.id}`,
        publicUrl: photo.status === "approved" ? photoUrl(photo.id) : void 0
      }))
    )) });
  });
  app.get("/api/admin/review-photos/:id", requireAdmin, async (req, res, next) => {
    const result = findPhoto(req.params.id);
    if (!result || result.photo.status === "rejected") return void res.sendStatus(404);
    const filename = path3.join(mediaDir, result.photo.id);
    if (!hostedMode()) return void res.type("image/webp").sendFile(filename, { cacheControl: false });
    try {
      res.type("image/webp").send(await fs4.promises.readFile(filename));
    } catch (error) {
      if (error.code === "ENOENT") return void res.sendStatus(404);
      next(error);
    }
  });
  app.patch("/api/admin/review-photos/:id", requireAdmin, (req, res) => {
    if (!writable(req, res)) return;
    const result = findPhoto(req.params.id);
    if (!result) return void res.sendStatus(404);
    const status = req.body?.status;
    if (status !== "approved" && status !== "rejected") return void res.sendStatus(400);
    if (result.photo.status === status) return void res.sendStatus(204);
    if (result.photo.status === "rejected") return void res.sendStatus(409);
    db.commitLocalReviews((state) => {
      result.photo.status = status;
      (state.reviewAudit ??= []).push({ photoId: result.photo.id, ownerId: req.session.sub, status, at: (/* @__PURE__ */ new Date()).toISOString() });
    });
    if (status === "rejected") {
      try {
        fs4.rmSync(path3.join(mediaDir, result.photo.id), { force: true });
      } catch (error) {
        console.error("[FAZCH] Private rejected review photo cleanup failed", error);
      }
    }
    res.sendStatus(204);
  });
}

// server.ts
function getClientIp2(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd.split(",")[0].trim();
  return req.socket.remoteAddress || "local";
}
function generatePaymentCode(method, orderNo) {
  const numericSeed = orderNo.replace(/\D/g, "").slice(-8).padStart(8, "4");
  switch (method) {
    case "va_bca":
      return `39010${numericSeed}`;
    case "va_mandiri":
      return `88608${numericSeed}`;
    case "va_bri":
      return `26215${numericSeed}`;
    case "va_bni":
      return `82770${numericSeed}`;
    case "qris":
      return `ID.FAZCH.QRIS.${orderNo}`;
    case "ewallet_gopay":
      return `GOPAY-${orderNo}`;
    case "ewallet_shopeepay":
      return `SHOPEEPAY-${orderNo}`;
    case "ewallet_dana":
      return `DANA-${orderNo}`;
  }
}
function formatZodError2(err) {
  const fields = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "form";
    if (!fields[key]) fields[key] = issue.message;
  }
  return {
    code: "VALIDATION_ERROR",
    message: err.issues[0]?.message || "Periksa kembali data yang dimasukkan.",
    fields
  };
}
function validateCartItemsServerSide(rawItems) {
  const state = db.getState();
  const items = [];
  let hasIssues = false;
  let totalWeightGrams = 0;
  for (const raw of rawItems) {
    const requestedQty = Math.max(1, Math.min(20, Math.floor(raw.qty || 1)));
    let matchedProduct = null;
    let matchedVariant = null;
    for (const p of state.products) {
      if (!p.isActive) continue;
      const v = p.variants.find((item) => item.id === raw.variantId);
      if (v) {
        matchedProduct = p;
        matchedVariant = v;
        break;
      }
    }
    if (!matchedProduct || !matchedVariant) {
      hasIssues = true;
      continue;
    }
    const available = Math.max(0, matchedVariant.stock - matchedVariant.reserved);
    const unitPrice = matchedVariant.price ?? matchedProduct.basePrice;
    let finalQty = requestedQty;
    let issue;
    let issueMessage;
    if (available === 0) {
      finalQty = 0;
      hasIssues = true;
      issue = "out_of_stock";
      issueMessage = "Stok varian ini baru saja habis. Hapus item untuk melanjutkan.";
    } else if (requestedQty > available) {
      finalQty = available;
      hasIssues = true;
      issue = "qty_adjusted";
      issueMessage = `Stok tersisa ${available}. Jumlah disesuaikan otomatis.`;
    }
    totalWeightGrams += matchedProduct.weightGrams * finalQty;
    items.push({
      variantId: matchedVariant.id,
      productId: matchedProduct.id,
      productSlug: matchedProduct.slug,
      name: matchedProduct.name,
      colorName: matchedVariant.colorName,
      colorHex: matchedVariant.colorHex,
      size: matchedVariant.size,
      imageUrl: matchedProduct.images[0]?.url || "",
      unitPrice,
      qty: finalQty,
      availableStock: available,
      lineTotal: unitPrice * finalQty,
      issue,
      issueMessage
    });
  }
  return { items, hasIssues, totalWeightGrams };
}
async function createApp(options = {}) {
  const { attachFrontend = true } = options;
  const preview = isGuardedPreview();
  const legacyAuth = Boolean(options.serverless || process.env.VERCEL) && !preview;
  const hosted = !legacyAuth && (preview || options.hostedAuth !== void 0);
  const hostedCommerce = !legacyAuth && (preview || options.hostedAuth?.requireCommerce === true);
  await db.init(hostedCommerce);
  const app = express();
  app.locals.legacyAuth = legacyAuth;
  if (!hosted && !legacyAuth) app.use(authBoundary);
  app.get(["/masuk", "/atur-ulang-sandi", "/verifikasi-email", "/setup-pemilik", "/calon-pemilik", "/pemulihan-pemilik"], (_req, res, next) => {
    noStore(res);
    next();
  });
  const defaultJsonParser = express.json({ limit: "8mb" });
  const uploadJsonParser = express.json({ limit: "24mb" });
  app.use((req, res, next) => {
    if (req.path === "/api/admin/upload" || req.path === "/api/auth/avatar" || /^\/api\/products\/[^/]+\/reviews\/?$/.test(req.path)) {
      uploadJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (!res.hasHeader("Referrer-Policy")) res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  if (hostedCommerce) {
    const withoutCommerceWrites = [
      /^\/(?:shipping\/rates|cart\/validate|track|products\/[^/]+\/reviews\/preview)\/?$/i,
      /^\/auth\/(?:login|logout|register|admin-tab|password|profile|sync|addresses(?:\/[^/]+)?)\/?$/i,
      /^\/auth\/(?:reset|verify)\/(?:request|inspect|redeem)\/?$/i,
      /^\/auth\/factor\/(?:totp|passkey)\/(?:options|verify)\/?$/i,
      /^\/auth\/owner\/(?:setup|transfer|recovery)\/(?:inspect|prepare|(?:totp|passkey)\/(?:options|verify))\/?$/i,
      /^\/operator\/(?:setup(?:\/reissue)?|recovery|mail\/drain)\/?$/i,
      /^\/admin\/owner-transfer(?:\/(?:cancel|complete))?\/?$/i
    ];
    app.use("/api", (req, res, next) => {
      if (["GET", "HEAD", "OPTIONS"].includes(req.method) || withoutCommerceWrites.some((route2) => route2.test(req.path))) {
        return next();
      }
      res.set("Cache-Control", "no-store").status(503).json({ code: "COMMERCE_WRITE_UNAVAILABLE", message: "Perubahan data toko sedang tidak tersedia." });
    });
  }
  app.use("/api", async (req, _res, next) => {
    try {
      const force = req.method !== "GET" && req.method !== "HEAD";
      await db.refresh(force, hostedCommerce);
      next();
    } catch (err) {
      next(err);
    }
  });
  if (!legacyAuth) {
    app.get("/api/admin/status", (_req, res) => res.set("Cache-Control", "no-store").json({ ownerMode: true, needsSetup: false, reviewModeration: !hosted && !db.isUsingSupabase() }));
  }
  if (hosted) {
    app.use(hostedAuthMiddleware(options.hostedAuth === void 0 ? configureHostedAuth() : options.hostedAuth));
    app.use(authBoundary);
  }
  if (!legacyAuth) app.get(/^\/admin(?:\/.*)?$/i, dashboardGuard);
  if (!process.env.VERCEL) {
    try {
      if (!fs5.existsSync(UPLOADS_DIR)) {
        fs5.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      app.use("/uploads", express.static(UPLOADS_DIR));
    } catch {
    }
  }
  app.get("/api/bootstrap", async (req, res) => {
    const storeName = hosted ? await publicHostedStoreName(req) : db.getState().auth?.installation?.name;
    const state = db.getState();
    const now = Date.now();
    res.json({
      categories: state.categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      products: state.products.filter((p) => p.isActive).map((product) => projectProduct(state, product)),
      banners: state.banners.filter((b) => isBannerActiveInSlot(b, void 0, now)).sort((a, b) => a.sortOrder - b.sortOrder),
      bundles: state.bundles.filter((b) => b.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      lookbooks: state.lookbooks.filter((l) => l.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      posts: state.posts.filter((p) => isPostPubliclyVisible(p, now)).sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()),
      faqs: state.faqs.filter((f) => f.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      sizeCharts: state.sizeCharts,
      settings: { ...state.settings, storeName: storeName ?? state.settings.storeName }
    });
  });
  app.get("/api/recommendations", (req, res) => {
    const state = db.getState();
    const recent = typeof req.query.recent === "string" ? req.query.recent.split(",").filter(Boolean) : [];
    const cart = typeof req.query.cart === "string" ? req.query.cart.split(",").filter(Boolean) : [];
    const exclude = typeof req.query.exclude === "string" ? req.query.exclude : void 0;
    const max = Math.min(12, Math.max(1, Number(req.query.max) || 6));
    const products = selectRecommendations({
      products: state.products,
      recentIds: recent,
      cartProductIds: cart,
      excludeProductId: exclude,
      max
    });
    res.json({ products: products.map((product) => projectProduct(state, product)) });
  });
  installReviewRoutes(app);
  app.get("/api/shipping/areas", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const areas = await shippingProvider.searchAreas(q);
    res.json({ areas });
  });
  app.post("/api/shipping/rates", async (req, res) => {
    const schema = z6.object({
      areaCode: z6.string().min(1),
      weightGrams: z6.number().int().min(1).max(5e4).default(350)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    try {
      const result = await shippingProvider.getRates(parsed.data.areaCode, parsed.data.weightGrams);
      res.json(result);
    } catch {
      res.status(404).json({ code: "AREA_NOT_FOUND", message: "Area tujuan tidak ditemukan." });
    }
  });
  app.post("/api/cart/validate", async (req, res) => {
    const schema = z6.object({
      items: z6.array(z6.object({ variantId: z6.string().min(1), qty: z6.number().int().min(1).max(20) })),
      areaCode: z6.string().optional(),
      shippingRateId: z6.string().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const { items, hasIssues, totalWeightGrams } = validateCartItemsServerSide(parsed.data.items);
    const state = db.getState();
    const settings = state.settings;
    const { bundleDiscount, appliedBundles } = calculateBundleDiscounts({
      items: items.map((i) => ({ productId: i.productId, unitPrice: i.unitPrice, qty: i.qty })),
      bundles: state.bundles
    });
    let selectedShippingCost = null;
    if (parsed.data.areaCode) {
      try {
        const rateInfo = await shippingProvider.getRates(parsed.data.areaCode, Math.max(250, totalWeightGrams));
        const chosen = rateInfo.rates.find((r) => r.id === parsed.data.shippingRateId) ?? rateInfo.rates[0];
        selectedShippingCost = chosen ? chosen.cost : null;
      } catch {
        selectedShippingCost = null;
      }
    }
    const totals = calculateOrderTotals({
      items: items.map((i) => ({ unitPrice: i.unitPrice, qty: i.qty })),
      bundleDiscount,
      shippingCost: selectedShippingCost,
      freeShippingThreshold: settings.freeShippingThreshold,
      freeShippingEnabled: settings.freeShippingEnabled
    });
    res.json({
      items,
      hasIssues,
      totalWeightGrams,
      appliedBundles,
      totals
    });
  });
  app.post("/api/orders", optionalAuth, async (req, res) => {
    const ip = getClientIp2(req);
    if (!db.checkRateLimit(`orders:${ip}`, 15, 6e4)) {
      res.status(429).json({
        code: "RATE_LIMITED",
        message: "Terlalu banyak permintaan pesanan. Tunggu sebentar lalu coba lagi."
      });
      return;
    }
    const bodySchema = z6.object({
      items: z6.array(z6.object({ variantId: z6.string().min(1), qty: z6.number().int().min(1).max(20) })).min(1),
      checkout: checkoutFormSchema
    });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const { items: validatedItems, hasIssues, totalWeightGrams } = validateCartItemsServerSide(
      parsed.data.items
    );
    const validPurchasable = validatedItems.filter((i) => i.qty > 0);
    if (validPurchasable.length === 0 || hasIssues) {
      res.status(409).json({
        code: "STOCK_CHANGED",
        message: "Beberapa item di keranjang mengalami perubahan stok. Periksa ringkasan pesanan kamu.",
        items: validatedItems
      });
      return;
    }
    let rateData;
    try {
      rateData = await shippingProvider.getRates(
        parsed.data.checkout.areaCode,
        Math.max(250, totalWeightGrams)
      );
    } catch {
      res.status(400).json({
        code: "AREA_NOT_FOUND",
        message: "Area pengiriman tidak ditemukan. Pilih ulang area tujuan.",
        fields: { areaCode: "Pilih area dari daftar pencarian." }
      });
      return;
    }
    const chosenRate = rateData.rates.find((r) => r.id === parsed.data.checkout.shippingRateId) ?? rateData.rates[0];
    if (!chosenRate) {
      res.status(400).json({
        code: "SHIPPING_UNAVAILABLE",
        message: "Metode pengiriman tidak tersedia untuk area ini."
      });
      return;
    }
    const reservedSoFar = [];
    for (const item of validPurchasable) {
      const ok = db.reserveVariantStock(item.variantId, item.qty);
      if (!ok) {
        for (const r of reservedSoFar) {
          for (const p of db.getState().products) {
            const v = p.variants.find((x) => x.id === r.variantId);
            if (v) v.reserved = Math.max(0, v.reserved - r.qty);
          }
        }
        res.status(409).json({
          code: "STOCK_CHANGED",
          message: `Stok untuk ${item.name} (${item.size}) tidak mencukupi.`
        });
        return;
      }
      reservedSoFar.push({ variantId: item.variantId, qty: item.qty });
    }
    const state = db.getState();
    const settings = state.settings;
    const { bundleDiscount, appliedBundles } = calculateBundleDiscounts({
      items: validPurchasable.map((i) => ({
        productId: i.productId,
        unitPrice: i.unitPrice,
        qty: i.qty
      })),
      bundles: state.bundles
    });
    const totals = calculateOrderTotals({
      items: validPurchasable.map((i) => ({ unitPrice: i.unitPrice, qty: i.qty })),
      bundleDiscount,
      shippingCost: chosenRate.cost,
      freeShippingThreshold: settings.freeShippingThreshold,
      freeShippingEnabled: settings.freeShippingEnabled
    });
    const now = /* @__PURE__ */ new Date();
    const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
      now.getDate()
    ).padStart(2, "0")}`;
    const orderNo = nextOrderNumber(db.getState().orders, dateStamp);
    const expiresAt2 = new Date(now.getTime() + 15 * 60 * 1e3).toISOString();
    const newOrder = {
      id: `ord-${crypto7.randomUUID().slice(0, 10)}`,
      orderNo,
      userId: req.session?.role === "user" ? req.session.sub : null,
      customerName: parsed.data.checkout.name,
      customerPhone: parsed.data.checkout.phone,
      shippingAddress: {
        areaCode: rateData.area.code,
        areaLabel: rateData.area.label,
        city: rateData.area.city,
        district: rateData.area.district,
        postalCode: rateData.area.postalCode,
        streetAddress: parsed.data.checkout.streetAddress
      },
      courier: chosenRate.courier,
      service: chosenRate.service,
      estimatedArrival: chosenRate.estimatedArrivalLabel,
      shippingCost: totals.effectiveShippingCost,
      freeShippingApplied: totals.freeShippingApplied,
      bundleDiscount: totals.bundleDiscount,
      appliedBundles,
      subtotal: totals.subtotal,
      total: totals.total,
      status: "pending_payment",
      paymentStatus: "pending",
      paymentMethod: parsed.data.checkout.paymentMethod,
      paymentCode: generatePaymentCode(parsed.data.checkout.paymentMethod, orderNo),
      midtransOrderId: orderNo,
      expiresAt: expiresAt2,
      trackingNo: null,
      createdAt: now.toISOString(),
      items: validPurchasable.map((i) => ({
        variantId: i.variantId,
        productId: i.productId,
        productSlug: i.productSlug,
        nameSnapshot: i.name,
        colorName: i.colorName,
        size: i.size,
        imageUrl: i.imageUrl,
        priceSnapshot: i.unitPrice,
        qty: i.qty
      })),
      events: [
        {
          id: `evt-${crypto7.randomUUID().slice(0, 8)}`,
          status: "pending_payment",
          title: "Pesanan Dibuat",
          note: `Menunggu pembayaran via ${parsed.data.checkout.paymentMethod.toUpperCase()}. Stok diamankan selama 15 menit.`,
          createdAt: now.toISOString()
        }
      ]
    };
    const checkoutState = db.getState();
    checkoutState.orders.unshift(newOrder);
    if (newOrder.userId) (checkoutState.reviewPurchaseAccounts ??= {})[newOrder.id] = newOrder.userId;
    await db.persist();
    res.status(201).json({
      order: newOrder,
      snapToken: `SNAP-${crypto7.randomUUID().slice(0, 12)}`
    });
  });
  app.get("/api/orders/:orderNo/status", optionalAuth, (req, res) => {
    const orderNo = String(req.params.orderNo || "").trim().toUpperCase();
    const phoneParam = typeof req.query.phone === "string" ? normalizeWhatsapp(req.query.phone) : "";
    const order = db.getState().orders.find((o) => o.orderNo.toUpperCase() === orderNo);
    if (!order) {
      res.status(404).json({ code: "NOT_FOUND", message: "Pesanan tidak ditemukan." });
      return;
    }
    const isOwner2 = req.session && (!hostedMode() && req.session.role === "admin" || req.session.sub === order.userId);
    const phoneMatches = phoneParam.length >= 10 && normalizeWhatsapp(order.customerPhone) === phoneParam;
    if (!isOwner2 && !phoneMatches) {
      res.status(403).json({ code: "FORBIDDEN", message: "Nomor WhatsApp tidak sesuai dengan pesanan." });
      return;
    }
    res.json({ order });
  });
  app.post("/api/payments/notify", async (req, res) => {
    const schema = z6.object({
      order_id: z6.string().min(1),
      status_code: z6.string().min(1),
      gross_amount: z6.string().min(1),
      signature_key: z6.string().min(1),
      transaction_status: z6.string().min(1)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      res.status(503).json({
        code: "WEBHOOK_UNCONFIGURED",
        message: "MIDTRANS_SERVER_KEY belum dikonfigurasi di server."
      });
      return;
    }
    const validSig = verifyMidtransSignature({
      orderId: parsed.data.order_id,
      statusCode: parsed.data.status_code,
      grossAmount: parsed.data.gross_amount,
      signatureKey: parsed.data.signature_key,
      serverKey
    });
    if (!validSig) {
      res.status(401).json({ code: "INVALID_SIGNATURE", message: "Signature webhook tidak valid." });
      return;
    }
    const idempotencyKey = `${parsed.data.order_id}:${parsed.data.transaction_status}`;
    const state = db.getState();
    if (state.processedWebhookKeys.includes(idempotencyKey)) {
      res.json({ ok: true, idempotent: true });
      return;
    }
    const order = state.orders.find((o) => o.midtransOrderId === parsed.data.order_id);
    if (!order) {
      res.status(404).json({ code: "NOT_FOUND", message: "Order tidak ditemukan." });
      return;
    }
    if (parsed.data.transaction_status === "settlement" || parsed.data.transaction_status === "capture") {
      if (order.paymentStatus !== "settlement") {
        order.paymentStatus = "settlement";
        db.applyOrderStatusTransition(order, "paid");
        order.events.push({
          id: `evt-${crypto7.randomUUID().slice(0, 8)}`,
          status: "paid",
          title: "Pembayaran Terverifikasi",
          note: "Notifikasi Midtrans diterima. Pesanan masuk antrean pengemasan 24 jam.",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    } else if (parsed.data.transaction_status === "expire") {
      if (order.status === "pending_payment") {
        order.paymentStatus = "expired";
        db.applyOrderStatusTransition(order, "expired");
      }
    } else if (parsed.data.transaction_status === "deny" || parsed.data.transaction_status === "cancel") {
      if (order.status === "pending_payment") {
        order.paymentStatus = "failed";
        db.applyOrderStatusTransition(order, "failed");
      }
    }
    state.processedWebhookKeys.push(idempotencyKey);
    await db.persist();
    res.json({ ok: true });
  });
  app.post("/api/payments/:orderNo/sandbox-action", async (req, res) => {
    const schema = z6.object({
      phone: z6.string().min(1),
      action: z6.enum(["settle", "expire", "fail", "recreate"]),
      paymentMethod: z6.enum([
        "qris",
        "va_bca",
        "va_mandiri",
        "va_bri",
        "va_bni",
        "ewallet_gopay",
        "ewallet_shopeepay",
        "ewallet_dana"
      ]).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const orderNo = String(req.params.orderNo || "").trim().toUpperCase();
    const order = db.getState().orders.find((o) => o.orderNo.toUpperCase() === orderNo);
    if (!order || normalizeWhatsapp(order.customerPhone) !== normalizeWhatsapp(parsed.data.phone)) {
      res.status(404).json({ code: "NOT_FOUND", message: "Pesanan tidak ditemukan." });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (parsed.data.action === "settle") {
      if (order.paymentStatus === "settlement") {
        res.json({ order });
        return;
      }
      if (order.status !== "pending_payment") {
        res.status(409).json({
          code: "ORDER_NOT_PENDING",
          message: "Kode bayar sudah berakhir. Buat kode bayar baru terlebih dahulu."
        });
        return;
      }
      order.paymentStatus = "settlement";
      db.applyOrderStatusTransition(order, "paid");
      order.events.push({
        id: `evt-${crypto7.randomUUID().slice(0, 8)}`,
        status: "paid",
        title: "Pembayaran Terverifikasi",
        note: `Pembayaran berhasil melalui ${order.paymentMethod.toUpperCase()}. Pesanan segera diproses.`,
        createdAt: nowIso
      });
      await db.persist();
      res.json({ order });
      return;
    }
    if (parsed.data.action === "expire") {
      if (order.status === "pending_payment") {
        order.paymentStatus = "expired";
        order.expiresAt = nowIso;
        db.applyOrderStatusTransition(order, "expired");
        order.events.push({
          id: `evt-${crypto7.randomUUID().slice(0, 8)}`,
          status: "expired",
          title: "Batas Waktu Pembayaran Berakhir",
          note: "Stok yang ditahan telah dilepas. Buat kode bayar baru dalam satu ketukan.",
          createdAt: nowIso
        });
        await db.persist();
      }
      res.json({ order });
      return;
    }
    if (parsed.data.action === "fail") {
      if (order.status === "pending_payment") {
        order.paymentStatus = "failed";
        db.applyOrderStatusTransition(order, "failed");
        order.events.push({
          id: `evt-${crypto7.randomUUID().slice(0, 8)}`,
          status: "failed",
          title: "Pembayaran Ditolak Bank / Penyedia",
          note: "Saldo tidak mencukupi atau transaksi dibatalkan. Kamu dapat mengganti metode pembayaran.",
          createdAt: nowIso
        });
        await db.persist();
      }
      res.json({ order });
      return;
    }
    if (parsed.data.action === "recreate") {
      if (order.paymentStatus === "settlement") {
        res.json({ order });
        return;
      }
      const nextMethod = parsed.data.paymentMethod ?? order.paymentMethod;
      if (order.status !== "pending_payment") {
        for (const item of order.items) {
          const ok = db.reserveVariantStock(item.variantId, item.qty);
          if (!ok) {
            res.status(409).json({
              code: "STOCK_CHANGED",
              message: `Maaf, stok untuk ${item.nameSnapshot} (${item.size}) sudah habis.`
            });
            return;
          }
        }
      }
      order.status = "pending_payment";
      order.paymentStatus = "pending";
      order.paymentMethod = nextMethod;
      order.paymentCode = generatePaymentCode(nextMethod, `${order.orderNo}-${Date.now().toString().slice(-3)}`);
      order.expiresAt = new Date(Date.now() + 15 * 60 * 1e3).toISOString();
      order.events.push({
        id: `evt-${crypto7.randomUUID().slice(0, 8)}`,
        status: "pending_payment",
        title: "Kode Bayar Baru Dibuat",
        note: `Metode pembayaran: ${nextMethod.toUpperCase()}. Stok kembali diamankan selama 15 menit.`,
        createdAt: nowIso
      });
      await db.persist();
      res.json({ order });
    }
  });
  app.post("/api/track", (req, res) => {
    const ip = getClientIp2(req);
    if (!db.checkRateLimit(`track:${ip}`, 20, 6e4)) {
      res.status(429).json({
        code: "RATE_LIMITED",
        message: "Terlalu banyak percobaan pelacakan. Coba lagi dalam 1 menit."
      });
      return;
    }
    const parsed = trackOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const order = db.getState().orders.find(
      (o) => o.orderNo.toUpperCase() === parsed.data.orderNo.toUpperCase() && normalizeWhatsapp(o.customerPhone) === parsed.data.phone
    );
    if (!order) {
      res.status(404).json({
        code: "ORDER_NOT_FOUND",
        message: "Pesanan tidak ditemukan. Pastikan nomor pesanan dan nomor WhatsApp sesuai saat checkout."
      });
      return;
    }
    res.json({ order });
  });
  app.post("/api/newsletter", async (req, res) => {
    const parsed = newsletterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const list = db.getState().newsletterSubscribers;
    if (!list.some((s) => s.email === parsed.data.email)) {
      list.push({ email: parsed.data.email, createdAt: (/* @__PURE__ */ new Date()).toISOString() });
      await db.persist();
    }
    res.json({ ok: true, message: "Terima kasih! Kamu terdaftar untuk info koleksi terbaru FAZCH." });
  });
  app.post("/api/analytics", async (req, res) => {
    const schema = z6.object({
      event: z6.string().min(1).max(60),
      payload: z6.record(z6.string(), z6.union([z6.string(), z6.number(), z6.boolean()])).default({}),
      timestamp: z6.string().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: "INVALID_EVENT", message: "Invalid analytics payload" });
      return;
    }
    const analytics = db.getState().analytics;
    analytics.push({
      event: parsed.data.event,
      payload: parsed.data.payload,
      timestamp: parsed.data.timestamp || (/* @__PURE__ */ new Date()).toISOString()
    });
    if (analytics.length > 2e3) analytics.splice(0, analytics.length - 2e3);
    await db.persist();
    res.json({ ok: true });
  });
  if (legacyAuth) {
    installLegacyAuthRoutes(app);
  } else {
    installAuthRoutes(app);
    installOwnerRoutes(app);
  }
  app.get("/api/auth/me", requireAuth, (req, res) => {
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user) {
      res.status(404).json({ code: "NOT_FOUND", message: "Akun tidak ditemukan." });
      return;
    }
    res.json({
      profile: customerProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems
    });
  });
  app.patch("/api/auth/profile", requireAuth, async (req, res) => {
    const schema = z6.object({
      fullName: z6.string().trim().min(2).max(80),
      phone: z6.string().trim().transform(normalizeWhatsapp).refine((v) => /^08\d{8,11}$/.test(v), "Nomor WhatsApp tidak valid")
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user) {
      res.status(404).json({ code: "NOT_FOUND", message: "Akun tidak ditemukan." });
      return;
    }
    user.fullName = parsed.data.fullName;
    user.phone = parsed.data.phone;
    if (!hostedMode()) await db.persist();
    res.json({ profile: customerProfile(user) });
  });
  app.post("/api/auth/avatar", requireAuth, async (req, res) => {
    const schema = z6.object({
      filename: z6.string().trim().min(1).max(160),
      mimeType: z6.enum(["image/jpeg", "image/png", "image/webp"]),
      dataBase64: z6.string().min(10)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user) {
      res.status(404).json({ code: "NOT_FOUND", message: "Akun tidak ditemukan." });
      return;
    }
    const cleanBase64 = parsed.data.dataBase64.replace(
      /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
      ""
    );
    const buffer = Buffer.from(cleanBase64, "base64");
    if (buffer.length === 0) {
      res.status(400).json({ code: "EMPTY_FILE", message: "File gambar tidak boleh kosong." });
      return;
    }
    const detected = detectMediaExtension(buffer, parsed.data.mimeType);
    if (!detected || detected.mediaType !== "image") {
      res.status(400).json({
        code: "INVALID_MEDIA_BYTES",
        message: "Format gambar harus JPEG, PNG, atau WebP yang valid."
      });
      return;
    }
    if (buffer.length > detected.maxBytes) {
      res.status(400).json({
        code: "FILE_TOO_LARGE",
        message: "Ukuran foto profil maksimal 5 MB."
      });
      return;
    }
    const fileName = `avatar-${user.id}-${Date.now()}-${crypto7.randomUUID().slice(0, 6)}.${detected.ext}`;
    const prevAvatarUrl = user.avatarUrl;
    const supabaseClient = getSupabaseClient();
    try {
      if (supabaseClient) {
        const publicUrl = await uploadAvatarToSupabaseStorage(
          supabaseClient,
          user.id,
          fileName,
          buffer,
          parsed.data.mimeType
        );
        if (prevAvatarUrl && prevAvatarUrl !== publicUrl) {
          await deleteAvatarFromSupabaseStorage(supabaseClient, prevAvatarUrl);
        }
        user.avatarUrl = publicUrl;
      } else if (process.env.VERCEL) {
        res.status(501).json({
          code: "REMOTE_STORAGE_REQUIRED",
          message: "Supabase Storage belum dikonfigurasi untuk unggah foto profil di Vercel."
        });
        return;
      } else {
        if (!fs5.existsSync(AVATARS_DIR)) {
          fs5.mkdirSync(AVATARS_DIR, { recursive: true });
        }
        const dest = path4.resolve(AVATARS_DIR, fileName);
        if (!dest.startsWith(AVATARS_DIR + path4.sep)) {
          res.status(400).json({ code: "INVALID_PATH", message: "Lokasi file tidak valid." });
          return;
        }
        fs5.writeFileSync(dest, buffer);
        if (prevAvatarUrl && prevAvatarUrl.startsWith("/uploads/avatars/")) {
          const prevFile = path4.resolve(AVATARS_DIR, path4.basename(prevAvatarUrl));
          if (prevFile.startsWith(AVATARS_DIR + path4.sep) && fs5.existsSync(prevFile)) {
            fs5.unlinkSync(prevFile);
          }
        }
        user.avatarUrl = `/uploads/avatars/${fileName}`;
      }
      if (!hostedMode()) await db.persist();
      res.status(201).json({ profile: customerProfile(user) });
    } catch (err) {
      res.status(500).json({
        code: "AVATAR_UPLOAD_FAILED",
        message: err instanceof Error ? err.message : "Gagal menyimpan foto profil."
      });
    }
  });
  app.delete("/api/auth/avatar", requireAuth, async (req, res) => {
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user) {
      res.status(404).json({ code: "NOT_FOUND", message: "Akun tidak ditemukan." });
      return;
    }
    const prevAvatarUrl = user.avatarUrl;
    const supabaseClient = getSupabaseClient();
    if (supabaseClient && prevAvatarUrl) {
      await deleteAvatarFromSupabaseStorage(supabaseClient, prevAvatarUrl);
    } else if (!process.env.VERCEL && prevAvatarUrl && prevAvatarUrl.startsWith("/uploads/avatars/")) {
      const prevFile = path4.resolve(AVATARS_DIR, path4.basename(prevAvatarUrl));
      if (prevFile.startsWith(AVATARS_DIR + path4.sep) && fs5.existsSync(prevFile)) {
        fs5.unlinkSync(prevFile);
      }
    }
    user.avatarUrl = null;
    if (!hostedMode()) await db.persist();
    res.json({ profile: customerProfile(user) });
  });
  app.post("/api/auth/password", requireAuth, async (req, res) => {
    if (!legacyAuth && !hosted) {
      const session = activeSession(req)?.session;
      if (session?.customerProof !== "email-otp" || Date.now() - session.provedAt >= 5 * 6e4) {
        return void res.status(403).json({
          code: "OTP_REQUIRED",
          message: "Keluar lalu masuk lagi dengan kode email untuk mengubah kata sandi."
        });
      }
    }
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      res.status(400).json({
        code: "INVALID_PASSWORD",
        message: "Kata sandi lama tidak sesuai.",
        fields: { currentPassword: "Kata sandi lama tidak sesuai." }
      });
      return;
    }
    if (legacyAuth) {
      user.passwordHash = hashPassword(parsed.data.newPassword);
      await db.persist();
    } else {
      revokePassword(user.id, parsed.data.newPassword);
    }
    res.json({ ok: true, message: "Kata sandi berhasil diperbarui." });
  });
  app.post("/api/auth/addresses", requireAuth, async (req, res) => {
    const schema = z6.object({
      label: z6.string().trim().min(2).max(40),
      recipientName: z6.string().trim().min(2).max(80),
      phone: z6.string().trim().transform(normalizeWhatsapp),
      areaCode: z6.string().min(1),
      areaLabel: z6.string().min(1),
      city: z6.string().min(1),
      district: z6.string().min(1),
      postalCode: z6.string().min(4),
      streetAddress: z6.string().trim().min(10).max(300),
      isDefault: z6.boolean().default(false)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user) {
      res.status(404).json({ code: "NOT_FOUND", message: "Akun tidak ditemukan." });
      return;
    }
    if (parsed.data.isDefault || user.addresses.length === 0) {
      user.addresses.forEach((a) => a.isDefault = false);
    }
    user.addresses.push({
      id: `addr-${crypto7.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      isDefault: parsed.data.isDefault || user.addresses.length === 0
    });
    if (!hostedMode()) await db.persist();
    res.status(201).json({ profile: customerProfile(user) });
  });
  app.delete("/api/auth/addresses/:id", requireAuth, async (req, res) => {
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user) {
      res.status(404).json({ code: "NOT_FOUND", message: "Akun tidak ditemukan." });
      return;
    }
    user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
    if (user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
      user.addresses[0].isDefault = true;
    }
    if (!hostedMode()) await db.persist();
    res.json({ profile: customerProfile(user) });
  });
  app.post("/api/auth/sync", requireAuth, async (req, res) => {
    const schema = z6.object({
      wishlistProductIds: z6.array(z6.string()).optional(),
      cartItems: z6.array(z6.object({ variantId: z6.string(), qty: z6.number().int().min(1) })).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user) {
      res.status(404).json({ code: "NOT_FOUND", message: "Akun tidak ditemukan." });
      return;
    }
    const update = () => {
      if (parsed.data.wishlistProductIds) user.wishlistProductIds = parsed.data.wishlistProductIds;
      if (parsed.data.cartItems) user.cartItems = parsed.data.cartItems;
    };
    if (legacyAuth) {
      update();
      await db.persist();
    } else {
      authChange(update);
    }
    res.json({ ok: true });
  });
  app.get("/api/auth/orders", requireAuth, (req, res) => {
    const user = accountState().users.find((u) => u.id === req.session.sub);
    if (!user) {
      res.status(404).json({ code: "NOT_FOUND", message: "Akun tidak ditemukan." });
      return;
    }
    const orders = db.getState().orders.filter(
      (o) => o.userId === user.id || !hostedMode() && normalizeWhatsapp(o.customerPhone) === normalizeWhatsapp(user.phone)
    );
    res.json({ orders });
  });
  app.all(["/api/admin/bootstrap", "/api/admin/login"], (_req, res) => {
    res.status(410).json({ message: "Gunakan Masuk untuk mengakses akun admin." });
  });
  app.get("/api/admin/overview", requireAdmin, (req, res) => {
    const state = accountState();
    const rawPeriod = String(req.query.period || "30d");
    const period = rawPeriod === "7d" || rawPeriod === "30d" || rawPeriod === "90d" ? rawPeriod : "30d";
    res.json({
      categories: state.categories.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      products: state.products,
      orders: state.orders,
      banners: state.banners.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      bundles: state.bundles.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      lookbooks: state.lookbooks.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      posts: state.posts,
      faqs: state.faqs.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      settings: { ...state.settings, storeName: state.auth?.installation?.name ?? state.settings.storeName },
      funnel: db.computeFunnelMetrics(period),
      customers: aggregateCustomers(state.orders, state.users),
      users: adminUsers()
    });
  });
  app.get("/api/admin/customers", requireAdmin, (_req, res) => {
    const { orders, users } = accountState();
    res.json({ customers: aggregateCustomers(orders, users) });
  });
  app.get("/api/admin/users", requireAdmin, (_req, res) => {
    res.json({ users: adminUsers() });
  });
  app.patch("/api/admin/users/:id/role", requireAdmin, (_req, res) => {
    res.status(410).json({ message: "Gunakan Serah terima kepemilikan di Pengaturan." });
  });
  app.post("/api/admin/upload", requireAdmin, async (req, res) => {
    const schema = z6.object({
      filename: z6.string().trim().min(1).max(160),
      mimeType: z6.enum(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"]),
      dataBase64: z6.string().min(10)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const cleanBase64 = parsed.data.dataBase64.replace(
      /^data:(?:image|video)\/[a-zA-Z0-9+.-]+;base64,/,
      ""
    );
    const buffer = Buffer.from(cleanBase64, "base64");
    if (buffer.length === 0) {
      res.status(400).json({
        code: "EMPTY_FILE",
        message: "File tidak boleh kosong."
      });
      return;
    }
    const detected = detectMediaExtension(buffer, parsed.data.mimeType);
    if (!detected) {
      res.status(400).json({
        code: "INVALID_MEDIA_BYTES",
        message: "Konten file tidak sesuai format JPEG, PNG, WebP, MP4, atau WebM."
      });
      return;
    }
    if (buffer.length > detected.maxBytes) {
      const limitMb = Math.round(detected.maxBytes / (1024 * 1024));
      res.status(400).json({
        code: "FILE_TOO_LARGE",
        message: `Ukuran ${detected.mediaType === "video" ? "video" : "gambar"} maksimal ${limitMb} MB.`
      });
      return;
    }
    const fileName = `fazch-${Date.now()}-${crypto7.randomUUID().slice(0, 8)}.${detected.ext}`;
    if (process.env.VERCEL) {
      res.status(501).json({
        code: "REMOTE_STORAGE_REQUIRED",
        message: "Upload disk lokal tidak tersedia di Vercel Serverless. Gunakan URL HTTPS dari Cloudflare R2 atau Supabase Storage."
      });
      return;
    }
    try {
      if (!fs5.existsSync(UPLOADS_DIR)) {
        fs5.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      const dest = path4.resolve(UPLOADS_DIR, fileName);
      if (!dest.startsWith(UPLOADS_DIR + path4.sep)) {
        res.status(400).json({ code: "INVALID_PATH", message: "Lokasi file tidak valid." });
        return;
      }
      fs5.writeFileSync(dest, buffer);
      res.status(201).json({
        url: `/uploads/${fileName}`,
        size: buffer.length,
        mimeType: parsed.data.mimeType,
        mediaType: detected.mediaType
      });
    } catch {
      res.status(500).json({
        code: "UPLOAD_FAILED",
        message: "Gagal menyimpan file di server. Gunakan URL HTTPS dari Cloudflare R2 atau Supabase Storage."
      });
    }
  });
  app.post("/api/admin/categories", requireAdmin, async (req, res) => {
    const schema = z6.object({
      name: z6.string().trim().min(2).max(80),
      slug: z6.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/).optional(),
      description: z6.string().trim().min(4).max(300).default("Koleksi busana muslim FAZCH"),
      imageUrl: mediaUrlSchema,
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().default(true)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const categories = db.getState().categories;
    const baseSlug = parsed.data.slug || parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (categories.some((c) => c.slug === baseSlug)) {
      res.status(409).json({
        code: "SLUG_EXISTS",
        message: "Slug kategori sudah digunakan.",
        fields: { slug: "Slug kategori sudah digunakan." }
      });
      return;
    }
    const category = {
      id: `cat-${crypto7.randomUUID().slice(0, 8)}`,
      slug: baseSlug,
      name: parsed.data.name,
      description: parsed.data.description,
      imageUrl: parsed.data.imageUrl,
      sortOrder: parsed.data.sortOrder ?? categories.length + 1,
      isActive: parsed.data.isActive
    };
    categories.push(category);
    await db.persist();
    res.status(201).json({ category });
  });
  app.patch("/api/admin/categories/:id", requireAdmin, async (req, res) => {
    const schema = z6.object({
      name: z6.string().trim().min(2).max(80).optional(),
      slug: z6.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/).optional(),
      description: z6.string().trim().max(300).optional(),
      imageUrl: mediaUrlSchema.optional(),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const state = db.getState();
    const category = state.categories.find((c) => c.id === req.params.id);
    if (!category) {
      res.status(404).json({ code: "NOT_FOUND", message: "Kategori tidak ditemukan." });
      return;
    }
    if (parsed.data.slug && parsed.data.slug !== category.slug) {
      if (state.categories.some((c) => c.slug === parsed.data.slug && c.id !== category.id)) {
        res.status(409).json({ code: "SLUG_EXISTS", message: "Slug kategori sudah digunakan." });
        return;
      }
      const oldSlug = category.slug;
      category.slug = parsed.data.slug;
      for (const p of state.products) {
        if (p.categoryId === category.id || p.categorySlug === oldSlug) {
          p.categorySlug = parsed.data.slug;
        }
      }
    }
    if (parsed.data.name !== void 0) category.name = parsed.data.name;
    if (parsed.data.description !== void 0) category.description = parsed.data.description;
    if (parsed.data.imageUrl !== void 0) category.imageUrl = parsed.data.imageUrl;
    if (parsed.data.sortOrder !== void 0) category.sortOrder = parsed.data.sortOrder;
    if (parsed.data.isActive !== void 0) category.isActive = parsed.data.isActive;
    await db.persist();
    res.json({ category });
  });
  app.delete("/api/admin/categories/:id", requireAdmin, async (req, res) => {
    const state = db.getState();
    const category = state.categories.find((c) => c.id === req.params.id);
    if (!category) {
      res.status(404).json({ code: "NOT_FOUND", message: "Kategori tidak ditemukan." });
      return;
    }
    const inUse = state.products.some((p) => p.categoryId === category.id || p.categorySlug === category.slug);
    if (inUse) {
      res.status(409).json({
        code: "CATEGORY_IN_USE",
        message: "Kategori masih digunakan oleh produk aktif/draft. Pindahkan produk terlebih dahulu."
      });
      return;
    }
    state.categories = state.categories.filter((c) => c.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });
  const productVariantInputSchema = z6.object({
    id: z6.string().optional(),
    colorName: z6.string().trim().min(1).max(40),
    colorHex: z6.string().regex(/^#[0-9A-Fa-f]{6}$/),
    size: z6.string().trim().min(1).max(16),
    sku: z6.string().trim().min(2).max(40).optional(),
    price: z6.number().int().min(1e4).nullable().optional(),
    stock: z6.number().int().min(0).max(9999)
  });
  const productImageInputSchema = z6.object({
    id: z6.string().optional(),
    url: mediaUrlSchema,
    alt: z6.string().trim().max(160).default(""),
    sortOrder: z6.number().int().min(0).optional()
  });
  app.post("/api/admin/products", requireAdmin, async (req, res) => {
    const schema = z6.object({
      name: z6.string().trim().min(3).max(120),
      slug: z6.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
      categorySlug: z6.string().trim().min(1),
      collectionLabel: z6.string().trim().min(2).max(40).default("Koleksi Baru"),
      basePrice: z6.number().int().min(1e4).max(1e7),
      comparePrice: z6.number().int().min(1e4).max(1e7).nullable().optional(),
      weightGrams: z6.number().int().min(50).max(2e4).default(320),
      occasions: z6.array(z6.enum(["harian", "shalat", "formal", "couple"])).optional(),
      modelNote: z6.string().trim().max(140).optional(),
      description: z6.string().trim().min(10).max(3e3),
      material: z6.string().trim().min(4).max(400),
      care: z6.string().trim().min(4).max(400),
      isActive: z6.boolean().default(true),
      imageUrl: mediaUrlSchema.optional(),
      images: z6.array(productImageInputSchema).optional(),
      colorName: z6.string().trim().min(2).max(40).default("Hitam Arang"),
      colorHex: z6.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#1F1F1F"),
      sizes: z6.array(z6.string().min(1).max(16)).optional(),
      stockPerSize: z6.number().int().min(0).max(500).default(10),
      variants: z6.array(productVariantInputSchema).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const d = parsed.data;
    const state = db.getState();
    const id = `prod-${crypto7.randomUUID().slice(0, 8)}`;
    const slug = d.slug || `${d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${id.slice(-4)}`;
    if (state.products.some((p) => p.slug === slug)) {
      res.status(409).json({
        code: "SLUG_EXISTS",
        message: "Slug produk sudah digunakan.",
        fields: { slug: "Slug produk sudah digunakan." }
      });
      return;
    }
    const category = state.categories.find((c) => c.slug === d.categorySlug) ?? state.categories[0];
    const resolvedImages = d.images && d.images.length > 0 ? d.images.map((img, idx) => ({
      id: img.id || `img-${id}-${idx + 1}`,
      url: img.url,
      alt: img.alt || d.name,
      sortOrder: img.sortOrder ?? idx + 1
    })) : d.imageUrl ? [{ id: `img-${id}-1`, url: d.imageUrl, alt: d.name, sortOrder: 1 }] : [];
    if (resolvedImages.length === 0) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: "Minimal satu gambar produk wajib tersedia.",
        fields: { images: "Tambahkan minimal satu gambar produk." }
      });
      return;
    }
    const resolvedVariants = d.variants && d.variants.length > 0 ? d.variants.map((v, idx) => ({
      id: v.id || `var-${id}-${idx + 1}-${crypto7.randomUUID().slice(0, 4)}`,
      productId: id,
      colorName: v.colorName,
      colorHex: v.colorHex,
      size: v.size,
      sku: v.sku || `FZC-${id.slice(-4).toUpperCase()}-${v.size.toUpperCase().replace(/[^A-Z0-9]/g, "")}-${idx + 1}`,
      price: v.price ?? null,
      stock: v.stock,
      reserved: 0
    })) : (d.sizes && d.sizes.length > 0 ? d.sizes : ["M", "L", "XL"]).map((size) => ({
      id: `var-${id}-${size.toLowerCase().replace(/\s+/g, "")}`,
      productId: id,
      colorName: d.colorName,
      colorHex: d.colorHex,
      size,
      sku: `FZC-${id.slice(-4).toUpperCase()}-${size.toUpperCase()}`,
      price: null,
      stock: d.stockPerSize,
      reserved: 0
    }));
    const product = {
      id,
      categoryId: category?.id || "cat-pria",
      categorySlug: category?.slug || d.categorySlug,
      slug,
      name: d.name,
      collectionLabel: d.collectionLabel,
      description: d.description,
      material: d.material,
      care: d.care,
      modelNote: d.modelNote || void 0,
      basePrice: d.basePrice,
      comparePrice: d.comparePrice ?? null,
      weightGrams: d.weightGrams,
      occasions: d.occasions && d.occasions.length > 0 ? d.occasions : ["harian"],
      soldCount: 0,
      isActive: d.isActive,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      images: resolvedImages,
      variants: resolvedVariants,
      reviews: []
    };
    state.products.unshift(product);
    await db.persist();
    res.status(201).json({ product });
  });
  app.patch("/api/admin/products/:id", requireAdmin, async (req, res) => {
    const schema = z6.object({
      name: z6.string().trim().min(3).max(120).optional(),
      slug: z6.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
      categorySlug: z6.string().trim().min(1).optional(),
      collectionLabel: z6.string().trim().min(2).max(40).optional(),
      description: z6.string().trim().min(10).max(3e3).optional(),
      material: z6.string().trim().min(4).max(400).optional(),
      care: z6.string().trim().min(4).max(400).optional(),
      modelNote: z6.string().trim().max(140).nullable().optional(),
      basePrice: z6.number().int().min(1e4).max(1e7).optional(),
      comparePrice: z6.number().int().min(1e4).max(1e7).nullable().optional(),
      weightGrams: z6.number().int().min(50).max(2e4).optional(),
      occasions: z6.array(z6.enum(["harian", "shalat", "formal", "couple"])).optional(),
      isActive: z6.boolean().optional(),
      images: z6.array(productImageInputSchema).min(1).optional(),
      variants: z6.array(productVariantInputSchema).min(1).optional(),
      variantStocks: z6.array(z6.object({ variantId: z6.string(), stock: z6.number().int().min(0) })).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const state = db.getState();
    const product = state.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ code: "NOT_FOUND", message: "Produk tidak ditemukan." });
      return;
    }
    const d = parsed.data;
    if (d.slug && d.slug !== product.slug) {
      if (state.products.some((p) => p.slug === d.slug && p.id !== product.id)) {
        res.status(409).json({ code: "SLUG_EXISTS", message: "Slug produk sudah digunakan." });
        return;
      }
      product.slug = d.slug;
    }
    if (d.categorySlug !== void 0) {
      const cat = state.categories.find((c) => c.slug === d.categorySlug);
      if (cat) {
        product.categoryId = cat.id;
        product.categorySlug = cat.slug;
      } else {
        product.categorySlug = d.categorySlug;
      }
    }
    if (d.name !== void 0) product.name = d.name;
    if (d.collectionLabel !== void 0) product.collectionLabel = d.collectionLabel;
    if (d.description !== void 0) product.description = d.description;
    if (d.material !== void 0) product.material = d.material;
    if (d.care !== void 0) product.care = d.care;
    if (d.modelNote !== void 0) product.modelNote = d.modelNote || void 0;
    if (d.basePrice !== void 0) product.basePrice = d.basePrice;
    if (d.comparePrice !== void 0) product.comparePrice = d.comparePrice;
    if (d.weightGrams !== void 0) product.weightGrams = d.weightGrams;
    if (d.occasions !== void 0) product.occasions = d.occasions;
    if (d.isActive !== void 0) product.isActive = d.isActive;
    if (d.images) {
      product.images = d.images.map((img, idx) => ({
        id: img.id || `img-${product.id}-${idx + 1}-${crypto7.randomUUID().slice(0, 4)}`,
        url: img.url,
        alt: img.alt || product.name,
        sortOrder: img.sortOrder ?? idx + 1
      }));
    }
    if (d.variants) {
      const prevById = new Map(product.variants.map((v) => [v.id, v]));
      product.variants = d.variants.map((v, idx) => {
        const existing = v.id ? prevById.get(v.id) : void 0;
        return {
          id: existing?.id || v.id || `var-${product.id}-${idx + 1}-${crypto7.randomUUID().slice(0, 4)}`,
          productId: product.id,
          colorName: v.colorName,
          colorHex: v.colorHex,
          size: v.size,
          sku: v.sku || `FZC-${product.id.slice(-4).toUpperCase()}-${v.size.toUpperCase().replace(/[^A-Z0-9]/g, "")}-${idx + 1}`,
          price: v.price ?? null,
          stock: v.stock,
          reserved: existing?.reserved ?? 0
        };
      });
    }
    if (d.variantStocks) {
      for (const vs of d.variantStocks) {
        const v = product.variants.find((x) => x.id === vs.variantId);
        if (v) v.stock = vs.stock;
      }
    }
    await db.persist();
    res.json({ product });
  });
  app.delete("/api/admin/products/:id", requireAdmin, async (req, res) => {
    const state = db.getState();
    const exists = state.products.some((p) => p.id === req.params.id);
    if (!exists) {
      res.status(404).json({ code: "NOT_FOUND", message: "Produk tidak ditemukan." });
      return;
    }
    state.products = state.products.filter((p) => p.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });
  const bundleItemInputSchema = z6.object({
    productId: z6.string().trim().min(1),
    qty: z6.number().int().min(1).max(10).default(1)
  });
  app.post("/api/admin/bundles", requireAdmin, async (req, res) => {
    const schema = z6.object({
      title: z6.string().trim().min(3).max(120),
      slug: z6.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
      subtitle: z6.string().trim().min(2).max(180),
      description: z6.string().trim().max(500).default(""),
      imageUrl: mediaUrlSchema,
      items: z6.array(bundleItemInputSchema).min(2, "Bundle minimal terdiri dari 2 item produk"),
      discountPercent: z6.number().int().min(1).max(80).nullable().optional(),
      bundlePrice: z6.number().int().min(1e4).max(2e7).nullable().optional(),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().default(true)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const d = parsed.data;
    if (!d.discountPercent && !d.bundlePrice) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: "Isi persentase diskon atau harga paket tetap."
      });
      return;
    }
    const state = db.getState();
    const id = `bnd-${crypto7.randomUUID().slice(0, 8)}`;
    const slug = d.slug || `${d.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${id.slice(-4)}`;
    if (state.bundles.some((b) => b.slug === slug)) {
      res.status(409).json({ code: "SLUG_EXISTS", message: "Slug bundle sudah digunakan." });
      return;
    }
    const bundle = {
      id,
      slug,
      title: d.title,
      subtitle: d.subtitle,
      description: d.description,
      imageUrl: d.imageUrl,
      items: d.items,
      discountPercent: d.bundlePrice ? null : d.discountPercent ?? 10,
      bundlePrice: d.bundlePrice ?? null,
      sortOrder: d.sortOrder ?? state.bundles.length + 1,
      isActive: d.isActive,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    state.bundles.push(bundle);
    await db.persist();
    res.status(201).json({ bundle });
  });
  app.patch("/api/admin/bundles/:id", requireAdmin, async (req, res) => {
    const schema = z6.object({
      title: z6.string().trim().min(3).max(120).optional(),
      slug: z6.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
      subtitle: z6.string().trim().min(2).max(180).optional(),
      description: z6.string().trim().max(500).optional(),
      imageUrl: mediaUrlSchema.optional(),
      items: z6.array(bundleItemInputSchema).min(2).optional(),
      discountPercent: z6.number().int().min(1).max(80).nullable().optional(),
      bundlePrice: z6.number().int().min(1e4).max(2e7).nullable().optional(),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const state = db.getState();
    const bundle = state.bundles.find((b) => b.id === req.params.id);
    if (!bundle) {
      res.status(404).json({ code: "NOT_FOUND", message: "Bundle tidak ditemukan." });
      return;
    }
    if (parsed.data.slug && parsed.data.slug !== bundle.slug) {
      if (state.bundles.some((b) => b.slug === parsed.data.slug && b.id !== bundle.id)) {
        res.status(409).json({ code: "SLUG_EXISTS", message: "Slug bundle sudah digunakan." });
        return;
      }
    }
    Object.assign(bundle, parsed.data);
    await db.persist();
    res.json({ bundle });
  });
  app.delete("/api/admin/bundles/:id", requireAdmin, async (req, res) => {
    const state = db.getState();
    if (!state.bundles.some((b) => b.id === req.params.id)) {
      res.status(404).json({ code: "NOT_FOUND", message: "Bundle tidak ditemukan." });
      return;
    }
    state.bundles = state.bundles.filter((b) => b.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });
  app.post("/api/admin/lookbooks", requireAdmin, async (req, res) => {
    const schema = z6.object({
      title: z6.string().trim().min(3).max(120),
      caption: z6.string().trim().min(3).max(320),
      imageUrl: mediaUrlSchema,
      videoUrl: optionalVideoUrlSchema,
      productIds: z6.array(z6.string().min(1)).min(1, "Tandai minimal 1 produk pada look ini"),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().default(true)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const state = db.getState();
    const item = {
      id: `look-${crypto7.randomUUID().slice(0, 8)}`,
      title: parsed.data.title,
      caption: parsed.data.caption,
      imageUrl: parsed.data.imageUrl,
      ...parsed.data.videoUrl ? { videoUrl: parsed.data.videoUrl } : {},
      productIds: parsed.data.productIds,
      sortOrder: parsed.data.sortOrder ?? state.lookbooks.length + 1,
      isActive: parsed.data.isActive,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    state.lookbooks.push(item);
    await db.persist();
    res.status(201).json({ lookbook: item });
  });
  app.patch("/api/admin/lookbooks/:id", requireAdmin, async (req, res) => {
    const schema = z6.object({
      title: z6.string().trim().min(3).max(120).optional(),
      caption: z6.string().trim().min(3).max(320).optional(),
      imageUrl: mediaUrlSchema.optional(),
      videoUrl: optionalVideoUrlSchema,
      productIds: z6.array(z6.string().min(1)).min(1).optional(),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const item = db.getState().lookbooks.find((l) => l.id === req.params.id);
    if (!item) {
      res.status(404).json({ code: "NOT_FOUND", message: "Item lookbook tidak ditemukan." });
      return;
    }
    const { videoUrl, ...rest } = parsed.data;
    Object.assign(item, rest);
    if (videoUrl === null) {
      delete item.videoUrl;
    } else if (videoUrl !== void 0) {
      item.videoUrl = videoUrl;
    }
    await db.persist();
    res.json({ lookbook: item });
  });
  app.delete("/api/admin/lookbooks/:id", requireAdmin, async (req, res) => {
    const state = db.getState();
    if (!state.lookbooks.some((l) => l.id === req.params.id)) {
      res.status(404).json({ code: "NOT_FOUND", message: "Item lookbook tidak ditemukan." });
      return;
    }
    state.lookbooks = state.lookbooks.filter((l) => l.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });
  app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
    const schema = z6.object({
      status: z6.enum([
        "pending_payment",
        "paid",
        "processing",
        "shipped",
        "delivered",
        "completed",
        "cancelled"
      ]),
      trackingNo: z6.string().trim().max(60).nullable().optional(),
      note: z6.string().trim().max(240).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const order = db.getState().orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ code: "NOT_FOUND", message: "Pesanan tidak ditemukan." });
      return;
    }
    const titles = {
      pending_payment: "Menunggu Pembayaran",
      paid: "Pembayaran Terverifikasi",
      processing: "Barang Terverifikasi & Dikemas",
      shipped: "Dikirim oleh Kurir",
      delivered: "Terkirim ke Alamat Tujuan",
      completed: "Pesanan Selesai",
      expired: "Kedaluwarsa",
      cancelled: "Pesanan Dibatalkan",
      failed: "Pembayaran Gagal"
    };
    const prevStatus = order.status;
    if (stockPhaseOf(prevStatus) === "released" && stockPhaseOf(parsed.data.status) !== "released") {
      res.status(409).json({
        code: "ORDER_CLOSED",
        message: "Pesanan ini sudah berakhir (dibatalkan, kedaluwarsa, atau gagal) sehingga stoknya sudah dikembalikan. Pesanan tidak dapat diaktifkan kembali; minta pembeli membuat pesanan baru dari katalog."
      });
      return;
    }
    const stockEffect = db.applyOrderStatusTransition(order, parsed.data.status);
    if (stockEffect === "commit") {
      order.paymentStatus = "settlement";
    }
    if (parsed.data.trackingNo !== void 0) {
      order.trackingNo = parsed.data.trackingNo || null;
    }
    const stockNote = stockEffect === "restock" ? "Stok dikembalikan ke inventori." : stockEffect === "release" ? "Stok yang ditahan untuk pesanan ini telah dilepas." : stockEffect === "commit" ? "Stok telah dikurangi dari inventori." : null;
    order.events.push({
      id: `evt-${crypto7.randomUUID().slice(0, 8)}`,
      status: parsed.data.status,
      title: titles[parsed.data.status],
      note: parsed.data.note || (parsed.data.trackingNo ? `Nomor resi diperbarui: ${parsed.data.trackingNo}` : `Status diperbarui oleh admin menjadi ${titles[parsed.data.status]}.`),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (stockNote) {
      order.events.push({
        id: `evt-${crypto7.randomUUID().slice(0, 8)}`,
        status: parsed.data.status,
        title: "Inventori Diperbarui",
        note: stockNote,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    await db.persist();
    res.json({ order });
  });
  app.post("/api/admin/banners", requireAdmin, async (req, res) => {
    const schema = z6.object({
      slot: z6.enum(["hero", "promo", "category_tile"]).default("promo"),
      eyebrow: z6.string().trim().max(80).optional(),
      title: z6.string().trim().min(2).max(120),
      subtitle: z6.string().trim().min(2).max(320),
      ctaLabel: z6.string().trim().min(1).max(40),
      ctaUrl: z6.string().trim().startsWith("/"),
      imageUrl: mediaUrlSchema,
      videoUrl: optionalVideoUrlSchema,
      metadata: z6.record(z6.string(), z6.string()).optional(),
      startsAt: z6.string().default("2026-01-01T00:00:00.000Z"),
      endsAt: z6.string().default(""),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().default(true)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const banners = db.getState().banners;
    const { videoUrl, ...rest } = parsed.data;
    const banner = {
      id: `ban-${crypto7.randomUUID().slice(0, 8)}`,
      ...rest,
      ...videoUrl ? { videoUrl } : {},
      eyebrow: parsed.data.eyebrow ?? "",
      metadata: parsed.data.metadata ?? {},
      sortOrder: parsed.data.sortOrder ?? banners.filter((b) => b.slot === parsed.data.slot).length + 1
    };
    banners.push(banner);
    await db.persist();
    res.status(201).json({ banner });
  });
  app.patch("/api/admin/banners/:id", requireAdmin, async (req, res) => {
    const schema = z6.object({
      slot: z6.enum(["hero", "promo", "category_tile"]).optional(),
      eyebrow: z6.string().trim().max(80).optional(),
      title: z6.string().trim().min(2).max(120).optional(),
      subtitle: z6.string().trim().min(2).max(320).optional(),
      ctaLabel: z6.string().trim().min(1).max(40).optional(),
      ctaUrl: z6.string().trim().startsWith("/").optional(),
      imageUrl: mediaUrlSchema.optional(),
      videoUrl: optionalVideoUrlSchema,
      metadata: z6.record(z6.string(), z6.string()).optional(),
      startsAt: z6.string().optional(),
      endsAt: z6.string().optional(),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const banner = db.getState().banners.find((b) => b.id === req.params.id);
    if (!banner) {
      res.status(404).json({ code: "NOT_FOUND", message: "Banner tidak ditemukan." });
      return;
    }
    const { videoUrl, ...rest } = parsed.data;
    Object.assign(banner, rest);
    if (videoUrl === null) {
      delete banner.videoUrl;
    } else if (videoUrl !== void 0) {
      banner.videoUrl = videoUrl;
    }
    await db.persist();
    res.json({ banner });
  });
  app.delete("/api/admin/banners/:id", requireAdmin, async (req, res) => {
    const state = db.getState();
    if (!state.banners.some((b) => b.id === req.params.id)) {
      res.status(404).json({ code: "NOT_FOUND", message: "Banner tidak ditemukan." });
      return;
    }
    state.banners = state.banners.filter((b) => b.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });
  app.post("/api/admin/posts", requireAdmin, async (req, res) => {
    const schema = z6.object({
      title: z6.string().trim().min(5).max(140),
      slug: z6.string().trim().min(2).max(140).regex(/^[a-z0-9-]+$/).optional(),
      category: z6.string().trim().min(2).max(40),
      excerpt: z6.string().trim().min(10).max(300),
      bodyMd: z6.string().trim().min(20),
      status: z6.enum(["draft", "scheduled", "published"]).default("published"),
      publishedAt: z6.string().optional(),
      coverUrl: mediaUrlSchema,
      metaTitle: z6.string().trim().max(160).optional(),
      metaDesc: z6.string().trim().max(300).optional(),
      relatedProductSlugs: z6.array(z6.string()).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const state = db.getState();
    const id = `post-${crypto7.randomUUID().slice(0, 8)}`;
    const slug = parsed.data.slug || `${parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${id.slice(-4)}`;
    if (state.posts.some((p) => p.slug === slug)) {
      res.status(409).json({ code: "SLUG_EXISTS", message: "Slug artikel sudah digunakan." });
      return;
    }
    const post = {
      id,
      slug,
      title: parsed.data.title,
      category: parsed.data.category,
      excerpt: parsed.data.excerpt,
      bodyMd: parsed.data.bodyMd,
      status: parsed.data.status,
      coverUrl: parsed.data.coverUrl,
      publishedAt: parsed.data.publishedAt || (/* @__PURE__ */ new Date()).toISOString(),
      metaTitle: parsed.data.metaTitle || `${parsed.data.title} \u2014 Jurnal FAZCH`,
      metaDesc: parsed.data.metaDesc || parsed.data.excerpt,
      relatedProductSlugs: parsed.data.relatedProductSlugs ?? ["koko-kurta-linen-arkan"]
    };
    state.posts.unshift(post);
    await db.persist();
    res.status(201).json({ post });
  });
  app.patch("/api/admin/posts/:id", requireAdmin, async (req, res) => {
    const schema = z6.object({
      title: z6.string().trim().min(5).max(140).optional(),
      slug: z6.string().trim().min(2).max(140).regex(/^[a-z0-9-]+$/).optional(),
      category: z6.string().trim().min(2).max(40).optional(),
      excerpt: z6.string().trim().min(10).max(300).optional(),
      bodyMd: z6.string().trim().min(20).optional(),
      status: z6.enum(["draft", "scheduled", "published"]).optional(),
      publishedAt: z6.string().optional(),
      coverUrl: mediaUrlSchema.optional(),
      metaTitle: z6.string().trim().max(160).optional(),
      metaDesc: z6.string().trim().max(300).optional(),
      relatedProductSlugs: z6.array(z6.string()).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const state = db.getState();
    const post = state.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ code: "NOT_FOUND", message: "Artikel tidak ditemukan." });
      return;
    }
    if (parsed.data.slug && parsed.data.slug !== post.slug) {
      if (state.posts.some((p) => p.slug === parsed.data.slug && p.id !== post.id)) {
        res.status(409).json({ code: "SLUG_EXISTS", message: "Slug artikel sudah digunakan." });
        return;
      }
    }
    Object.assign(post, parsed.data);
    await db.persist();
    res.json({ post });
  });
  app.delete("/api/admin/posts/:id", requireAdmin, async (req, res) => {
    const state = db.getState();
    if (!state.posts.some((p) => p.id === req.params.id)) {
      res.status(404).json({ code: "NOT_FOUND", message: "Artikel tidak ditemukan." });
      return;
    }
    state.posts = state.posts.filter((p) => p.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });
  app.post("/api/admin/faqs", requireAdmin, async (req, res) => {
    const schema = z6.object({
      question: z6.string().trim().min(5).max(200),
      answer: z6.string().trim().min(10).max(1e3),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().default(true)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const faqs = db.getState().faqs;
    const faq = {
      id: `faq-${crypto7.randomUUID().slice(0, 8)}`,
      question: parsed.data.question,
      answer: parsed.data.answer,
      sortOrder: parsed.data.sortOrder ?? faqs.length + 1,
      isActive: parsed.data.isActive
    };
    faqs.push(faq);
    await db.persist();
    res.status(201).json({ faq });
  });
  app.patch("/api/admin/faqs/:id", requireAdmin, async (req, res) => {
    const schema = z6.object({
      question: z6.string().trim().min(5).max(200).optional(),
      answer: z6.string().trim().min(10).max(1e3).optional(),
      sortOrder: z6.number().int().min(0).max(999).optional(),
      isActive: z6.boolean().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    const faq = db.getState().faqs.find((f) => f.id === req.params.id);
    if (!faq) {
      res.status(404).json({ code: "NOT_FOUND", message: "FAQ tidak ditemukan." });
      return;
    }
    Object.assign(faq, parsed.data);
    await db.persist();
    res.json({ faq });
  });
  app.delete("/api/admin/faqs/:id", requireAdmin, async (req, res) => {
    db.getState().faqs = db.getState().faqs.filter((f) => f.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });
  app.patch("/api/admin/settings", requireAdmin, async (req, res) => {
    const schema = z6.object({
      freeShippingThreshold: z6.number().int().min(0).max(5e6).optional(),
      freeShippingEnabled: z6.boolean().optional(),
      announcementText: z6.string().trim().max(220).optional(),
      materialHighlight: z6.object({
        eyebrow: z6.string().trim().min(2).max(80),
        title: z6.string().trim().min(3).max(140),
        subtitle: z6.string().trim().min(4).max(320),
        body: z6.string().trim().min(4).max(600),
        imageUrl: mediaUrlSchema,
        highlights: z6.array(z6.string().trim().min(2).max(160)).min(1).max(5),
        ctaLabel: z6.string().trim().min(2).max(50),
        ctaUrl: z6.string().trim().startsWith("/")
      }).optional(),
      exchangePolicyEnabled: z6.boolean().optional(),
      exchangePolicyDays: z6.number().int().min(1).max(30).optional(),
      exchangePolicySummary: z6.string().trim().min(3).max(120).optional(),
      exchangePolicyTerms: z6.string().trim().max(1e3).optional(),
      contactWhatsapp: z6.string().trim().min(8).max(20).optional(),
      contactEmail: z6.string().trim().email().optional(),
      contactAddress: z6.string().trim().max(300).optional(),
      contactHours: z6.string().trim().max(120).optional(),
      contactMapUrl: z6.string().trim().max(400).refine(isValidContactMapUrl, "Tautan Google Maps harus memakai https:// dari domain Google Maps yang valid").optional(),
      shippingProviderMode: z6.enum(["mock", "biteship", "rajaongkir"]).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError2(parsed.error));
      return;
    }
    Object.assign(db.getState().settings, parsed.data);
    await db.persist();
    res.json({ settings: db.getState().settings });
  });
  if (hosted || legacyAuth) {
    app.get(/^\/admin(?:\/.*)?$/i, async (_req, res, next) => {
      try {
        const html = await fs5.promises.readFile(options.hostedIndex ?? path4.resolve("dist/index.html"));
        res.type("html").send(html);
      } catch (error) {
        next(error);
      }
    });
  }
  if (attachFrontend && !process.env.VERCEL) {
    const isProd = process.env.NODE_ENV === "production";
    if (!isProd) {
      const vitePkg = "vite";
      const { createServer: createViteServer } = await import(vitePkg);
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path4.resolve(process.env.FAZCH_BUILD_DIR || "dist");
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path4.join(distDir, "index.html"));
      });
    }
  }
  app.use((err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err instanceof SyntaxError && "status" in err && err.status === 400) {
      res.status(400).json({ code: "INVALID_JSON", message: "Format JSON permintaan tidak valid." });
      return;
    }
    if (typeof err === "object" && err && "status" in err && err.status === 413) {
      res.status(413).json({ message: "Ukuran unggahan melebihi batas." });
      return;
    }
    if (hostedMode() && /^\/(?:admin|api\/(?:auth|admin|operator))(?:\/|$)/i.test(req.path)) {
      console.error("[FAZCH][Auth] Protected request failed");
    } else {
      console.error(`[FAZCH][API Error] ${req.method} ${req.path}:`, err);
    }
    res.status(500).json({ code: "INTERNAL_ERROR", message: "Terjadi kesalahan internal server." });
  });
  return app;
}
function adminUsers() {
  if (!hostedMode()) return db.getAdminUsers();
  const state = accountState();
  return state.users.map((user) => ({
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    createdAt: user.createdAt,
    role: isOwner(state, user) ? "admin" : "user"
  }));
}
var entryFile = process.argv[1] ? path4.resolve(process.argv[1]) : "";
var currentFile = fileURLToPath(import.meta.url);
if (!process.env.VERCEL && entryFile === currentFile) {
  const PORT = Number(process.env.PORT) || 3e3;
  const origin = configuredOrigin();
  const host = origin ? "127.0.0.1" : "0.0.0.0";
  createApp({ attachFrontend: true }).then((app) => {
    const listener = app.listen(PORT, host, () => {
      if (origin && process.env.FAZCH_DATA_DIR) {
        try {
          if (Number(origin.port || (origin.protocol === "https:" ? 443 : 80)) !== PORT || fs5.realpathSync(LOCAL_DATA_DIR) === fs5.realpathSync(path4.resolve("data"))) {
            throw new Error("Use an isolated data directory and match PORT to the configured auth origin.");
          }
          const binding = path4.join(LOCAL_DATA_DIR, ".auth-origin");
          try {
            fs5.writeFileSync(binding, origin.origin, { flag: "wx", mode: 384, flush: true });
          } catch (err) {
            if (err.code !== "EEXIST" || fs5.readFileSync(binding, "utf8") !== origin.origin) throw err;
          }
        } catch {
          console.error("Local auth data directory is unavailable or bound to a different origin.");
          listener.close();
          process.exitCode = 1;
          return;
        }
      }
      console.log("FAZCH storefront listening on " + (origin?.origin ?? "http://" + host + ":" + PORT));
    });
  }).catch((err) => {
    console.error("Failed to start FAZCH server:", err);
    process.exit(1);
  });
}

// src/server/vercelHandler.ts
var appPromise = null;
function getApp() {
  if (!appPromise) {
    appPromise = createApp({ attachFrontend: false, serverless: true }).catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}
async function handler(req, res) {
  try {
    const app = await getApp();
    await new Promise((resolve, reject2) => {
      let settled = false;
      const cleanup = () => {
        res.off("finish", onDone);
        res.off("close", onDone);
        res.off("error", onError);
      };
      const onDone = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve();
      };
      const onError = (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject2(err);
      };
      res.once("finish", onDone);
      res.once("close", onDone);
      res.once("error", onError);
      try {
        app(req, res);
      } catch (err) {
        onError(err);
      }
    });
  } catch (err) {
    console.error("[FAZCH][Vercel] Serverless invocation failed:", err);
    if (!res.headersSent && !res.writableEnded) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          code: "SERVERLESS_ERROR",
          message: "Terjadi kesalahan saat memproses permintaan API."
        })
      );
    }
  }
}
export {
  handler as default
};
