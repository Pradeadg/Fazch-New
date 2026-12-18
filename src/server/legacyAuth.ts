import crypto from 'node:crypto';
import type { Express, Request, RequestHandler } from 'express';
import { z } from 'zod';
import type { AuthRequest } from './auth.js';
import { db, hashPassword, signSessionToken, toPublicProfile, verifyPassword, verifySessionToken } from './store.js';
import { storefrontDestination } from '../utils/authNavigation.js';
import { mergeLocalAndServerCart, mergeLocalAndServerWishlist, normalizeWhatsapp } from '../utils/format.js';
import { loginSchema, registerSchema } from '../utils/schemas.js';

export function isLegacyAuth(req: Request): boolean {
  return req.app.locals.legacyAuth === true;
}

export function legacySession(req: Request) {
  const header = req.headers.authorization;
  return verifySessionToken(header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined);
}

export const legacyAdminGuard: RequestHandler = (req: AuthRequest, res, next) => {
  const session = legacySession(req);
  if (session?.role !== 'admin') {
    res.status(403).json({ code: 'FORBIDDEN', message: 'Akses khusus admin FAZCH.' });
    return;
  }
  req.session = session;
  next();
};

const returnFields = { destination: z.string().max(1600).optional(), pendingWishlistProductId: z.string().max(160).optional() };
const cartSchema = z.array(z.object({ variantId: z.string(), qty: z.number().int().min(1) })).optional();
function activeWishlist(input: { localWishlist?: string[]; pendingWishlistProductId?: string }) {
  const active = new Set(db.getState().products.filter((product) => product.isActive).map((product) => product.id));
  return [...new Set([...(input.localWishlist ?? []), input.pendingWishlistProductId ?? ''])].filter((id) => active.has(id));
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'local';
}


function getSafeAdminConfigured(): { envConfigured: boolean; claimed: boolean } {
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 8);
  const claimed = Boolean(db.getState().adminCredentialHash);
  return { envConfigured, claimed };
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


export function installLegacyAuthRoutes(app: Express): void {
  app.use(['/api/admin', '/api/auth'], (_req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  app.get('/api/auth/session', (req, res) => {
    const session = legacySession(req);
    const user = session && db.getState().users.find(({ id }) => id === session.sub);
    if (!user) return void res.json({ status: 'guest', verificationRequired: false });
    res.json({
      status: 'customer', verificationRequired: false, profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds, cartItems: user.cartItems,
    });
  });
  app.post('/api/auth/logout', (_req, res) => res.json({ ok: true }));
  app.get('/api/auth/admin-navigation', (_req, res) => res.json({ allowed: false, legacyMode: true }));
  app.get('/api/auth/factor', (_req, res) => res.json({ pending: false, passkey: false, totp: false, enrollment: false }));

  app.post('/api/auth/register', async (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`auth:${ip}`, 15, 60_000)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan. Coba lagi nanti.' });
      return;
    }
    const parsed = registerSchema.extend(returnFields).extend({ localWishlist: z.array(z.string()).optional(), localCart: cartSchema }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    if (state.users.some((u) => u.email === parsed.data.email)) {
      res.status(409).json({
        code: 'EMAIL_EXISTS',
        message: 'Email sudah terdaftar. Silakan masuk dengan kata sandi kamu.',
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
      wishlistProductIds: activeWishlist(parsed.data),
      cartItems: parsed.data.localCart ?? [],
      createdAt: new Date().toISOString(),
    };
    state.users.push(user);

    // Link existing guest orders matching this phone to the new account
    for (const ord of state.orders) {
      if (!ord.userId && normalizeWhatsapp(ord.customerPhone) === user.phone) {
        ord.userId = user.id;
      }
    }
    await db.persist();

    const token = signSessionToken({ sub: user.id, role: 'user', email: user.email });
    res.status(201).json({
      token,
      status: 'customer',
      destination: storefrontDestination(parsed.data.destination),
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems,
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`auth:${ip}`, 15, 60_000)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan masuk. Coba lagi nanti.' });
      return;
    }
    const parsed = loginSchema
      .extend({
        ...returnFields,
        localWishlist: z.array(z.string()).optional(),
        localCart: cartSchema,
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
      status: 'customer',
      destination: storefrontDestination(parsed.data.destination),
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems,
    });
  });


  // --- Admin Auth & First-Run Claim (R18.1, R19.3) ---
  app.get('/api/admin/status', (_req, res) => {
    const { envConfigured, claimed } = getSafeAdminConfigured();
    res.json({ needsSetup: !envConfigured && !claimed, ownerMode: false });
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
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
    await db.persist();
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


  app.patch('/api/admin/users/:id/role', legacyAdminGuard, async (req: AuthRequest, res) => {
    const schema = z.object({
      role: z.enum(['user', 'admin']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const users = db.getState().users;
    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pengguna tidak ditemukan.' });
      return;
    }
    if (req.session?.sub === target.id && parsed.data.role !== 'admin') {
      res.status(409).json({
        code: 'CANNOT_SELF_DEMOTE',
        message: 'Kamu tidak dapat menurunkan peran admin milik akun kamu sendiri.',
      });
      return;
    }
    if (parsed.data.role === 'user' && target.role === 'admin') {
      const otherAdmins = users.filter((u) => u.id !== target.id && u.role === 'admin').length;
      const { envConfigured, claimed } = getSafeAdminConfigured();
      if (otherAdmins === 0 && !envConfigured && !claimed) {
        res.status(409).json({
          code: 'LAST_ADMIN',
          message: 'Minimal satu akun admin harus tetap aktif.',
        });
        return;
      }
    }
    target.role = parsed.data.role;
    await db.persist();
    res.json({ user: toPublicProfile(target) });
  });


}
