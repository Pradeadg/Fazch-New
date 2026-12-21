import { completeCustomerOtp } from './customerOtpFixture.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import test, { after, before, beforeEach, mock } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { DAY, MINUTE } from './authState.js';
import { useTempDataDir } from './testDataDir.js';

const dir = useTempDataDir();
let now = Date.now();
let base: string;
let server: http.Server;
async function startParent(port = 0) {
  const app = await createApp({ attachFrontend: false });
  app.get('/admin', (_req, response) => response.send('dashboard fixture'));
  server = app.listen(port, '127.0.0.1');
  await once(server, 'listening');
}
const { createApp } = await import('../../server.js');
const { authChange, digestToken } = await import('./auth.js');
const { db } = await import('./store.js');
const { addTestAccount, authRequest, FIXTURE_PASSWORD, readCookie } = await import('./authTestFixture.js');

before(async () => {
  mock.method(Date, 'now', () => now);
  await startParent();
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  process.env.FAZCH_AUTH_ORIGIN = base;
});
beforeEach(() => { now += 2 * MINUTE; });
after(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  mock.restoreAll();
});

const post = (endpoint: string, body: unknown, cookie?: string) => authRequest(base, '/api/auth/' + endpoint, body, cookie);
const get = (endpoint: string, cookie?: string) => fetch(base + endpoint, { redirect: 'manual', headers: cookie ? { Cookie: cookie } : {} });
const login = async (email: string, input: object = {}) => completeCustomerOtp(await post('login', { email, password: FIXTURE_PASSWORD, ...input }), dir, email, body => post('customer-otp/verify', body));
const sessionDigest = (cookie: string) => digestToken(cookie.split('=')[1]);
const storedSession = (cookie: string) => db.getState().auth!.sessions[sessionDigest(cookie)];

async function mail(email: string, type: 'verify' | 'reset', previous?: string): Promise<string> {
  const sink = path.join(dir, 'auth-mail.jsonl');
  const subject = type === 'verify' ? 'Verifikasi email FAZCH' : 'Atur ulang kata sandi FAZCH';
  for (let attempt = 0; attempt < 20; attempt++) {
    if (fs.existsSync(sink)) {
      const rows = fs.readFileSync(sink, 'utf8').trim().split('\n').map((line) => JSON.parse(line)).reverse();
      const last = rows.find((row) => row.email === email && row.subject === subject);
      const token = last && new URL(last.url).hash.slice(1);
      if (token && token !== previous) return token;
    }
    await setTimeout(10);
  }
  throw new Error('Expected message did not appear in local mail sink');
}

test('T23.1/5 verifies new accounts on explicit POST; resend replaces links and expires at 24 hours', async () => {
  const email = 'register-batch1@fazch.test';
  const registration = await post('register', { email, password: FIXTURE_PASSWORD, fullName: 'Pembeli Baru', phone: '081234567890' });
  assert.equal(registration.status, 201);
  assert.equal(registration.headers.get('set-cookie'), null);
  const first = await mail(email, 'verify');
  const waiting = await login(email);
  assert.equal((await waiting.json()).status, 'verify_email');
  assert.equal(waiting.headers.get('set-cookie'), null);
  const second = await mail(email, 'verify', first);
  assert.equal((await post('verify/redeem', { token: first })).status, 400);
  now += DAY;
  assert.equal((await post('verify/redeem', { token: second })).status, 400);
  assert.equal((await post('verify/request', { email })).status, 202);
  const fresh = await mail(email, 'verify', second);
  now += DAY - 1;
  assert.equal((await post('verify/inspect', { token: fresh })).status, 204);
  assert.equal((await post('verify/inspect', { token: fresh })).status, 204);
  const onboarding = readCookie(await post('verify/redeem', { token: fresh }));
  assert.equal(storedSession(onboarding).customerProof, 'onboarding');
  assert.equal(storedSession(onboarding).provedAt, 0);
  assert.equal((await (await get('/api/auth/session', onboarding)).json()).status, 'customer');
  assert.equal((await post('password', {}, onboarding)).status, 403);
  await post('logout', {}, onboarding);
  assert.equal((await post('verify/redeem', { token: fresh })).status, 400);
  const signedIn = await login(email, { destination: '/katalog?momen=formal&unused=1', localCart: [{ variantId: 'one', qty: 2 }, { variantId: 'one', qty: 3 }] });
  const result = await signedIn.json();
  assert.equal(result.destination, '/katalog?momen=formal');
  assert.deepEqual(result.cartItems, [{ variantId: 'one', qty: 3 }]);
  now += 11 * MINUTE;
  for (const destination of ['https://example.test/', '//example.test', '/admin', '/masuk', '/unknown']) {
    assert.equal((await (await login(email, { destination })).json()).destination, '/akun');
  }
});

test('T23.3 one atomic reset wins, revokes devices and other links, and expires at 30 minutes', async () => {
  const user = addTestAccount('user');
  const one = readCookie(await login(user.email));
  const two = readCookie(await login(user.email, { remember: true }));
  const known = await post('reset/request', { email: user.email });
  const unknown = await post('reset/request', { email: 'missing@fazch.test' });
  assert.equal(known.status, 202);
  assert.equal(known.status, unknown.status);
  assert.deepEqual(await known.json(), await unknown.json());
  const old = await mail(user.email, 'reset');
  now += 30 * MINUTE;
  assert.equal((await post('reset/inspect', { token: old })).status, 400);
  await post('reset/request', { email: user.email });
  const other = await mail(user.email, 'reset', old);
  await post('reset/request', { email: user.email });
  const token = await mail(user.email, 'reset', other);
  now += 30 * MINUTE - 1;
  assert.equal((await post('reset/inspect', { token })).status, 204);
  const results = await Promise.all([
    post('reset/redeem', { token, password: 'Changed-password-1' }),
    post('reset/redeem', { token, password: 'Changed-password-2' }),
  ]);
  assert.deepEqual(results.map((response) => response.status).sort(), [200, 400]);
  assert.equal((await post('reset/redeem', { token: other, password: 'Changed-password-3' })).status, 400);
  assert.equal((await get('/api/auth/me', one)).status, 401);
  assert.equal((await get('/api/auth/me', two)).status, 401);
  assert.equal((await login(user.email)).status, 401);
  const winningPassword = results[0].ok ? 'Changed-password-1' : 'Changed-password-2';
  assert.equal((await login(user.email, { password: winningPassword })).status, 200);
});

test('T23.4 both device modes expire at exact boundaries, with per-device logout and password proof', async () => {
  const user = addTestAccount('user');
  const normal = await login(user.email);
  const persistent = await login(user.email, { remember: true });
  assert.match(normal.headers.get('set-cookie') || '', /HttpOnly; SameSite=Lax/);
  assert.doesNotMatch(normal.headers.get('set-cookie') || '', /Max-Age/);
  assert.match(persistent.headers.get('set-cookie') || '', /Max-Age=2592000/);
  const a = readCookie(normal);
  const b = readCookie(persistent);
  assert.equal((await post('logout', {}, a)).status, 204);
  assert.equal((await get('/api/auth/me', a)).status, 401);
  assert.equal((await (await get('/api/auth/session', b)).json()).status, 'customer');
  for (const [remember, idle, absolute] of [[false, 30 * MINUTE, 12 * 60 * MINUTE], [true, 7 * DAY, 30 * DAY]] as const) {
    const cookie = readCookie(await login(user.email, { remember }));
    const started = now;
    now += idle - 1;
    assert.equal((await (await get('/api/auth/session', cookie)).json()).status, 'customer');
    now += 1;
    assert.equal((await (await get('/api/auth/session', cookie)).json()).status, 'guest');
    now = started + absolute - 1;
    authChange((auth) => { auth.sessions[sessionDigest(cookie)].activeAt = now; });
    assert.equal((await (await get('/api/auth/session', cookie)).json()).status, 'customer');
    now += 1;
    assert.equal((await (await get('/api/auth/session', cookie)).json()).status, 'guest');
  }
  const remaining = readCookie(await login(user.email));
  assert.equal((await post('password', { currentPassword: 'incorrect', newPassword: 'New-password', confirmPassword: 'New-password' }, remaining)).status, 400);
  assert.equal((await post('password', { currentPassword: FIXTURE_PASSWORD, newPassword: 'New-password', confirmPassword: 'New-password' }, remaining)).status, 200);
  assert.equal((await get('/api/auth/me', remaining)).status, 401);
});

test('T23.4 a fresh Express process reloads the persisted device and observes logout', async () => {
  const user = addTestAccount('user');
  const cookie = readCookie(await login(user.email, { remember: true }));
  async function inspectFromFreshProcess(expected: 'customer' | 'guest') {
    const originalPort = Number(new URL(base).port);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', [
      "import { createApp } from './server.ts';",
      'Date.now = () => Number(process.env.FIXTURE_TIME);',
      'const app = await createApp({ attachFrontend: false });',
      "const listener = app.listen(Number(process.env.FIXTURE_PORT), '127.0.0.1', () => console.log('READY:' + listener.address().port));",
    ].join('\n')], {
      env: { ...process.env, FIXTURE_TIME: String(now), FIXTURE_PORT: String(originalPort), DOTENV_CONFIG_PATH: path.join(dir, 'no-dotenv') },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const closed = once(child, 'exit');
    try {
      let output = '';
      const port = await Promise.race([
        new Promise<string>((resolve) => child.stdout.on('data', (data) => {
          output += String(data);
          const match = /READY:(\d+)/.exec(output);
          if (match) resolve(match[1]);
        })),
        closed.then(() => { throw new Error('Fixture server exited before it was ready'); }),
        setTimeout(10_000, undefined, { ref: false }).then(() => { throw new Error('Fixture server startup timed out'); }),
      ]);
      const response = await fetch('http://127.0.0.1:' + port + '/api/auth/session', { headers: { Cookie: cookie } });
      assert.equal((await response.json()).status, expected);
    } finally {
      child.kill();
      await closed;
      await startParent(originalPort);
    }
  }
  await inspectFromFreshProcess('customer');
  assert.equal((await post('logout', {}, cookie)).status, 204);
  await inspectFromFreshProcess('guest');
});

test('T23.2/4/7–9 enforces the admin factor, exact expiry, bounded recovery and current role', async () => {
  const admin = addTestAccount('admin');
  let pending = readCookie(await login(admin.email));
  const signedIn = () => post('factor/totp/verify', { code: admin.totp.generate({ timestamp: now }) }, pending);
  const crossOrigin = await fetch(base + '/api/auth/factor/totp/verify', { method: 'POST', headers: { Cookie: pending, 'Content-Type': 'application/json', Origin: 'https://elsewhere.test' }, body: '{}' });
  assert.equal(crossOrigin.status, 403);
  assert.equal((await get('/api/admin/overview', pending)).status, 403);
  assert.equal((await post('factor/totp/verify', { code: 'invalid' }, pending)).status, 400);
  now += 5 * MINUTE;
  assert.equal((await signedIn()).status, 403);
  pending = readCookie(await login(admin.email));
  const session = readCookie(await signedIn());
  assert.equal((await signedIn()).status, 403);
  const firstVisit = await get('/admin?tab=orders', session);
  assert.equal(firstVisit.status, 200);
  assert.match(firstVisit.headers.get('cache-control') || '', /no-store/);
  assert.match(firstVisit.headers.get('referrer-policy') || '', /no-referrer/);
  const activity = storedSession(session).activeAt;
  now += MINUTE;
  assert.deepEqual(await (await get('/api/auth/admin-navigation', session)).json(), { allowed: true });
  assert.equal((await get('/admin/kembali', session)).headers.get('location'), '/admin?tab=orders');
  assert.equal(storedSession(session).activeAt, activity);
  assert.equal((await get('/admin?tab=removed', session)).headers.get('location'), '/admin?tab=overview');
  now = activity + 15 * MINUTE;
  assert.deepEqual(await (await get('/api/auth/admin-navigation', session)).json(), { allowed: false });
  assert.equal((await get('/admin/kembali', session)).headers.get('location'), '/masuk?admin=expired');
  pending = readCookie(await authRequest(base, '/api/auth/login', { email: admin.email, password: FIXTURE_PASSWORD }, session));
  const restored = await signedIn();
  assert.equal((await restored.clone().json()).destination, '/admin?tab=orders');
  const restoredCookie = readCookie(restored);
  now += 5 * MINUTE;
  const stale = await authRequest(base, '/api/admin/owner-transfer', { email: 'next@fazch.test' }, restoredCookie);
  assert.equal((await stale.json()).code, 'REAUTH_REQUIRED');
  now = storedSession(restoredCookie).createdAt + 8 * 60 * MINUTE;
  authChange((auth) => { auth.sessions[sessionDigest(restoredCookie)].activeAt = now - 1; });
  assert.deepEqual(await (await get('/api/auth/admin-navigation', restoredCookie)).json(), { allowed: false });
  authChange((auth) => { auth.installation!.owner!.recovering = true; });
  assert.equal((await get('/admin?tab=orders', restoredCookie)).headers.get('location'), '/masuk');
  assert.equal((await get('/api/admin/overview', restoredCookie)).status, 403);
});

test('Vercel adapter serves public API and denies admin pages and writes without transactional auth storage', async () => {
  const handler = (await import('./vercelHandler.js')).default;
  process.env.VERCEL = '1';
  process.env.VERCEL_ENV = 'preview';
  const worker = http.createServer(handler);
  worker.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => worker.once('listening', resolve));
    const origin = 'http://127.0.0.1:' + (worker.address() as AddressInfo).port;
    assert.equal((await fetch(origin + '/api/bootstrap')).status, 200);
    assert.equal((await fetch(origin + '/admin?tab=orders', { redirect: 'manual' })).headers.get('location'), '/masuk');
    assert.equal((await fetch(origin + '/api/admin/overview')).status, 403);
    assert.equal((await authRequest(origin, '/api/auth/login', {})).status, 503);
    const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
    assert.equal(config.rewrites[0].destination, '/api/index');
    assert.match(config.rewrites[0].source, /admin/);
  } finally {
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    await new Promise<void>((resolve) => worker.close(() => resolve()));
  }
});

test('Item 62 customer challenge, resend, expiry, attempts and logout', async () => {
  const { email } = addTestAccount('user');
  const start = () => post('login', { email, password: FIXTURE_PASSWORD, remember: true });
  const latest = () => JSON.parse(fs.readFileSync(path.join(dir, 'auth-mail.jsonl'), 'utf8').trim().split('\n').at(-1)!).message;
  const verify = (challenge: string, code: string) => post('customer-otp/verify', { challenge, code });
  const first = await start();
  assert.equal(first.headers.get('set-cookie'), null);
  const pending = await first.json();
  assert.deepEqual(Object.keys(pending).sort(), ['challenge', 'status']);
  assert.equal((await get('/api/auth/me')).status, 401);
  const original = latest();
  now += 5 * MINUTE;
  assert.equal((await verify(pending.challenge, original)).status, 400);
  const replacement = await (await post('customer-otp/resend', pending)).json();
  assert.equal((await verify(pending.challenge, original)).status, 400);
  assert.equal((await verify(replacement.challenge, original)).status, 400);
  const verified = await verify(replacement.challenge, latest());
  assert.equal(storedSession(readCookie(verified)).kind, 'persistent');
  assert.equal((await verify(replacement.challenge, latest())).status, 400);
  assert.equal(storedSession(readCookie(verified)).customerProof, 'email-otp');
  now += 5 * MINUTE;
  assert.equal((await post('password', {}, readCookie(verified))).status, 403);
  await post('logout', {}, readCookie(verified));
  const retry = await (await start()).json();
  assert.equal(retry.status, 'otp');
  const wrong = latest() === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) assert.equal((await verify(retry.challenge, wrong)).status, 400);
  assert.equal((await verify(retry.challenge, latest())).status, 400);
  for (let i = 0; i < 4; i++) assert.equal((await start()).status, 200);
  assert.equal((await start()).status, 429);
});

test('Item 62 resend preserves remaining attempts and absolute deadline', async () => {
  const { email } = addTestAccount('user');
  const start = async () => (await post('login', { email, password: FIXTURE_PASSWORD })).json();
  const resend = async (body: object) => (await post('customer-otp/resend', body)).json();
  const verify = (body: object, code: string) => post('customer-otp/verify', { ...body, code });
  const latest = () => JSON.parse(fs.readFileSync(path.join(dir, 'auth-mail.jsonl'), 'utf8').trim().split('\n').at(-1)!).message;
  const first = await start();
  const wrong = () => latest() === '000000' ? '111111' : '000000';
  for (let i = 0; i < 4; i++) assert.equal((await verify(first, wrong())).status, 400);
  const lastTry = await resend(first);
  assert.match((await (await verify(lastTry, wrong())).json()).message, /Batas percobaan/);
  assert.equal((await verify(lastTry, latest())).status, 400);
  const second = await start();
  now += 9 * MINUTE;
  const nearEnd = await resend(second);
  assert.equal(nearEnd.status, 'otp');
  now += MINUTE;
  assert.equal((await verify(nearEnd, latest())).status, 400);
  assert.equal((await post('customer-otp/resend', nearEnd)).status, 400);
});

test('Item 62 local delivery and commit failures require restart without issuing a session', async () => {
  const { email, id } = addTestAccount('user');
  const start = async () => (await post('login', { email, password: FIXTURE_PASSWORD })).json();
  const latest = () => JSON.parse(fs.readFileSync(path.join(dir, 'auth-mail.jsonl'), 'utf8').trim().split('\n').at(-1)!).message;
  const checkFailure = async (response: Response) => {
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('set-cookie'), null);
    assert.match((await response.json()).message, /Kembali ke Masuk/);
    assert.ok(!Object.values(db.getState().auth!.sessions).some(session => session.userId === id));
  };
  const first = await start();
  const delivery = mock.method(fs, 'appendFileSync', () => { throw Error('fixture'); });
  try {
    await checkFailure(await post('customer-otp/resend', first));
  } finally { delivery.mock.restore(); }
  assert.equal((await post('customer-otp/verify', { ...first, code: latest() })).status, 400);
  const next = { ...await start(), code: latest() };
  const commit = mock.method(fs, 'renameSync', () => { throw Error('fixture'); });
  try {
    await checkFailure(await post('customer-otp/verify', next));
  } finally { commit.mock.restore(); }
  assert.equal((await post('customer-otp/verify', next)).status, 400);
  assert.equal((await login(email)).status, 200);
});
