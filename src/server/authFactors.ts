import type { Express, Request, Response } from 'express';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { Secret, TOTP } from 'otpauth';
import { accountState, activeSession, authChange, configuredOrigin, issueSession, rateLimit, sendIssuedCookie } from './auth.js';
import { expiresAt, MINUTE, RECOVERY_WINDOW, revokeSessions, type AuthState, type DeviceSession, type Factors } from './authState.js';
import { adminTab } from '../utils/authNavigation.js';
import { verifyPassword } from './store.js';

type Active = NonNullable<ReturnType<typeof activeSession>>;
const FAILURE = 'Verifikasi belum berhasil. Coba lagi atau gunakan metode yang sudah kamu daftarkan.';

function factorsFor(userId: string): Factors {
  return accountState().auth?.factors[userId] ?? { passkeys: [] };
}

function canEnroll(active: Active, now = Date.now()): boolean {
  return active.session.kind === 'admin' && now - active.session.provedAt < 5 * MINUTE;
}

export function authenticator(secret: string, label: string): TOTP {
  return new TOTP({ issuer: accountState().auth?.installation?.name || 'FAZCH', label, secret: Secret.fromBase32(secret) });
}

export function verifyTotp(secret: string, code: unknown, lastStep: number, now: number): number | null {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const offset = authenticator(secret, '').validate({ token: code, timestamp: now, window: 1 });
  if (offset === null) return null;
  const step = Math.floor(now / 30_000) + offset;
  return step > lastStep ? step : null;
}

function finishFactor(auth: AuthState, active: Active, res: Response, now: number, passwordAt: number): string {
  const recoveryKey = active.session.recoveryKey;
  const recovery = recoveryKey && auth.sessions[recoveryKey];
  const tab = adminTab(active.session.kind === 'admin' ? active.session.tab
    : recovery && recovery.userId === active.user.id && expiresAt(recovery) + RECOVERY_WINDOW > now ? recovery.tab : undefined);
  if (recoveryKey) delete auth.sessions[recoveryKey];
  issueSession(auth, res, {
    userId: active.user.id, kind: 'admin', tab,
    createdAt: active.session.kind === 'admin' ? active.session.createdAt : now,
    activeAt: now, provedAt: passwordAt,
  }, active.key);
  return `/admin?tab=${tab}`;
}

function finishEnrollment(auth: AuthState, active: Active, factors: Factors, now: number): void {
  auth.factors[active.user.id] = factors;
  revokeSessions(auth, active.user.id);
  auth.audit.push({ userId: active.user.id, action: 'factor_enrolled', at: now });
}

function factorSession(req: Request, res: Response): Active | null {
  const active = activeSession(req);
  if (active?.owner) return active;
  res.status(403).json({ message: 'Masuk kembali untuk memverifikasi akses admin.' });
  return null;
}

function reject(res: Response): void {
  res.status(400).json({ message: FAILURE });
}

function sameChallenge(req: Request, active: Active, challenge: DeviceSession['webauthn']): boolean {
  const latest = activeSession(req);
  return latest?.key === active.key && Boolean(challenge && challenge.expiresAt > Date.now());
}

export function installFactorRoutes(app: Express): void {
  app.get('/api/admin-auth/factor', (req, res) => {
    const active = activeSession(req);
    if (!active?.owner) return void res.json({ pending: false });
    const factors = factorsFor(active.user.id);
    res.json({ pending: active.session.kind === 'pending', passkey: factors.passkeys.length > 0, totp: Boolean(factors.totp), enrollment: canEnroll(active) });
  });

  app.post('/api/admin-auth/factor/passkey/options', async (req, res, next) => {
    const active = factorSession(req, res);
    if (!active || !rateLimit(req, res, 'passkey-options')) return;
    const enroll = req.body?.enroll === true;
    const reauth = active.session.kind === 'admin' && !enroll;
    const factors = factorsFor(active.user.id);
    if ((enroll && !canEnroll(active)) || (!enroll && factors.passkeys.length === 0)) return reject(res);
    if (reauth && (typeof req.body?.password !== 'string' || req.body.password.length > 72
      || !verifyPassword(req.body.password, active.user.passwordHash))) return reject(res);
    const passwordAt = reauth ? Date.now() : active.session.provedAt;
    const { hostname } = configuredOrigin()!;
    const credentials = factors.passkeys.map(({ id, transports }) => ({ id, transports }));
    try {
      const options = enroll
        ? await generateRegistrationOptions({
            rpName: accountState().auth?.installation?.name || 'FAZCH', rpID: hostname, userName: active.user.email,
            userID: Buffer.from(active.user.id), excludeCredentials: credentials,
            authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
          })
        : await generateAuthenticationOptions({ rpID: hostname, allowCredentials: credentials, userVerification: 'required' });
      if (activeSession(req)?.key !== active.key || (enroll && !canEnroll(active))) return reject(res);
      authChange((auth) => {
        auth.sessions[active.key].webauthn = {
          challenge: options.challenge, purpose: enroll ? 'enroll' : reauth ? 'reauth' : 'login',
          expiresAt: Date.now() + 5 * MINUTE, passwordAt,
        };
      });
      res.json(options);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/admin-auth/factor/passkey/verify', async (req, res, next) => {
    const active = factorSession(req, res);
    if (!active || !rateLimit(req, res, 'passkey-verify')) return;
    const challenge = active.session.webauthn;
    if (!challenge || challenge.expiresAt <= Date.now()) return reject(res);
    const enroll = challenge.purpose === 'enroll';
    if (enroll && !canEnroll(active)) return reject(res);
    const origin = configuredOrigin()!;
    const response = req.body?.credential;
    if (!response || typeof response !== 'object') return reject(res);
    const expected = { expectedChallenge: challenge.challenge, expectedOrigin: origin.origin, expectedRPID: origin.hostname, requireUserVerification: true };
    authChange((auth) => { delete auth.sessions[active.key].webauthn; });
    try {
      if (enroll) {
        const result = await verifyRegistrationResponse({ response, ...expected });
        if (!result.verified || !sameChallenge(req, active, challenge) || !canEnroll(active)) return reject(res);
        const credential = result.registrationInfo.credential;
        if (Object.values(accountState().auth?.factors ?? {}).some((factor) => factor.passkeys.some((key) => key.id === credential.id))) return reject(res);
        const current = factorsFor(active.user.id);
        authChange((auth) => finishEnrollment(auth, active, {
          ...current, passkeys: [...current.passkeys, { ...credential, publicKey: Buffer.from(credential.publicKey).toString('base64url') }],
        }, Date.now()));
        return void res.json({ enrolled: true });
      }
      const key = factorsFor(active.user.id).passkeys.find((item) => item.id === response.id);
      if (!key) return reject(res);
      const result = await verifyAuthenticationResponse({ response, ...expected, credential: { ...key, publicKey: Buffer.from(key.publicKey, 'base64url') } });
      if (!result.verified || !sameChallenge(req, active, challenge)) return reject(res);
      const latest = factorsFor(active.user.id).passkeys.find((item) => item.id === key.id);
      if (!latest || (latest.counter > 0 && result.authenticationInfo.newCounter <= latest.counter)) return reject(res);
      const destination = authChange((auth) => {
        const stored = auth.factors[active.user.id].passkeys.find((item) => item.id === key.id)!;
        stored.counter = result.authenticationInfo.newCounter;
        return finishFactor(auth, active, res, Date.now(), challenge.passwordAt);
      });
      sendIssuedCookie(res);
      res.json({ destination });
    } catch (error) {
      if (error instanceof Error && error.name === 'Error') return reject(res);
      next(error);
    }
  });

  app.post('/api/admin-auth/factor/totp/options', (req, res) => {
    const active = factorSession(req, res);
    if (!active || !rateLimit(req, res, 'totp-options')) return;
    if (!canEnroll(active)) return reject(res);
    const secret = new Secret({ size: 20 }).base32;
    authChange((auth) => { auth.sessions[active.key].pendingTotp = secret; });
    res.json({ secret, uri: authenticator(secret, active.user.email).toString() });
  });

  app.post('/api/admin-auth/factor/totp/verify', (req, res) => {
    const active = factorSession(req, res);
    if (!active || !rateLimit(req, res, 'totp-verify', 8)) return;
    const now = Date.now();
    const factors = factorsFor(active.user.id);
    if (req.body?.enroll === true) {
      const secret = active.session.pendingTotp;
      if (!secret || !canEnroll(active)) return reject(res);
      const step = verifyTotp(secret, req.body.code, -1, now);
      if (step === null) return reject(res);
      authChange((auth) => finishEnrollment(auth, active, { ...factors, totp: { secret, lastStep: step } }, now));
      return void res.json({ enrolled: true });
    }
    if (!factors.totp) return reject(res);
    if (active.session.kind === 'admin' && (typeof req.body?.password !== 'string' || req.body.password.length > 72
      || !verifyPassword(req.body.password, active.user.passwordHash))) return reject(res);
    const step = verifyTotp(factors.totp.secret, req.body?.code, factors.totp.lastStep, now);
    if (step === null) return reject(res);
    const destination = authChange((auth) => {
      auth.factors[active.user.id].totp!.lastStep = step;
      return finishFactor(auth, active, res, now, active.session.kind === 'admin' ? now : active.session.provedAt);
    });
    sendIssuedCookie(res);
    res.json({ destination });
  });
}
