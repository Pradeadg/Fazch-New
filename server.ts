import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  calculateOrderTotals,
  mergeLocalAndServerCart,
  mergeLocalAndServerWishlist,
  normalizeWhatsapp,
  selectRecommendations,
} from './src/utils/format';
import {
  changePasswordSchema,
  checkoutFormSchema,
  loginSchema,
  newsletterSchema,
  registerSchema,
  trackOrderSchema,
} from './src/utils/schemas';
import { shippingProvider } from './src/server/shipping';
import {
  db,
  hashPassword,
  signSessionToken,
  toPublicProfile,
  verifyMidtransSignature,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './src/server/store';
import type { Order, OrderStatus, PaymentMethodId, ValidatedCartItem } from './src/types/fazch';

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'local';
}

function getBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const session = verifySessionToken(getBearerToken(req));
  if (session) req.session = session;
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = verifySessionToken(getBearerToken(req));
  if (!session) {
    res.status(401).json({ code: 'UNAUTHORIZED', message: 'Silakan masuk ke akun terlebih dahulu.' });
    return;
  }
  req.session = session;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = verifySessionToken(getBearerToken(req));
  if (!session || session.role !== 'admin') {
    res.status(403).json({ code: 'FORBIDDEN', message: 'Akses khusus admin FAZCH.' });
    return;
  }
  req.session = session;
  next();
}

function generatePaymentCode(method: PaymentMethodId, orderNo: string): string {
  const numericSeed = orderNo.replace(/\D/g, '').slice(-8).padStart(8, '4');
  switch (method) {
    case 'va_bca':
      return `39010${numericSeed}`;
    case 'va_mandiri':
      return `88608${numericSeed}`;
    case 'va_bri':
      return `26215${numericSeed}`;
    case 'va_bni':
      return `82770${numericSeed}`;
    case 'qris':
      return `ID.FAZCH.QRIS.${orderNo}`;
    case 'ewallet_gopay':
      return `GOPAY-${orderNo}`;
    case 'ewallet_shopeepay':
      return `SHOPEEPAY-${orderNo}`;
    case 'ewallet_dana':
      return `DANA-${orderNo}`;
  }
}

function formatZodError(err: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join('.') || 'form';
    if (!fields[key]) fields[key] = issue.message;
  }
  return {
    code: 'VALIDATION_ERROR',
    message: err.issues[0]?.message || 'Periksa kembali data yang dimasukkan.',
    fields,
  };
}

function isBannerCurrentlyActive(b: { isActive: boolean; startsAt: string; endsAt: string }): boolean {
  if (!b.isActive) return false;
  const now = Date.now();
  const start = new Date(b.startsAt).getTime();
  const end = new Date(b.endsAt).getTime();
  return (!Number.isNaN(start) ? now >= start : true) && (!Number.isNaN(end) ? now <= end : true);
}

function validateCartItemsServerSide(rawItems: Array<{ variantId: string; qty: number }>): {
  items: ValidatedCartItem[];
  hasIssues: boolean;
  totalWeightGrams: number;
} {
  const state = db.getState();
  const items: ValidatedCartItem[] = [];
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
    let issue: ValidatedCartItem['issue'];
    let issueMessage: string | undefined;

    if (available === 0) {
      finalQty = 0;
      hasIssues = true;
      issue = 'out_of_stock';
      issueMessage = 'Stok varian ini baru saja habis. Hapus item untuk melanjutkan.';
    } else if (requestedQty > available) {
      finalQty = available;
      hasIssues = true;
      issue = 'qty_adjusted';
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
      imageUrl: matchedProduct.images[0]?.url || '',
      unitPrice,
      qty: finalQty,
      availableStock: available,
      lineTotal: unitPrice * finalQty,
      issue,
      issueMessage,
    });
  }

  return { items, hasIssues, totalWeightGrams };
}

function getSafeAdminConfigured(): { envConfigured: boolean; claimed: boolean } {
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 8);
  const claimed = Boolean(db.getState().adminCredentialHash);
  return { envConfigured, claimed };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (no X-Frame-Options to preserve iframe compatibility in preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Public Storefront Bootstrap ---
  app.get('/api/bootstrap', (_req, res) => {
    const state = db.getState();
    const now = Date.now();
    res.json({
      categories: state.categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      products: state.products.filter((p) => p.isActive),
      banners: state.banners
        .filter((b) => isBannerCurrentlyActive(b))
        .sort((a, b) => a.sortOrder - b.sortOrder),
      posts: state.posts
        .filter((p) => p.status === 'published' && new Date(p.publishedAt).getTime() <= now)
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()),
      faqs: state.faqs.filter((f) => f.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      sizeCharts: state.sizeCharts,
      settings: state.settings,
    });
  });

  app.get('/api/recommendations', (req, res) => {
    const state = db.getState();
    const recent = typeof req.query.recent === 'string' ? req.query.recent.split(',').filter(Boolean) : [];
    const cart = typeof req.query.cart === 'string' ? req.query.cart.split(',').filter(Boolean) : [];
    const exclude = typeof req.query.exclude === 'string' ? req.query.exclude : undefined;
    const max = Math.min(12, Math.max(1, Number(req.query.max) || 6));
    const products = selectRecommendations({
      products: state.products,
      recentIds: recent,
      cartProductIds: cart,
      excludeProductId: exclude,
      max,
    });
    res.json({ products });
  });

  // --- Shipping API (R9, R10) ---
  app.get('/api/shipping/areas', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const areas = await shippingProvider.searchAreas(q);
    res.json({ areas });
  });

  app.post('/api/shipping/rates', async (req, res) => {
    const schema = z.object({
      areaCode: z.string().min(1),
      weightGrams: z.number().int().min(1).max(50000).default(350),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    try {
      const result = await shippingProvider.getRates(parsed.data.areaCode, parsed.data.weightGrams);
      res.json(result);
    } catch {
      res.status(404).json({ code: 'AREA_NOT_FOUND', message: 'Area tujuan tidak ditemukan.' });
    }
  });

  // --- Cart Validation (R9.7, R10.9, R19.6) ---
  app.post('/api/cart/validate', async (req, res) => {
    const schema = z.object({
      items: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1).max(20) })),
      areaCode: z.string().optional(),
      shippingRateId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const { items, hasIssues, totalWeightGrams } = validateCartItemsServerSide(parsed.data.items);
    const settings = db.getState().settings;

    let selectedShippingCost: number | null = null;
    if (parsed.data.areaCode) {
      try {
        const rateInfo = await shippingProvider.getRates(parsed.data.areaCode, Math.max(250, totalWeightGrams));
        const chosen =
          rateInfo.rates.find((r) => r.id === parsed.data.shippingRateId) ?? rateInfo.rates[0];
        selectedShippingCost = chosen ? chosen.cost : null;
      } catch {
        selectedShippingCost = null;
      }
    }

    const totals = calculateOrderTotals({
      items: items.map((i) => ({ unitPrice: i.unitPrice, qty: i.qty })),
      shippingCost: selectedShippingCost,
      freeShippingThreshold: settings.freeShippingThreshold,
      freeShippingEnabled: settings.freeShippingEnabled,
    });

    res.json({
      items,
      hasIssues,
      totalWeightGrams,
      totals,
    });
  });

  // --- Orders & Payment (R10, R12, R19.6) ---
  app.post('/api/orders', optionalAuth, async (req: AuthedRequest, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`orders:${ip}`, 15, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak permintaan pesanan. Tunggu sebentar lalu coba lagi.',
      });
      return;
    }

    const bodySchema = z.object({
      items: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1).max(20) })).min(1),
      checkout: checkoutFormSchema,
    });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const { items: validatedItems, hasIssues, totalWeightGrams } = validateCartItemsServerSide(
      parsed.data.items
    );
    const validPurchasable = validatedItems.filter((i) => i.qty > 0);
    if (validPurchasable.length === 0 || hasIssues) {
      res.status(409).json({
        code: 'STOCK_CHANGED',
        message: 'Beberapa item di keranjang mengalami perubahan stok. Periksa ringkasan pesanan Anda.',
        items: validatedItems,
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
        code: 'AREA_NOT_FOUND',
        message: 'Area pengiriman tidak ditemukan. Pilih ulang area tujuan.',
        fields: { areaCode: 'Pilih area dari daftar pencarian.' },
      });
      return;
    }

    const chosenRate =
      rateData.rates.find((r) => r.id === parsed.data.checkout.shippingRateId) ?? rateData.rates[0];
    if (!chosenRate) {
      res.status(400).json({
        code: 'SHIPPING_UNAVAILABLE',
        message: 'Metode pengiriman tidak tersedia untuk area ini.',
      });
      return;
    }

    // Reserve stock atomically
    const reservedSoFar: Array<{ variantId: string; qty: number }> = [];
    for (const item of validPurchasable) {
      const ok = db.reserveVariantStock(item.variantId, item.qty);
      if (!ok) {
        // Rollback partial reservations
        for (const r of reservedSoFar) {
          for (const p of db.getState().products) {
            const v = p.variants.find((x) => x.id === r.variantId);
            if (v) v.reserved = Math.max(0, v.reserved - r.qty);
          }
        }
        res.status(409).json({
          code: 'STOCK_CHANGED',
          message: `Stok untuk ${item.name} (${item.size}) tidak mencukupi.`,
        });
        return;
      }
      reservedSoFar.push({ variantId: item.variantId, qty: item.qty });
    }

    const settings = db.getState().settings;
    const totals = calculateOrderTotals({
      items: validPurchasable.map((i) => ({ unitPrice: i.unitPrice, qty: i.qty })),
      shippingCost: chosenRate.cost,
      freeShippingThreshold: settings.freeShippingThreshold,
      freeShippingEnabled: settings.freeShippingEnabled,
    });

    const now = new Date();
    const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const seq = String(db.getState().orders.length + 1).padStart(3, '0');
    const orderNo = `FZC-${dateStamp}-${seq}`;
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

    const newOrder: Order = {
      id: `ord-${crypto.randomUUID().slice(0, 10)}`,
      orderNo,
      userId: req.session?.role === 'user' ? req.session.sub : null,
      customerName: parsed.data.checkout.name,
      customerPhone: parsed.data.checkout.phone,
      shippingAddress: {
        areaCode: rateData.area.code,
        areaLabel: rateData.area.label,
        city: rateData.area.city,
        district: rateData.area.district,
        postalCode: rateData.area.postalCode,
        streetAddress: parsed.data.checkout.streetAddress,
      },
      courier: chosenRate.courier,
      service: chosenRate.service,
      estimatedArrival: chosenRate.estimatedArrivalLabel,
      shippingCost: totals.effectiveShippingCost,
      freeShippingApplied: totals.freeShippingApplied,
      subtotal: totals.subtotal,
      total: totals.total,
      status: 'pending_payment',
      paymentStatus: 'pending',
      paymentMethod: parsed.data.checkout.paymentMethod,
      paymentCode: generatePaymentCode(parsed.data.checkout.paymentMethod, orderNo),
      midtransOrderId: orderNo,
      expiresAt,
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
        qty: i.qty,
      })),
      events: [
        {
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'pending_payment',
          title: 'Pesanan Dibuat',
          note: `Menunggu pembayaran via ${parsed.data.checkout.paymentMethod.toUpperCase()}. Stok diamankan selama 15 menit.`,
          createdAt: now.toISOString(),
        },
      ],
    };

    db.getState().orders.unshift(newOrder);
    db.persist();

    res.status(201).json({
      order: newOrder,
      snapToken: `SNAP-${crypto.randomUUID().slice(0, 12)}`,
    });
  });

  // Order status check (requires orderNo + matching phone query, or logged-in owner/admin)
  app.get('/api/orders/:orderNo/status', optionalAuth, (req: AuthedRequest, res) => {
    const orderNo = String(req.params.orderNo || '').trim().toUpperCase();
    const phoneParam = typeof req.query.phone === 'string' ? normalizeWhatsapp(req.query.phone) : '';
    const order = db.getState().orders.find((o) => o.orderNo.toUpperCase() === orderNo);
    if (!order) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pesanan tidak ditemukan.' });
      return;
    }

    const isOwner = req.session && (req.session.role === 'admin' || req.session.sub === order.userId);
    const phoneMatches = phoneParam.length >= 10 && normalizeWhatsapp(order.customerPhone) === phoneParam;
    if (!isOwner && !phoneMatches) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'Nomor WhatsApp tidak sesuai dengan pesanan.' });
      return;
    }

    res.json({ order });
  });

  // Midtrans Webhook Handler (R12.3, R19.4)
  app.post('/api/payments/notify', (req, res) => {
    const schema = z.object({
      order_id: z.string().min(1),
      status_code: z.string().min(1),
      gross_amount: z.string().min(1),
      signature_key: z.string().min(1),
      transaction_status: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      res.status(503).json({
        code: 'WEBHOOK_UNCONFIGURED',
        message: 'MIDTRANS_SERVER_KEY belum dikonfigurasi di server.',
      });
      return;
    }

    const validSig = verifyMidtransSignature({
      orderId: parsed.data.order_id,
      statusCode: parsed.data.status_code,
      grossAmount: parsed.data.gross_amount,
      signatureKey: parsed.data.signature_key,
      serverKey,
    });
    if (!validSig) {
      res.status(401).json({ code: 'INVALID_SIGNATURE', message: 'Signature webhook tidak valid.' });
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
      res.status(404).json({ code: 'NOT_FOUND', message: 'Order tidak ditemukan.' });
      return;
    }

    if (parsed.data.transaction_status === 'settlement' || parsed.data.transaction_status === 'capture') {
      if (order.paymentStatus !== 'settlement') {
        order.paymentStatus = 'settlement';
        order.status = 'paid';
        db.commitOrderStock(order);
        order.events.push({
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'paid',
          title: 'Pembayaran Terverifikasi',
          note: 'Notifikasi Midtrans diterima. Pesanan masuk antrean pengemasan 24 jam.',
          createdAt: new Date().toISOString(),
        });
      }
    } else if (parsed.data.transaction_status === 'expire') {
      if (order.status === 'pending_payment') {
        order.paymentStatus = 'expired';
        order.status = 'expired';
        db.releaseOrderStock(order);
      }
    } else if (parsed.data.transaction_status === 'deny' || parsed.data.transaction_status === 'cancel') {
      if (order.status === 'pending_payment') {
        order.paymentStatus = 'failed';
        order.status = 'failed';
        db.releaseOrderStock(order);
      }
    }

    state.processedWebhookKeys.push(idempotencyKey);
    db.persist();
    res.json({ ok: true });
  });

  // Sandbox Payment Actions for Preview/Testing (QRIS/VA/E-Wallet settle, expire, fail, or 1-tap recreate EC-3)
  app.post('/api/payments/:orderNo/sandbox-action', (req, res) => {
    const schema = z.object({
      phone: z.string().min(1),
      action: z.enum(['settle', 'expire', 'fail', 'recreate']),
      paymentMethod: z
        .enum([
          'qris',
          'va_bca',
          'va_mandiri',
          'va_bri',
          'va_bni',
          'ewallet_gopay',
          'ewallet_shopeepay',
          'ewallet_dana',
        ])
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const orderNo = String(req.params.orderNo || '').trim().toUpperCase();
    const order = db.getState().orders.find((o) => o.orderNo.toUpperCase() === orderNo);
    if (!order || normalizeWhatsapp(order.customerPhone) !== normalizeWhatsapp(parsed.data.phone)) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pesanan tidak ditemukan.' });
      return;
    }

    const nowIso = new Date().toISOString();

    if (parsed.data.action === 'settle') {
      if (order.paymentStatus === 'settlement') {
        res.json({ order });
        return;
      }
      if (order.status !== 'pending_payment') {
        res.status(409).json({
          code: 'ORDER_NOT_PENDING',
          message: 'Kode bayar sudah berakhir. Buat kode bayar baru terlebih dahulu.',
        });
        return;
      }
      order.paymentStatus = 'settlement';
      order.status = 'paid';
      db.commitOrderStock(order);
      order.events.push({
        id: `evt-${crypto.randomUUID().slice(0, 8)}`,
        status: 'paid',
        title: 'Pembayaran Terverifikasi',
        note: `Pembayaran berhasil melalui ${order.paymentMethod.toUpperCase()}. Pesanan segera diproses.`,
        createdAt: nowIso,
      });
      db.persist();
      res.json({ order });
      return;
    }

    if (parsed.data.action === 'expire') {
      if (order.status === 'pending_payment') {
        order.paymentStatus = 'expired';
        order.status = 'expired';
        order.expiresAt = nowIso;
        db.releaseOrderStock(order);
        order.events.push({
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'expired',
          title: 'Batas Waktu Pembayaran Berakhir',
          note: 'Stok yang ditahan telah dilepas. Buat kode bayar baru dalam satu ketukan.',
          createdAt: nowIso,
        });
        db.persist();
      }
      res.json({ order });
      return;
    }

    if (parsed.data.action === 'fail') {
      if (order.status === 'pending_payment') {
        order.paymentStatus = 'failed';
        order.status = 'failed';
        db.releaseOrderStock(order);
        order.events.push({
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'failed',
          title: 'Pembayaran Ditolak Bank / Penyedia',
          note: 'Saldo tidak mencukupi atau transaksi dibatalkan. Anda dapat mengganti metode pembayaran.',
          createdAt: nowIso,
        });
        db.persist();
      }
      res.json({ order });
      return;
    }

    // EC-3: 1-tap recreate payment code / switch method keeping all order data intact
    if (parsed.data.action === 'recreate') {
      if (order.paymentStatus === 'settlement') {
        res.json({ order });
        return;
      }
      const nextMethod = parsed.data.paymentMethod ?? order.paymentMethod;
      if (order.status !== 'pending_payment') {
        // Re-reserve stock
        for (const item of order.items) {
          const ok = db.reserveVariantStock(item.variantId, item.qty);
          if (!ok) {
            res.status(409).json({
              code: 'STOCK_CHANGED',
              message: `Maaf, stok untuk ${item.nameSnapshot} (${item.size}) sudah habis.`,
            });
            return;
          }
        }
      }
      order.status = 'pending_payment';
      order.paymentStatus = 'pending';
      order.paymentMethod = nextMethod;
      order.paymentCode = generatePaymentCode(nextMethod, `${order.orderNo}-${Date.now().toString().slice(-3)}`);
      order.expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      order.events.push({
        id: `evt-${crypto.randomUUID().slice(0, 8)}`,
        status: 'pending_payment',
        title: 'Kode Bayar Baru Dibuat',
        note: `Metode pembayaran: ${nextMethod.toUpperCase()}. Stok kembali diamankan selama 15 menit.`,
        createdAt: nowIso,
      });
      db.persist();
      res.json({ order });
    }
  });

  // --- Track Order (R13) ---
  app.post('/api/track', (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`track:${ip}`, 20, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak percobaan pelacakan. Coba lagi dalam 1 menit.',
      });
      return;
    }

    const parsed = trackOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const order = db
      .getState()
      .orders.find(
        (o) =>
          o.orderNo.toUpperCase() === parsed.data.orderNo.toUpperCase() &&
          normalizeWhatsapp(o.customerPhone) === parsed.data.phone
      );

    if (!order) {
      // Generic message so we don't leak whether orderNo or phone was wrong (R13.3)
      res.status(404).json({
        code: 'ORDER_NOT_FOUND',
        message: 'Pesanan tidak ditemukan. Pastikan nomor pesanan dan nomor WhatsApp sesuai saat checkout.',
      });
      return;
    }

    res.json({ order });
  });

  // --- Newsletter & Analytics ---
  app.post('/api/newsletter', (req, res) => {
    const parsed = newsletterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const list = db.getState().newsletterSubscribers;
    if (!list.some((s) => s.email === parsed.data.email)) {
      list.push({ email: parsed.data.email, createdAt: new Date().toISOString() });
      db.persist();
    }
    res.json({ ok: true, message: 'Terima kasih! Anda terdaftar untuk info koleksi terbaru FAZCH.' });
  });

  app.post('/api/analytics', (req, res) => {
    const schema = z.object({
      event: z.string().min(1).max(60),
      payload: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
      timestamp: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: 'INVALID_EVENT', message: 'Invalid analytics payload' });
      return;
    }
    const analytics = db.getState().analytics;
    analytics.push({
      event: parsed.data.event,
      payload: parsed.data.payload,
      timestamp: parsed.data.timestamp || new Date().toISOString(),
    });
    if (analytics.length > 2000) analytics.splice(0, analytics.length - 2000);
    db.persist();
    res.json({ ok: true });
  });

  // --- Optional User Account Auth (R14) ---
  app.post('/api/auth/register', (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`auth:${ip}`, 15, 60_000)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan. Coba lagi nanti.' });
      return;
    }
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    if (state.users.some((u) => u.email === parsed.data.email)) {
      res.status(409).json({
        code: 'EMAIL_EXISTS',
        message: 'Email sudah terdaftar. Silakan masuk dengan kata sandi Anda.',
        fields: { email: 'Email sudah terdaftar.' },
      });
      return;
    }

    const user = {
      id: `usr-${crypto.randomUUID().slice(0, 10)}`,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      role: 'user' as const,
      passwordHash: hashPassword(parsed.data.password),
      addresses: [],
      wishlistProductIds: [],
      cartItems: [],
      createdAt: new Date().toISOString(),
    };
    state.users.push(user);

    // Link existing guest orders matching this phone to the new account
    for (const ord of state.orders) {
      if (!ord.userId && normalizeWhatsapp(ord.customerPhone) === user.phone) {
        ord.userId = user.id;
      }
    }
    db.persist();

    const token = signSessionToken({ sub: user.id, role: 'user', email: user.email });
    res.status(201).json({
      token,
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`auth:${ip}`, 15, 60_000)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan masuk. Coba lagi nanti.' });
      return;
    }
    const parsed = loginSchema
      .extend({
        localWishlist: z.array(z.string()).optional(),
        localCart: z.array(z.object({ variantId: z.string(), qty: z.number().int().min(1) })).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const user = db.getState().users.find((u) => u.email === parsed.data.email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Email atau kata sandi salah.' });
      return;
    }

    // Merge guest cart & wishlist without duplication (R14.5)
    if (parsed.data.localWishlist) {
      user.wishlistProductIds = mergeLocalAndServerWishlist(
        parsed.data.localWishlist,
        user.wishlistProductIds
      );
    }
    if (parsed.data.localCart) {
      user.cartItems = mergeLocalAndServerCart(parsed.data.localCart, user.cartItems);
    }
    db.persist();

    const token = signSessionToken({ sub: user.id, role: user.role, email: user.email });
    res.json({
      token,
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    res.json({
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems,
    });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(80),
      phone: z
        .string()
        .trim()
        .transform(normalizeWhatsapp)
        .refine((v) => /^08\d{8,11}$/.test(v), 'Nomor WhatsApp tidak valid'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    user.fullName = parsed.data.fullName;
    user.phone = parsed.data.phone;
    db.persist();
    res.json({ profile: toPublicProfile(user) });
  });

  app.post('/api/auth/password', requireAuth, (req: AuthedRequest, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      res.status(400).json({
        code: 'INVALID_PASSWORD',
        message: 'Kata sandi lama tidak sesuai.',
        fields: { currentPassword: 'Kata sandi lama tidak sesuai.' },
      });
      return;
    }
    user.passwordHash = hashPassword(parsed.data.newPassword);
    db.persist();
    res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
  });

  app.post('/api/auth/addresses', requireAuth, (req: AuthedRequest, res) => {
    const schema = z.object({
      label: z.string().trim().min(2).max(40),
      recipientName: z.string().trim().min(2).max(80),
      phone: z.string().trim().transform(normalizeWhatsapp),
      areaCode: z.string().min(1),
      areaLabel: z.string().min(1),
      city: z.string().min(1),
      district: z.string().min(1),
      postalCode: z.string().min(4),
      streetAddress: z.string().trim().min(10).max(300),
      isDefault: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    if (parsed.data.isDefault || user.addresses.length === 0) {
      user.addresses.forEach((a) => (a.isDefault = false));
    }
    user.addresses.push({
      id: `addr-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      isDefault: parsed.data.isDefault || user.addresses.length === 0,
    });
    db.persist();
    res.status(201).json({ profile: toPublicProfile(user) });
  });

  app.delete('/api/auth/addresses/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
    if (user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
      user.addresses[0].isDefault = true;
    }
    db.persist();
    res.json({ profile: toPublicProfile(user) });
  });

  app.post('/api/auth/sync', requireAuth, (req: AuthedRequest, res) => {
    const schema = z.object({
      wishlistProductIds: z.array(z.string()).optional(),
      cartItems: z.array(z.object({ variantId: z.string(), qty: z.number().int().min(1) })).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    if (parsed.data.wishlistProductIds) user.wishlistProductIds = parsed.data.wishlistProductIds;
    if (parsed.data.cartItems) user.cartItems = parsed.data.cartItems;
    db.persist();
    res.json({ ok: true });
  });

  app.get('/api/auth/orders', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    const orders = db
      .getState()
      .orders.filter(
        (o) => o.userId === user.id || normalizeWhatsapp(o.customerPhone) === normalizeWhatsapp(user.phone)
      );
    res.json({ orders });
  });

  // --- Admin Auth & First-Run Claim (R18.1, R19.3) ---
  app.get('/api/admin/status', (_req, res) => {
    const { envConfigured, claimed } = getSafeAdminConfigured();
    res.json({ needsSetup: !envConfigured && !claimed });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    const { envConfigured, claimed } = getSafeAdminConfigured();
    if (envConfigured || claimed) {
      res.status(403).json({
        code: 'ALREADY_CONFIGURED',
        message: 'Akses admin sudah dikonfigurasi. Silakan masuk dengan kata sandi admin.',
      });
      return;
    }
    const schema = z.object({
      password: z.string().min(8, 'Kata sandi admin minimal 8 karakter').max(72),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    db.getState().adminCredentialHash = hashPassword(parsed.data.password);
    db.persist();
    const token = signSessionToken({ sub: 'admin-root', role: 'admin', email: 'admin@fazch.id' });
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`admin-login:${ip}`, 10, 60_000)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan masuk admin.' });
      return;
    }
    const schema = z.object({ password: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const envPass = process.env.ADMIN_PASSWORD?.trim();
    let valid = false;
    if (envPass && envPass.length >= 8) {
      const a = Buffer.from(parsed.data.password, 'utf8');
      const b = Buffer.from(envPass, 'utf8');
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (db.getState().adminCredentialHash) {
      valid = verifyPassword(parsed.data.password, db.getState().adminCredentialHash!);
    }

    if (!valid) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Kata sandi admin tidak valid.' });
      return;
    }
    const token = signSessionToken({ sub: 'admin-root', role: 'admin', email: 'admin@fazch.id' });
    res.json({ token });
  });

  // --- Admin Protected Endpoints (R18) ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const state = db.getState();
    res.json({
      categories: state.categories,
      products: state.products,
      orders: state.orders,
      banners: state.banners,
      posts: state.posts,
      faqs: state.faqs,
      settings: state.settings,
      funnel: db.computeFunnelMetrics(),
    });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(3).max(120),
      categorySlug: z.enum(['muslim-pria', 'muslim-anak']),
      collectionLabel: z.string().trim().min(2).max(40).default('Koleksi Baru'),
      basePrice: z.number().int().min(10000).max(10000000),
      description: z.string().trim().min(10).max(1000),
      material: z.string().trim().min(4).max(300),
      care: z.string().trim().min(4).max(300),
      imageUrl: z.string().trim().refine((u) => u.startsWith('/src/assets/images/') || u.startsWith('https://'), {
        message: 'URL gambar tidak valid',
      }),
      colorName: z.string().trim().min(2).max(40).default('Hitam Arang'),
      colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#1F1F1F'),
      sizes: z.array(z.string().min(1).max(12)).min(1),
      stockPerSize: z.number().int().min(0).max(500).default(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const d = parsed.data;
    const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const slug = `${d.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${id.slice(-4)}`;
    const category = db.getState().categories.find((c) => c.slug === d.categorySlug);

    const product = {
      id,
      categoryId: category?.id || 'cat-pria',
      categorySlug: d.categorySlug,
      slug,
      name: d.name,
      collectionLabel: d.collectionLabel,
      description: d.description,
      material: d.material,
      care: d.care,
      basePrice: d.basePrice,
      comparePrice: null,
      weightGrams: 300,
      soldCount: 0,
      isActive: true,
      createdAt: new Date().toISOString(),
      images: [{ id: `img-${id}`, url: d.imageUrl, alt: d.name, sortOrder: 1 }],
      variants: d.sizes.map((size) => ({
        id: `var-${id}-${size.toLowerCase().replace(/\s+/g, '')}`,
        productId: id,
        colorName: d.colorName,
        colorHex: d.colorHex,
        size,
        sku: `FZC-${id.slice(-4).toUpperCase()}-${size.toUpperCase()}`,
        price: null,
        stock: d.stockPerSize,
        reserved: 0,
      })),
      reviews: [],
    };

    db.getState().products.unshift(product);
    db.persist();
    res.status(201).json({ product });
  });

  app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
    const schema = z.object({
      basePrice: z.number().int().min(10000).optional(),
      isActive: z.boolean().optional(),
      variantStocks: z.array(z.object({ variantId: z.string(), stock: z.number().int().min(0) })).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const product = db.getState().products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Produk tidak ditemukan.' });
      return;
    }
    if (parsed.data.basePrice !== undefined) product.basePrice = parsed.data.basePrice;
    if (parsed.data.isActive !== undefined) product.isActive = parsed.data.isActive;
    if (parsed.data.variantStocks) {
      for (const vs of parsed.data.variantStocks) {
        const v = product.variants.find((x) => x.id === vs.variantId);
        if (v) v.stock = vs.stock;
      }
    }
    db.persist();
    res.json({ product });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const schema = z.object({
      status: z.enum([
        'pending_payment',
        'paid',
        'processing',
        'shipped',
        'delivered',
        'completed',
        'cancelled',
      ]),
      trackingNo: z.string().trim().max(60).nullable().optional(),
      note: z.string().trim().max(240).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const order = db.getState().orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pesanan tidak ditemukan.' });
      return;
    }

    const titles: Record<OrderStatus, string> = {
      pending_payment: 'Menunggu Pembayaran',
      paid: 'Pembayaran Terverifikasi',
      processing: 'Barang Terverifikasi & Dikemas',
      shipped: 'Dikirim oleh Kurir',
      delivered: 'Terkirim ke Alamat Tujuan',
      completed: 'Pesanan Selesai',
      expired: 'Kedaluwarsa',
      cancelled: 'Pesanan Dibatalkan',
      failed: 'Pembayaran Gagal',
    };

    order.status = parsed.data.status;
    if (parsed.data.status === 'paid' && order.paymentStatus !== 'settlement') {
      order.paymentStatus = 'settlement';
      db.commitOrderStock(order);
    }
    if (parsed.data.trackingNo !== undefined) {
      order.trackingNo = parsed.data.trackingNo || null;
    }
    order.events.push({
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      status: parsed.data.status,
      title: titles[parsed.data.status],
      note:
        parsed.data.note ||
        (parsed.data.trackingNo
          ? `Nomor resi diperbarui: ${parsed.data.trackingNo}`
          : `Status diperbarui oleh admin menjadi ${titles[parsed.data.status]}.`),
      createdAt: new Date().toISOString(),
    });
    db.persist();
    res.json({ order });
  });

  app.post('/api/admin/banners', requireAdmin, (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(3).max(120),
      subtitle: z.string().trim().min(5).max(260),
      ctaLabel: z.string().trim().min(2).max(40),
      ctaUrl: z.string().trim().startsWith('/'),
      imageUrl: z.string().trim().refine((u) => u.startsWith('/src/assets/images/') || u.startsWith('https://')),
      startsAt: z.string().min(10),
      endsAt: z.string().min(10),
      isActive: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const banners = db.getState().banners;
    const banner = {
      id: `ban-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      sortOrder: banners.length + 1,
    };
    banners.push(banner);
    db.persist();
    res.status(201).json({ banner });
  });

  app.patch('/api/admin/banners/:id', requireAdmin, (req, res) => {
    const banner = db.getState().banners.find((b) => b.id === req.params.id);
    if (!banner) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Banner tidak ditemukan.' });
      return;
    }
    if (typeof req.body.isActive === 'boolean') banner.isActive = req.body.isActive;
    db.persist();
    res.json({ banner });
  });

  app.post('/api/admin/posts', requireAdmin, (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(5).max(140),
      category: z.string().trim().min(2).max(40),
      excerpt: z.string().trim().min(10).max(260),
      bodyMd: z.string().trim().min(20),
      status: z.enum(['draft', 'published']).default('published'),
      coverUrl: z.string().trim().refine((u) => u.startsWith('/src/assets/images/') || u.startsWith('https://')),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const id = `post-${crypto.randomUUID().slice(0, 8)}`;
    const slug = `${parsed.data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${id.slice(-4)}`;
    const post = {
      id,
      slug,
      ...parsed.data,
      publishedAt: new Date().toISOString(),
      metaTitle: `${parsed.data.title} — Jurnal FAZCH`,
      metaDesc: parsed.data.excerpt,
      relatedProductSlugs: ['koko-kurta-linen-arkan'],
    };
    db.getState().posts.unshift(post);
    db.persist();
    res.status(201).json({ post });
  });

  app.patch('/api/admin/posts/:id', requireAdmin, (req, res) => {
    const post = db.getState().posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Artikel tidak ditemukan.' });
      return;
    }
    if (req.body.status === 'draft' || req.body.status === 'published') {
      post.status = req.body.status;
    }
    db.persist();
    res.json({ post });
  });

  app.post('/api/admin/faqs', requireAdmin, (req, res) => {
    const schema = z.object({
      question: z.string().trim().min(5).max(200),
      answer: z.string().trim().min(10).max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const faqs = db.getState().faqs;
    const faq = {
      id: `faq-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      sortOrder: faqs.length + 1,
      isActive: true,
    };
    faqs.push(faq);
    db.persist();
    res.status(201).json({ faq });
  });

  app.delete('/api/admin/faqs/:id', requireAdmin, (req, res) => {
    db.getState().faqs = db.getState().faqs.filter((f) => f.id !== req.params.id);
    db.persist();
    res.json({ ok: true });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const schema = z.object({
      freeShippingThreshold: z.number().int().min(0).max(5000000).optional(),
      freeShippingEnabled: z.boolean().optional(),
      exchangePolicyEnabled: z.boolean().optional(),
      exchangePolicyDays: z.number().int().min(1).max(30).optional(),
      exchangePolicySummary: z.string().trim().min(3).max(120).optional(),
      contactWhatsapp: z.string().trim().min(8).max(20).optional(),
      contactEmail: z.string().trim().email().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    Object.assign(db.getState().settings, parsed.data);
    db.persist();
    res.json({ settings: db.getState().settings });
  });

  // --- Vite Dev Middleware / Production Static Hosting ---
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FAZCH storefront listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start FAZCH server:', err);
  process.exit(1);
});
