import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import test, { after, before } from 'node:test';
import express from 'express';
import { chromium, type Browser, type Page } from 'playwright-core';
import { build } from 'vite';
import { Secret, TOTP } from 'otpauth';
import { useTempDataDir } from '../src/server/testDataDir';

const buildDir = fs.mkdtempSync(join(tmpdir(), 'fazch-auth-browser-'));
let dataDir: string;
let server: Server;
let browser: Browser;
let base: string;
let fixture: typeof import('../src/server/authTestFixture');
let auth: typeof import('../src/server/auth');

before(async () => {
  for (const name of Object.keys(process.env)) {
    if (/^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|GEMINI_|VERCEL|FAZCH_DATA_DIR$)/.test(name)) delete process.env[name];
  }
  process.env.DOTENV_CONFIG_PATH = join(buildDir, 'no-dotenv');
  dataDir = useTempDataDir();
  const keyFile = join(dataDir, 'test-operator.key');
  fs.writeFileSync(keyFile, 'A'.repeat(43));
  process.env.FAZCH_OPERATOR_KEY_FILE = keyFile;
  const { createApp } = await import('../server');
  auth = await import('../src/server/auth');
  fixture = await import('../src/server/authTestFixture');
  await build({ build: { outDir: buildDir }, logLevel: 'error' });
  const app = await createApp({ attachFrontend: false });
  app.use(express.static(buildDir));
  app.get('*', (_req, res) => res.sendFile(join(buildDir, 'index.html')));
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve).once('error', reject);
  });
  base = 'http://localhost:' + (server.address() as AddressInfo).port;
  process.env.FAZCH_AUTH_ORIGIN = base;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});

after(async () => {
  await browser?.close();
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(buildDir, { recursive: true, force: true });
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
});

async function signIn(page: Page, email: string, password = fixture.FIXTURE_PASSWORD, remember = false) {
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await page.locator('input[name=password]').fill(password);
  const checkbox = page.getByRole('checkbox', { name: 'Tetap masuk di perangkat ini' });
  assert.equal(await checkbox.isChecked(), false);
  if (remember) await checkbox.check();
  const login = page.waitForResponse(res => res.url().endsWith('/api/auth/login'));
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  if ((await (await login).json()).status === 'otp') {
    if (remember) {
      await page.getByRole('button', { name: 'Kirim ulang kode' }).click();
      await page.getByText('Kode baru dikirim. Gunakan kode terbaru.').waitFor();
    }
    await page.getByLabel('Kode masuk').fill(await latestMail(email, 'Kode masuk FAZCH'));
    await page.getByRole('button', { name: 'Verifikasi kode' }).click();
  }
}

async function latestMail(email: string, subject: string): Promise<string> {
  const file = join(dataDir, 'auth-mail.jsonl');
  for (let attempts = 0; attempts < 30; attempts++) {
    if (fs.existsSync(file)) {
      const rows = fs.readFileSync(file, 'utf8').trim().split('\n').reverse();
      const match = rows.map((row) => JSON.parse(row)).find((row) => row.email === email && row.subject === subject);
      if (match) return match.url ?? match.message;
    }
    await setTimeout(25);
  }
  throw new Error('Local mail was not delivered');
}

async function seedCheckout(page: Page, items: { variantId: string; qty: number }[]) {
  await page.addInitScript((cart) => {
    if (sessionStorage.getItem('checkout-fixture-loaded')) return;
    localStorage.setItem('fazch:v1:cart', JSON.stringify({ version: 1, data: cart }));
    sessionStorage.setItem('checkout-fixture-loaded', 'yes');
  }, items);
  await page.goto(base + '/checkout');
}

test('T23.1 desktop catalog and mobile PDP Masuk restore the original storefront URL', async () => {
  const user = fixture.addTestAccount('user');
  const desktop = await browser.newPage({ reducedMotion: 'reduce' });
  const mobile = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const catalog = '/katalog?momen=formal&q=Arkan';
    await desktop.goto(base + catalog);
    await desktop.getByRole('link', { name: 'Masuk atau Akun' }).click();
    await signIn(desktop, user.email);
    await desktop.waitForURL(base + catalog);
    const product = '/produk/koko-kurta-linen-arkan#ulasan';
    await mobile.goto(base + product);
    await mobile.getByRole('button', { name: /Buka menu navigasi/ }).tap();
    await mobile.getByRole('link', { name: 'Akun / Masuk' }).tap();
    await signIn(mobile, user.email);
    await mobile.waitForURL(base + product);
  } finally {
    await desktop.close();
    await mobile.close();
  }
});

test('T23.1/4 checkout login merges each variant once, preserves draft, asks for a new rate and survives reload', async () => {
  const user = fixture.addTestAccount('user');
  const items = [{ variantId: 'var-arkan-blk-m', qty: 1 }, { variantId: 'var-arkan-blk-l', qty: 1 }];
  auth.authChange((_auth, state) => {
    state.users.find((entry) => entry.id === user.id)!.cartItems = [{ ...items[0], qty: 2 }];
  });
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  try {
    await seedCheckout(page, items);
    await page.locator('#checkout-name').fill('Nama Draf');
    await page.locator('#checkout-phone').fill('081200003333');
    await page.locator('#checkout-address').fill('Jalan Draf Nomor 24');
    const area = page.locator('#checkout-area-search');
    await area.fill('Tebet');
    await page.getByRole('option', { name: /Tebet/ }).first().click();
    await page.getByText('JNE REG', { exact: true }).first().waitFor();
    await page.getByRole('link', { name: 'Masuk', exact: true }).click();
    await page.getByRole('link', { name: 'Lanjut sebagai tamu' }).waitFor();
    await signIn(page, user.email, fixture.FIXTURE_PASSWORD, true);
    await page.waitForURL(base + '/checkout');
    assert.equal(await page.locator('#checkout-name').inputValue(), 'Nama Draf');
    assert.equal(await page.locator('#checkout-phone').inputValue(), '081200003333');
    assert.equal(await page.locator('#checkout-address').inputValue(), 'Jalan Draf Nomor 24');
    await page.getByText('Tarif pengiriman berubah. Pilih ulang metode pengiriman.').waitFor();
    const session = await (await page.request.get(base + '/api/auth/session')).json();
    assert.deepEqual(session.cartItems, [{ ...items[0], qty: 2 }, items[1]]);
    assert.ok((await page.context().cookies()).some((cookie) => cookie.httpOnly && cookie.expires > 0));
    await page.reload();
    await page.getByRole('button', { name: /Akun/i }).first().waitFor();
    assert.equal(await page.locator('#checkout-name').inputValue(), 'Nama Draf');
  } finally {
    await page.close();
  }
});

test('T23.3/5 verification opens account and reset requires confirmation', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  const email = 'browser-new@fazch.test';
  try {
    await page.goto(base + '/masuk');
    await page.getByRole('tab', { name: 'Buat Akun', exact: true }).click();
    await page.getByRole('textbox', { name: 'Nama Lengkap' }).fill('Pembeli Browser');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
    assert.equal(await page.locator('input[name=phone]').count(), 0);
    await page.locator('input[name=password]').fill(fixture.FIXTURE_PASSWORD);
    await page.getByRole('button', { name: 'Buat Akun', exact: true }).click();
    await page.getByRole('heading', { name: 'Verifikasi email kamu' }).waitFor();
    const activation = await latestMail(email, 'Verifikasi email FAZCH');
    await page.goto(activation);
    await page.waitForURL(base + '/akun');
    await page.goto(activation);
    await page.waitForURL(base + '/akun');
    const other = 'browser-other@fazch.test';
    const registration = await page.request.post(base + '/api/auth/register', {
      headers: { Origin: base }, data: { email: other, password: fixture.FIXTURE_PASSWORD, fullName: 'Pembeli Lain' },
    });
    assert.equal(registration.status(), 201);
    const alternate = await latestMail(other, 'Verifikasi email FAZCH');
    await page.goto(alternate);
    await page.getByText(/Akun lain sedang aktif/).waitFor();
    assert.equal((await (await page.request.get(base + '/api/auth/session')).json()).profile.email, email);
    await page.getByText('Buka akun aktif').click();
    await page.getByRole('button', { name: 'Keluar', exact: true }).first().click();
    await page.getByRole('tab', { name: 'Buat Akun' }).click();
    await page.getByRole('textbox', { name: 'Nama Lengkap' }).waitFor();
    assert.equal(await page.locator('input[name=phone]').count(), 0);
    await page.goto(alternate);
    await page.waitForURL(base + '/akun');
    await page.getByRole('button', { name: 'Keluar', exact: true }).first().click();
    await page.getByRole('tab', { name: 'Masuk', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Lupa kata sandi?' }).click();
    await page.waitForURL(url => url.pathname === '/masuk' && url.searchParams.get('mode') === 'reset');
    await page.getByText(/berlaku 30 menit/).waitFor();
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
    await page.getByRole('button', { name: 'Kirim tautan reset' }).click();
    await page.getByText(/Jika email terdaftar/).waitFor();
    const reset = await latestMail(email, 'Atur ulang kata sandi FAZCH');
    await page.goto(reset);
    await page.locator('input[name=password]').fill('Browser-reset-2026');
    await page.locator('input[name=repeat]').fill('Browser-reset-2026');
    await page.getByRole('button', { name: 'Simpan kata sandi' }).click();
    await page.getByText('Kata sandi berhasil diperbarui. Silakan masuk kembali.').waitFor();
    await page.goto(reset);
    await page.getByRole('link', { name: 'Minta tautan baru' }).waitFor();
    await page.getByRole('link', { name: 'Kembali ke Masuk' }).click();
    await signIn(page, email, 'Browser-reset-2026');
    await page.waitForURL(base + '/akun');
  } finally {
    await page.close();
  }
});

test('T23.1 guest checkout completes a mock payment without entering Masuk', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  try {
    await seedCheckout(page, [{ variantId: 'var-peci-brn-all', qty: 1 }]);
    await page.locator('#checkout-name').fill('Pembeli Tamu');
    await page.locator('#checkout-phone').fill('081200002222');
    await page.locator('#checkout-address').fill('Jalan Fixture Nomor 30');
    await page.locator('#checkout-area-search').fill('Tebet');
    await page.getByRole('option', { name: /Tebet/ }).first().click();
    await page.getByText('JNE REG', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: /Pesan Sekarang/ }).click();
    await page.waitForURL(/\/pembayaran\//);
    await page.getByText('Simulasi Pembayaran (Mode Sandbox)', { exact: true }).click();
    await page.getByRole('button', { name: 'Simulasi Berhasil' }).click();
    await page.getByText('Pembayaran Terverifikasi', { exact: true }).waitFor();
    assert.deepEqual(await (await page.request.get(base + '/api/auth/session')).json(), { status: 'guest', customerOtp: true });
  } finally {
    await page.close();
  }
});

test('T23.2/7–9/11–13 WebAuthn setup, navigation, transfer and recovery work in the browser', async () => {
  const admin = { email: 'browser-admin@fazch.test', password: fixture.FIXTURE_PASSWORD };
  const operator = (endpoint: string, body: object) => fetch(base + '/api/operator/' + endpoint, {
    method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json', Authorization: 'Bearer ' + 'A'.repeat(43) },
    body: JSON.stringify(body),
  });
  assert.equal((await operator('setup', { email: admin.email, name: 'Toko Browser' })).status, 202);
  const first = await latestMail(admin.email, 'Aktivasi Pemilik Toko');
  assert.equal((await operator('setup/reissue', {})).status, 202);
  const invitation = await latestMail(admin.email, 'Aktivasi Pemilik Toko');
  const desktop = await browser.newPage({ reducedMotion: 'reduce' });
  let mobile: Page | undefined;
  let candidate: Page | undefined;
  try {
    const cdp = await desktop.context().newCDPSession(desktop);
    await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator', { options: {
      protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true,
      isUserVerified: true, automaticPresenceSimulation: true,
    } });
    await desktop.goto(first);
    await desktop.getByRole('alert').filter({ hasText: 'Minta undangan baru' }).waitFor();
    await desktop.goto(invitation);
    await desktop.getByLabel('Buat kata sandi').fill(admin.password);
    await desktop.getByRole('button', { name: 'Lanjutkan ke faktor' }).click();
    await desktop.getByRole('button', { name: 'Daftarkan passkey' }).click();
    await desktop.getByText('Akun Pemilik Toko aktif.', { exact: false }).waitFor();
    await desktop.getByRole('link', { name: 'Kembali ke Masuk' }).click();
    await signIn(desktop, admin.email, admin.password);
    await desktop.getByRole('button', { name: 'Gunakan passkey' }).click();
    await desktop.waitForURL(base + '/admin?tab=overview');
    await desktop.goto(base + '/masuk?mode=faktor');
    await desktop.getByRole('button', { name: 'Daftarkan aplikasi autentikator' }).click();
    const key = await desktop.getByText('Tambahkan akun di aplikasi autentikator', { exact: false }).locator('strong').textContent();
    assert.ok(key);
    const backup = new TOTP({ secret: Secret.fromBase32(key) });
    await desktop.getByLabel('Kode autentikator').fill(backup.generate({ timestamp: Date.now() - 30_000 }));
    await desktop.getByRole('button', { name: 'Verifikasi kode' }).click();
    await desktop.getByRole('heading', { name: 'Faktor berhasil didaftarkan' }).waitFor();
    await desktop.getByRole('button', { name: 'Kembali ke Masuk' }).click();
    await signIn(desktop, admin.email, admin.password);
    await desktop.getByRole('button', { name: 'Gunakan aplikasi autentikator' }).click();
    await desktop.getByLabel('Kode autentikator').fill(backup.generate());
    await desktop.getByRole('button', { name: 'Verifikasi kode' }).click();
    await desktop.waitForURL(base + '/admin?tab=overview');
    await desktop.goto(base + '/admin?tab=orders');
    await desktop.getByRole('link', { name: 'Lihat toko' }).click();
    await desktop.waitForURL(base + '/');
    const goBack = desktop.getByRole('link', { name: 'Kembali ke Dashboard', exact: true });
    await desktop.getByRole('button', { name: 'Keluar', exact: true }).waitFor();
    assert.equal(await desktop.getByRole('link', { name: 'Masuk atau Akun' }).count(), 0);
    await goBack.focus();
    await desktop.keyboard.press('Enter');
    await desktop.waitForURL(base + '/admin?tab=orders');

    mobile = await browser.newPage({
      storageState: await desktop.context().storageState(), viewport: { width: 375, height: 812 },
      isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    });
    await mobile.goto(base + '/admin?tab=orders');
    await mobile.getByRole('link', { name: 'Lihat toko' }).tap();
    const menu = mobile.getByRole('button', { name: /Buka menu navigasi/ });
    await menu.tap();
    const mobileBack = mobile.getByRole('link', { name: 'Kembali ke Dashboard', exact: true });
    await mobile.getByRole('button', { name: 'Keluar', exact: true }).waitFor();
    await mobileBack.tap();
    await mobile.waitForURL(base + '/admin?tab=orders');

    await desktop.goto(base + '/');
    await goBack.waitFor();
    const session = (await desktop.context().cookies()).find((cookie) => cookie.name.startsWith('fazch_session_'))!;
    auth.authChange((state) => { state.sessions[auth.digestToken(session.value)].activeAt = Date.now() - 15 * 60_000; });
    await goBack.click();
    await desktop.getByText('Sesi admin berakhir. Masuk lagi untuk melanjutkan.').waitFor();
    await signIn(desktop, admin.email, admin.password);
    await desktop.getByRole('button', { name: 'Gunakan passkey' }).click();
    await desktop.waitForURL(base + '/admin?tab=orders');

    await desktop.goto(base + '/admin?tab=settings#akses-pemilik');
    const nextEmail = 'next-browser-owner@fazch.test';
    await desktop.getByRole('textbox', { name: 'Email calon pemilik' }).fill(nextEmail);
    await desktop.getByRole('button', { name: 'Kirim undangan' }).click();
    await desktop.getByText('Menunggu calon pemilik', { exact: false }).waitFor();

    candidate = await browser.newPage({ reducedMotion: 'reduce' });
    const nextCdp = await candidate.context().newCDPSession(candidate);
    await nextCdp.send('WebAuthn.enable');
    await nextCdp.send('WebAuthn.addVirtualAuthenticator', { options: {
      protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true,
      isUserVerified: true, automaticPresenceSimulation: true,
    } });
    await candidate.goto(await latestMail(nextEmail, 'Undangan serah terima Pemilik Toko'));
    await candidate.getByLabel('Buat kata sandi').fill(admin.password);
    await candidate.getByRole('button', { name: 'Lanjutkan ke faktor' }).click();
    await candidate.getByRole('button', { name: 'Daftarkan passkey' }).click();
    await candidate.getByText('Pemilik saat ini perlu mengonfirmasi serah terima.', { exact: false }).waitFor();
    assert.equal((await candidate.request.get(base + '/api/admin/overview')).status(), 403);

    await mobile.context().addCookies(await desktop.context().cookies());
    await mobile.goto(base + '/');
    await menu.tap();
    await mobileBack.waitFor();
    await desktop.getByRole('button', { name: 'Perbarui status' }).click();
    await desktop.getByRole('button', { name: 'Konfirmasi serah terima' }).click();
    await desktop.getByRole('button', { name: 'Alihkan kepemilikan', exact: true }).click();
    await desktop.waitForURL(base + '/masuk');
    await mobileBack.waitFor({ state: 'hidden' });
    const forbidden = await mobile.request.get(base + '/api/admin/overview');
    assert.equal(forbidden.status(), 403);
    assert.equal((await mobile.request.get(base + '/api/admin/review-photos')).status(), 403);
    await candidate.getByRole('link', { name: 'Kembali ke Masuk' }).click();
    await signIn(candidate, nextEmail, admin.password);
    await candidate.getByRole('button', { name: 'Gunakan passkey' }).click();
    await candidate.waitForURL(base + '/admin?tab=overview');
    await candidate.getByRole('link', { name: 'Lihat toko' }).click();
    await candidate.getByRole('link', { name: 'Kembali ke Dashboard', exact: true }).click();
    await candidate.waitForURL(base + '/admin?tab=overview');

    const recovery = await operator('recovery', { evidence: 'ID-BROWSER', approvals: ['BROWSER-OP', 'BROWSER-CUSTODIAN'] });
    assert.equal(recovery.status, 202);
    assert.equal((await candidate.request.get(base + '/api/admin/overview')).status(), 403);
    await candidate.goto(await latestMail(nextEmail, 'Pemulihan faktor Pemilik Toko'));
    await candidate.getByLabel('Kata sandi akun yang sudah terdaftar').fill(admin.password);
    await candidate.getByRole('button', { name: 'Lanjutkan ke faktor' }).click();
    await candidate.getByRole('button', { name: 'Daftarkan passkey' }).click();
    await candidate.getByText('Faktor pengganti sudah terdaftar.', { exact: false }).waitFor();
    await candidate.getByRole('link', { name: 'Kembali ke Masuk' }).click();
    await signIn(candidate, nextEmail, admin.password);
    await candidate.getByRole('button', { name: 'Gunakan passkey' }).click();
    await candidate.waitForURL(base + '/admin?tab=overview');
    await candidate.getByRole('link', { name: 'Lihat toko' }).click();
    await candidate.getByRole('button', { name: 'Keluar', exact: true }).click();
    await candidate.getByRole('link', { name: 'Masuk atau Akun' }).waitFor();
    assert.equal((await candidate.request.get(base + '/api/admin/overview')).status(), 403);
  } finally {
    await desktop.close();
    await mobile?.close();
    await candidate?.close();
  }
});

test('T-INT filtered catalog, quick view, login, sandbox checkout, review and owner moderation', async () => {
  const customer = fixture.addTestAccount('user');
  const buyer = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const moderator = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  try {
    const catalog = '/katalog?q=Arkan&urut=termurah';
    await buyer.goto(base + catalog);
    const trigger = buyer.getByRole('button', { name: /Lihat cepat.*Arkan/ });
    await trigger.scrollIntoViewIfNeeded();
    const scroll = await buyer.evaluate(() => scrollY);
    await trigger.focus();
    await buyer.keyboard.press('Enter');
    const quick = buyer.getByRole('dialog', { name: 'Lihat cepat' });
    await quick.waitFor();
    assert.equal(await quick.getByRole('button', { name: 'Tutup', exact: true }).evaluate((element) => element === document.activeElement), true);
    await buyer.keyboard.press('Shift+Tab');
    assert.equal(await quick.getByRole('link', { name: 'Lihat detail lengkap' }).evaluate((element) => element === document.activeElement), true);
    await buyer.keyboard.press('Tab');
    assert.equal(await quick.getByRole('button', { name: 'Tutup', exact: true }).evaluate((element) => element === document.activeElement), true);
    await buyer.keyboard.press('Escape');
    await quick.waitFor({ state: 'hidden' });
    assert.equal(await trigger.evaluate((element) => element === document.activeElement), true);
    assert.equal(await buyer.evaluate(() => scrollY), scroll);
    assert.equal(buyer.url(), base + catalog);

    await trigger.click();
    await quick.getByRole('button', { name: 'Tambah ke keranjang' }).click();
    await quick.getByRole('alert').getByText('Pilih warna dan ukuran dulu.').waitFor();
    await quick.getByLabel('Warna').selectOption('Hitam Arang');
    assert.equal(await quick.getByLabel('Ukuran').getByRole('option', { name: /XL.*Habis/ }).isDisabled(), true);
    await quick.getByLabel('Ukuran').selectOption('M');
    await quick.getByRole('button', { name: 'Tambah ke keranjang' }).evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    await quick.getByText('Ditambahkan ke keranjang.', { exact: true }).waitFor();
    assert.equal(buyer.url(), base + catalog);
    assert.deepEqual(await buyer.evaluate(() => JSON.parse(localStorage.getItem('fazch:v1:cart') || '{}').data), [
      { variantId: 'var-arkan-blk-m', qty: 1 },
    ]);
    await quick.getByRole('button', { name: 'Tutup', exact: true }).click();
    const heart = buyer.getByRole('article').filter({ has: trigger }).locator('button[data-wishlist-toggle]');
    await heart.click();
    await buyer.waitForURL((url) => url.pathname === '/masuk' && url.searchParams.get('wishlist') === 'prod-arkan');

    await buyer.goto(base + '/checkout');
    await buyer.locator('#checkout-name').fill('Pembeli Integrasi');
    await buyer.locator('#checkout-phone').fill('081200002221');
    await buyer.locator('#checkout-address').fill('Jalan Fixture Nomor 31');
    await buyer.locator('#checkout-area-search').fill('Tebet');
    await buyer.getByRole('option', { name: /Tebet/ }).first().click();
    await buyer.getByText('JNE REG', { exact: true }).first().waitFor();
    await buyer.getByRole('link', { name: 'Masuk', exact: true }).click();
    await signIn(buyer, customer.email);
    await buyer.waitForURL(base + '/checkout');
    assert.equal(await buyer.locator('#checkout-name').inputValue(), 'Pembeli Integrasi');
    assert.equal(await buyer.locator('#checkout-address').inputValue(), 'Jalan Fixture Nomor 31');
    await buyer.getByText('JNE REG', { exact: true }).first().waitFor();
    const restored = await (await buyer.request.get(base + '/api/auth/session')).json();
    assert.deepEqual(restored.cartItems, [{ variantId: 'var-arkan-blk-m', qty: 1 }]);
    await buyer.getByRole('button', { name: /Pesan Sekarang/ }).click();
    await buyer.waitForURL(/\/pembayaran\//);
    await buyer.getByText('Simulasi Pembayaran (Mode Sandbox)', { exact: true }).click();
    await buyer.getByRole('button', { name: 'Simulasi Berhasil' }).click();
    await buyer.getByText('Pembayaran Terverifikasi', { exact: true }).waitFor();

    const pdp = '/produk/koko-kurta-linen-arkan#ulasan';
    await buyer.goto(base + pdp);
    const reviews = buyer.getByRole('region', { name: 'Ulasan Pembeli' });
    await reviews.getByRole('button', { name: 'Tulis ulasan' }).click();
    await reviews.getByText('Akun Uji', { exact: true }).waitFor();
    const form = reviews.locator('form');
    assert.equal(await form.getByRole('radio', { checked: true }).count(), 0);
    await form.getByRole('button', { name: 'Kirim ulasan' }).click();
    await form.getByRole('alert').getByText('Pilih satu nilai bintang.').waitFor();
    await buyer.keyboard.press('ArrowLeft');
    assert.equal(await form.getByRole('radio', { name: '5 bintang' }).isChecked(), true);
    assert.equal(await form.getByRole('checkbox').count(), 0);
    await form.getByLabel('Tulis pengalaman kamu (opsional)').fill('Kain demo sesuai deskripsi.');
    const { default: sharp } = await import('sharp');
    const photo = await sharp({ create: { width: 16, height: 24, channels: 3, background: 'brown' } }).png().toBuffer();
    await form.getByLabel('Tambah foto (opsional)').setInputFiles({ name: 'kain-fixture.png', mimeType: 'image/png', buffer: photo });
    await form.getByRole('button', { name: 'Kirim ulasan' }).click();
    await reviews.getByText('Ulasan berhasil dikirim. Foto kamu sedang ditinjau.').waitFor();
    const entry = reviews.getByRole('article').filter({ hasText: 'Kain demo sesuai deskripsi.' });
    await entry.getByText('Akun Uji', { exact: true }).waitFor();
    await entry.getByText('Pembelian terverifikasi').waitFor();
    assert.equal(await reviews.getByRole('heading', { name: 'Foto pembeli' }).count(), 0);

    const admin = fixture.addTestAccount('admin');
    await moderator.goto(base + '/masuk');
    await signIn(moderator, admin.email);
    await moderator.getByRole('button', { name: 'Gunakan aplikasi autentikator' }).click();
    await moderator.getByLabel('Kode autentikator').fill(admin.totp.generate());
    await moderator.getByRole('button', { name: 'Verifikasi kode' }).click();
    await moderator.waitForURL(base + '/admin?tab=overview');
    await moderator.getByRole('button', { name: 'Foto Ulasan', exact: true }).click();
    await moderator.getByRole('heading', { name: 'Moderasi foto ulasan' }).waitFor();
    await moderator.getByRole('button', { name: 'Setujui foto' }).click();
    await moderator.getByText('Foto disetujui.', { exact: true }).waitFor();
    await moderator.getByRole('link', { name: 'Lihat toko' }).click();
    await moderator.waitForURL(base + '/');
    await moderator.getByRole('link', { name: 'Kembali ke Dashboard', exact: true }).click();
    await moderator.waitForURL(base + '/admin?tab=review-photos');

    await buyer.reload();
    await reviews.getByRole('heading', { name: 'Foto pembeli' }).waitFor();
    const average = await reviews.getByText(/Persentase ulasan berbintang/).textContent();
    await reviews.getByLabel('Media', { exact: true }).selectOption('photos');
    await reviews.getByText('1 hasil', { exact: true }).waitFor();
    await reviews.getByRole('group', { name: 'Filter bintang' }).getByRole('checkbox', { name: '1 bintang' }).check();
    await reviews.getByText('0 hasil', { exact: true }).waitFor();
    assert.equal(await reviews.getByText(/Persentase ulasan berbintang/).textContent(), average);
    await reviews.getByRole('button', { name: 'Reset filter' }).click();
    await entry.getByRole('button', { name: 'Membantu (0)', exact: true }).click();
    await entry.getByRole('button', { name: 'Membantu (1)', exact: true, pressed: true }).waitFor();
    await entry.getByRole('button', { name: 'Membantu (1)', exact: true }).click();
    await entry.getByRole('button', { name: 'Membantu (0)', exact: true, pressed: false }).waitFor();
    const buyerPhoto = reviews.getByRole('button', { name: 'Buka foto pembeli 1', exact: true });
    await buyerPhoto.click();
    await buyer.getByRole('dialog', { name: 'Galeri foto' }).getByText(/Foto 1 dari 1/).waitFor();
    await buyer.keyboard.press('Escape');
    assert.equal(await buyerPhoto.evaluate((element) => element === document.activeElement), true);
    const pdpWishlist = buyer.getByRole('button', { name: /Simpan.*Arkan.*wishlist/ }).first();
    const wishlistSynced = buyer.waitForResponse((response) => response.url().endsWith('/api/auth/sync') && response.ok());
    await pdpWishlist.click();
    await wishlistSynced;
    assert.deepEqual(await buyer.getByRole('button', { name: /Hapus.*Arkan.*wishlist/ }).first().evaluate((element) => {
      const style = getComputedStyle(element.querySelector('svg')!);
      return [style.fill, style.animationName, element.getAttribute('aria-pressed')];
    }), ['rgb(198, 40, 40)', 'none', 'true']);
    await buyer.goto(base + '/wishlist');
    await buyer.getByRole('button', { name: /Lihat cepat.*Arkan/ }).waitFor();
    const synced = buyer.waitForResponse((response) => response.url().endsWith('/api/auth/sync') && response.ok());
    await buyer.getByRole('button', { name: /Hapus.*Arkan.*wishlist/ }).click();
    await synced;
    assert.equal(await buyer.getByRole('button', { name: 'Jelajahi Koleksi' }).evaluate((element) => element === document.activeElement), true);
    const session = await (await buyer.request.get(base + '/api/auth/session')).json();
    assert.deepEqual(session.wishlistProductIds, []);
  } finally {
    await buyer.close();
    await moderator.close();
  }
});

async function assertRestricted(page: Page, role: 'guest' | 'customer') {
  const dashboard = await page.request.get(base + '/admin', { maxRedirects: 0 });
  assert.equal(dashboard.status(), role === 'guest' ? 302 : 403);
  if (role === 'guest') assert.match(dashboard.headers().location, /^\/masuk(?:\?|$)/);
  assert.equal((await page.request.get(base + '/api/admin/overview')).status(), 403);
}

test('T23.1/2 Home Masuk and Dashboard guards, T25.1 and T26.1–3 responsive quick view, unavailable and changed stock, and wishlist retry', async () => {
  const { db } = await import('../src/server/store');
  fixture.addTestAccount('admin');
  const storeName = 'Toko Demo Batch 2 dan 3 dengan Nama Panjang';
  auth.authChange((state) => { state.installation!.name = storeName; });
  const product = db.getState().products.find((entry) => entry.id === 'prod-arkan')!;
  const changed = product.variants.find((entry) => entry.id === 'var-arkan-blk-m')!;
  const original = changed.stock;
  try {
    for (const width of [320, 375, 390, 768, 769, 1280]) {
      const page = await browser.newPage({
        viewport: { width, height: 820 }, isMobile: width <= 768, hasTouch: width <= 768, reducedMotion: 'reduce',
      });
      try {
        await page.goto(base + '/katalog?q=Arkan');
        await page.getByRole('banner').getByRole('link', { name: storeName, exact: true }).waitFor();
        const trigger = page.getByRole('button', { name: /Lihat cepat.*Arkan/ });
        if (width <= 768) await trigger.tap();
        else await trigger.click();
        const dialog = page.getByRole('dialog', { name: 'Lihat cepat' });
        const rect = await dialog.boundingBox();
        assert.ok(rect);
        assert.ok(rect.width <= width && rect.x >= 0);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        if (width <= 768) assert.equal(Math.round(rect.y + rect.height), 820);
        else assert.ok(rect.y > 0 && rect.width < width);
        assert.ok(await dialog.getByRole('link', { name: 'Lihat detail lengkap' }).isVisible());
        if (width === 390) {
          await dialog.getByRole('link', { name: 'Lihat detail lengkap' }).tap();
          await page.waitForURL(base + '/produk/koko-kurta-linen-arkan');
          await dialog.waitFor({ state: 'hidden' });
          continue;
        }
        if (width === 375) {
          await dialog.getByLabel('Warna').selectOption('Hitam Arang');
          await dialog.getByLabel('Ukuran').selectOption('M');
          changed.stock = changed.reserved;
          await dialog.getByRole('button', { name: 'Tambah ke keranjang' }).tap();
          await dialog.getByRole('alert').getByText(/Stok berubah/).waitFor();
          assert.ok(await dialog.isVisible());
          assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('fazch:v1:cart') || '{}').data?.length ?? 0), 0);
          changed.stock = original;
        }
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(await trigger.evaluate((element) => element === document.activeElement), true);
      } finally {
        await page.close();
      }
    }

    const page = await browser.newPage();
    const account = fixture.addTestAccount('user');
    try {
      await page.goto(base + '/');
      await assertRestricted(page, 'guest');
      await page.getByRole('link', { name: 'Masuk atau Akun' }).click();
      await signIn(page, account.email);
      await page.waitForURL(base + '/', { timeout: 5000 });
      assert.equal((await (await page.request.get(base + '/api/auth/session')).json()).status, 'customer');
      await assertRestricted(page, 'customer');
      await page.goto(base + '/produk/koko-kurta-linen-arkan');
      let mockFailure = true;
      await page.route('**/api/auth/sync', (route) => mockFailure ? route.fulfill({ status: 503 }) : route.continue());
      const toggle = page.locator('button[data-wishlist-toggle]').first();
      await toggle.click();
      const retry = page.getByRole('button', { name: 'Coba lagi', exact: true });
      await retry.waitFor();
      const animation = await toggle.locator('svg').evaluate((svg) => getComputedStyle(svg).animationDuration);
      assert.equal(animation, '0.16s');
      mockFailure = false;
      const response = page.waitForResponse((result) => result.url().endsWith('/api/auth/sync') && result.ok());
      await retry.click();
      await response;
      await page.reload();
      await page.getByRole('button', { name: /Hapus.*Arkan.*wishlist/ }).first().waitFor();
    } finally {
      await page.close();
    }
  } finally {
    changed.stock = original;
  }
});

test('T27.1 full-screen gallery keyboard, touch swipe, pinch, pan and one-photo fallback', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    await page.goto(base + '/produk/koko-kurta-linen-arkan');
    await page.getByRole('button', { name: 'Foto 2', exact: true }).tap();
    const trigger = page.getByRole('button', { name: 'Buka galeri foto' });
    await trigger.tap();
    const dialog = page.getByRole('dialog', { name: 'Galeri foto' });
    await dialog.getByText(/Foto 2 dari 3/).waitFor();
    const cdp = await page.context().newCDPSession(page);
    const stage = dialog.getByRole('button', { name: 'Perbesar foto' });
    const box = (await stage.boundingBox())!;
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + 60, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 65, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await dialog.getByText(/Foto 3 dari 3/).waitFor();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 25, y, id: 0 }, { x: x + 25, y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 60, y, id: 0 }, { x: x + 60, y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await dialog.getByRole('group', { name: 'Geser foto' }).waitFor();
    await dialog.getByRole('button', { name: 'Geser ke kanan' }).tap();
    const transform = await dialog.locator('button[aria-label="Atur ulang zoom foto"] > div').getAttribute('style');
    assert.match(transform ?? '', /translate\(45px, 0px\)/);
    await dialog.getByRole('button', { name: 'Atur ulang zoom', exact: true }).tap();
    await dialog.getByText('Foto 3 dari 3 · 100%').waitFor();
    await dialog.getByRole('button', { name: 'Perbesar foto' }).focus();
    await page.keyboard.press('ArrowLeft');
    await dialog.getByText('Foto 2 dari 3 · 100%').waitFor();
    await page.keyboard.press('Enter');
    await dialog.getByText('Foto 2 dari 3 · 200%').waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await trigger.evaluate((element) => element === document.activeElement), true);

    await page.route('**/*', (route) => route.request().resourceType() === 'image' ? route.abort() : route.continue());
    await page.goto(base + '/produk/peci-mikihat-katun-sulaiman');
    await trigger.tap();
    await dialog.getByText(/Foto 1 dari 1/).waitFor();
    assert.equal(await dialog.getByRole('button', { name: 'Foto berikutnya' }).count(), 0);
    await dialog.getByRole('img', { name: /Sulaiman/ }).waitFor();
    await dialog.getByRole('button', { name: 'Tutup galeri' }).tap();
  } finally {
    await page.close();
  }
});

test('T26.1/3 quick view stays available on sold-out Home cards and preserves later catalog pages', async () => {
  const { db } = await import('../src/server/store');
  const state = db.getState();
  const original = state.products;
  const arkan = original.find((product) => product.id === 'prod-arkan')!;
  const clones = Array.from({ length: 7 }, (_, index) => ({
    ...structuredClone(arkan), id: 'fixture-quick-' + index, slug: 'fixture-quick-' + index,
    name: 'Fixture Arkan ' + index, basePrice: arkan.basePrice + index + 1, reviews: [],
    variants: (index === 6 ? arkan.variants.slice(0, 1) : arkan.variants).map((variant, position) => ({
      ...variant, id: `fixture-quick-${index}-v${position}`, productId: 'fixture-quick-' + index,
    })),
  }));
  const sold = { ...structuredClone(arkan), variants: arkan.variants.map((variant) => ({ ...variant, stock: 0, reserved: 0 })) };
  state.products = [sold, ...original.filter((product) => product !== arkan)];
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  try {
    await page.goto(base + '/');
    await page.getByRole('region', { name: 'Produk Terbaru' }).getByRole('button', { name: /Lihat cepat.*Arkan/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Lihat cepat' });
    await dialog.getByText('Habis', { exact: true }).waitFor();
    assert.equal(await dialog.getByRole('button', { name: 'Tambah ke keranjang' }).isDisabled(), true);
    await dialog.getByRole('link', { name: 'Lihat detail lengkap' }).click();
    await page.waitForURL(base + '/produk/koko-kurta-linen-arkan');
    await dialog.waitFor({ state: 'hidden' });

    state.products = [...original, ...clones];
    const catalog = base + '/katalog?q=Arkan&urut=termurah&hal=2';
    await page.goto(catalog);
    const second = page.getByRole('navigation', { name: 'Navigasi halaman katalog' }).getByRole('button', { name: '2', exact: true });
    await second.waitFor();
    assert.equal(await second.getAttribute('aria-current'), 'page');
    const trigger = page.getByRole('button', { name: 'Lihat cepat Fixture Arkan 6' });
    await trigger.scrollIntoViewIfNeeded();
    const position = await page.evaluate(() => scrollY);
    assert.ok(position > 0);
    await trigger.click();
    assert.equal(await dialog.getByLabel('Warna').inputValue(), arkan.variants[0].colorName);
    assert.equal(await dialog.getByLabel('Ukuran').inputValue(), arkan.variants[0].size);
    await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
    assert.equal(page.url(), catalog);
    assert.equal(await second.getAttribute('aria-current'), 'page');
    assert.equal(await page.evaluate(() => scrollY), position);
    assert.equal(await trigger.evaluate((element) => element === document.activeElement), true);

    await trigger.click();
    await trigger.evaluate((element) => element.remove());
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'H1');
  } finally {
    state.products = original;
    await page.close();
  }
});

test('Legacy session hides unsupported reset and persistent login', async () => {
  const page = await browser.newPage();
  try {
    await page.route('**/api/auth/session', route => route.fulfill({ json: { status: 'guest', verificationRequired: false } }));
    await page.goto(base + '/masuk?mode=reset');
    await page.getByRole('heading', { name: 'Masuk', exact: true }).waitFor();
    assert.equal(await page.getByText(/Lupa kata sandi|Kirim tautan reset|Tetap masuk/).count(), 0);
    await page.goto(base + '/atur-ulang-sandi');
    await page.getByText('Tautan ini tidak tersedia.').waitFor();
    assert.equal(await page.getByText('Minta tautan baru').count(), 0);
  } finally {
    await page.close();
  }
});

test('T23.3/5 email links distinguish service failures from invalid tokens', async () => {
  for (const [path, endpoint, width] of [
    ['/atur-ulang-sandi', 'session', 390],
    ['/verifikasi-email', 'verify/inspect', 1280],
  ] as const) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      await page.route('**/api/auth/' + endpoint, route => route.fulfill({ status: 503 }));
      await page.goto(base + path + '#fixture');
      await page.getByText(/Tautan belum bisa diperiksa/).waitFor({ timeout: 5000 });
      assert.equal(page.url(), base + path);
      assert.equal(await page.getByText(/Memeriksa tautan|Minta tautan baru/).count(), 0);
      await page.getByRole('link', { name: 'Kembali ke Masuk' }).click();
      await page.waitForURL(base + '/masuk');
    } finally {
      await page.close();
    }
  }
});

test('Item 62 Arkan PDP lens follows the mouse and preserves gallery activation', async () => {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({ hasTouch: mobile, isMobile: mobile,
      viewport: { width: mobile ? 390 : 1440, height: 1050 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    try {
      // A wide second photo makes an incorrect horizontal cover crop visible.
      await page.route('**/cat_muslim_pria_*.jpg', route => route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400"><rect x="500" width="200" height="400" fill="red"/></svg>',
      }));
      await page.goto(base + '/katalog?q=Arkan');
      const link = page.locator('article a[href="/produk/koko-kurta-linen-arkan"]').first();
      if (mobile) await link.tap();
      else {
        await link.hover();
        assert.equal(await page.locator('body > div.fazch-media-shadow, article canvas').count(), 0);
        await link.click();
      }
      const gallery = page.getByRole('button', { name: 'Buka galeri foto' });
      const lens = gallery.locator('canvas');
      const close = page.getByRole('button', { name: 'Tutup galeri' });
      await gallery.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const scroll = await page.evaluate(() => scrollY);
      if (mobile) {
        await gallery.dispatchEvent('pointermove', { pointerType: 'touch' });
        assert.equal(await lens.isVisible(), false);
        await gallery.tap();
      } else {
        const photo = gallery.locator('img');
        await photo.evaluate(img => (img as HTMLImageElement).decode());
        const box = (await gallery.boundingBox())!;
        const move = (f: number) => page.mouse.move(box.x + f * box.width, box.y + f * box.height);
        for (const fraction of [.03, .5, .97]) {
          await move(fraction);
          await lens.waitFor();
          await page.waitForFunction(f => {
            const canvas = document.querySelector('button canvas')!;
            const r = canvas.getBoundingClientRect();
            const p = canvas.parentElement!.getBoundingClientRect();
            return r.width > 0 && Math.abs(r.width - r.height) < 1 &&
              Math.abs(r.left - p.left - Math.min(p.width - r.width, Math.max(0, f * p.width - r.width / 2))) < 2 &&
              Math.abs(r.top - p.top - Math.min(p.height - r.height, Math.max(0, f * p.height - r.height / 2))) < 2;
          }, fraction);
        }
        await page.keyboard.press('Escape');
        await move(.5);
        await lens.waitFor({ state: 'hidden' });
        await page.mouse.move(0, 0);
        for (const type of ['blur', 'scroll']) {
          for (const f of [.2, .7, .5]) await move(f);
          await lens.waitFor();
          await page.evaluate(name => window.dispatchEvent(new Event(name)), type);
          await lens.waitFor({ state: 'hidden' });
        }
        await move(.45);
        await lens.waitFor();
        await page.mouse.move(0, 0);
        await lens.waitFor({ state: 'hidden' });
        await gallery.press('Enter');
      }
      await close.waitFor();
      if (mobile) await close.tap();
      else await page.keyboard.press('Escape');
      await close.waitFor({ state: 'hidden' });
      assert.ok(await gallery.evaluate(el => el === document.activeElement));
      assert.equal(await page.evaluate(() => scrollY), scroll);
      if (!mobile) {
        await page.getByRole('button', { name: 'Pilih warna Cokelat Tanah' }).click();
        await gallery.locator('img[src*="cat_muslim"]').evaluate(img => (img as HTMLImageElement).decode());
        const box = (await gallery.boundingBox())!;
        await gallery.hover({ position: { x: box.width * .25, y: box.height / 2 } });
        await lens.waitFor();
        assert.deepEqual(await lens.evaluate(c => {
          const canvas = c as HTMLCanvasElement;
          return [...canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data];
        }), [255, 0, 0, 255]);
        await gallery.click();
        await close.waitFor();
      }
    } finally { await page.close(); }
  }
});
