import { completeCustomerOtp } from './customerOtpFixture.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import { once } from 'node:events';
import fs from 'node:fs';
import net, { type AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { Secret, TOTP } from 'otpauth';
import { DAY, MINUTE, emptyAuthState } from './authState.js';
import { createFreshSeedState, hashPassword, type DatabaseState } from './store.js';

const PASSWORD = 'Owner-fixture-password';
const SECOND = 'New-fixture-password';
const SUBJECT = { setup: 'Aktivasi Pemilik Toko', transfer: 'Undangan serah terima Pemilik Toko', recovery: 'Pemulihan faktor Pemilik Toko' };
type Purpose = keyof typeof SUBJECT;

async function fixture(t: TestContext, host = '127.0.0.1', seed?: DatabaseState) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fazch-owner-integration-'));
  const storeFile = path.join(dir, 'fazch-store.json');
  const keyFile = path.join(dir, 'operator.key');
  const clockFile = path.join(dir, 'clock');
  const operatorKey = crypto.randomBytes(32).toString('base64url');
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = (probe.address() as AddressInfo).port;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  const origin = `http://${host}:${port}`;
  let now = Date.now();
  fs.writeFileSync(keyFile, operatorKey);
  fs.writeFileSync(clockFile, String(now));
  if (seed) fs.writeFileSync(storeFile, JSON.stringify(seed));
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    !/^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|GEMINI_|VERCEL|FAZCH_|ADMIN_PASSWORD$|SESSION_SECRET$)/i.test(name)));
  let child: ReturnType<typeof spawn> | undefined;

  async function stop() {
    if (!child) return;
    const current = child;
    child = undefined;
    if (current.exitCode !== null || current.signalCode !== null) return;
    const exit = once(current, 'exit');
    current.kill();
    await exit;
  }

  async function start() {
    const current = child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', [
      "import fs from 'node:fs';",
      "import { createApp } from './server.ts';",
      "Date.now = () => Number(fs.readFileSync(process.env.OWNER_TEST_CLOCK, 'utf8'));",
      'const app = await createApp({ attachFrontend: false });',
      "app.get('/admin', (_req, res) => res.send('dashboard fixture'));",
      "app.listen(Number(process.env.PORT), '127.0.0.1', () => console.log('READY'));",
    ].join('\n')], {
      env: {
        ...env, FAZCH_AUTH_ORIGIN: origin, FAZCH_DATA_DIR: dir, FAZCH_SYNTHETIC_SEED: '1', FAZCH_OPERATOR_KEY_FILE: keyFile,
        DOTENV_CONFIG_PATH: path.join(dir, 'no-dotenv'), OWNER_TEST_CLOCK: clockFile, PORT: String(port),
      },
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    await Promise.race([
      once(current.stdout!, 'data').then(([output]) => assert.match(String(output), /READY/)),
      once(current, 'exit').then(() => { throw new Error('Owner fixture exited before listening'); }),
      setTimeout(15_000, undefined, { ref: false }).then(() => { throw new Error('Owner fixture startup timed out'); }),
    ]);
  }

  t.after(async () => {
    await stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await start();

  function get(endpoint: string, cookie?: string, operator = false) {
    return fetch(origin + endpoint, {
      redirect: 'manual', headers: { ...(cookie ? { Cookie: cookie } : {}), ...(operator ? { Authorization: 'Bearer ' + operatorKey } : {}) },
    });
  }
  function post(endpoint: string, body: object = {}, options: { cookie?: string; operator?: boolean; method?: string } = {}) {
    return fetch(origin + endpoint, {
      method: options.method ?? 'POST', redirect: 'manual', body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json', Origin: origin,
        ...(options.cookie ? { Cookie: options.cookie } : {}),
        ...(options.operator ? { Authorization: 'Bearer ' + operatorKey } : {}),
      },
    });
  }
  function lastMail(email: string, subject: string) {
    const data = fs.readFileSync(path.join(dir, 'auth-mail.jsonl'), 'utf8').trim().split('\n').reverse();
    const row = data.map((line) => JSON.parse(line)).find((entry) => entry.email === email && entry.subject === subject);
    assert.ok(row, 'Expected local email');
    return new URL(row.url).hash.slice(1);
  }
  function state(): DatabaseState {
    return JSON.parse(fs.readFileSync(storeFile, 'utf8'));
  }
  function moveTime(ms: number) {
    now += ms;
    fs.writeFileSync(clockFile, String(now));
  }
  function code(totp: TOTP) {
    return totp.generate({ timestamp: now });
  }
  function prepare(purpose: Purpose, token: string, email: string, password = PASSWORD) {
    return post(`/api/auth/owner/${purpose}/prepare`, { token, email, password });
  }
  async function beginTotp(purpose: Purpose, preparation: Response) {
    assert.equal(preparation.status, 200);
    const { preparation: token } = await preparation.json();
    const options = await post(`/api/auth/owner/${purpose}/totp/options`, { token });
    assert.equal(options.status, 200);
    return { token, totp: new TOTP({ secret: Secret.fromBase32((await options.json()).secret) }) };
  }
  function finish(purpose: Purpose, active: Awaited<ReturnType<typeof beginTotp>>) {
    return post(`/api/auth/owner/${purpose}/totp/verify`, { token: active.token, code: code(active.totp) });
  }
  async function ownerCookie(email: string, totp: TOTP, password = PASSWORD) {
    const pending = await post('/api/auth/login', { email, password, remember: true });
    assert.equal((await pending.clone().json()).status, 'factor');
    assert.doesNotMatch(pending.headers.get('set-cookie') ?? '', /Max-Age/);
    const active = await post('/api/auth/factor/totp/verify', { code: code(totp) }, { cookie: cookie(pending) });
    assert.equal(active.status, 200);
    return cookie(active);
  }
  return { clock: () => now, dir, get, post, moveTime, state, lastMail, prepare, beginTotp, finish, ownerCookie, code, start, stop };
}

function cookie(response: Response): string {
  const value = response.headers.getSetCookie()[0];
  assert.ok(value, `Expected cookie for status ${response.status}`);
  return value.split(';')[0];
}

test('T23.5/10/11 two installations isolate data and first owner activation stays closed after restart', async (t) => {
  const a = await fixture(t, 'localhost');
  const bSeed = createFreshSeedState();
  bSeed.products[0].name = 'Katalog B';
  const b = await fixture(t, '127.0.0.1', bSeed);
  const alice = 'alice@fixture.test';
  const bob = 'bob@fixture.test';
  const setup = (email: string, name: string) => ({ name, email });
  assert.equal((await a.post('/api/operator/setup', setup(alice, 'Toko A'))).status, 403);
  assert.equal((await a.get('/api/admin/overview')).status, 403);
  assert.equal((await b.get('/admin')).headers.get('location'), '/masuk');
  assert.equal((await a.post('/api/operator/setup', setup(alice, 'Toko A'), { operator: true })).status, 202);
  assert.equal((await b.post('/api/operator/setup', setup(bob, 'Toko B'), { operator: true })).status, 202);
  const setupA = a.lastMail(alice, SUBJECT.setup);
  const setupB = b.lastMail(bob, SUBJECT.setup);
  const customer = { email: alice, password: PASSWORD, fullName: 'Pelanggan Uji', phone: '081234567890', role: 'admin' };
  assert.equal((await a.post('/api/auth/register', customer)).status, 201);
  await setTimeout(200);
  const verify = a.lastMail(alice, 'Verifikasi email FAZCH');
  assert.equal((await a.post('/api/auth/verify/redeem', { token: verify })).status, 200);
  assert.equal((await a.post('/api/auth/owner/setup/inspect', { token: verify })).status, 400);
  const account = await completeCustomerOtp(await a.post('/api/auth/login', { email: alice, password: PASSWORD }), a.dir, alice, body => a.post('/api/auth/customer-otp/verify', body));
  assert.equal((await account.clone().json()).status, 'customer');
  assert.equal((await a.get('/api/admin/overview', cookie(account))).status, 403);
  assert.equal((await b.post('/api/auth/login', { email: alice, password: PASSWORD })).status, 401);
  assert.equal((await b.prepare('setup', setupA, bob)).status, 400);
  assert.equal((await a.prepare('setup', setupB, alice)).status, 400);
  assert.equal((await a.prepare('setup', setupA, bob)).status, 400);
  assert.equal((await a.prepare('setup', setupA, alice, 'Wrong-password')).status, 401);
  a.moveTime(30 * MINUTE);
  assert.equal((await a.prepare('setup', setupA, alice)).status, 400);
  assert.equal((await a.post('/api/operator/setup/reissue', {}, { operator: true })).status, 202);
  const reissued = a.lastMail(alice, SUBJECT.setup);
  assert.notEqual(a.state().auth?.installation?.id, b.state().auth?.installation?.id);
  assert.equal((await a.post('/api/auth/owner/setup/totp/verify', { token: reissued, code: '000000' })).status, 400);
  const parallelPreparation = await Promise.all([a.prepare('setup', reissued, alice), a.prepare('setup', reissued, alice)]);
  assert.deepEqual(parallelPreparation.map(({ status }) => status).sort(), [200, 400]);
  const preparedA = await a.beginTotp('setup', parallelPreparation.find((res) => res.ok)!);
  assert.equal((await a.get('/api/admin/overview')).status, 403);
  const parallelActivation = await Promise.all([a.finish('setup', preparedA), a.finish('setup', preparedA)]);
  assert.deepEqual(parallelActivation.map(({ status }) => status).sort(), [200, 400]);
  assert.equal((await a.get('/api/admin/overview', cookie(account))).status, 403);
  const preparedB = await b.beginTotp('setup', await b.prepare('setup', setupB, bob, SECOND));
  assert.equal((await b.finish('setup', preparedB)).status, 200);
  a.moveTime(MINUTE);
  b.moveTime(MINUTE);
  const sessionA = await a.ownerCookie(alice, preparedA.totp);
  const sessionB = await b.ownerCookie(bob, preparedB.totp, SECOND);
  assert.equal((await a.get('/api/admin/overview', sessionA)).status, 200);
  assert.equal((await b.get('/api/admin/overview', sessionB)).status, 200);
  assert.equal((await b.get('/api/admin/overview', sessionA)).status, 403);
  assert.equal((await a.get('/api/admin/overview', sessionB)).status, 403);
  assert.equal((await b.get('/api/admin/overview', sessionB.split('=')[0] + '=' + sessionA.split('=')[1])).status, 403);
  assert.equal((await a.post('/api/auth/login', { email: bob, password: SECOND })).status, 401);
  const foreignFactor = (valid: TOTP, localTime: number, different: TOTP, foreignTime: number) => [0, -1, 1]
    .map((offset) => different.generate({ timestamp: foreignTime + offset * 30_000 }))
    .find((code) => valid.validate({ token: code, timestamp: localTime, window: 1 }) === null);
  const codeFromA = foreignFactor(preparedB.totp, b.clock(), preparedA.totp, a.clock());
  const codeFromB = foreignFactor(preparedA.totp, a.clock(), preparedB.totp, b.clock());
  assert.ok(codeFromA && codeFromB);
  const pendingA = cookie(await a.post('/api/auth/login', { email: alice, password: PASSWORD }));
  const pendingB = cookie(await b.post('/api/auth/login', { email: bob, password: SECOND }));
  assert.equal((await a.post('/api/auth/factor/totp/verify', { code: codeFromB }, { cookie: pendingA })).status, 400);
  assert.equal((await b.post('/api/auth/factor/totp/verify', { code: codeFromA }, { cookie: pendingB })).status, 400);
  const catalogA = await (await a.get('/api/bootstrap')).json();
  const catalogB = await (await b.get('/api/bootstrap')).json();
  assert.equal(catalogA.settings.storeName, 'Toko A');
  assert.equal(catalogB.settings.storeName, 'Toko B');
  assert.equal(catalogB.products[0].name, 'Katalog B');
  assert.notEqual(catalogA.products[0].name, catalogB.products[0].name);
  assert.ok(!JSON.stringify(catalogA).includes(alice));
  assert.ok(!JSON.stringify(catalogB).includes(bob));
  const categoryId = catalogA.categories[0].id;
  assert.equal((await a.post('/api/admin/categories/' + categoryId, { name: 'Kategori hanya toko A' },
    { cookie: sessionA, method: 'PATCH' })).status, 200);
  assert.equal(a.state().categories.find(({ id }) => id === categoryId)?.name, 'Kategori hanya toko A');
  assert.notEqual(b.state().categories.find(({ id }) => id === categoryId)?.name, 'Kategori hanya toko A');
  assert.equal((await a.post('/api/admin/settings', { announcementText: 'Khusus toko A' },
    { cookie: sessionA, method: 'PATCH' })).status, 200);
  assert.equal(a.state().settings.announcementText, 'Khusus toko A');
  assert.notEqual(b.state().settings.announcementText, 'Khusus toko A');
  assert.equal((await a.post('/api/auth/register', { ...customer, email: 'new@fixture.test', role: 'owner' })).status, 201);
  assert.equal((await a.post('/api/auth/profile', { email: bob }, { cookie: sessionA, method: 'PATCH' })).status, 401);
  assert.equal((await a.post('/api/auth/profile', {}, { cookie: sessionA, method: 'DELETE' })).status, 404);
  assert.equal((await a.post('/api/admin/users/' + a.state().auth!.installation!.owner!.userId + '/role', { role: 'user' }, { cookie: sessionA, method: 'PATCH' })).status, 410);
  assert.equal(a.state().users.filter(({ role }) => role === 'admin').length, 1);
  assert.equal(b.state().users.filter(({ role }) => role === 'admin').length, 1);
  const ownerA = a.state().auth?.installation?.owner;
  await a.stop();
  await a.start();
  assert.equal((await a.get('/api/admin/overview', sessionA)).status, 200);
  assert.equal((await a.post('/api/operator/setup/reissue', {}, { operator: true })).status, 409);
  assert.equal((await a.post('/api/operator/setup', setup(alice, 'Toko A'), { operator: true })).status, 409);
  assert.equal((await a.post('/api/operator/setup', setup(bob, 'Toko B'), { operator: true })).status, 409);
  assert.equal((await a.finish('setup', preparedA)).status, 400);
  assert.deepEqual(a.state().auth?.installation?.owner, ownerA);
  assert.equal(a.state().auth?.audit.filter(({ action }) => action === 'owner_activated').length, 1);
  assert.ok(b.state().auth?.audit.every(({ installationId }) => installationId === b.state().auth?.installation?.id));

  const recover = { evidence: 'CHECK-A', approvals: ['OPERATOR-A', 'CUSTODIAN-A'] };
  assert.equal((await a.post('/api/operator/recovery', recover, { operator: true })).status, 202);
  assert.equal((await b.prepare('recovery', a.lastMail(alice, SUBJECT.recovery), bob, SECOND)).status, 400);
  assert.equal((await b.get('/api/admin/overview', sessionB)).status, 200);
  assert.equal((await b.post('/api/operator/recovery', recover, { operator: true })).status, 202);
  assert.equal((await a.prepare('recovery', b.lastMail(bob, SUBJECT.recovery), alice)).status, 400);
});

test('T23.6/12/13 validates legacy mapping, atomically transfers and independently recovers the same owner', async (t) => {
  const seed = createFreshSeedState();
  const storeAccount = (id: string, role: 'admin' | 'user') => ({
    id, role, email: `${id}@legacy.test`, passwordHash: hashPassword(PASSWORD), fullName: id, phone: '081234567890',
    addresses: [], wishlistProductIds: [], cartItems: [], createdAt: new Date().toISOString(), emailVerifiedAt: Date.now(),
  });
  seed.users.push(
    storeAccount('admin-root', 'admin'), storeAccount('staff-legacy', 'admin'), storeAccount('customer-old', 'user'),
    { ...storeAccount('duplicate', 'user'), email: 'ADMIN-ROOT@legacy.test' },
    { ...storeAccount('candidate', 'user'), email: 'candidate@transfer.test', passwordHash: hashPassword(SECOND) },
  );
  seed.adminCredentialHash = hashPassword(PASSWORD);
  seed.auth = emptyAuthState();
  const legacyCookieValue = crypto.randomBytes(32).toString('base64url');
  const digest = (raw: string) => crypto.createHash('sha256').update(raw).digest('hex');
  seed.auth.sessions[digest(legacyCookieValue)] = {
    userId: 'admin-root', kind: 'admin', createdAt: Date.now(), activeAt: Date.now(), provedAt: Date.now(), tab: 'orders',
  };
  seed.auth.enrollment = { fixture: { userId: 'staff-legacy', expiresAt: Date.now() + DAY } };
  const a = await fixture(t, '127.0.0.1', seed);
  const migratedProducts = a.state().products;
  const priorEmail = 'admin-root@legacy.test';
  const candidateEmail = 'candidate@transfer.test';
  const makeSetup = (ids: string[]) => ({ name: 'Toko Legacy', email: priorEmail, legacy: { ids, approval: 'MAP-FIXTURE' } });
  const legacy = await (await a.get('/api/operator/legacy', undefined, true)).json();
  assert.deepEqual(legacy, { ids: ['admin-root', 'staff-legacy'], bootstrap: true });
  assert.equal((await a.post('/api/admin/login', { password: PASSWORD })).status, 410);
  assert.equal((await a.post('/api/admin/bootstrap', { password: PASSWORD })).status, 410);
  assert.equal((await a.post('/api/auth/login', { email: priorEmail, password: PASSWORD })).status, 401);
  assert.equal((await a.post('/api/operator/setup', makeSetup(['admin-root']), { operator: true })).status, 409);
  assert.equal((await a.post('/api/operator/setup', makeSetup(legacy.ids), { operator: true })).status, 202);
  const mapping = a.lastMail(priorEmail, SUBJECT.setup);
  assert.equal((await a.prepare('setup', mapping, priorEmail)).status, 409);
  const ambiguous = a.state();
  assert.equal(ambiguous.auth?.installation?.owner, undefined);
  await a.stop();
  ambiguous.users = ambiguous.users.filter(({ id }) => id !== 'duplicate');
  fs.writeFileSync(path.join(a.dir, 'fazch-store.json'), JSON.stringify(ambiguous));
  await a.start();
  assert.equal((await a.prepare('setup', mapping, priorEmail, 'Wrong-password')).status, 401);
  const mapped = await a.beginTotp('setup', await a.prepare('setup', mapping, priorEmail));
  assert.equal((await a.get('/api/admin/overview', 'fazch_session=' + legacyCookieValue)).status, 403);
  assert.equal((await a.finish('setup', mapped)).status, 200);
  const cutover = a.state();
  assert.equal(cutover.auth?.installation?.owner?.userId, 'admin-root');
  assert.equal(cutover.adminCredentialHash, null);
  assert.equal(cutover.auth?.enrollment, undefined);
  assert.equal(cutover.auth?.sessions[digest(legacyCookieValue)], undefined);
  assert.equal(cutover.users.find(({ id }) => id === 'staff-legacy')?.role, 'user');
  assert.equal((await a.post('/api/auth/login', { email: 'staff-legacy@legacy.test', password: PASSWORD })).status, 401);
  const preCutoverCustomer = seed.users.find(({ id }) => id === 'customer-old');
  assert.deepEqual(cutover.users.find(({ id }) => id === 'customer-old'), preCutoverCustomer);
  assert.deepEqual(cutover.orders, seed.orders);
  assert.deepEqual(cutover.products, migratedProducts);
  assert.deepEqual(cutover.auth?.audit[0]?.legacyIds, legacy.ids);

  a.moveTime(MINUTE);
  let owner = await a.ownerCookie(priorEmail, mapped.totp);
  a.moveTime(MINUTE);
  const secondDevice = await a.ownerCookie(priorEmail, mapped.totp);
  const pendingOwner = cookie(await a.post('/api/auth/login', { email: priorEmail, password: PASSWORD }));
  assert.equal((await a.get('/admin?tab=orders', owner)).status, 200);
  const transfer = (action = '', email = candidateEmail, session = owner) =>
    a.post('/api/admin/owner-transfer' + action, { email }, { cookie: session });
  a.moveTime(4 * MINUTE);
  assert.equal((await transfer()).status, 403);
  const reauth = await a.post('/api/auth/factor/totp/verify', { code: a.code(mapped.totp), password: PASSWORD }, { cookie: owner });
  assert.equal(reauth.status, 200);
  owner = cookie(reauth);
  assert.equal((await transfer()).status, 202);
  const cancelled = a.lastMail(candidateEmail, SUBJECT.transfer);
  assert.equal((await transfer('/cancel')).status, 200);
  assert.equal((await a.prepare('transfer', cancelled, candidateEmail, SECOND)).status, 400);
  assert.equal((await transfer()).status, 202);
  const expiring = a.lastMail(candidateEmail, SUBJECT.transfer);
  a.moveTime(DAY);
  assert.equal((await a.prepare('transfer', expiring, candidateEmail, SECOND)).status, 400);
  owner = await a.ownerCookie(priorEmail, mapped.totp);
  a.moveTime(MINUTE);
  const otherOwner = await a.ownerCookie(priorEmail, mapped.totp);
  const pending = cookie(await a.post('/api/auth/login', { email: priorEmail, password: PASSWORD }));
  assert.equal((await a.get('/admin?tab=orders', owner)).status, 200);
  assert.equal((await transfer()).status, 202);
  const invite = a.lastMail(candidateEmail, SUBJECT.transfer);
  assert.equal((await a.prepare('transfer', invite, priorEmail, SECOND)).status, 400);
  assert.equal((await a.prepare('transfer', invite, candidateEmail, 'Wrong-password')).status, 401);
  assert.equal((await transfer('/complete')).status, 409);
  const candidate = await a.beginTotp('transfer', await a.prepare('transfer', invite, candidateEmail, SECOND));
  assert.equal((await a.finish('transfer', candidate)).status, 200);
  const customerSignIn = await completeCustomerOtp(await a.post('/api/auth/login', { email: candidateEmail, password: SECOND }), a.dir, candidateEmail, body => a.post('/api/auth/customer-otp/verify', body));
  assert.equal((await customerSignIn.clone().json()).status, 'customer');
  const customerSession = cookie(customerSignIn);
  assert.equal((await a.get('/api/admin/overview', customerSession)).status, 403);
  assert.equal((await a.get('/api/admin/overview', owner)).status, 200);
  assert.equal((await transfer('/complete', 'wrong@transfer.test')).status, 409);

  const blockedWrite = path.join(a.dir, 'fazch-store.json.next');
  fs.mkdirSync(blockedWrite);
  try {
    assert.equal((await transfer('/complete')).status, 500);
    assert.deepEqual(a.state().auth?.installation?.owner, cutover.auth?.installation?.owner);
    assert.equal((await a.get('/api/auth/admin-navigation', owner)).status, 200);
    assert.equal((await (await a.get('/api/auth/admin-navigation', owner)).json()).allowed, true);
  } finally { fs.rmdirSync(blockedWrite); }

  const completions = await Promise.all([transfer('/complete'), transfer('/complete', candidateEmail, otherOwner)]);
  assert.deepEqual(completions.map(({ status }) => status).sort(), [200, 403]);
  for (const stale of [owner, otherOwner, pending, secondDevice, pendingOwner]) {
    assert.equal((await a.get('/api/admin/overview', stale)).status, 403);
    assert.equal((await a.get('/admin/kembali', stale)).headers.get('location'), '/masuk');
    assert.equal(a.state().auth?.sessions[digest(stale.split('=')[1])], undefined);
  }
  assert.equal((await a.finish('transfer', candidate)).status, 400);
  assert.equal((await (await a.get('/api/auth/session', customerSession)).json()).status, 'guest');
  assert.equal(a.state().auth?.audit.filter(({ action }) => action === 'owner_transferred').length, 1);
  const nextOwner = a.state().auth?.installation?.owner;
  assert.equal(nextOwner?.email, candidateEmail);
  assert.equal(a.state().users.filter(({ role }) => role === 'admin').length, 1);
  a.moveTime(MINUTE);
  const activeCandidate = await a.ownerCookie(candidateEmail, candidate.totp, SECOND);

  const approve = { evidence: 'IDENTITY-CASE', approvals: ['INDEPENDENT-ONE', 'INDEPENDENT-TWO'] };
  assert.equal((await a.post('/api/operator/recovery', approve)).status, 403);
  assert.equal((await a.post('/api/operator/recovery', { ...approve, approvals: ['SAME', 'SAME'] }, { operator: true })).status, 400);
  assert.equal((await a.post('/api/auth/reset/request', { email: candidateEmail })).status, 202);
  await setTimeout(200);
  const reset = a.lastMail(candidateEmail, 'Atur ulang kata sandi FAZCH');
  const replacementPassword = 'Recovered-fixture-password';
  assert.equal((await a.post('/api/auth/reset/redeem', { token: reset, password: replacementPassword })).status, 200);
  const waiting = cookie(await a.post('/api/auth/login', { email: candidateEmail, password: replacementPassword }));
  assert.equal((await a.post('/api/auth/factor/totp/options', {}, { cookie: waiting })).status, 400);
  assert.equal((await a.prepare('recovery', reset, candidateEmail, replacementPassword)).status, 400);
  assert.equal((await a.post('/api/operator/recovery', approve, { operator: true })).status, 202);
  assert.equal((await a.get('/api/admin/overview', activeCandidate)).status, 403);
  assert.equal((await a.post('/api/auth/login', { email: candidateEmail, password: replacementPassword })).status, 403);
  assert.equal((await a.post('/api/operator/setup/reissue', {}, { operator: true })).status, 409);
  const recovery = a.lastMail(candidateEmail, SUBJECT.recovery);
  const resetFactor = await a.beginTotp('recovery', await a.prepare('recovery', recovery, candidateEmail, replacementPassword));
  assert.equal((await a.finish('recovery', resetFactor)).status, 200);
  assert.equal((await a.finish('recovery', resetFactor)).status, 400);
  assert.deepEqual(a.state().auth?.installation?.owner, nextOwner);
  a.moveTime(MINUTE);
  const ready = cookie(await a.post('/api/auth/login', { email: candidateEmail, password: replacementPassword }));
  let obsoleteCode = a.code(candidate.totp);
  while (resetFactor.totp.validate({ token: obsoleteCode, timestamp: a.clock(), window: 1 }) !== null) {
    a.moveTime(30_000);
    obsoleteCode = a.code(candidate.totp);
  }
  assert.equal((await a.post('/api/auth/factor/totp/verify', { code: obsoleteCode }, { cookie: ready })).status, 400);
  const recovered = await a.ownerCookie(candidateEmail, resetFactor.totp, replacementPassword);
  assert.equal((await a.get('/api/admin/overview', recovered)).status, 200);
  assert.equal(a.state().auth?.audit.filter(({ action }) => action === 'owner_recovery_authorized').length, 1);
  assert.equal(a.state().auth?.audit.filter(({ action }) => action === 'owner_recovered').length, 1);
});
