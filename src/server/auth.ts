import { isLegacyAuth, legacyAdminGuard, legacySession } from './legacyAuth.js';
import { guestReviewVoter, mergeReviewVotes } from './reviewData.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseCookie, stringifySetCookie } from 'cookie';
import type { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { db, hashPassword, LOCAL_DATA_DIR, toPublicProfile, verifyPassword, type DatabaseState } from './store.js';
import { loginSchema, registerSchema } from '../utils/schemas.js';
import { mergeLocalAndServerCart, mergeLocalAndServerWishlist } from '../utils/format.js';
import { adminTab, storefrontDestination } from '../utils/authNavigation.js';
import { DAY, emptyAuthState, expiresAt, MINUTE, RECOVERY_WINDOW, revokeSessions, SESSION_LIMITS, type AuthState, type DeviceSession, type MailPurpose } from './authState.js';
import { installFactorRoutes } from './authFactors.js';
import { acknowledgeResetOnFailure, enqueueHostedMail, hostedCommerceRequired, hostedCookie, hostedMode, hostedOrigin, hostedRateLimit, hostedTransaction } from './hostedAuth.js';
import type { AuthMail } from './hostedMail.js';

const COOKIE = 'fazch_session';
export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const emailSchema = z.string().trim().max(254).email().toLowerCase();
const INVALID_LINK = 'Tautan ini tidak valid atau sudah kedaluwarsa.';
const DUMMY_PASSWORD = hashPassword(crypto.randomUUID());
export const newToken = () => crypto.randomBytes(32).toString('base64url');
export const digestToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export interface AuthRequest extends Request {
  session?: { sub: string; role: 'user' | 'admin' };
}

function cookieName(): string {
  if (hostedMode()) return hostedCookie;
  const origin = configuredOrigin();
  return origin ? `${COOKIE}_${digestToken(origin.origin).slice(0, 16)}` : COOKIE;
}

function sessionKey(req: Request): string | undefined {
  const parsed = tokenSchema.safeParse(parseCookie(req.headers.cookie || '')[cookieName()]);
  return parsed.success ? digestToken(parsed.data) : undefined;
}

export function configuredOrigin(): URL | null {
  if (hostedMode()) return hostedOrigin();
  try {
    const configured = new URL(process.env.FAZCH_AUTH_ORIGIN || '');
    const local = ['localhost', '127.0.0.1'].includes(configured.hostname);
    const protocol = ['http:', 'https:'].includes(configured.protocol);
    if (!local || !protocol || configured.href !== `${configured.origin}/`) return null;
    return configured;
  } catch {
    return null;
  }
}

export function authAvailable(): boolean {
  if (hostedMode()) return Boolean(hostedTransaction());
  const origin = configuredOrigin();
  if (process.env.VERCEL || db.isUsingSupabase() || !origin || !process.env.FAZCH_DATA_DIR
    || LOCAL_DATA_DIR === path.resolve('data')) return false;
  const installation = db.getState().auth?.installation;
  return !installation || installation.origin === origin.origin;
}

function cookies(res: Response, token: string, session?: DeviceSession): void {
  res.append('Set-Cookie', stringifySetCookie({
    name: cookieName(),
    value: token,
    httpOnly: true,
    secure: configuredOrigin()?.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: !token ? 0 : session?.kind === 'persistent' ? SESSION_LIMITS.persistent.absolute / 1000 : undefined,
  }));
}

export function noStore(res: Response): void {
  res.set({ 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' });
}

export function authChange<T>(fn: (auth: AuthState, state: DatabaseState) => T): T {
  if (hostedMode()) {
    const transaction = hostedTransaction();
    if (!transaction) throw new Error('Hosted auth transaction unavailable');
    const previous = structuredClone(transaction.document);
    const outboxLength = transaction.outbox.length;
    const state = accountState();
    try {
      const result = fn(state.auth!, state);
      transaction.document.auth = state.auth!;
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

export function accountState(): DatabaseState {
  const state = db.getState();
  if (!hostedMode()) return state;
  const document = hostedTransaction()?.document;
  return { ...state, users: document?.users ?? [], auth: document?.auth, adminCredentialHash: null };
}

export function isOwner(state: DatabaseState, user: DatabaseState['users'][number]): boolean {
  const assignment = state.auth?.installation?.owner;
  return assignment?.userId === user.id && assignment.email === user.email.toLowerCase()
    && user.emailVerifiedAt !== undefined;
}

export function customerProfile(user: DatabaseState['users'][number]) {
  return { ...toPublicProfile(user), role: 'user' as const };
}

export function activeSession(req: Request, at = Date.now()) {
  if (!authAvailable() || req.headers.host !== configuredOrigin()?.host) return null;
  const key = sessionKey(req);
  const state = accountState();
  const session = key && state.auth?.sessions[key];
  if (!key || !session || expiresAt(session) <= at) return null;
  const user = state.users.find((entry) => entry.id === session.userId);
  if (!user || user.emailVerifiedAt === undefined) return null;
  const owner = isOwner(state, user);
  const admin = session.kind === 'admin' || session.kind === 'pending';
  const factors = state.auth?.factors[user.id];
  if (admin !== owner || (owner && (state.auth?.installation?.owner?.recovering
    || (hostedMode() && !factors?.totp && !factors?.passkeys.length)))
    || (!hostedMode() && !owner && user.role !== 'user')) return null;
  return { key, session, user, owner };
}

function rememberActivity(key: string, session: DeviceSession): void {
  const now = Date.now();
  if (now > session.activeAt) authChange((auth) => { auth.sessions[key].activeAt = now; });
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  if (isLegacyAuth(req)) {
    req.session = legacySession(req) ?? undefined;
    return next();
  }
  const active = activeSession(req);
  if (active && active.session.kind !== 'pending') {
    req.session = { sub: active.user.id, role: active.owner ? 'admin' : 'user' };
    if (!active.owner) rememberActivity(active.key, active.session);
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  optionalAuth(req, res, () => {
    if (req.session && (isLegacyAuth(req) || req.session.role === 'user')) next();
    else res.status(401).json({ code: 'UNAUTHORIZED', message: 'Silakan masuk ke akun terlebih dahulu.' });
  });
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (isLegacyAuth(req)) return legacyAdminGuard(req, res, next);
  const active = activeSession(req);
  if (active?.session.kind === 'admin' && hostedCommerceRequired()) {
    void db.refreshHostedAdmin().then((ready) => {
      if (ready) authorize(activeSession(req));
      else res.status(503).json({ message: 'Data toko sedang tidak tersedia.' });
    }).catch(next);
    return;
  }
  authorize(active);

  function authorize(session: ReturnType<typeof activeSession>): void {
    if (session?.session.kind !== 'admin') {
      res.status(403).json({ code: 'FORBIDDEN', message: 'Akses khusus admin FAZCH.' });
      return;
    }
    req.session = { sub: session.user.id, role: 'admin' };
    rememberActivity(session.key, session.session);
    next();
  }
}

export function authBoundary(req: Request, res: Response, next: NextFunction): void {
  const protectedPath = /^\/api\/(auth|admin|operator)(\/|$)/i.test(req.path);
  if (protectedPath) noStore(res);
  if (protectedPath && authAvailable() && req.headers.host !== configuredOrigin()?.host) {
    res.status(403).json({ message: 'Alamat pemasangan tidak sesuai.' });
    return;
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && (protectedPath || sessionKey(req))) {
    if (!authAvailable()) {
      if (!protectedPath) return next();
      res.status(503).json({ code: 'AUTH_UNAVAILABLE', message: 'Layanan akun sedang tidak tersedia.' });
      return;
    }
    if (req.headers.origin !== configuredOrigin()?.origin) {
      res.status(403).json({ code: 'INVALID_ORIGIN', message: 'Permintaan tidak diizinkan.' });
      return;
    }
  }
  next();
}

export function issueSession(auth: AuthState, res: Response, session: DeviceSession, oldKey?: string): void {
  const now = Date.now();
  for (const [key, current] of Object.entries(auth.sessions)) {
    const grace = current.kind === 'admin' ? RECOVERY_WINDOW : 0;
    if (expiresAt(current) + grace <= now) delete auth.sessions[key];
  }
  if (oldKey) delete auth.sessions[oldKey];
  const token = newToken();
  auth.sessions[digestToken(token)] = session;
  // Set the cookie only after the transaction commits and the handler responds.
  res.locals.issueAuthCookie = () => cookies(res, token, session);
}

export function sendIssuedCookie(res: Response): void {
  res.locals.issueAuthCookie?.();
}

export function revokePassword(userId: string, password: string): void {
  authChange((auth, state) => {
    const user = state.users.find((entry) => entry.id === userId);
    if (!user) throw new Error('Account no longer exists');
    user.passwordHash = hashPassword(password);
    revokeSessions(auth, userId);
    for (const [key, link] of Object.entries(auth.links)) {
      if (link.userId === userId && link.purpose === 'reset') delete auth.links[key];
    }
  });
}

export function sendAuthMail(entry: AuthMail, expiresAt: number): void {
  if (hostedMode()) return enqueueHostedMail(entry, expiresAt);
  fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true, mode: 0o700 });
  fs.appendFileSync(path.join(LOCAL_DATA_DIR, 'auth-mail.jsonl'), `${JSON.stringify(entry)}\n`, { mode: 0o600 });
}

function queueLink(email: string, purpose: MailPurpose): void {
  if (!authAvailable()) return;
  const origin = configuredOrigin()!;
  const queue = () => {
    const token = newToken();
    const destination = new URL(purpose === 'reset' ? '/atur-ulang-sandi' : '/verifikasi-email', origin);
    destination.hash = token;
    const now = Date.now();
    const expiresAt = now + (purpose === 'verify' ? DAY : 30 * MINUTE);
    const user = accountState().users.find((entry) => entry.email.toLowerCase() === email);
    if (!user || (purpose === 'verify' && user.emailVerifiedAt !== undefined)) return;
    authChange((auth) => {
      for (const [key, link] of Object.entries(auth.links)) {
        if (link.expiresAt <= now || (purpose === 'verify' && link.userId === user.id && link.purpose === purpose)) {
          delete auth.links[key];
        }
      }
      auth.links[digestToken(token)] = { userId: user.id, purpose, expiresAt };
    });
    sendAuthMail({
      email, url: destination.href,
      subject: purpose === 'reset' ? 'Atur ulang kata sandi FAZCH' : 'Verifikasi email FAZCH',
      message: purpose === 'reset'
        ? 'Tautan berlaku 30 menit. Abaikan email ini jika kamu tidak meminta pengaturan ulang.'
        : 'Buka tautan untuk mengaktifkan akun. Tautan berlaku 24 jam.',
    }, expiresAt);
  };
  if (hostedMode()) return queue();
  setImmediate(() => {
    try {
      queue();
    } catch {
      console.error('[FAZCH][Auth] Local mail sink write failed');
    }
  });
}

function getLink(raw: unknown, purpose: MailPurpose) {
  const result = tokenSchema.safeParse(raw);
  if (!authAvailable() || !result.success) return null;
  const key = digestToken(result.data);
  const link = accountState().auth?.links[key];
  return link && link.purpose === purpose && link.expiresAt > Date.now() ? { key, link } : null;
}

export function rateLimit(req: Request, res: Response, action: string, limit = 12): boolean {
  if (hostedMode() ? hostedRateLimit(req, action, limit) : db.checkRateLimit(`account:${action}:${req.ip}`, limit, MINUTE)) return true;
  res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan. Coba lagi nanti.' });
  return false;
}

function expiredAdmin(req: Request) {
  const key = sessionKey(req);
  if (!authAvailable() || !key) return null;
  const state = accountState();
  const session = state.auth?.sessions[key];
  const now = Date.now();
  if (session?.kind !== 'admin' || expiresAt(session) > now || expiresAt(session) + RECOVERY_WINDOW <= now) return null;
  return state.users.some((user) => user.id === session.userId && isOwner(state, user))
    && !state.auth?.installation?.owner?.recovering ? { key, session } : null;
}

export function dashboardGuard(req: Request, res: Response, next: NextFunction): void {
  noStore(res);
  const active = activeSession(req);
  if (active?.session.kind === 'admin') {
    const tab = req.query.tab;
    const pathname = req.path.toLowerCase().replace(/\/$/, '');
    if (tab === undefined || pathname !== '/admin') {
      res.redirect(302, `/admin?tab=${adminTab(active.session.tab)}`);
      return;
    }
    const target = adminTab(typeof tab === 'string' ? tab : undefined);
    if (tab !== target) {
      res.redirect(302, '/admin?tab=overview');
      return;
    }
    if (target !== active.session.tab) authChange((auth) => { auth.sessions[active.key].tab = target; });
    next();
    return;
  }
  const expired = expiredAdmin(req);
  if (expired && req.path.toLowerCase().replace(/\/$/, '') === '/admin' && typeof req.query.tab === 'string') {
    const tab = adminTab(req.query.tab);
    authChange((auth) => { auth.sessions[expired.key].tab = tab; });
  }
  if (active && !active.owner) {
    res.status(403).send('<!doctype html><html lang="id"><meta charset="utf-8"><title>Akses ditolak</title><p>Akses khusus admin FAZCH.</p><a href="/akun">Akun Saya</a>');
    return;
  }
  res.redirect(302, expired ? '/masuk?admin=expired' : active ? '/masuk?admin=factor' : '/masuk');
}

export function installAuthRoutes(app: Express): void {
  app.post('/api/auth/register', (req, res) => {
    if (!rateLimit(req, res, 'register')) return;
    const parsed = (hostedMode() ? registerSchema : registerSchema.extend({ phone: registerSchema.shape.phone.optional() })).safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ message: parsed.error.issues[0].message });
    const { password, ...profile } = parsed.data;
    if (accountState().users.some((user) => user.email.toLowerCase() === profile.email)) {
      return void res.status(409).json({ code: 'EMAIL_EXISTS', message: 'Email sudah terdaftar. Silakan masuk dengan kata sandi kamu.' });
    }
    authChange((_auth, state) => state.users.push({
      phone: '', ...profile, id: `usr-${crypto.randomUUID()}`, role: 'user', passwordHash: hashPassword(password),
      addresses: [], wishlistProductIds: [], cartItems: [], createdAt: new Date().toISOString(),
    }));
    queueLink(profile.email, 'verify');
    res.status(201).json({ status: 'verify_email' });
  });

  app.post('/api/auth/login', (req, res) => {
    if (!rateLimit(req, res, 'login')) return;
    const parsed = loginSchema.extend({
      email: emailSchema,
      password: z.string().min(1).max(72),
      remember: z.boolean().optional(),
      destination: z.string().max(1600).optional(),
      pendingWishlistProductId: z.string().max(160).optional(),
      localWishlist: z.array(z.string().max(160)).max(500).optional(),
      localCart: z.array(z.object({ variantId: z.string().max(160), qty: z.number().int().min(1).max(20) })).max(500).optional(),
    }).safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ message: parsed.error.issues[0].message });
    const input = parsed.data;
    const state = accountState();
    const user = state.users.find((entry) => entry.email.toLowerCase() === input.email);
    if (!verifyPassword(input.password, user?.passwordHash || DUMMY_PASSWORD) || !user
      || (!hostedMode() && user.role !== 'user' && !isOwner(state, user))) {
      return void res.status(401).json({ message: 'Email atau kata sandi salah. Coba lagi.' });
    }
    if (user.emailVerifiedAt === undefined) {
      queueLink(input.email, 'verify');
      return void res.json({ status: 'verify_email' });
    }
    if (!hostedMode() && !isOwner(state, user)) {
      const { password, email, ...options } = input;
      return startChallenge(res, user, options);
    }
    completeLogin(req, res, user, input);
  });

  type Customer = DatabaseState['users'][number];
  type Options = {
    destination?: string; remember?: boolean; pendingWishlistProductId?: string;
    localWishlist?: string[]; localCart?: { variantId: string; qty: number }[];
  };
  // Local single-process inbox only. A restart invalidates every pending login.
  type Challenge = {
    id: string; userId: string; email: string; version: string; options: Options;
    deadline: number; expires: number; tries: number; code: Buffer;
  };
  const challenges = new Map<string, Challenge>();
  function startChallenge(res: Response, user: Customer, options: Options, prior?: Challenge) {
    const now = Date.now();
    if (!db.checkRateLimit('customer-login-mail:' + user.id, 5, 10 * MINUTE)) {
      res.status(429).json({ message: 'Batas kirim tercapai. Coba lagi dalam 10 menit.' });
      return;
    }
    for (const [id, item] of challenges) {
      if (item.userId === user.id || item.deadline <= now) challenges.delete(id);
    }
    const id = newToken();
    const deadline = prior?.deadline ?? now + 10 * MINUTE;
    let code: Buffer;
    do {
      code = Buffer.from(String(crypto.randomInt(1_000_000)).padStart(6, '0'));
    } while (prior?.code.equals(code));
    const expires = Math.min(deadline, now + 5 * MINUTE);
    try {
      sendAuthMail({ email: user.email, subject: 'Kode masuk FAZCH', message: code.toString() }, expires);
    } catch {
      return void res.status(503).json({ message: 'Kode gagal dikirim. Kembali ke Masuk dan mulai lagi.' });
    }
    challenges.set(id, {
      id, userId: user.id, email: user.email, version: digestToken(user.passwordHash),
      deadline, expires, tries: prior?.tries ?? 5, code, options,
    });
    res.json({ status: 'otp', challenge: id });
  }

  for (const action of ['verify', 'resend']) {
    app.post('/api/auth/customer-otp/' + action, (req, res) => {
      if (hostedMode() || !authAvailable()) return void res.sendStatus(404);
      if (!rateLimit(req, res, 'customer-otp-' + action)) return;
      const item = challenges.get(req.body?.challenge);
      const state = accountState();
      const user = state.users.find(entry => entry.id === item?.userId);
      if (!item || !user || user.role !== 'user' || isOwner(state, user)
          || user.emailVerifiedAt === undefined || user.email !== item.email
          || digestToken(user.passwordHash) !== item.version || item.deadline <= Date.now()) {
        if (item) challenges.delete(item.id);
        return void res.status(400).json({ message: 'Permintaan tidak berlaku. Kembali ke Masuk.' });
      }
      if (action === 'resend') return startChallenge(res, user, item.options, item);
      if (item.expires <= Date.now()) {
        return void res.status(400).json({ message: 'Kode kedaluwarsa. Kirim ulang kode.' });
      }
      const code = req.body?.code;
      if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code) || !crypto.timingSafeEqual(item.code, Buffer.from(code))) {
        if (--item.tries === 0) challenges.delete(item.id);
        return void res.status(400).json({ message: item.tries ? 'Kode salah. Coba lagi.' : 'Batas percobaan tercapai. Kembali ke Masuk.' });
      }
      challenges.delete(item.id);
      // A failed local commit rolls back the session, never the consumed code.
      try {
        completeLogin(req, res, user, item.options);
      } catch (error) {
        if (res.headersSent) throw error;
        delete res.locals.issueAuthCookie;
        res.status(503).json({ message: 'Sesi gagal disimpan. Kembali ke Masuk dan mulai lagi.' });
      }
    });
  }

  function completeLogin(req: Request, res: Response, user: Customer, input: Options) {
    const state = accountState();
    const now = Date.now();
    const oldKey = sessionKey(req);
    const old = expiredAdmin(req);
    const isAdmin = isOwner(state, user);
    if (isAdmin && state.auth?.installation?.owner?.recovering) {
      return void res.status(403).json({ message: 'Pemulihan faktor sedang berlangsung. Gunakan tautan pemulihan yang dikirim ke email pemilik.' });
    }
    const session: DeviceSession = {
      userId: user.id, kind: isAdmin ? 'pending' : input.remember ? 'persistent' : 'customer',
      createdAt: now, activeAt: now, provedAt: now,
    };
    if (!isAdmin && !hostedMode()) session.customerProof = 'email-otp';
    authChange((auth, currentState) => {
      if (isAdmin && old?.session.userId === user.id) session.recoveryKey = old.key;
      if (!isAdmin) {
        if (!hostedMode()) mergeReviewVotes(currentState, guestReviewVoter(req, configuredOrigin()), user.id);
        const validPending = input.pendingWishlistProductId
          && currentState.products.some((p) => p.id === input.pendingWishlistProductId && p.isActive)
          ? [input.pendingWishlistProductId]
          : [];
        const validLocal = (input.localWishlist ?? []).filter((id) =>
          currentState.products.some((p) => p.id === id && p.isActive)
        );
        if (validLocal.length || validPending.length) {
          user.wishlistProductIds = mergeLocalAndServerWishlist([...validLocal, ...validPending], user.wishlistProductIds);
        }
        if (input.localCart) user.cartItems = mergeLocalAndServerCart(input.localCart, user.cartItems);
      }
      issueSession(auth, res, session, session.recoveryKey ? undefined : oldKey);
    });
    sendIssuedCookie(res);
    if (isAdmin) return void res.json({ status: 'factor' });
    res.json({ status: 'customer', destination: storefrontDestination(input.destination), profile: customerProfile(user), cartItems: user.cartItems, wishlistProductIds: user.wishlistProductIds });
  }
  app.get('/api/auth/session', (req, res) => {
    const active = activeSession(req);
    if (active && !active.owner) {
      const { user } = active;
      return void res.json({ status: 'customer', ...(!hostedMode() && { customerOtp: true }), profile: customerProfile(user), cartItems: user.cartItems, wishlistProductIds: user.wishlistProductIds });
    }
    res.json(hostedMode() ? { status: 'guest' } : { status: 'guest', customerOtp: true });
  });
  app.get('/api/auth/admin-navigation', (req, res) => {
    const active = activeSession(req);
    res.json({ allowed: active?.session.kind === 'admin' });
  });
  app.post('/api/auth/admin-tab', (req, res) => {
    const active = activeSession(req);
    if (active?.session.kind !== 'admin') return void res.sendStatus(403);
    authChange((auth) => { auth.sessions[active.key].tab = adminTab(req.body?.tab); });
    res.sendStatus(204);
  });
  app.post('/api/auth/logout', (req, res) => {
    const key = sessionKey(req);
    if (key) authChange((auth) => {
      const recoveryKey = auth.sessions[key]?.recoveryKey;
      if (recoveryKey) delete auth.sessions[recoveryKey];
      delete auth.sessions[key];
    });
    cookies(res, '');
    res.sendStatus(204);
  });

  for (const purpose of ['reset', 'verify'] as const) {
    app.post(`/api/auth/${purpose}/request`, (req, res) => {
      if (!rateLimit(req, res, `${purpose}-request`, 6)) return;
      const email = emailSchema.safeParse(req.body?.email);
      if (!email.success) return void res.status(400).json({ message: 'Masukkan alamat email yang valid.' });
      const message = purpose === 'reset'
        ? 'Jika email terdaftar, kami akan mengirim tautan untuk mengatur ulang kata sandi. Periksa kotak masuk dan folder spam.'
        : 'Jika email perlu diverifikasi, kami akan mengirim tautan baru. Periksa kotak masuk dan folder spam.';
      if (purpose === 'reset') acknowledgeResetOnFailure(message);
      queueLink(email.data, purpose);
      res.status(202).json({ message });
    });
    app.post(`/api/auth/${purpose}/inspect`, (req, res) => {
      if (!rateLimit(req, res, `${purpose}-inspect`)) return;
      if (purpose === 'verify' && !hostedMode() && authAvailable()) {
        const receipt = activeSession(req)?.session.onboardingLink;
        const token = tokenSchema.safeParse(req.body?.token);
        // Navigation only. A consumed link cannot issue or refresh a session.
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
      if (purpose === 'verify' && !hostedMode()) {
        const active = activeSession(req);
        if (active && (active.owner || active.user.id !== match.link.userId)) {
          return void res.status(409).json({ message: 'Akun lain sedang aktif. Keluar dari akun tersebut lalu buka kembali tautan dari email.' });
        }
        if (active) return void res.json({ currentAccount: true });
      }
      if (purpose === 'reset') {
        const password = z.string().min(8).max(72).safeParse(req.body?.password);
        if (!password.success) return void res.status(400).json({ message: 'Kata sandi baru harus 8–72 karakter.' });
        revokePassword(match.link.userId, password.data);
        cookies(res, '');
      } else {
        authChange((auth, state) => {
          const user = state.users.find((entry) => entry.id === match.link.userId);
          if (user && user.emailVerifiedAt === undefined) {
            const now = Date.now();
            user.emailVerifiedAt = now;
            if (!hostedMode() && user.role === 'user' && !isOwner(state, user)) {
              issueSession(auth, res, { userId: user.id, kind: 'customer', createdAt: now,
                activeAt: now, provedAt: 0, customerProof: 'onboarding',
                onboardingLink: { digest: match.key, expiresAt: match.link.expiresAt } }, sessionKey(req));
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
