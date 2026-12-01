import type {
  AdminCustomerSummary,
  AdminFunnelStep,
  AdminRegionMetric,
  AdminTopProduct,
  AdminTrendPoint,
  AnalyticsPeriod,
  Banner,
  BannerSlot,
  BlogPost,
  FunnelMetrics,
  Order,
  Product,
} from '../types/fazch.js';
import { normalizeWhatsapp } from './format.js';

export interface AnalyticsEntry {
  event: string;
  payload: Record<string, string | number | boolean>;
  timestamp: string;
}

export interface CustomerUserInput {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  createdAt: string;
}

const PERIOD_DAYS: Record<AnalyticsPeriod, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

const ALL_FUNNEL_KEYS = [
  'view_item',
  'add_to_cart',
  'wishlist_add',
  'view_cart',
  'begin_checkout',
  'add_shipping_info',
  'payment_initiated',
  'payment_success',
  'payment_expired',
  'promo_banner_click',
  'blog_view',
];

export function isBannerActiveInSlot(
  banner: Banner,
  slot?: BannerSlot,
  nowMs: number = Date.now()
): boolean {
  if (slot && (banner.slot || 'promo') !== slot) return false;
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

export function isPostPubliclyVisible(post: BlogPost, nowMs: number = Date.now()): boolean {
  if (post.status === 'draft') return false;
  const pubMs = new Date(post.publishedAt).getTime();
  if (!Number.isNaN(pubMs) && pubMs > nowMs) return false;
  return post.status === 'published' || post.status === 'scheduled';
}

export function aggregateCustomers(
  orders: Order[],
  users: CustomerUserInput[]
): AdminCustomerSummary[] {
  const map = new Map<string, AdminCustomerSummary>();
  const userById = new Map(users.map((u) => [u.id, u]));
  const userByPhone = new Map(
    users
      .filter((u) => Boolean(u.phone))
      .map((u) => [normalizeWhatsapp(u.phone), u])
  );

  // Seed registered users first so accounts without orders also appear
  for (const user of users) {
    const normPhone = user.phone ? normalizeWhatsapp(user.phone) : '';
    const key = normPhone ? `phone:${normPhone}` : `user:${user.id}`;
    map.set(key, {
      key,
      userId: user.id,
      name: user.fullName || user.email,
      phone: normPhone || '-',
      email: user.email,
      isGuest: false,
      orderCount: 0,
      paidOrderCount: 0,
      totalSpend: 0,
      lastOrderAt: user.createdAt,
      lastOrderNo: '—',
      orders: [],
    });
  }

  for (const order of orders) {
    const normPhone = normalizeWhatsapp(order.customerPhone);
    const linkedUser =
      (order.userId ? userById.get(order.userId) : undefined) ?? userByPhone.get(normPhone);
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
        orders: [],
      };
      map.set(key, entry);
    }

    entry.orderCount += 1;
    const isPaid = order.paymentStatus === 'settlement';
    if (isPaid) {
      entry.paidOrderCount += 1;
      entry.totalSpend += order.total;
    }
    if (new Date(order.createdAt).getTime() >= new Date(entry.lastOrderAt).getTime() || entry.lastOrderNo === '—') {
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
      createdAt: order.createdAt,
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

export function computeAdminOverviewMetrics(params: {
  period: AnalyticsPeriod;
  orders: Order[];
  products: Product[];
  analytics: AnalyticsEntry[];
  nowMs?: number;
}): FunnelMetrics {
  const days = PERIOD_DAYS[params.period] ?? 30;
  const nowMs = params.nowMs ?? Date.now();
  const cutoffMs = nowMs - days * 86_400_000;

  const periodAnalytics = params.analytics.filter((rec) => {
    const ts = new Date(rec.timestamp).getTime();
    return Number.isNaN(ts) || ts >= cutoffMs;
  });

  const periodOrders = params.orders.filter((ord) => {
    const ts = new Date(ord.createdAt).getTime();
    return Number.isNaN(ts) || ts >= cutoffMs;
  });

  const counts: Record<string, number> = Object.fromEntries(ALL_FUNNEL_KEYS.map((k) => [k, 0]));
  for (const rec of periodAnalytics) {
    counts[rec.event] = (counts[rec.event] ?? 0) + 1;
  }

  const paidOrdersList = periodOrders.filter((o) => o.paymentStatus === 'settlement');
  const totalRevenue = paidOrdersList.reduce((sum, o) => sum + o.total, 0);
  const paidOrders = paidOrdersList.length;
  const averageOrderValue = paidOrders > 0 ? Math.round(totalRevenue / paidOrders) : 0;

  const views = counts.view_item;
  const checkouts = counts.begin_checkout;
  const paidEvents = Math.max(counts.payment_success, paidOrders);
  const conversionRatePct = views > 0 ? Number(((paidEvents / views) * 100).toFixed(1)) : 0;
  const cartAbandonmentRatePct =
    checkouts > 0 ? Number((Math.max(0, (checkouts - paidEvents) / checkouts) * 100).toFixed(1)) : 0;

  // R21 Conversion Funnel steps
  const funnelRaw = [
    { event: 'view_item', label: 'Lihat Produk', count: counts.view_item },
    { event: 'add_to_cart', label: 'Tambah Keranjang', count: counts.add_to_cart },
    { event: 'begin_checkout', label: 'Mulai Checkout', count: counts.begin_checkout },
    { event: 'payment_success', label: 'Pembayaran Sukses', count: paidEvents },
  ];
  const funnelSteps: AdminFunnelStep[] = funnelRaw.map((step, idx) => {
    const prev = idx === 0 ? Math.max(1, step.count) : Math.max(1, funnelRaw[idx - 1].count);
    const rate = idx === 0 ? (step.count > 0 ? 100 : 0) : Math.min(100, Math.round((step.count / prev) * 100));
    return {
      ...step,
      stepRatePct: rate,
    };
  });

  // Daily trend points (up to 14 visible buckets for 30d/90d or 7 buckets for 7d)
  const bucketCount = params.period === '7d' ? 7 : 14;
  const bucketDays = params.period === '90d' ? Math.ceil(90 / bucketCount) : params.period === '30d' ? Math.ceil(30 / bucketCount) : 1;
  const trend: AdminTrendPoint[] = [];
  const fmtShort = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });

  for (let i = bucketCount - 1; i >= 0; i--) {
    const bucketEnd = nowMs - i * bucketDays * 86_400_000;
    const bucketStart = bucketEnd - bucketDays * 86_400_000;
    const bucketOrders = periodOrders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return t >= bucketStart && t <= bucketEnd;
    });
    const bucketPaid = bucketOrders.filter((o) => o.paymentStatus === 'settlement');
    trend.push({
      date: new Date(bucketEnd).toISOString().slice(0, 10),
      label: fmtShort.format(new Date(bucketEnd)),
      orders: bucketOrders.length,
      paidOrders: bucketPaid.length,
      revenue: bucketPaid.reduce((s, o) => s + o.total, 0),
    });
  }

  // Top products from paid orders in period (enriched with catalog soldCount fallback)
  const productAgg = new Map<string, AdminTopProduct>();
  for (const p of params.products) {
    productAgg.set(p.id, {
      productId: p.id,
      name: p.name,
      categorySlug: p.categorySlug,
      unitsSold: 0,
      revenue: 0,
      imageUrl: p.images[0]?.url || '',
    });
  }
  for (const order of paidOrdersList) {
    for (const item of order.items) {
      const existing = productAgg.get(item.productId) ?? {
        productId: item.productId,
        name: item.nameSnapshot,
        categorySlug: 'muslim-pria',
        unitsSold: 0,
        revenue: 0,
        imageUrl: item.imageUrl,
      };
      existing.unitsSold += item.qty;
      existing.revenue += item.priceSnapshot * item.qty;
      productAgg.set(item.productId, existing);
    }
  }
  const topProducts = Array.from(productAgg.values())
    .map((agg) => {
      const catalogProd = params.products.find((p) => p.id === agg.productId);
      if (agg.unitsSold === 0 && catalogProd && catalogProd.soldCount > 0) {
        return {
          ...agg,
          unitsSold: catalogProd.soldCount,
          revenue: catalogProd.soldCount * catalogProd.basePrice,
        };
      }
      return agg;
    })
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold)
    .slice(0, 5);

  // Regional distribution (city only, zero PII)
  const regionMap = new Map<string, { orders: number; revenue: number }>();
  for (const ord of periodOrders) {
    const city = ord.shippingAddress?.city?.trim() || 'Lainnya';
    const cur = regionMap.get(city) ?? { orders: 0, revenue: 0 };
    cur.orders += 1;
    if (ord.paymentStatus === 'settlement') cur.revenue += ord.total;
    regionMap.set(city, cur);
  }
  const totalRegionOrders = Math.max(1, periodOrders.length);
  const regions: AdminRegionMetric[] = Array.from(regionMap.entries())
    .map(([region, stat]) => ({
      region,
      orders: stat.orders,
      revenue: stat.revenue,
      sharePct: Math.round((stat.orders / totalRegionOrders) * 100),
    }))
    .sort((a, b) => b.orders - a.orders || b.revenue - a.revenue)
    .slice(0, 6);

  const pendingOrders = params.orders.filter(
    (o) => o.status === 'pending_payment' || o.status === 'paid' || o.status === 'processing'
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
    regions,
  };
}
