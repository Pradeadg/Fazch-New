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
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

async function latestMail(email: string, subject: string): Promise<string> {
  const file = join(dataDir, 'auth-mail.jsonl');
  for (let attempts = 0; attempts < 30; attempts++) {
    if (fs.existsSync(file)) {
      const rows = fs.readFileSync(file, 'utf8').trim().split('\n').reverse();
      const match = rows.map((row) => JSON.parse(row)).find((row) => row.email === email && row.subject === subject);
      if (match) return match.url;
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

test('T23.3/5 verification and reset email use the sink and redeem on user confirmation', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const email = 'browser-new@fazch.test';
  try {
    await page.goto(base + '/masuk');
    await page.getByRole('button', { name: 'Buat akun', exact: true }).click();
    await page.getByRole('textbox', { name: 'Nama lengkap' }).fill('Pembeli Browser');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
    await page.getByRole('textbox', { name: 'Nomor WhatsApp' }).fill('081234567890');
    await page.locator('input[name=password]').fill(fixture.FIXTURE_PASSWORD);
    await page.getByRole('button', { name: 'Buat akun', exact: true }).click();
    await page.getByRole('heading', { name: 'Verifikasi email kamu' }).waitFor();
    await page.goto(await latestMail(email, 'Verifikasi email FAZCH'));
    await page.getByRole('button', { name: 'Verifikasi email', exact: true }).click();
    await page.getByText('Email berhasil diverifikasi.').waitFor();
    await page.getByRole('link', { name: 'Kembali ke Masuk' }).click();
    await page.getByRole('button', { name: 'Lupa kata sandi?' }).click();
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
    assert.deepEqual(await (await page.request.get(base + '/api/auth/session')).json(), { status: 'guest' });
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
  } finally {
    await desktop.close();
    await mobile?.close();
    await candidate?.close();
  }
});
