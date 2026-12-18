import crypto from 'node:crypto';
import { parseCookie, stringifySetCookie } from 'cookie';
import type { Express, Request, Response } from 'express';
import { z } from 'zod';
import { hashPassword, verifyPassword, type StoredUser } from './store.js';
import { adminTab } from '../utils/authNavigation.js';
import { expiresAt, MINUTE, RECOVERY_WINDOW, revokeSessions, type AuthState, type DeviceSession } from './authState.js';
import { installFactorRoutes } from './authFactors.js';
import { acknowledgeResetOnFailure, enqueueHostedMail, hostedCookie, hostedOrigin, hostedRateLimit, hostedTransaction } from './hostedAuth.js';
import type { AuthMail } from './hostedMail.js';

export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const emailSchema = z.string().trim().max(254).email().toLowerCase();
const INVALID_LINK = 'Tautan ini tidak valid atau sudah kedaluwarsa.';
const DUMMY_PASSWORD = hashPassword(crypto.randomUUID());
export const newToken = () => crypto.randomBytes(32).toString('base64url');
export const digestToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

function sessionKey(req: Request): string | undefined {
  const parsed = tokenSchema.safeParse(parseCookie(req.headers.cookie || '')[hostedCookie]);
  return parsed.success ? digestToken(parsed.data) : undefined;
}

export const configuredOrigin = hostedOrigin;
export const authAvailable = () => Boolean(hostedTransaction());

function cookies(res: Response, token: string): void {
  res.append('Set-Cookie', stringifySetCookie({
    name: hostedCookie,
    value: token,
    httpOnly: true,
    secure: configuredOrigin()?.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: token ? undefined : 0,
  }));
}

export function authChange<T>(fn: (auth: AuthState, state: OwnerState) => T): T {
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

export type OwnerUser = StoredUser & { emailVerifiedAt?: number };
export type OwnerState = { users: OwnerUser[]; auth?: AuthState };

export function accountState(): OwnerState {
  const document = hostedTransaction()?.document;
  return { users: document?.users ?? [], auth: document?.auth };
}

export function isOwner(state: OwnerState, user: OwnerUser): boolean {
  const assignment = state.auth?.installation?.owner;
  return assignment?.userId === user.id && assignment.email === user.email.toLowerCase()
    && user.emailVerifiedAt !== undefined;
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
    || (!factors?.totp && !factors?.passkeys.length)))) return null;
  return { key, session, user, owner };
}

function rememberActivity(key: string, session: DeviceSession): void {
  const now = Date.now();
  if (now > session.activeAt) authChange((auth) => { auth.sessions[key].activeAt = now; });
}

export function authorizeOwner(req: Request) {
  const active = activeSession(req);
  if (active?.session.kind !== 'admin') return false;
  rememberActivity(active.key, active.session);
  return true;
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
  res.locals.issueAuthCookie = () => cookies(res, token);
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
  enqueueHostedMail(entry, expiresAt);
}

function queueReset(email: string): void {
  const state = accountState();
  const user = state.users.find((entry) => entry.email.toLowerCase() === email && isOwner(state, entry));
  if (!user) return;
  const token = newToken();
  const destination = new URL('/atur-ulang-sandi', configuredOrigin()!);
  destination.hash = token;
  const now = Date.now();
  const expiresAt = now + 30 * MINUTE;
  authChange((auth) => {
    for (const [key, link] of Object.entries(auth.links)) {
      if (link.expiresAt <= now) delete auth.links[key];
    }
    auth.links[digestToken(token)] = { userId: user.id, purpose: 'reset', expiresAt };
  });
  sendAuthMail({ email, url: destination.href, subject: 'Atur ulang kata sandi FAZCH',
    message: 'Tautan berlaku 30 menit. Abaikan email ini jika kamu tidak meminta pengaturan ulang.' }, expiresAt);
}

function resetLink(raw: unknown) {
  const result = tokenSchema.safeParse(raw);
  if (!result.success) return null;
  const link = accountState().auth?.links[digestToken(result.data)];
  return link?.purpose === 'reset' && link.expiresAt > Date.now() ? link : null;
}

export function rateLimit(req: Request, res: Response, action: string, limit = 12): boolean {
  if (hostedRateLimit(req, action, limit)) return true;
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

export function installAuthRoutes(app: Express): void {
  app.post('/api/admin-auth/login', (req, res) => {
    if (!rateLimit(req, res, 'login')) return;
    const input = z.object({ email: emailSchema, password: z.string().min(1).max(72) }).safeParse(req.body);
    if (!input.success) return void res.status(400).json({ message: 'Masukkan email dan kata sandi.' });
    const state = accountState();
    const user = state.users.find((entry) => entry.email.toLowerCase() === input.data.email && isOwner(state, entry));
    if (!verifyPassword(input.data.password, user?.passwordHash || DUMMY_PASSWORD) || !user) {
      return void res.status(401).json({ message: 'Email atau kata sandi salah. Coba lagi.' });
    }
    if (state.auth?.installation?.owner?.recovering) {
      return void res.status(403).json({ message: 'Gunakan tautan pemulihan yang dikirim ke email pemilik.' });
    }
    const now = Date.now();
    const old = expiredAdmin(req);
    const session: DeviceSession = { userId: user.id, kind: 'pending', createdAt: now, activeAt: now, provedAt: now };
    if (old?.session.userId === user.id) session.recoveryKey = old.key;
    authChange((auth) => issueSession(auth, res, session, session.recoveryKey ? undefined : sessionKey(req)));
    sendIssuedCookie(res);
    res.json({ status: 'factor' });
  });

  app.get('/api/admin-auth/admin-navigation', (req, res) => {
    const active = activeSession(req);
    res.json({ allowed: active?.session.kind === 'admin', expired: Boolean(expiredAdmin(req)), tab: adminTab(active?.session.tab) });
  });
  app.post('/api/admin-auth/admin-tab', (req, res) => {
    const active = activeSession(req);
    if (active?.session.kind !== 'admin') return void res.sendStatus(403);
    authChange((auth) => { auth.sessions[active.key].tab = adminTab(req.body?.tab); });
    res.sendStatus(204);
  });
  app.post('/api/admin-auth/logout', (req, res) => {
    const key = sessionKey(req);
    if (key) authChange((auth) => {
      const recoveryKey = auth.sessions[key]?.recoveryKey;
      if (recoveryKey) delete auth.sessions[recoveryKey];
      delete auth.sessions[key];
    });
    cookies(res, '');
    res.sendStatus(204);
  });

  app.post('/api/admin-auth/reset/request', (req, res) => {
    if (!rateLimit(req, res, 'reset-request', 6)) return;
    const email = emailSchema.safeParse(req.body?.email);
    if (!email.success) return void res.status(400).json({ message: 'Masukkan alamat email yang valid.' });
    const message = 'Jika email terdaftar, kami akan mengirim tautan untuk mengatur ulang kata sandi. Periksa kotak masuk dan folder spam.';
    acknowledgeResetOnFailure(message);
    queueReset(email.data);
    res.status(202).json({ message });
  });
  app.post('/api/admin-auth/reset/inspect', (req, res) => {
    if (!rateLimit(req, res, 'reset-inspect')) return;
    if (!resetLink(req.body?.token)) return void res.status(400).json({ message: INVALID_LINK });
    res.sendStatus(204);
  });
  app.post('/api/admin-auth/reset/redeem', (req, res) => {
    if (!rateLimit(req, res, 'reset-redeem')) return;
    const link = resetLink(req.body?.token);
    if (!link) return void res.status(400).json({ message: INVALID_LINK });
    const password = z.string().min(8).max(72).safeParse(req.body?.password);
    if (!password.success) return void res.status(400).json({ message: 'Kata sandi baru harus 8–72 karakter.' });
    revokePassword(link.userId, password.data);
    cookies(res, '');
    res.json({ ok: true });
  });

  installFactorRoutes(app);
}
