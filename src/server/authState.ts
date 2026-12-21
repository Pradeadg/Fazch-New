import type { WebAuthnCredential } from '@simplewebauthn/server';

export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;
export const RECOVERY_WINDOW = 15 * MINUTE;

export const SESSION_LIMITS = {
  customer: { idle: 30 * MINUTE, absolute: 12 * 60 * MINUTE },
  persistent: { idle: 7 * DAY, absolute: 30 * DAY },
  pending: { idle: 5 * MINUTE, absolute: 5 * MINUTE },
  admin: { idle: 15 * MINUTE, absolute: 8 * 60 * MINUTE },
} as const;

export interface DeviceSession {
  userId: string;
  kind: keyof typeof SESSION_LIMITS;
  createdAt: number;
  activeAt: number;
  provedAt: number;
  onboardingLink?: { digest: string; expiresAt: number };
  customerProof?: 'onboarding' | 'email-otp';
  tab?: string;
  recoveryKey?: string;
  webauthn?: { challenge: string; purpose: 'login' | 'enroll' | 'reauth'; expiresAt: number; passwordAt: number };
  pendingTotp?: string;
}

export function expiresAt(session: DeviceSession): number {
  const limits = SESSION_LIMITS[session.kind];
  return Math.min(session.createdAt + limits.absolute, session.activeAt + limits.idle);
}

export interface Passkey {
  id: string;
  publicKey: string;
  counter: number;
  transports?: WebAuthnCredential['transports'];
}

export interface Factors {
  passkeys: Passkey[];
  totp?: { secret: string; lastStep: number };
}

export type MailPurpose = 'verify' | 'reset';

export interface OwnerInstallation {
  id: string;
  origin: string;
  name: string;
  setupEmail: string;
  owner?: { userId: string; email: string; recovering?: boolean };
  legacy?: { ids: string[]; approval: string; bootstrap?: boolean; profileId?: string };
  preparedOwner?: {
    userId: string; email: string; existing: boolean; passwordHash: string; verifiedAt: number; factors: Factors;
  };
}

export interface OwnerGrant {
  installationId: string;
  purpose: 'setup' | 'transfer' | 'recovery';
  email: string;
  expiresAt: number;
  inviteExpiresAt?: number;
  fromOwner?: string;
  candidate?: { userId: string; passwordHash: string; existing: boolean };
  pendingTotp?: string;
  challenge?: string;
  ready?: Factors;
}

export interface AuthState {
  sessions: Record<string, DeviceSession>;
  links: Record<string, { userId: string; purpose: MailPurpose; expiresAt: number }>;
  factors: Record<string, Factors>;
  /** Older JSON may include grants from Batch 1. Only the cutover reads this field. */
  enrollment?: Record<string, { userId: string; expiresAt: number }>;
  installation?: OwnerInstallation;
  ownerGrants?: Record<string, OwnerGrant>;
  audit: {
    userId: string; action: string; at: number; approvals?: string[];
    installationId?: string; previousUserId?: string; legacyIds?: string[];
    legacyBootstrap?: boolean; legacyProfileId?: string;
  }[];
}

export function emptyAuthState(): AuthState {
  return { sessions: {}, links: {}, factors: {}, ownerGrants: {}, audit: [] };
}

export function revokeSessions(state: AuthState, userId: string): void {
  for (const [key, session] of Object.entries(state.sessions)) {
    if (session.userId === userId) delete state.sessions[key];
  }
}
