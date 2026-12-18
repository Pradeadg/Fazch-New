import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { promisify } from 'node:util';
import pg from 'pg';
import { Secret, TOTP } from 'otpauth';
import { canonicalHttpsOrigin, configureHostedAuth, type HostedAuthConfig } from './hostedAuth.js';
import { resendSender, type AuthMail } from './hostedMail.js';

const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const fixturePassword = 'Keamanan-fixture-46!';
const SQL = (file: string) => readFileSync(file, 'utf8');

test('hosted configuration requires one canonical HTTPS origin, exact RP ID and a restricted same-project database role', async () => {
  assert.equal(canonicalHttpsOrigin('https://shop.example.test', 'shop.example.test')?.host, 'shop.example.test');
  for (const input of ['http://shop.example.test', 'https://shop.example.test/', 'https://shop.example.test:8443',
    'https://shop.example.test?x=1', 'https://user@shop.example.test', 'https://127.0.0.1', 'https://a.localhost']) {
    assert.equal(canonicalHttpsOrigin(input, new URL(input).hostname), null);
  }
  assert.equal(canonicalHttpsOrigin('https://shop.example.test', 'example.test'), null);
  const env = {
    FAZCH_HOSTED_AUTH: '1', FAZCH_AUTH_ORIGIN: 'https://shop.example.test', FAZCH_AUTH_RP_ID: 'shop.example.test',
    FAZCH_AUTH_INSTALLATION_ID: randomUUID(), FAZCH_AUTH_OPERATOR_DIGEST: digest(token()),
    FAZCH_AUTH_MAIL_WORKER_DIGEST: digest(token()), FAZCH_AUTH_OUTBOX_KEY: token(),
    FAZCH_AUTH_MAIL_PROVIDER: 'resend', FAZCH_AUTH_MAIL_FROM: 'sender@example.test', FAZCH_AUTH_RESEND_KEY: 're_fixtureOnly',
    SUPABASE_URL: 'https://exampletest.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'fixture-unused',
    FAZCH_AUTH_DATABASE_URL: 'postgresql://fazch_auth_runtime:fixture-unused@db.exampletest.supabase.co:5432/postgres',
  };
  const config = configureHostedAuth(env);
  assert.ok(config);
  assert.equal(configureHostedAuth({ ...env, VERCEL_ENV: 'production' }), null);
  assert.equal(config.pool.options.ssl && typeof config.pool.options.ssl === 'object' && config.pool.options.ssl.rejectUnauthorized, true);
  await config.pool.end();
  for (const name of Object.keys(env) as Array<keyof typeof env>) {
    assert.equal(configureHostedAuth({ ...env, [name]: '' }), null, name);
  }
  for (const database of ['postgresql://postgres:fixture-unused@db.exampletest.supabase.co:5432/postgres',
    'postgresql://fazch_auth_runtime:fixture-unused@db.diff.supabase.co:5432/postgres',
    env.FAZCH_AUTH_DATABASE_URL + '?sslmode=disable']) {
    assert.equal(configureHostedAuth({ ...env, FAZCH_AUTH_DATABASE_URL: database }), null);
  }
});

test('Resend transport posts plain text with a stable idempotency key and classifies failures', async () => {
  const mail = { email: 'buyer@example.test', subject: 'Subject', message: 'Body', url: 'https://shop.example.test/verify#fixture' };
  const outcomes = [200, 429, 500, 400];
  const transport: typeof fetch = async (url, init) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(init?.redirect, 'error');
    assert.equal(new Headers(init?.headers).get('Idempotency-Key'), 'stable-id');
    assert.deepEqual(JSON.parse(String(init?.body)), {
      from: 'sender@example.test', to: [mail.email], subject: mail.subject, text: `${mail.message}\n\n${mail.url}`,
    });
    return new Response(null, { status: outcomes.shift() });
  };
  const sender = resendSender('sender@example.test', 're_fixtureOnly', transport);
  for (const result of ['sent', 'retry', 'retry', 'rejected']) assert.equal(await sender('stable-id', mail), result);
  assert.equal(await resendSender('sender@example.test', 're_fixtureOnly', async () => { throw new Error(); })('stable-id', mail), 'retry');
});

async function port(): Promise<number> {
  const server = http.createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const value = (server.address() as AddressInfo).port;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return value;
}

async function pgFixture(t: TestContext, bin: string, label: string) {
  const root = mkdtempSync(path.join(tmpdir(), 'fazch-hosted-pg-'));
  const dbPath = path.join(root, 'db');
  const pgPort = await port();
  const run = (name: string, args: string[]) => execFileSync(path.join(bin, name + (process.platform === 'win32' ? '.exe' : '')), args, {
    stdio: args.includes('start') ? 'ignore' : 'pipe', timeout: 30_000, windowsHide: true,
  });
  const pools: pg.Pool[] = [];
  let started = false;
  t.after(async () => {
    await Promise.all(pools.map((entry) => entry.end()));
    if (started) run('pg_ctl', ['-D', dbPath, '-m', 'fast', '-w', 'stop']);
    rmSync(root, { recursive: true, force: true });
  });
  run('initdb', ['-D', dbPath, '-A', 'trust', '-U', 'postgres', '--no-locale', '-E', 'UTF8']);
  run('pg_ctl', ['-D', dbPath, '-l', path.join(root, 'pg.log'), '-o', `-h 127.0.0.1 -p ${pgPort}`, '-w', 'start']);
  started = true;
  const pool = (user: string) => {
    const result = new pg.Pool({ host: '127.0.0.1', port: pgPort, user, database: 'postgres' });
    pools.push(result);
    return result;
  };
  const sql = pool('postgres');
  await sql.query(`create role anon login; create role authenticated login; create role service_role login;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text, name text);
    create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1, '/') $$;
    grant usage on schema auth to authenticated;
    grant select, insert, update, delete on all tables in schema public to authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  await sql.query(SQL('supabase/migrations/20261201_init.sql'));
  await sql.query(SQL('supabase/migrations/20261202_avatars_storage.sql'));
  await sql.query(SQL('supabase/migrations/20261204_public_reviews.sql'));
  await sql.query(SQL('supabase/cutover/20261216_server_reviews.sql'));
  await sql.query(SQL('supabase/migrations/20261217_hosted_auth.sql'));
  await sql.query(SQL('supabase/migrations/20261218_hosted_auth_readiness.sql'));
  await sql.query(SQL('supabase/migrations/20261219_hosted_store_access.sql'));
  await sql.query('alter role fazch_auth_runtime login');
  const origin = new URL(`https://${label}.example.test`);
  const installationId = randomUUID();
  const email = `owner@${label}.example.test`;
  const name = `Toko ${label}`;
  await sql.query('insert into fazch_auth.installation(id, origin, store_name, setup_email) values ($1, $2, $3, $4)', [installationId, origin.origin, name, email]);
  await sql.query('insert into fazch_auth.state(installation_id) values ($1)', [installationId]);
  const operator = token();
  const recovery = token();
  const mailWorker = token();
  const outbox: Array<AuthMail & { id: string }> = [];
  let delivery: 'sent' | 'retry' | 'rejected' = 'sent';
  const config: Omit<HostedAuthConfig, 'pool'> = {
    origin, installationId, operatorDigest: digest(operator), recoveryDigest: digest(recovery),
    mailWorkerDigest: digest(mailWorker), mailKey: randomBytes(32), send: async (id, entry) => {
      outbox.push({ id, ...entry });
      return delivery;
    },
  };
  return { root, sql, pool, config, email, name, operator, recovery, mailWorker, outbox, pgPort,
    setDelivery: (value: typeof delivery) => { delivery = value; } };
}

async function instance(t: TestContext, fixture: Awaited<ReturnType<typeof pgFixture>>, config: HostedAuthConfig | null) {
  const { createApp } = await import('../../server.js');
  const file = path.join(fixture.root, 'index.html');
  writeFileSync(file, '<html><title>Fixture dashboard</title></html>');
  const app = await createApp({ attachFrontend: false, hostedAuth: config, hostedIndex: file });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const serverPort = (server.address() as AddressInfo).port;
  return (route: string, body?: unknown, headers: Record<string, string> = {}, method = body === undefined ? 'GET' : 'POST') => new Promise<{
    status: number; headers: http.IncomingHttpHeaders; body: string; json: () => any;
  }>((resolve, reject) => {
    const request = http.request({ hostname: '127.0.0.1', port: serverPort, path: route, method, headers: {
      host: fixture.config.origin.host, 'x-forwarded-proto': 'https', origin: fixture.config.origin.origin,
      'content-type': 'application/json', ...headers,
    } }, (response) => {
      const chunks: string[] = [];
      response.setEncoding('utf8');
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode!, headers: response.headers,
        body: chunks.join(''), json: () => JSON.parse(chunks.join('')) }));
      response.on('error', reject);
    });
    request.on('error', reject);
    request.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

const postgres = process.env.FAZCH_TEST_PG_BIN;

async function isolatedStorefront(fixture: Awaited<ReturnType<typeof pgFixture>>, productId: string) {
  const { createFreshSeedState } = await import('./store.js');
  const state = createFreshSeedState();
  state.products = state.products.filter(({ isActive }) => isActive).slice(0, 1);
  state.products[0].id = productId;
  writeFileSync(path.join(fixture.root, 'fazch-store.json'), JSON.stringify(state));
  const { stdout } = await promisify(execFile)(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `
    import http from 'node:http';
    import pg from 'pg';
    import { createApp } from './server.ts';
    const [installationId, url, pgPort] = process.argv.slice(1);
    const origin = new URL(url);
    const pool = new pg.Pool({ host: '127.0.0.1', port: Number(pgPort), user: 'fazch_auth_runtime', database: 'postgres' });
    const app = await createApp({ attachFrontend: false, hostedAuth: { origin, installationId, pool } });
    const server = app.listen(0, '127.0.0.1');
    try {
      await new Promise(resolve => server.once('listening', resolve));
      const bootstrap = await new Promise((resolve, reject) => {
        const request = http.get({ host: '127.0.0.1', port: server.address().port, path: '/api/bootstrap',
          headers: { host: origin.host, 'x-forwarded-proto': 'https' } }, response => {
          if (response.statusCode !== 200) reject(new Error('Bootstrap status ' + response.statusCode));
          let body = '';
          response.setEncoding('utf8');
          response.on('data', chunk => { body += chunk; });
          response.on('end', () => resolve(JSON.parse(body)));
          response.on('error', reject);
        });
        request.on('error', reject);
      });
      process.stdout.write(JSON.stringify(bootstrap));
    } finally {
      await new Promise(resolve => server.close(resolve));
      await pool.end();
    }
  `, fixture.config.installationId, fixture.config.origin.origin, String(fixture.pgPort)], {
    timeout: 20_000, windowsHide: true, env: { ...process.env, FAZCH_DATA_DIR: fixture.root },
  });
  return JSON.parse(stdout);
}

test('hosted auth uses Postgres transactions across instances and isolates installations', { skip: !postgres && 'Set FAZCH_TEST_PG_BIN to local PostgreSQL 17+ binaries' }, async (t) => {
  for (const name of Object.keys(process.env)) {
    if (/^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|GEMINI_|VERCEL|FAZCH_(?!TEST_PG_BIN))/.test(name)) delete process.env[name];
  }
  process.env.FAZCH_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'fazch-hosted-store-'));
  delete process.env.ADMIN_PASSWORD;
  t.after(() => rmSync(process.env.FAZCH_DATA_DIR!, { recursive: true, force: true }));
  process.env.FAZCH_SYNTHETIC_SEED = '1';
  const a = await pgFixture(t, postgres!, 'alpha');
  const b = await pgFixture(t, postgres!, 'beta');
  const first = await instance(t, a, { ...a.config, pool: a.pool('fazch_auth_runtime') });
  const second = await instance(t, a, { ...a.config, pool: a.pool('fazch_auth_runtime') });
  const other = await instance(t, b, { ...b.config, pool: b.pool('fazch_auth_runtime') });
  const disabled = await instance(t, a, null);
  const wrongBinding = await instance(t, a, { ...a.config, installationId: b.config.installationId, pool: a.pool('fazch_auth_runtime') });
  const noCommerce = await instance(t, a, { ...a.config, requireCommerce: true, pool: a.pool('fazch_auth_runtime') });
  const bearer = (value: string) => ({ authorization: `Bearer ${value}` });
  const userId = randomUUID();
  const buyerId = randomUUID();
  const rootId = randomUUID();
  const { hashPassword } = await import('./store.js');
  const existing = { id: userId, fullName: 'Existing owner', email: a.email, phone: '081234567899',
    passwordHash: hashPassword(fixturePassword), role: 'user', createdAt: '2026-01-01',
    addresses: [], wishlistProductIds: [], cartItems: [] };
  await a.sql.query("update fazch_auth.state set document = jsonb_set(document, '{users}', $1)", [JSON.stringify([existing])]);
  await a.sql.query('insert into auth.users values ($1), ($2), ($3)', [userId, buyerId, rootId]);
  await a.sql.query(`insert into public.profiles (id, auth_user_id, full_name, email, role)
    values ($1, $1::text::uuid, 'Legacy owner', $2, 'admin'), ($3, $3::text::uuid, 'Existing buyer', 'buyer@example.test', 'user'),
    ('admin-root', $4, 'Legacy root', 'root@example.test', 'admin')`, [userId, a.email, buyerId, rootId]);
  await a.sql.query("insert into public.site_settings(key, value) values ('admin_credential', '{}')");
  await a.sql.query(`insert into public.orders (id, order_no, user_id, customer_name, customer_phone, shipping_address,
    courier, service, subtotal, total, status, payment_status, payment_method, midtrans_order_id, expires_at)
    values ('existing', 'EXISTING', $1, 'Legacy owner', '081234567899', '{}', 'jne', 'reg', 100, 100, 'paid', 'paid', 'qris', 'fixture-owner', now()),
    ('buyer', 'BUYER', $2, 'Existing buyer', '081234567898', '{}', 'jne', 'reg', 100, 100, 'paid', 'paid', 'qris', 'fixture-buyer', now())`, [userId, buyerId]);
  await a.sql.query("insert into public.order_items (id, order_id, name_snapshot, price_snapshot, qty) values ('existing-item', 'existing', 'Fixture', 100, 1)");
  const setup = { name: a.name, email: a.email, legacy: {
    ids: [userId, 'admin-root'], bootstrap: true, approval: 'MAP-46-A', profileId: userId,
  } };
  const cutover = SQL('supabase/cutover/hosted_auth_close_legacy.sql');
  const rejectCutover = async () => {
    const client = await a.sql.connect();
    try {
      await assert.rejects(client.query(cutover), /Cutover requires a verified owner/);
    } finally {
      await client.query('rollback');
      client.release();
    }
  };
  const direct = a.pool('authenticated');
  await direct.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
  const legacyAllowed = async () => (await direct.query('select public.is_admin() as allowed')).rows[0].allowed;
  assert.equal(await legacyAllowed(), true);
  assert.equal((await first('/api/operator/setup', setup, bearer(a.operator))).status, 503);
  await rejectCutover();
  assert.equal(await legacyAllowed(), true);
  assert.equal((await a.sql.query("select value from public.site_settings where key = 'admin_credential'")).rowCount, 1);
  await a.sql.query('update fazch_auth.installation set setup_preparation_open = true');
  await b.sql.query('update fazch_auth.installation set setup_preparation_open = true');
  assert.equal((await disabled('/api/auth/login', {})).status, 503);
  assert.equal((await wrongBinding('/api/auth/login', {})).status, 503);
  const available = await disabled('/api/bootstrap');
  assert.equal(available.status, 200);
  const variant = available.json().products.flatMap((product: { variants: { id: string; stock: number }[] }) => product.variants)
    .find(({ stock }: { stock: number }) => stock > 0).id;
  const checkout = {
    items: [{ variantId: variant, qty: 1 }], checkout: {
      name: 'Pesanan Uji', phone: '081234567899', areaCode: 'jks-kebayoran-baru',
      areaLabel: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)', city: 'Jakarta Selatan',
      district: 'Kebayoran Baru', postalCode: '12160', streetAddress: 'Jl. Uji No. 1, RT 01/RW 02',
      shippingRateId: 'jne-reg', paymentMethod: 'qris',
    },
  };
  const guest = await disabled('/api/orders', checkout);
  assert.equal(guest.status, 201);
  assert.equal(guest.json().order.userId, null);
  const alphaBootstrap = await first('/api/bootstrap');
  assert.equal(alphaBootstrap.json().settings.storeName, a.name);
  assert.equal((await other('/api/bootstrap')).json().settings.storeName, b.name);
  for (const value of [a.email, a.config.installationId, a.config.origin.origin]) assert.equal(alphaBootstrap.body.includes(value), false);
  assert.equal((await first('/api/auth/login', {}, { host: 'other.example.test' })).status, 403);
  assert.equal((await first('/api/auth/login', {}, { host: 'other.example.test', 'x-forwarded-host': a.config.origin.host })).status, 403);
  assert.equal((await first('/api/auth/login', {}, { origin: b.config.origin.origin })).status, 403);
  assert.equal((await first('/api/auth/login', {}, { 'x-forwarded-proto': 'http' })).status, 403);
  assert.equal((await first('/api/auth/owner/setup/prepare', { email: a.email, password: fixturePassword })).status, 400);
  assert.equal((await first('/api/operator/setup', setup)).status, 403);
  assert.equal((await first('/api/operator/setup', { ...setup, email: b.email }, bearer(a.operator))).status, 400);
  assert.equal((await first('/api/admin/overview')).status, 503);

  const drain = async (target = first, fixture = a) => target('/api/operator/mail/drain', {}, bearer(fixture.mailWorker));
  const latestLink = () => new URL(a.outbox.at(-1)!.url!).hash.slice(1);
  const code = (secret: string, offset = 0) => new TOTP({ secret: Secret.fromBase32(secret) }).generate({ timestamp: Date.now() + offset * 30_000 });
  const prep = async (purpose: string, email: string, link: string) => {
    const base = `/api/auth/owner/${purpose}`;
    const result = await first(base + '/prepare', { email, token: link, password: fixturePassword });
    assert.equal(result.status, 200);
    const preparation = result.json().preparation;
    const passkey = await second(base + '/passkey/options', { token: preparation });
    assert.equal(passkey.json().rp.id, a.config.origin.hostname);
    const options = await second(base + '/totp/options', { token: preparation });
    assert.equal(options.status, 200);
    return { base, preparation, secret: options.json().secret as string };
  };
  const pass = async (req: typeof first, email: string, secret: string, offset = 0) => {
    const password = await req('/api/auth/login', { email, password: fixturePassword, remember: true });
    assert.equal(password.json().status, 'factor');
    const cookie = password.headers['set-cookie']![0];
    assert.match(cookie, /^__Host-fazch_session=.+; Path=\/; HttpOnly; Secure; SameSite=Lax$/i);
    const completed = await req('/api/auth/factor/totp/verify', { code: code(secret, offset) }, { cookie: cookie.split(';')[0] });
    assert.equal(completed.status, 200);
    return { cookie: completed.headers['set-cookie']![0].split(';')[0] };
  };

  assert.equal((await first('/api/auth/login', { email: a.email, password: fixturePassword })).status, 503);
  await a.sql.query(`alter table fazch_auth.outbox add constraint fixture_rollback check (false)`);
  assert.equal((await first('/api/operator/setup', setup, bearer(a.operator))).status, 503);
  assert.equal((await a.sql.query("select document->'auth'->'installation' as installation from fazch_auth.state")).rows[0].installation, null);
  await a.sql.query('alter table fazch_auth.outbox drop constraint fixture_rollback');
  const queued = await first('/api/operator/setup', setup, bearer(a.operator));
  assert.equal(queued.status, 202);
  assert.deepEqual(queued.json(), { status: 'queued' });
  await rejectCutover();
  assert.equal(await legacyAllowed(), true);
  a.setDelivery('retry');
  assert.equal((await drain()).json().status, 'retry');
  assert.equal((await drain(second)).json().status, 'empty');
  assert.equal((await a.sql.query('select payload from fazch_auth.outbox')).rows[0].payload.includes(latestLink()), false);
  await a.sql.query('update fazch_auth.outbox set available_at = now()');
  a.setDelivery('sent');
  const deliveries = await Promise.all([drain(), drain(second)]);
  assert.deepEqual(deliveries.map((item) => item.json().status).sort(), ['empty', 'sent']);
  assert.equal(a.outbox[0].id, a.outbox[1].id);
  const setupToken = latestLink();
  assert.equal((await other('/api/auth/owner/setup/inspect', { token: setupToken })).status, 400);
  const prepared = await prep('setup', a.email, setupToken);
  await rejectCutover();
  assert.equal(await legacyAllowed(), true);
  const response = { token: prepared.preparation, code: code(prepared.secret, -1) };
  const completed = await Promise.all([first, second].map((req) => req(prepared.base + '/totp/verify', response)));
  assert.deepEqual(completed.map(({ status }) => status).sort(), [200, 400]);
  assert.equal((await second('/api/operator/setup', setup, bearer(a.operator))).status, 409);
  assert.equal(await legacyAllowed(), true);
  assert.equal((await a.sql.query("select document #> '{auth,installation,owner}' as owner from fazch_auth.state")).rows[0].owner, null);
  assert.equal((await first('/api/auth/login', { email: a.email, password: fixturePassword })).status, 503);
  const { rows: [{ factors }] } = await a.sql.query(`select document #> '{auth,installation,preparedOwner,factors}' as factors
    from fazch_auth.state`);
  await a.sql.query("update fazch_auth.state set document = document #- '{auth,installation,preparedOwner,factors}'");
  await rejectCutover();
  assert.equal(await legacyAllowed(), true);
  await a.sql.query("update fazch_auth.state set document = jsonb_set(document, '{auth,installation,preparedOwner,factors}', $1)",
    [JSON.stringify(factors)]);
  await a.sql.query("update public.profiles set role = 'admin' where id = $1", [buyerId]);
  await rejectCutover();
  assert.equal(await legacyAllowed(), true);
  await a.sql.query("update public.profiles set role = 'user' where id = $1", [buyerId]);
  await a.sql.query(cutover);
  assert.equal(await legacyAllowed(), false);
  assert.equal((await a.sql.query("select value from public.site_settings where key = 'admin_credential'")).rowCount, 0);
  assert.deepEqual((await a.sql.query('select id, user_id from public.orders order by id')).rows,
    [{ id: 'buyer', user_id: buyerId }, { id: 'existing', user_id: userId }]);
  assert.equal((await a.sql.query("select order_id from public.order_items where id = 'existing-item'")).rows[0].order_id, 'existing');
  assert.deepEqual((await a.sql.query('select id, auth_user_id, role from public.profiles where id = $1', [buyerId])).rows,
    [{ id: buyerId, auth_user_id: buyerId, role: 'user' }]);
  const { rows: [mapped] } = await a.sql.query("select document #> '{auth,audit,1}' as audit, document->'users'->0 as account from fazch_auth.state");
  assert.equal(mapped.account.id, userId);
  assert.equal(mapped.account.fullName, existing.fullName);
  assert.equal(mapped.audit.action, 'legacy_owner_mapped');
  assert.equal(mapped.audit.legacyProfileId, userId);
  assert.deepEqual(mapped.audit.approvals, ['MAP-46-A']);
  await assert.rejects(direct.query('select public.fazch_hosted_store_access()'), { code: '42501' });
  assert.equal((await a.pool('service_role').query('select public.fazch_hosted_store_access() as allowed')).rows[0].allowed, true);
  await assert.rejects(direct.query('select * from fazch_auth.state'), { code: '42501' });
  await assert.rejects(direct.query('select password_hash from public.profiles'), { code: '42501' });
  await assert.rejects(direct.query("update public.profiles set role = 'admin'"), { code: '42501' });
  const runtime = a.pool('fazch_auth_runtime');
  await assert.rejects(runtime.query('update fazch_auth.installation set legacy_closed_at = null'), { code: '42501' });
  await assert.rejects(runtime.query('delete from fazch_auth.state'), { code: '42501' });
  const ownerCookie = await pass(second, a.email, prepared.secret);
  assert.equal((await first('/api/admin/overview', undefined, ownerCookie)).status, 200);
  assert.equal((await noCommerce('/api/admin/overview', undefined, ownerCookie)).status, 503);
  assert.equal((await other('/api/admin/overview', undefined, ownerCookie)).status, 503);
  const anotherNoCommerce = await instance(t, a, { ...a.config, requireCommerce: true, pool: a.pool('fazch_auth_runtime') });
  const beforeWrites = (await first('/api/bootstrap')).body;
  const blocked = await Promise.all([
    noCommerce('/api/orders', checkout), anotherNoCommerce('/api/orders', checkout, ownerCookie),
    noCommerce('/api/admin/orders/existing', { status: 'shipped' }, ownerCookie, 'PATCH'),
    anotherNoCommerce('/api/payments/notify', {}), noCommerce('/api/admin/upload', {}, ownerCookie),
    noCommerce('/api/products/fixture/reviews', {}), noCommerce('/api/auth/avatar', {}, ownerCookie),
  ]);
  assert.ok(blocked.every((response) => response.status === 503 && response.json().code === 'COMMERCE_WRITE_UNAVAILABLE'));
  assert.equal((await first('/api/bootstrap')).body, beforeWrites);
  assert.equal((await a.sql.query('select count(*)::int as count from public.orders')).rows[0].count, 2);
  const dashboard = await first('/admin?tab=orders', undefined, ownerCookie);
  assert.equal(dashboard.status, 200);
  assert.match(dashboard.body, /Fixture dashboard/);
  assert.equal((await second('/admin/kembali', undefined, ownerCookie)).headers.location, '/admin?tab=orders');

  const customerEmail = 'customer@alpha.example.test';
  assert.equal((await first('/api/auth/register', { email: customerEmail, password: fixturePassword, fullName: 'Fixture Customer', phone: '081234567890', role: 'admin' })).status, 201);
  await drain();
  const verification = latestLink();
  const redemptions = await Promise.all([first, second].map((req) => req('/api/auth/verify/redeem', { token: verification })));
  assert.deepEqual(redemptions.map(({ status }) => status).sort(), [200, 400]);
  const customer = await second('/api/auth/login', { email: customerEmail, password: fixturePassword });
  assert.equal(customer.json().status, 'customer');
  assert.equal((await first('/api/admin/overview', undefined, { cookie: customer.headers['set-cookie']![0].split(';')[0] })).status, 403);
  const candidate = 'candidate@alpha.example.test';
  assert.equal((await first('/api/admin/owner-transfer', { email: candidate }, ownerCookie)).status, 202);
  await drain();
  const preparedTransfer = await prep('transfer', candidate, latestLink());
  assert.equal((await second(preparedTransfer.base + '/totp/verify', { token: preparedTransfer.preparation, code: code(preparedTransfer.secret, -1) })).status, 200);
  const transitions = await Promise.all([first, second].map((req) => req('/api/admin/owner-transfer/complete', { email: candidate }, ownerCookie)));
  assert.deepEqual(transitions.map(({ status }) => status).sort(), [200, 403]);
  assert.equal((await first('/api/admin/overview', undefined, ownerCookie)).status, 403);
  await a.sql.query("update fazch_auth.state set document = jsonb_set(document, '{users,0,role}', '\"admin\"')");
  const formerOwner = await first('/api/auth/login', { email: a.email, password: fixturePassword });
  assert.equal(formerOwner.json().status, 'customer');
  assert.equal(formerOwner.json().profile.role, 'user');
  assert.equal((await second('/api/admin/overview', undefined, { cookie: formerOwner.headers['set-cookie']![0].split(';')[0] })).status, 403);
  const newOwner = await pass(first, candidate, preparedTransfer.secret);
  assert.equal((await second('/api/admin/overview', undefined, newOwner)).status, 200);
  assert.equal((await first('/api/operator/recovery', { evidence: 'CASE-1', approvals: ['CUST-1', 'CUST-2'] }, bearer(a.operator))).status, 403);
  assert.equal((await first('/api/operator/recovery', { evidence: 'CASE-1', approvals: ['CUST-1', 'CUST-2'] }, bearer(a.recovery))).status, 202);
  assert.equal((await second('/api/admin/overview', undefined, newOwner)).status, 403);
  await drain();
  const preparedRecovery = await prep('recovery', candidate, latestLink());
  assert.equal((await first(preparedRecovery.base + '/totp/verify', { token: preparedRecovery.preparation, code: code(preparedRecovery.secret, -1) })).status, 200);
  const recovered = await pass(second, candidate, preparedRecovery.secret);
  assert.equal((await first('/api/admin/overview', undefined, recovered)).status, 200);

  const linksBefore = (await a.sql.query("select document #> '{auth,links}' as links from fazch_auth.state")).rows[0].links;
  await a.sql.query(`alter table fazch_auth.outbox add constraint fixture_reset_rollback check (false)`);
  const resetFailure = await first('/api/auth/reset/request', { email: candidate });
  const unavailableUnknown = await second('/api/auth/reset/request', { email: 'unknown@example.test' });
  assert.equal(resetFailure.status, 202);
  assert.equal(unavailableUnknown.status, 202);
  assert.equal(resetFailure.body, unavailableUnknown.body);
  assert.deepEqual((await a.sql.query("select document #> '{auth,links}' as links from fazch_auth.state")).rows[0].links, linksBefore);
  assert.equal((await a.sql.query('select * from fazch_auth.outbox')).rowCount, 0);
  await a.sql.query('alter table fazch_auth.outbox drop constraint fixture_reset_rollback');
  const reset = await first('/api/auth/reset/request', { email: candidate });
  const unknown = await second('/api/auth/reset/request', { email: 'unknown@example.test' });
  assert.deepEqual(reset.json(), unknown.json());
  await drain();
  const resetToken = latestLink();
  const resets = await Promise.all([first, second].map((req) => req('/api/auth/reset/redeem', { token: resetToken, password: 'Replaced-fixture-only!' })));
  assert.deepEqual(resets.map(({ status }) => status).sort(), [200, 400]);
  assert.equal((await second('/api/admin/overview', undefined, recovered)).status, 403);
  await assert.rejects(a.sql.query("update fazch_auth.state set document = document #- '{auth,installation,owner}'"), /cannot be cleared/);
  assert.equal((await a.sql.query("select jsonb_array_length(document #> '{auth,audit}') as count from fazch_auth.state")).rows[0].count, 5);
  assert.equal((await b.sql.query("select jsonb_array_length(document->'users') as count from fazch_auth.state")).rows[0].count, 0);
  const betaSetup = { name: b.name, email: b.email, legacy: { ids: [], approval: 'MAP-46-B', bootstrap: false } };
  assert.equal((await other('/api/operator/setup', betaSetup, bearer(b.operator))).status, 202);
  b.setDelivery('rejected');
  assert.equal((await drain(other, b)).json().status, 'failed');
  assert.deepEqual((await b.sql.query('select reason, total from fazch_auth.mail_failure')).rows, [{ reason: 'rejected', total: '1' }]);
  assert.equal((await b.sql.query('select * from fazch_auth.outbox')).rowCount, 0);
  b.setDelivery('sent');
  assert.equal((await other('/api/operator/setup/reissue', {}, bearer(b.operator))).json().status, 'queued');
  assert.equal((await drain(other, b)).json().status, 'sent');
  const betaToken = new URL(b.outbox.at(-1)!.url!).hash.slice(1);
  assert.equal((await first('/api/auth/owner/setup/inspect', { token: betaToken })).status, 400);
  const betaPrep = await other('/api/auth/owner/setup/prepare', { email: b.email, token: betaToken, password: fixturePassword });
  assert.equal(betaPrep.status, 200);
  const betaGrant = { token: betaPrep.json().preparation };
  const betaFactor = await other('/api/auth/owner/setup/totp/options', betaGrant);
  assert.equal(betaFactor.status, 200);
  assert.equal((await other('/api/auth/owner/setup/totp/verify', { ...betaGrant, code: code(betaFactor.json().secret, -1) })).status, 200);
  await b.sql.query(cutover);
  const betaCookie = await pass(other, b.email, betaFactor.json().secret);
  assert.equal((await other('/api/admin/overview', undefined, betaCookie)).status, 200);
  assert.equal((await first('/api/admin/overview', undefined, betaCookie)).status, 403);
  const storefronts = await Promise.all([isolatedStorefront(a, 'catalog-alpha'), isolatedStorefront(b, 'catalog-beta')]);
  assert.deepEqual(storefronts.map(({ settings, products }) => ({
    name: settings.storeName, ids: products.map(({ id }: { id: string }) => id),
  })), [{ name: a.name, ids: ['catalog-alpha'] }, { name: b.name, ids: ['catalog-beta'] }]);
  // Simulate the final gate closure after ingress and workers have drained.
  await b.sql.query('update fazch_auth.installation set legacy_closed_at = null');
  assert.equal((await drain(other, b)).status, 503);
  assert.equal((await other('/api/admin/overview', undefined, betaCookie)).status, 503);
  assert.equal((await b.sql.query('select public.is_admin() as allowed')).rows[0].allowed, false);
  await b.sql.query(`update fazch_auth.state set document = jsonb_set(document, '{auth,sessions}', '{}')`);
  await b.sql.query('update fazch_auth.installation set legacy_closed_at = now() where legacy_retired_at is not null');
  assert.equal((await other('/api/admin/overview', undefined, betaCookie)).status, 403);
  const betaAfterRollback = await pass(other, b.email, betaFactor.json().secret, 1);
  await b.sql.query("create or replace function public.is_admin() returns boolean language sql as $$ select true $$");
  assert.equal((await other('/api/admin/overview', undefined, betaAfterRollback)).status, 503);
});
