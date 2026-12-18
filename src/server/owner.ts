import crypto from 'node:crypto';
import type { Express, Request, Response, RequestHandler } from 'express';
import { generateRegistrationOptions, verifyRegistrationResponse } from '@simplewebauthn/server';
import { Secret } from 'otpauth';
import { z } from 'zod';
import { accountState, authAvailable, authChange, configuredOrigin, digestToken, emailSchema, sendAuthMail, newToken, rateLimit, tokenSchema, type OwnerState, type OwnerUser } from './auth.js';
import { authenticator, verifyTotp } from './authFactors.js';
import { MINUTE, revokeSessions, type AuthState, type Factors, type OwnerGrant, type OwnerInstallation } from './authState.js';
import { hashPassword, verifyPassword } from './store.js';
import { hostedOperatorAuthorized, hostedTransaction } from './hostedAuth.js';

class OwnerError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

const INVALID = 'Tautan atau sesi persiapan sudah tidak berlaku. Minta undangan baru kepada pengirim.';
const PASSWORD = z.string().min(8).max(72);
const REFERENCE = z.string().trim().regex(/^[a-zA-Z0-9_-]{3,80}$/);
const SETUP = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  legacy: z.object({
    ids: z.array(z.string().min(1).max(160)).max(500),
    approval: REFERENCE,
    bootstrap: z.boolean().optional(),
    profileId: z.string().min(1).max(160).optional(),
  }).optional(),
});
const RECOVERY = z.object({ evidence: REFERENCE, approvals: z.tuple([REFERENCE, REFERENCE]) });

function invalid(): never {
  throw new OwnerError(400, INVALID);
}

function route(handler: (req: Request, res: Response) => unknown): RequestHandler {
  return (req, res, next) => {
    const fail = (error: unknown) => {
      if (error instanceof OwnerError) {
        res.status(error.status).json({ message: error.message, code: error.code });
      } else next(error);
    };
    try {
      if (!authAvailable()) throw new OwnerError(503, 'Layanan pemilik sedang tidak tersedia.');
      Promise.resolve(handler(req, res)).catch(fail);
    } catch (error) { fail(error); }
  };
}

function checkOperator(req: Request, recovery = false): void {
  if (hostedOperatorAuthorized(req, recovery)) return;
  throw new OwnerError(403, 'Hanya operator pemasangan yang berwenang.');
}

function validateLegacy(legacy: OwnerInstallation['legacy']): void {
  if (!hostedTransaction()?.preparing || !legacy || legacy.bootstrap === undefined
    || new Set(legacy.ids).size !== legacy.ids.length) {
    throw new OwnerError(409, 'Persiapan cutover memerlukan inventaris dan persetujuan pemetaan.');
  }
}

function openGrant(auth: AuthState, installation: OwnerInstallation, purpose: OwnerGrant['purpose'], email: string): string {
  const token = newToken();
  const grants = auth.ownerGrants ??= {};
  for (const [key, grant] of Object.entries(grants)) {
    if (grant.purpose === purpose || grant.expiresAt <= Date.now()) delete grants[key];
  }
  grants[digestToken(token)] = {
    installationId: installation.id, purpose, email, fromOwner: installation.owner?.userId,
    expiresAt: Date.now() + 30 * MINUTE,
  };
  return token;
}

function deliverInvite(purpose: OwnerGrant['purpose'], email: string, token: string): void {
  const path = { setup: '/setup-pemilik', recovery: '/pemulihan-pemilik' }[purpose];
  const url = new URL(path, configuredOrigin()!);
  url.hash = token;
  const subject = { setup: 'Aktivasi Pemilik Toko', recovery: 'Pemulihan faktor Pemilik Toko' }[purpose];
  const message = purpose === 'recovery'
    ? 'Sesi dan faktor lama sudah dicabut. Buka tautan untuk mendaftarkan faktor pengganti.'
    : 'Buka tautan untuk memverifikasi email dan mendaftarkan faktor.';
  sendAuthMail({ email, subject, message, url: url.href }, Date.now() + 30 * MINUTE);
}

function usableGrant(auth: AuthState | undefined, key: string, purpose: OwnerGrant['purpose']): OwnerGrant {
  const grant = auth?.ownerGrants?.[key];
  const installation = auth?.installation;
  if (!installation || !grant || grant.installationId !== installation.id || grant.purpose !== purpose
    || grant.expiresAt <= Date.now()) return invalid();
  const owner = installation.owner;
  if (purpose === 'setup' && (owner || installation.setupEmail !== grant.email)) return invalid();
  if (purpose !== 'setup' && (!owner || owner.userId !== grant.fromOwner)) return invalid();
  if (purpose === 'recovery' && (!owner?.recovering || owner.email !== grant.email)) return invalid();
  return grant;
}

function accountByEmail(state: OwnerState, email: string): OwnerUser | undefined {
  const matches = state.users.filter((user) => user.email.toLowerCase() === email);
  if (matches.length > 1 || (matches.length === 1 && state.users.filter(({ id }) => id === matches[0].id).length > 1)) {
    throw new OwnerError(409, 'Alamat email cocok dengan data akun yang ambigu. Minta operator memeriksa data.');
  }
  return matches[0];
}

function candidateAccount(state: OwnerState, grant: OwnerGrant): OwnerUser | undefined {
  const candidate = grant.candidate!;
  const existing = accountByEmail(state, grant.email);
  if (candidate.existing ? existing?.id !== candidate.userId || existing.passwordHash !== candidate.passwordHash : existing) {
    throw new OwnerError(409, 'Akun berubah selama persiapan. Minta undangan baru.');
  }
  return existing;
}

function activateCandidate(state: OwnerState, grant: OwnerGrant, now: number): OwnerUser {
  const candidate = grant.candidate!;
  const existing = candidateAccount(state, grant);
  const user: OwnerUser = existing ?? {
    id: candidate.userId, email: grant.email, fullName: 'Pemilik Toko', phone: '',
    role: 'user', passwordHash: candidate.passwordHash, createdAt: new Date(now).toISOString(),
    addresses: [], wishlistProductIds: [], cartItems: [],
  };
  if (!existing) state.users.push(user);
  user.emailVerifiedAt ??= now;
  return user;
}

function revokeAccountAccess(auth: AuthState, userId: string): void {
  revokeSessions(auth, userId);
  delete auth.factors[userId];
  for (const [key, link] of Object.entries(auth.links)) {
    if (link.userId === userId) delete auth.links[key];
  }
}

function checkCredential(auth: AuthState, factors: Factors): void {
  if (factors.passkeys.some(({ id }) => Object.values(auth.factors).some((registered) => registered.passkeys.some((key) => key.id === id)))) {
    throw new OwnerError(409, 'Passkey sudah terdaftar. Daftarkan passkey lain.');
  }
}

function finishPreparation(auth: AuthState, state: OwnerState, key: string, purpose: OwnerGrant['purpose'], factors: Factors): void {
  const grant = usableGrant(auth, key, purpose);
  if (!grant.candidate || grant.ready) return invalid();
  candidateAccount(state, grant);
  checkCredential(auth, factors);
  const now = Date.now();
  const installation = auth.installation!;
  if (purpose === 'setup') {
    validateLegacy(installation.legacy);
    const legacy = installation.legacy!;
    installation.preparedOwner = { ...grant.candidate, email: grant.email, verifiedAt: now, factors };
    auth.audit.push({
      installationId: installation.id, userId: grant.candidate.userId, at: now, action: 'legacy_owner_prepared',
      approvals: [legacy.approval], legacyIds: legacy.ids, legacyBootstrap: legacy.bootstrap, legacyProfileId: legacy.profileId,
    });
    auth.ownerGrants = {};
    return;
  }
  const user = activateCandidate(state, grant, now);
  revokeAccountAccess(auth, user.id);
  user.role = 'admin';
  auth.factors[user.id] = factors;
  installation.owner = { userId: user.id, email: grant.email };
  auth.audit.push({ installationId: installation.id, userId: user.id, at: now, action: 'owner_recovered' });
  auth.ownerGrants = {};
}

export function installOwnerRoutes(app: Express): void {
  app.post('/api/operator/setup', route((req, res) => {
    checkOperator(req);
    const input = SETUP.safeParse(req.body);
    if (!input.success) throw new OwnerError(400, 'Isi nama toko, email dan persetujuan mapping jika diperlukan.');
    const { name, email, legacy } = input.data;
    const binding = hostedTransaction()?.binding;
    if (!binding || binding.store_name !== name || binding.setup_email !== email) {
      throw new OwnerError(400, 'Nama toko atau email tidak sesuai dengan konfigurasi pemasangan.');
    }
    const token = authChange((auth) => {
      if (auth.installation?.owner) throw new OwnerError(409, 'Setup pemilik sudah ditutup.');
      validateLegacy(legacy);
      const installation = auth.installation ??= { id: binding?.id ?? crypto.randomUUID(), origin: configuredOrigin()!.origin, name, setupEmail: email };
      if (installation.preparedOwner) {
        if (legacy?.approval === installation.legacy?.approval) {
          throw new OwnerError(409, 'Pemilik sudah siap. Pemetaan baru memerlukan persetujuan baru.');
        }
        delete installation.preparedOwner;
      }
      Object.assign(installation, { name, setupEmail: email, legacy });
      return openGrant(auth, installation, 'setup', email);
    });
    deliverInvite('setup', email, token);
    res.status(202).json({ status: 'queued' });
  }));

  app.post('/api/operator/setup/reissue', route((req, res) => {
    checkOperator(req);
    const invite = authChange((auth) => {
      const installation = auth.installation;
      if (!installation || installation.owner || installation.preparedOwner) {
        throw new OwnerError(409, 'Setup belum dikonfigurasi atau sudah selesai.');
      }
      validateLegacy(installation.legacy);
      const email = installation.setupEmail;
      return { email, token: openGrant(auth, installation, 'setup', email) };
    });
    deliverInvite('setup', invite.email, invite.token);
    res.status(202).json({ status: 'queued' });
  }));

  app.post('/api/operator/recovery', route((req, res) => {
    checkOperator(req, true);
    const approval = RECOVERY.safeParse(req.body);
    if (!approval.success || new Set([approval.data.evidence, ...approval.data.approvals]).size !== 3) {
      throw new OwnerError(400, 'Catat satu bukti identitas dan dua persetujuan independen.');
    }
    const { token, email } = authChange((auth) => {
      const installation = auth.installation;
      const owner = installation?.owner;
      if (!installation || !owner) throw new OwnerError(409, 'Pemilik belum aktif.');
      owner.recovering = true;
      revokeAccountAccess(auth, owner.userId);
      auth.ownerGrants = {};
      auth.audit.push({
        installationId: installation.id, userId: owner.userId, action: 'owner_recovery_authorized',
        at: Date.now(), approvals: [approval.data.evidence, ...approval.data.approvals],
      });
      return { token: openGrant(auth, installation, 'recovery', owner.email), email: owner.email };
    });
    deliverInvite('recovery', email, token);
    res.status(202).json({ status: 'queued' });
  }));

  for (const purpose of ['setup', 'recovery'] as const) {
    const base = '/api/admin-auth/owner/' + purpose;
    const getKey = (req: Request, action: string, res: Response) => {
      const token = tokenSchema.safeParse(req.body?.token);
      if (!rateLimit(req, res, `owner-${purpose}-${action}`)) return null;
      return token.success ? digestToken(token.data) : invalid();
    };
    app.post(base + '/inspect', route((req, res) => {
      const key = getKey(req, 'inspect', res);
      if (!key) return;
      const state = accountState();
      const grant = usableGrant(state.auth, key, purpose);
      if (grant.candidate) return invalid();
      res.json({
        store: state.auth!.installation!.name,
        email: grant.email,
        existing: Boolean(accountByEmail(state, grant.email)),
      });
    }));
    app.post(base + '/prepare', route((req, res) => {
      const key = getKey(req, 'prepare', res);
      if (!key) return;
      const password = z.string().min(1).max(72).safeParse(req.body?.password);
      if (!password.success) throw new OwnerError(400, 'Masukkan kata sandi.');
      const preparation = newToken();
      authChange((auth, state) => {
        const grant = usableGrant(auth, key, purpose);
        if (grant.candidate || emailSchema.safeParse(req.body?.email).data !== grant.email) return invalid();
        const user = accountByEmail(state, grant.email);
        const profileId = purpose === 'setup' && hostedTransaction()?.preparing
          ? auth.installation?.legacy?.profileId : undefined;
        if (profileId && (user ? user.id !== profileId : state.users.some(({ id }) => id === profileId))) {
          throw new OwnerError(409, 'ID profil hasil pemetaan bertentangan dengan akun yang ada.');
        }
        if (purpose === 'recovery' && user?.id !== grant.fromOwner) return invalid();
        if (user && !verifyPassword(password.data, user.passwordHash)) throw new OwnerError(401, 'Kata sandi akun tidak cocok.');
        if (!user && !PASSWORD.safeParse(password.data).success) throw new OwnerError(400, 'Gunakan kata sandi 8–72 karakter.');
        const candidate = {
          userId: user?.id ?? profileId ?? `usr-${crypto.randomUUID()}`,
          existing: Boolean(user), passwordHash: user?.passwordHash ?? hashPassword(password.data),
        };
        delete auth.ownerGrants![key];
        auth.ownerGrants![digestToken(preparation)] = {
          ...grant, candidate,
          expiresAt: Math.min(grant.expiresAt, Date.now() + 15 * MINUTE),
        };
      });
      res.json({ preparation });
    }));
    app.post(base + '/totp/options', route((req, res) => {
      const key = getKey(req, 'totp-options', res);
      if (!key) return;
      const secret = new Secret({ size: 20 }).base32;
      authChange((auth) => {
        const grant = usableGrant(auth, key, purpose);
        if (!grant.candidate || grant.ready) return invalid();
        grant.pendingTotp = secret;
      });
      res.json({ secret });
    }));
    app.post(base + '/totp/verify', route((req, res) => {
      const key = getKey(req, 'totp-verify', res);
      if (!key) return;
      authChange((auth, state) => {
        const grant = usableGrant(auth, key, purpose);
        const secret = grant.pendingTotp;
        const step = secret ? verifyTotp(secret, req.body?.code, -1, Date.now()) : null;
        if (!secret || step === null) throw new OwnerError(400, 'Kode autentikator belum cocok.');
        finishPreparation(auth, state, key, purpose, { passkeys: [], totp: { secret, lastStep: step } });
      });
      res.json({ status: 'complete' });
    }));
    app.post(base + '/passkey/options', route(async (req, res) => {
      const key = getKey(req, 'passkey-options', res);
      if (!key) return;
      const auth = accountState().auth;
      const grant = usableGrant(auth, key, purpose);
      if (!grant.candidate || grant.ready) return invalid();
      const options = await generateRegistrationOptions({
        rpName: auth!.installation!.name, rpID: configuredOrigin()!.hostname, userName: grant.email,
        userID: Buffer.from(grant.candidate.userId), authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
      });
      authChange((latest) => {
        const pending = usableGrant(latest, key, purpose);
        if (pending.ready) return invalid();
        pending.challenge = options.challenge;
      });
      res.json(options);
    }));
    app.post(base + '/passkey/verify', route(async (req, res) => {
      const key = getKey(req, 'passkey-verify', res);
      if (!key) return;
      const challenge = authChange((auth) => {
        const grant = usableGrant(auth, key, purpose);
        if (!grant.challenge || grant.ready || !req.body?.credential) return invalid();
        const expected = grant.challenge;
        delete grant.challenge;
        return expected;
      });
      const origin = configuredOrigin()!;
      const result = await verifyRegistrationResponse({
        response: req.body.credential, expectedChallenge: challenge, expectedOrigin: origin.origin,
        expectedRPID: origin.hostname, requireUserVerification: true,
      }).catch(() => null);
      if (!result?.verified) throw new OwnerError(400, 'Passkey belum terverifikasi. Coba daftarkan kembali.');
      const credential = result.registrationInfo.credential;
      authChange((auth, state) => finishPreparation(auth, state, key, purpose, {
        passkeys: [{ ...credential, publicKey: Buffer.from(credential.publicKey).toString('base64url') }],
      }));
      res.json({ status: 'complete' });
    }));
  }
}
