import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Secret, TOTP } from 'otpauth';
import { authChange, configuredOrigin } from './auth.js';
import { revokeSessions } from './authState.js';
import { hashPassword } from './store.js';

export const FIXTURE_PASSWORD = 'Fixture-password-2026';

export function addTestAccount(role: 'admin' | 'user', verified = true) {
  const id = `usr-${crypto.randomUUID()}`;
  const email = `${id}@fazch.test`;
  const secret = new Secret({ size: 20 });
  authChange((auth, state) => {
    state.users.push({ id, email, role, passwordHash: hashPassword(FIXTURE_PASSWORD), fullName: 'Akun Uji',
      phone: '081234567890', addresses: [], wishlistProductIds: [], cartItems: [],
      emailVerifiedAt: verified ? Date.now() : undefined, createdAt: new Date().toISOString() });
    if (role === 'admin') {
      const previous = auth.installation?.owner;
      if (previous) {
        revokeSessions(auth, previous.userId);
        const prior = state.users.find((user) => user.id === previous.userId);
        if (prior) prior.role = 'user';
        delete auth.factors[previous.userId];
      }
      auth.installation = {
        id: 'test-installation', name: 'Toko Uji', origin: configuredOrigin()!.origin, setupEmail: email,
        owner: { userId: id, email },
      };
      auth.factors[id] = { passkeys: [], totp: { secret: secret.base32, lastStep: -1 } };
    }
  });
  return { id, email, totp: new TOTP({ secret }) };
}

export function authRequest(base: string, endpoint: string, body: unknown, cookie?: string): Promise<Response> {
  return fetch(`${base}${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body), redirect: 'manual',
  });
}

export function readCookie(response: Response): string {
  const cookie = response.headers.getSetCookie()[0]?.split(';')[0];
  assert.ok(cookie, `No session cookie in HTTP ${response.status}`);
  return cookie;
}

export async function createAdminTestSession(base: string): Promise<string> {
  const admin = addTestAccount('admin');
  const login = await authRequest(base, '/api/auth/login', { email: admin.email, password: FIXTURE_PASSWORD });
  assert.equal(login.status, 200);
  const factor = await authRequest(base, '/api/auth/factor/totp/verify', { code: admin.totp.generate() }, readCookie(login));
  assert.equal(factor.status, 200);
  return readCookie(factor);
}
