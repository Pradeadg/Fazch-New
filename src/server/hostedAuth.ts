import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request, RequestHandler, Response } from 'express';
import pg from 'pg';
import { MINUTE, type AuthState } from './authState.js';
import { deliverNextMail, resendSender, sealMail, type AuthMail, type MailSender, type OutboxItem } from './hostedMail.js';
import type { StoredUser } from './store.js';

const RUNTIME_ROLE = 'fazch_auth_runtime';
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const DIGEST = /^[a-f0-9]{64}$/;
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const hostedCookie = '__Host-fazch_session';

interface Binding {
  id: string;
  origin: string;
  store_name: string;
  setup_email: string;
}

interface Document {
  users: StoredUser[];
  auth: AuthState;
  limits?: Record<string, { count: number; until: number }>;
}

export interface HostedAuthConfig {
  origin: URL;
  installationId: string;
  operatorDigest: string;
  recoveryDigest?: string;
  mailWorkerDigest: string;
  mailKey: Buffer;
  send: MailSender;
  pool: pg.Pool;
  requireCommerce?: boolean;
}

interface Transaction {
  binding: Binding;
  document: Document;
  outbox: OutboxItem[];
  active: boolean;
  preparing: boolean;
  resetAcknowledgement?: { document: string; message: string };
}

const context = new AsyncLocalStorage<{ config: HostedAuthConfig | null; transaction?: Transaction }>();

export function isGuardedPreview(env = process.env): boolean {
  return env.VERCEL_ENV === 'preview';
}

export function hostedMode(): boolean {
  return context.getStore() !== undefined;
}

export function hostedOrigin(): URL | null {
  return context.getStore()?.config?.origin ?? null;
}

export function hostedCommerceRequired(): boolean {
  return isGuardedPreview() || context.getStore()?.config?.requireCommerce === true;
}

export function hostedTransaction(): Transaction | undefined {
  const transaction = context.getStore()?.transaction;
  return transaction?.active ? transaction : undefined;
}

export function canonicalHttpsOrigin(raw: string | undefined, rpId: string | undefined): URL | null {
  try {
    const origin = new URL(raw ?? '');
    if (raw !== origin.origin || origin.protocol !== 'https:' || origin.port || rpId !== origin.hostname
      || !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(origin.hostname)
      || origin.hostname.endsWith('.localhost')) return null;
    return origin;
  } catch {
    return null;
  }
}

export function configureHostedAuth(env = process.env): HostedAuthConfig | null {
  // Production remains gated on the transactional commerce adapter.
  if (env.FAZCH_HOSTED_AUTH !== '1' || env.VERCEL_ENV === 'production'
    || (env.VERCEL && env.VERCEL_ENV !== 'preview')) return null;
  const origin = canonicalHttpsOrigin(env.FAZCH_AUTH_ORIGIN, env.FAZCH_AUTH_RP_ID);
  const installationId = env.FAZCH_AUTH_INSTALLATION_ID ?? '';
  const operatorDigest = env.FAZCH_AUTH_OPERATOR_DIGEST ?? '';
  const recoveryDigest = env.FAZCH_AUTH_RECOVERY_DIGEST || undefined;
  const mailWorkerDigest = env.FAZCH_AUTH_MAIL_WORKER_DIGEST ?? '';
  const encodedKey = env.FAZCH_AUTH_OUTBOX_KEY ?? '';
  const apiKey = env.FAZCH_AUTH_RESEND_KEY;
  const from = env.FAZCH_AUTH_MAIL_FROM;
  if (!origin || !UUID.test(installationId) || !DIGEST.test(operatorDigest) || !DIGEST.test(mailWorkerDigest)
    || (recoveryDigest && (!DIGEST.test(recoveryDigest) || recoveryDigest === operatorDigest || recoveryDigest === mailWorkerDigest))
    || operatorDigest === mailWorkerDigest || !TOKEN.test(encodedKey) || env.FAZCH_AUTH_MAIL_PROVIDER !== 'resend'
    || !apiKey || !/^re_[A-Za-z0-9_-]+$/.test(apiKey) || !from || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)
    || !env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return null;
  try {
    const api = new URL(env.SUPABASE_URL ?? '');
    const project = api.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1];
    const db = new URL(env.FAZCH_AUTH_DATABASE_URL ?? '');
    if (!project || api.origin !== env.SUPABASE_URL || api.protocol !== 'https:' || !db.password || db.search || db.hash
      || db.protocol !== 'postgresql:' || db.pathname !== '/postgres') return null;
    const direct = db.hostname === `db.${project}.supabase.co` && db.port === '5432' && db.username === RUNTIME_ROLE;
    const pooled = db.hostname.endsWith('.pooler.supabase.com') && db.port === '6543' && db.username === `${RUNTIME_ROLE}.${project}`;
    if (!direct && !pooled) return null;
    const pool = new pg.Pool({
      connectionString: db.href, ssl: { rejectUnauthorized: true, ca: env.FAZCH_AUTH_DATABASE_CA || undefined },
      max: 2, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 3_000, query_timeout: 6_000, allowExitOnIdle: true,
    });
    pool.on('error', () => console.error('[FAZCH][Auth] Idle database connection failed'));
    return { origin, installationId, operatorDigest, recoveryDigest, mailWorkerDigest,
      mailKey: Buffer.from(encodedKey, 'base64url'), send: resendSender(from, apiKey), pool, requireCommerce: true };
  } catch {
    return null;
  }
}

function bearerMatches(req: Request, digest: string | undefined): boolean {
  const token = req.headers.authorization?.split(' ');
  return Boolean(digest && token?.length === 2 && token[0] === 'Bearer' && TOKEN.test(token[1])
    && timingSafeEqual(Buffer.from(digest, 'hex'), createHash('sha256').update(token[1]).digest()));
}

export function hostedOperatorAuthorized(req: Request, recovery = false): boolean {
  const config = context.getStore()?.config;
  return bearerMatches(req, recovery ? config?.recoveryDigest : config?.operatorDigest);
}

export function enqueueHostedMail(entry: AuthMail, expiresAt: number): void {
  const scope = context.getStore();
  const transaction = hostedTransaction();
  if (!scope?.config || !transaction) throw new Error('Hosted auth transaction unavailable');
  transaction.outbox.push(sealMail(scope.config.mailKey, transaction.binding.id, entry, expiresAt));
}

export function hostedRateLimit(req: Request, action: string, limit: number): boolean {
  const transaction = hostedTransaction();
  if (!transaction) return false;
  const limits = transaction.document.limits ??= {};
  const now = Date.now();
  const forwarded = req.headers['x-vercel-forwarded-for'];
  const ip = typeof forwarded === 'string' && isIP(forwarded) ? forwarded : req.socket.remoteAddress ?? 'unknown';
  const key = createHash('sha256').update(`${action}:${ip}`).digest('hex');
  for (const [entry, value] of Object.entries(limits)) if (value.until <= now) delete limits[entry];
  if (!limits[key] && Object.keys(limits).length >= 5_000) return false;
  const bucket = limits[key] ??= { count: 0, until: now + MINUTE };
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}

const guardedPage = /^\/admin(?:\/|$)/i;
const guardedApi = /^\/api\/(?:auth|admin|operator)(?:\/|$)/i;
const optionalApi = /^\/api\/(?:orders(?:\/|$)|products\/[^/]+\/reviews(?:\/|$))/i;
const setupApi = /^\/api\/(?:operator\/setup(?:\/reissue)?|auth\/owner\/setup\/(?:inspect|prepare|(?:totp|passkey)\/(?:options|verify)))\/?$/i;
const drainApi = /^\/api\/operator\/mail\/drain\/?$/i;

function unavailable(req: Request, res: Response): void {
  res.set({ 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' });
  if (guardedPage.test(req.path)) {
    res.redirect(302, '/masuk');
    return;
  }
  res.status(503).json({ code: 'AUTH_UNAVAILABLE', message: 'Layanan akun sedang tidak tersedia.' });
}

function validTransport(req: Request, config: HostedAuthConfig): boolean {
  return req.headers.host === config.origin.host && req.headers['x-forwarded-proto'] === 'https';
}

const BINDING = `i.id = $1 and i.origin = $2
  and current_user = 'fazch_auth_runtime' and session_user = 'fazch_auth_runtime'`;
const ACTIVE = `i.legacy_closed_at is not null and i.legacy_retired_at is not null
  and exists (select 1 from pg_catalog.pg_proc p
    where p.oid = pg_catalog.to_regprocedure('public.is_admin()')
      and not p.prosecdef and trim(p.prosrc) = 'select false')`;
const PREPARING = `i.setup_preparation_open and i.legacy_closed_at is null and i.legacy_retired_at is null`;

export async function publicHostedStoreName(req: Request): Promise<string | undefined> {
  const config = context.getStore()?.config;
  if (!config || !validTransport(req, config)) return undefined;
  try {
    const { rows: [row] } = await config.pool.query<Pick<Binding, 'store_name'>>(
      `select i.store_name from fazch_auth.installation i where ${BINDING}`,
      [config.installationId, config.origin.origin],
    );
    return row?.store_name;
  } catch {
    return undefined;
  }
}

export function acknowledgeResetOnFailure(message: string): void {
  const transaction = hostedTransaction();
  if (transaction) transaction.resetAcknowledgement = { document: JSON.stringify(transaction.document), message };
}

export function hostedAuthMiddleware(config: HostedAuthConfig | null): RequestHandler {
  return (req, res, next) => {
    const guarded = guardedPage.test(req.path) || guardedApi.test(req.path);
    const withCookie = optionalApi.test(req.path) && req.headers.cookie?.includes(`${hostedCookie}=`);
    const scope: { config: HostedAuthConfig | null; transaction?: Transaction } = { config };
    context.run(scope, () => {
      if (!config || (!guarded && !withCookie)) return next();
      res.set({ 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' });
      if (!validTransport(req, config) || (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin !== config.origin.origin)) {
        res.status(403).json({ code: 'INVALID_ORIGIN', message: 'Permintaan tidak diizinkan.' });
        return;
      }
      const binding = [config.installationId, config.origin.origin];
      if (drainApi.test(req.path) && req.method === 'POST') {
        if (!bearerMatches(req, config.mailWorkerDigest)) return void res.sendStatus(403);
        void config.pool.query(`select 1 from fazch_auth.installation i where ${BINDING} and ((${ACTIVE}) or (${PREPARING}))`, binding)
          .then(async ({ rowCount }) => {
            if (!rowCount) return unavailable(req, res);
            const result = await deliverNextMail(config.pool, config.installationId, config.mailKey, config.send);
            res.json({ status: result });
          }).catch(() => unavailable(req, res));
        return;
      }
      void begin();

      async function begin() {
        let client: pg.PoolClient | undefined;
        try {
          client = await config!.pool.connect();
          await client.query('begin');
          await client.query("set local statement_timeout = '5s'; set local idle_in_transaction_session_timeout = '20s'");
          const { rows: [state] } = await client.query<{ document: Document }>(
            'select document from fazch_auth.state where installation_id = $1 for update', [binding[0]]);
          // Recheck the gate after acquiring the lock, which may have waited through cutover.
          const { rows: [row] } = await client.query<Binding & { active: boolean; preparing: boolean }>(`
            select i.id, i.origin, i.store_name, i.setup_email, (${ACTIVE}) as active, (${PREPARING}) as preparing
            from fazch_auth.installation i where ${BINDING}`, binding);
          const installation = state?.document.auth.installation;
          const permitted = row?.active || (row?.preparing && req.method === 'POST' && setupApi.test(req.path));
          if (!row || !state || !permitted || res.destroyed || (installation && (installation.origin !== row.origin || installation.id !== row.id))) {
            throw new Error('Installation unavailable');
          }
          const transaction: Transaction = { binding: row, document: state.document, outbox: [], active: true, preparing: row.preparing };
          scope.transaction = transaction;
          runWithCommit(req, res, client, transaction);
        } catch {
          if (client) {
            await client.query('rollback').catch(() => undefined);
            client.release(true);
          }
          if (res.destroyed) return;
          if (!guarded) return next();
          return unavailable(req, res);
        }
        next();
      }
    });
  };
}

// Protected routes return buffered responses. No cookie, body or redirect is
// published before the DB has committed the handler's decision.
function runWithCommit(req: Request, res: Response, client: pg.PoolClient, transaction: Transaction) {
  const initial = JSON.stringify(transaction.document);
  const end = res.end;
  const write = res.write;
  const writeHead = res.writeHead;
  const flushHeaders = res.flushHeaders;
  let ending = false;
  const unexpectedStream = () => { throw new Error('Protected response must be buffered'); };
  res.write = unexpectedStream;
  res.writeHead = unexpectedStream;
  res.flushHeaders = unexpectedStream;
  res.once('close', () => {
    if (ending) return;
    ending = true;
    transaction.active = false;
    void client.query('rollback').then(() => client.release(), () => client.release(true));
  });
  res.end = ((...args: unknown[]) => {
    if (ending) return res;
    ending = true;
    transaction.active = false;
    void finish(args);
    return res;
  }) as Response['end'];

  async function finish(args: unknown[]) {
    const reset = transaction.resetAcknowledgement;
    let acknowledgeReset = false;
    try {
      if (reset) await client.query('savepoint reset_delivery');
      try {
        if (res.statusCode >= 500) throw new Error('Handler rolled back');
        await saveDocument(JSON.stringify(transaction.document));
        for (const item of transaction.outbox) {
          await client.query('insert into fazch_auth.outbox (id, installation_id, payload, expires_at) values ($1, $2, $3, $4)',
            [item.id, transaction.binding.id, item.payload, new Date(item.expiresAt)]);
        }
      } catch (error) {
        if (!reset) throw error;
        console.error('[FAZCH][Auth] Reset delivery storage failed');
        await client.query('rollback to savepoint reset_delivery');
        // Preserve the address-independent rate limit. The link and mail are discarded together.
        await saveDocument(reset.document);
        acknowledgeReset = true;
      }
      await client.query('commit');
      client.release();
    } catch {
      await client.query('rollback').catch(() => undefined);
      client.release(true);
      restore();
      for (const header of ['Set-Cookie', 'Content-Length', 'Content-Type', 'Location', 'ETag']) res.removeHeader(header);
      if (!res.destroyed && reset) {
        console.error('[FAZCH][Auth] Reset transaction failed');
        res.status(202).json({ message: reset.message });
      } else if (!res.destroyed) unavailable(req, res);
      return;
    }
    restore();
    if (res.destroyed) return;
    if (acknowledgeReset && reset) {
      for (const header of ['Content-Length', 'ETag']) res.removeHeader(header);
      res.status(202).json({ message: reset.message });
    } else Reflect.apply(end, res, args);
  }

  async function saveDocument(updated: string) {
    if (updated === initial) return;
    const result = await client.query('update fazch_auth.state set document = $2 where installation_id = $1', [transaction.binding.id, updated]);
    if (result.rowCount !== 1) throw new Error('Installation no longer writable');
  }

  function restore() {
    res.end = end;
    res.write = write;
    res.writeHead = writeHead;
    res.flushHeaders = flushHeaders;
  }
}
