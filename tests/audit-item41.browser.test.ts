import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import { chromium, type Browser, type Page } from 'playwright-core';
import { build } from 'vite';
import { useTempDataDir } from '../src/server/testDataDir';

const buildDir = fs.mkdtempSync(join(tmpdir(), 'fazch-item41-browser-'));
let dataDir: string;
let server: Server;
let browser: Browser;
let base: string;
let fixture: typeof import('../src/server/authTestFixture');
let dbModule: typeof import('../src/server/store');

before(async () => {
  for (const name of Object.keys(process.env)) {
    if (/^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|GEMINI_|VERCEL|FAZCH_DATA_DIR$)/.test(name)) {
      delete process.env[name];
    }
  }
  process.env.DOTENV_CONFIG_PATH = join(buildDir, 'no-dotenv');
  dataDir = useTempDataDir();
  const keyFile = join(dataDir, 'test-operator.key');
  fs.writeFileSync(keyFile, 'A'.repeat(43));
  process.env.FAZCH_OPERATOR_KEY_FILE = keyFile;

  const { createApp } = await import('../server');
  fixture = await import('../src/server/authTestFixture');
  dbModule = await import('../src/server/store');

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

async function assertNoOverflow(page: Page, expectedWidth: number, label: string) {
  const dims = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert.equal(dims.clientWidth, expectedWidth, `${label} clientWidth`);
  assert.equal(dims.scrollWidth, expectedWidth, `${label} scrollWidth`);
}

async function signInAdmin(page: Page) {
  const admin = fixture.addTestAccount('admin');
  await page.goto(base + '/masuk');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(admin.email);
  await page.locator('input[name=password]').fill(fixture.FIXTURE_PASSWORD);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.getByRole('button', { name: 'Gunakan aplikasi autentikator' }).click();
  await page.getByLabel('Kode autentikator').fill(admin.totp.generate());
  await page.getByRole('button', { name: 'Verifikasi kode' }).click();
  await page.waitForURL(base + '/admin?tab=overview');
}

test('T28.1 PDP reviews omit manual topics, auto-assign Indonesian topics, and use Tokopedia-style layout', async () => {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const mobile = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const consoleErrors: string[] = [];
  desktop.on('pageerror', (e) => consoleErrors.push(e.message));
  mobile.on('pageerror', (e) => consoleErrors.push(e.message));

  try {
    await desktop.goto(base + '/produk/koko-kurta-linen-arkan#ulasan');
    const reviews = desktop.getByRole('region', { name: 'Ulasan Pembeli' });
    await reviews.getByRole('button', { name: 'Tulis ulasan' }).click();
    const form = reviews.locator('form');
    await form.waitFor();
    assert.equal(await form.getByRole('checkbox').count(), 0);
    await form.getByRole('radio', { name: '5 bintang' }).check({ force: true });
    await form.getByLabel('Tulis pengalaman kamu (opsional)').fill('Bahan adem dipakai dan kurir cepat sampai tujuan.');
    await form.getByRole('button', { name: 'Kirim ulasan' }).click();
    await reviews.getByText('Ulasan berhasil dikirim.').waitFor();

    const article = reviews.getByRole('article').filter({ hasText: 'Bahan adem dipakai' });
    await article.getByText('Kualitas barang · Pengiriman').waitFor();

    // Desktop layout: summary above, filter aside on left separated from list on right
    const filterAside = reviews.getByRole('complementary', { name: 'Filter ulasan' });
    await filterAside.waitFor();
    const asideBox = await filterAside.boundingBox();
    const articleBox = await article.boundingBox();
    assert.ok(asideBox && articleBox && asideBox.x + asideBox.width <= articleBox.x);
    await assertNoOverflow(desktop, 1440, 'pdp-reviews-desktop');

    // Mobile layout: single Filter trigger button opens sheet dialog, zero overflow
    await mobile.goto(base + '/produk/koko-kurta-linen-arkan#ulasan');
    const mReviews = mobile.getByRole('region', { name: 'Ulasan Pembeli' });
    assert.equal(await mReviews.getByRole('complementary', { name: 'Filter ulasan' }).count(), 0);
    const filterBtn = mReviews.getByRole('button', { name: /^Filter/ });
    await filterBtn.waitFor();
    const btnBox = await filterBtn.boundingBox();
    assert.ok(btnBox && btnBox.height >= 44 && btnBox.width >= 44);
    await filterBtn.tap();
    const dialog = mobile.getByRole('dialog', { name: 'Filter ulasan' });
    await dialog.waitFor();
    await dialog.getByRole('checkbox', { name: 'Pengiriman' }).check();
    await dialog.getByRole('button', { name: /Lihat 1 ulasan/ }).tap();
    await dialog.waitFor({ state: 'hidden' });
    await mReviews.getByText('1 hasil', { exact: true }).waitFor();
    await assertNoOverflow(mobile, 375, 'pdp-reviews-mobile');
    assert.deepEqual(consoleErrors, []);
  } finally {
    await desktop.close();
    await mobile.close();
  }
});

test('T28.2 Guest wishlist redirects to Masuk, cancels without saving, saves idempotently on login, and preserves legacy items', async () => {
  const user = fixture.addTestAccount('user');
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  try {
    const catalogUrl = '/katalog?momen=formal&q=Arkan';
    await page.goto(base + catalogUrl);
    const cardBtn = page.getByRole('button', { name: /Simpan.*Arkan.*wishlist/ }).first();
    await cardBtn.click();
    await page.waitForURL((url) => url.pathname === '/masuk' && url.searchParams.get('wishlist') === 'prod-arkan');

    // Wrong password does not save
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(user.email);
    await page.locator('input[name=password]').fill('Wrong-pass-123');
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await page.getByRole('alert').waitFor();

    // Navigating away (cancel) does not save
    await page.goto(base + catalogUrl);
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('fazch:v1:wishlist') || '{"data":[]}').data),
      []
    );
    assert.equal(await page.getByRole('button', { name: /Simpan.*Arkan.*wishlist/ }).first().getAttribute('aria-pressed'), 'false');

    // Seed legacy local wishlist item safely, reload so StoreContext reads it, then click wishlist -> login -> both saved idempotently + returned to origin
    await page.evaluate(() => {
      localStorage.setItem('fazch:v1:wishlist', JSON.stringify({ version: 1, data: ['prod-rayyan'] }));
    });
    await page.reload();
    await page.getByRole('button', { name: /Simpan.*Arkan.*wishlist/ }).first().click();
    await page.waitForURL((url) => url.pathname === '/masuk');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(user.email);
    await page.locator('input[name=password]').fill(fixture.FIXTURE_PASSWORD);
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await page.waitForURL(base + catalogUrl);

    await page.getByRole('button', { name: /Hapus.*Arkan.*wishlist/ }).first().waitFor();
    const session = await (await page.request.get(base + '/api/auth/session')).json();
    assert.equal(session.wishlistProductIds.filter((id: string) => id === 'prod-arkan').length, 1);
    assert.ok(session.wishlistProductIds.includes('prod-rayyan'));

    // Logout, then trigger guest wishlist on the same already-saved product -> idempotent (still 1 copy)
    await page.request.post(base + '/api/auth/logout', { headers: { Origin: base } });
    await page.goto(base + catalogUrl);
    await page.getByRole('button', { name: /Simpan.*Arkan.*wishlist/ }).first().click();
    await page.waitForURL((url) => url.pathname === '/masuk');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(user.email);
    await page.locator('input[name=password]').fill(fixture.FIXTURE_PASSWORD);
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await page.waitForURL(base + catalogUrl);
    const sessionAfterRepeat = await (await page.request.get(base + '/api/auth/session')).json();
    assert.equal(sessionAfterRepeat.wishlistProductIds.filter((id: string) => id === 'prod-arkan').length, 1);

    // Privacy page reflects updated wishlist/local notice
    await page.goto(base + '/privasi');
    await page.getByText(/Daftar wishlist baru disimpan pada akun setelah kamu Masuk/).waitFor();
  } finally {
    await page.close();
  }
});

test('T28.3 Footer omits Admin badge and Contact location card validates embedded map + fallback', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const originalSettings = { ...dbModule.db.getState().settings };
  try {
    await page.goto(base + '/kontak');
    assert.equal(await page.getByRole('contentinfo').getByRole('link', { name: 'Admin', exact: true }).count(), 0);

    const mapFrame = page.locator('iframe[title*="Peta lokasi"]');
    await mapFrame.waitFor();
    const src = await mapFrame.getAttribute('src');
    assert.ok(src?.startsWith('https://www.google.com/maps?q=') && src.includes('output=embed'));
    const mapsLink = page.getByRole('link', { name: 'Buka Google Maps' });
    await mapsLink.waitFor();
    const card = mapFrame.locator('xpath=ancestor::div[contains(@class,"rounded-2xl")]');
    assert.equal(await card.getByRole('link', { name: 'Buka Google Maps' }).count(), 1);

    // Invalid/empty map settings fall back cleanly without guessing location
    dbModule.db.getState().settings.contactMapUrl = 'javascript:alert(1)';
    dbModule.db.getState().settings.contactAddress = '';
    await page.reload();
    assert.equal(await page.locator('iframe[title*="Peta lokasi"]').count(), 0);
    await page.getByText('Pratinjau peta belum tersedia').waitFor();
    assert.equal(await page.getByRole('link', { name: 'Buka Google Maps' }).count(), 0);
  } finally {
    dbModule.db.getState().settings = originalSettings;
    await page.close();
  }
});

test('T28.4/5/6 Admin Katalog toggles, Admin Konten list-first flows, and Settings right subnav / mobile dropdown', async () => {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const mobile = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    // Desktop Admin session
    await signInAdmin(desktop);

    // T28.4: Products Daftar/Kartu toggle preserves search & shows 4 columns on desktop
    await desktop.goto(base + '/admin?tab=products');
    await desktop.getByLabel('Cari produk').fill('Arkan');
    const cardToggle = desktop.getByRole('button', { name: 'Kartu', exact: true });
    const listToggle = desktop.getByRole('button', { name: 'Daftar', exact: true });
    assert.equal(await listToggle.getAttribute('aria-pressed'), 'true');
    const toggleBox = await cardToggle.boundingBox();
    assert.ok(toggleBox && toggleBox.height >= 44);
    await cardToggle.click();
    assert.equal(await cardToggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await desktop.getByLabel('Cari produk').inputValue(), 'Arkan');
    const gridCols = await desktop.locator('div.grid.xl\\:grid-cols-4').evaluate((el) =>
      getComputedStyle(el).gridTemplateColumns.split(' ').length
    );
    assert.equal(gridCols, 4);
    await assertNoOverflow(desktop, 1440, 'admin-products-card-desktop');

    // T28.4: Bundles & Categories toggle
    for (const [tab, createLabel] of [['bundles', 'Buat Paket Hemat'], ['categories', 'Tambah Kategori']] as const) {
      await desktop.goto(base + `/admin?tab=${tab}`);
      await desktop.getByRole('button', { name: 'Kartu', exact: true }).click();
      const fourColCount = await desktop.locator('div.grid.xl\\:grid-cols-4').evaluate((el) =>
        getComputedStyle(el).gridTemplateColumns.split(' ').length
      );
      assert.equal(fourColCount, 4);
      await desktop.getByRole('button', { name: createLabel }).click();
      await desktop.locator('form').waitFor();
      await desktop.getByRole('button', { name: 'Batal' }).click();
    }

    // T28.5: Banners, Lookbooks, Blog open as compact lists; editor opens only via Tambah/Ubah; guard works
    for (const [tab, addName, dirtySelector] of [
      ['banners', 'Tambah Hero Utama', '#banner-title'],
      ['lookbooks', 'Tambah Inspirasi Gaya', '#lookbook-title'],
      ['blog', 'Tulis Artikel Baru', '#blog-title'],
    ] as const) {
      await desktop.goto(base + `/admin?tab=${tab}`);
      assert.equal(await desktop.locator('form').count(), 0);
      await desktop.getByRole('button', { name: addName }).click();
      await desktop.locator('form').waitFor();
      if (tab === 'blog') {
        await desktop.getByRole('toolbar', { name: 'Format teks artikel' }).waitFor();
        const options = await desktop.locator('#blog-status option').allTextContents();
        assert.deepEqual(options, ['Draf', 'Terjadwal', 'Terbit']);
      }
      await desktop.locator(dirtySelector).fill('Perubahan Belum Disimpan');
      await desktop.getByRole('button', { name: 'Kembali ke Daftar' }).click();
      await desktop.getByRole('dialog').waitFor();
      await desktop.getByRole('button', { name: 'Buang', exact: true }).click();
      assert.equal(await desktop.locator('form').count(), 0);
    }

    // T28.6: Settings desktop right subnav + unsaved guard
    await desktop.goto(base + '/admin?tab=settings');
    const rightSubnav = desktop.getByRole('complementary', { name: 'Navigasi pengaturan' });
    await rightSubnav.waitFor();
    const navBox = await rightSubnav.boundingBox();
    const formBox = await desktop.locator('form').first().boundingBox();
    assert.ok(navBox && formBox && navBox.x > formBox.x);
    await desktop.locator('#set-hours').fill('Setiap hari 08.00 - 20.00');
    await rightSubnav.getByRole('tab', { name: 'Pengumuman & Bahan' }).click();
    await desktop.getByRole('dialog').waitFor();
    await desktop.getByRole('button', { name: 'Buang', exact: true }).click();
    await desktop.getByRole('heading', { name: 'Bilah Pengumuman Atas' }).waitFor();
    await rightSubnav.getByRole('tab', { name: 'Akses Pemilik' }).click();
    await desktop.getByRole('heading', { name: 'Serah terima kepemilikan' }).waitFor();

    // Mobile Admin checks (overflow + Settings dropdown + 1-col blog editor)
    await signInAdmin(mobile);
    await mobile.goto(base + '/admin?tab=products');
    await mobile.getByRole('button', { name: 'Kartu', exact: true }).tap();
    await assertNoOverflow(mobile, 375, 'admin-products-card-mobile');

    await mobile.goto(base + '/admin?tab=blog');
    await mobile.getByRole('button', { name: 'Tulis Artikel Baru' }).tap();
    await mobile.getByRole('button', { name: 'Simpan Artikel' }).waitFor();
    await assertNoOverflow(mobile, 375, 'admin-blog-editor-mobile');
    await mobile.getByRole('button', { name: 'Kembali ke Daftar' }).tap();

    await mobile.goto(base + '/admin?tab=settings');
    const select = mobile.locator('#settings-subnav-mobile');
    await select.waitFor();
    const selectBox = await select.boundingBox();
    assert.ok(selectBox && selectBox.height >= 44);
    await select.selectOption('users');
    await mobile.getByRole('heading', { name: 'Serah terima kepemilikan' }).waitFor();
    await assertNoOverflow(mobile, 375, 'admin-settings-mobile');
  } finally {
    await desktop.close();
    await mobile.close();
  }
});
