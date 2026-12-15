import crypto from 'node:crypto';
import { z } from 'zod';
import { authAvailable, authChange, configuredOrigin, digestToken, newToken, sendRecoveryNotice } from './auth.js';
import { MINUTE, revokeSessions } from './authState.js';
import { db, hashPassword } from './store.js';

export function grantLocalAdminEnrollment(input: {
  email: string;
  approvals: [string, string];
  action: 'map' | 'recover';
}) {
  if (!authAvailable()) throw new Error('An isolated loopback auth fixture is required');
  const email = z.string().trim().toLowerCase().email().endsWith('.test').parse(input.email);
  const approvals = input.approvals.map((approval) => approval.trim());
  if (approvals.some((approval) => !approval) || approvals[0] === approvals[1]) {
    throw new Error('Two distinct local approval references are required');
  }
  const existing = db.getState().users.find((user) => user.email.toLowerCase() === email);
  if (existing?.role === 'user' || (input.action === 'recover' && existing?.role !== 'admin')) {
    throw new Error('Recovery requires an existing mapped admin identity');
  }
  if (input.action === 'map' && existing && db.getState().auth?.audit.some((entry) => entry.userId === existing.id && entry.action === 'legacy_admin_mapped')) {
    throw new Error('Use recovery for an identity that has already been mapped');
  }
  const now = Date.now();
  const token = newToken();
  const password = newToken();
  authChange((auth, state) => {
    const user = existing ?? {
      id: `usr-${crypto.randomUUID()}`, email, fullName: 'Admin Fixture', phone: '',
      role: 'admin' as const, addresses: [], wishlistProductIds: [], cartItems: [], createdAt: new Date().toISOString(),
      passwordHash: '',
    };
    user.passwordHash = hashPassword(password);
    user.emailVerifiedAt = now;
    if (!existing) state.users.push(user);
    revokeSessions(auth, user.id);
    delete auth.factors[user.id];
    for (const [key, grant] of Object.entries(auth.enrollment)) {
      if (grant.userId === user.id) delete auth.enrollment[key];
    }
    for (const [key, link] of Object.entries(auth.links)) {
      if (link.userId === user.id) delete auth.links[key];
    }
    auth.enrollment[digestToken(token)] = { userId: user.id, expiresAt: now + 15 * MINUTE };
    auth.audit.push({ userId: user.id, action: input.action === 'map' ? 'legacy_admin_mapped' : 'admin_recovery_approved', at: now, approvals });
  });
  if (input.action === 'recover') sendRecoveryNotice(email);
  const url = new URL('/masuk', configuredOrigin()!);
  url.hash = `daftar=${token}`;
  return { email, password, enrollmentUrl: url.href, expiresInMinutes: 15 };
}
