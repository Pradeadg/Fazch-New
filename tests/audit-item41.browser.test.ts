import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import { chromium, type Browser, type Locator, type Page } from 'playwright-core';
import { build } from 'vite';
import { useTempDataDir } from '../src/server/testDataDir';
import { isBannerActiveInSlot } from '../src/utils/adminMetrics';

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

async function assertTouchTargetsNoOverlap(controls: Locator, label: string) {
  const boxes = await controls.evaluateAll((elements) =>
    elements.map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return {
        name: el.getAttribute('aria-label') || el.textContent?.trim() || el.tagName,
        x,
        y,
        width,
        height,
      };
    })
  );
  assert.ok(boxes.length > 0, `${label} count`);
  for (const box of boxes) {
    assert.ok(box.width >= 44 && box.height >= 44, `${label} target < 44x44: ${JSON.stringify(box)}`);
  }
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      const separated =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y;
      assert.ok(separated, `${label} overlap between ${a.name} and ${b.name}`);
    }
  }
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

test('T28.4/5/6 Admin Katalog toggles, focused content editors, and contextual subnav on desktop and mobile', async () => {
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
      if (tab === 'bundles') {
        const firstCard = desktop.locator('article').first();
        await assertTouchTargetsNoOverlap(firstCard.locator('div.relative button'), 'bundles-card-desktop');
        await assertNoOverflow(desktop, 1440, 'admin-bundles-card-desktop');
        const toggleBtn = firstCard.locator('div.relative button').first();
        const beforeText = (await toggleBtn.innerText()).trim();
        await toggleBtn.click();
        const expectedAfter = beforeText === 'Aktif' ? 'Disembunyikan' : 'Aktif';
        await firstCard.getByRole('button', { name: expectedAfter, exact: true }).waitFor();
        await firstCard.getByRole('button', { name: expectedAfter, exact: true }).click();
        await firstCard.getByRole('button', { name: beforeText, exact: true }).waitFor();
      }
      await desktop.getByRole('button', { name: createLabel }).click();
      await desktop.locator('form').waitFor();
      await desktop.getByRole('button', { name: 'Batal' }).click();
    }

    // T28.5: Banners, Lookbooks, Blog open as compact lists; Tambah/Ubah open focused stepped editors
    // 1) Hero & Banner: Add, step forward/back preserving inputs, validation, formSlot vs shell subnav, Save, Edit, Cancel/Discard
    await desktop.goto(base + '/admin?tab=banners');
    assert.equal(await desktop.locator('form').count(), 0);
    await desktop.getByRole('button', { name: 'Tambah Hero Utama' }).click();
    await desktop.locator('form').waitFor();
    const bannerSteps = desktop.getByRole('navigation', { name: 'Tahapan editor banner' });
    const bannerTextStep = bannerSteps.getByRole('button', { name: /Teks & Pratinjau/ });
    assert.ok(await bannerTextStep.isDisabled(), 'preset media must not unlock a jump from position to text');
    // Step 1 only shows slot selection, not media uploader or title input
    assert.equal(await desktop.locator('#banner-title').count(), 0);
    assert.equal(await desktop.getByRole('radio', { name: /Hero Utama/ }).getAttribute('aria-checked'), 'true');
    // Changing formSlot in Step 1 does NOT mutate shell subnav active slot
    await desktop.getByRole('radio', { name: /Banner Promo/ }).click();
    const bannerSubnav = desktop.getByRole('complementary', { name: 'Navigasi Hero & Banner' });
    assert.equal(await bannerSubnav.getByRole('tab', { name: /Hero Utama/ }).getAttribute('aria-selected'), 'true');
    await desktop.getByRole('radio', { name: /Hero Utama/ }).click();

    await desktop.getByRole('button', { name: /Lanjut: Media & Crop/ }).click();
    // Step 2 only shows media uploader (no slot radios, no #banner-title)
    assert.equal(await desktop.locator('#banner-title').count(), 0);
    assert.equal(await desktop.getByRole('radio', { name: /Hero Utama/ }).count(), 0);
    await desktop.getByRole('button', { name: 'Potong Gambar' }).waitFor();

    const photoField = desktop.getByLabel('Tautan Foto', { exact: true });
    await desktop.getByRole('button', { name: /tempel link/ }).click();
    const uploadResponse = desktop.waitForResponse((res) => res.url().endsWith('/api/admin/upload') && res.ok());
    await desktop.locator('form input[type=file][accept*="image"]').setInputFiles(
      'public/assets/images/hero_fazch_editorial_1795944070562.jpg'
    );
    const uploaded = await (await uploadResponse).json();
    const photoFieldId = await photoField.getAttribute('id');
    assert.ok(photoFieldId);
    await desktop.waitForFunction(
      ({ id, url }) => (document.getElementById(id) as HTMLInputElement | null)?.value === url,
      { id: photoFieldId, url: uploaded.url },
    );
    await desktop.getByRole('button', { name: 'Potong Gambar' }).click();
    const cropDialog = desktop.getByRole('dialog', { name: 'Potong & Atur Posisi Gambar' });
    const cropResponse = desktop.waitForResponse((res) => res.url().endsWith('/api/admin/upload') && res.ok());
    await cropDialog.getByRole('button', { name: 'Terapkan Potongan' }).click();
    await cropResponse;
    await cropDialog.waitFor({ state: 'hidden' });
    const croppedPhoto = await photoField.inputValue();
    assert.match(croppedPhoto, /^\/uploads\//);
    assert.notEqual(croppedPhoto, uploaded.url);

    await desktop.getByRole('button', { name: /Lanjut: Teks & Pratinjau/ }).click();
    await desktop.locator('#banner-title').waitFor();
    const bannerDraft = {
      title: 'Hero Uji Bertahap',
      subtitle: 'Subjudul tetap terjaga saat kembali',
      'cta-label': 'Baca Koleksi Uji',
      'cta-url': '/katalog?kategori=muslim-anak',
      eyebrow: 'Draf Label Banner',
      starts: '2026-02-01',
      ends: '2028-11-30',
      sort: '27',
    };
    await desktop.getByRole('button', { name: 'Pengaturan Lanjutan' }).click();
    for (const [field, value] of Object.entries(bannerDraft)) {
      await desktop.locator(`#banner-${field}`).fill(value);
    }
    // Back without losing inputs
    await desktop.getByRole('button', { name: 'Kembali', exact: true }).click();
    await desktop.getByRole('button', { name: 'Potong Gambar' }).waitFor();
    await desktop.getByRole('button', { name: /Lanjut: Teks & Pratinjau/ }).click();
    assert.equal(await desktop.locator('#banner-title').inputValue(), 'Hero Uji Bertahap');
    assert.equal(await desktop.locator('#banner-subtitle').inputValue(), 'Subjudul tetap terjaga saat kembali');
    for (const slot of [/Hero Utama/, /Kartu Kategori/, /Hero Utama/]) {
      await bannerSteps.getByRole('button', { name: /Posisi Tayang/ }).click();
      await desktop.getByRole('radio', { name: slot }).click();
      await bannerSteps.getByRole('button', { name: /Media & Crop/ }).click();
      await desktop.getByRole('button', { name: /tempel link/ }).click();
      assert.equal(await photoField.inputValue(), croppedPhoto);
      await bannerSteps.getByRole('button', { name: /Posisi Tayang/ }).click();
      await bannerTextStep.click();
      await desktop.getByRole('button', { name: 'Pengaturan Lanjutan' }).click();
      for (const [field, value] of Object.entries(bannerDraft)) {
        assert.equal(await desktop.locator(`#banner-${field}`).inputValue(), value, `banner ${field} in ${slot}`);
      }
    }
    // Validation on empty title
    await desktop.locator('#banner-title').fill('');
    await desktop.getByRole('button', { name: 'Simpan Banner' }).click();
    await desktop.getByRole('alert').filter({ hasText: 'Isi judul utama banner' }).waitFor();
    // Save new banner
    await desktop.locator('#banner-title').fill('Hero Uji Bertahap');
    await desktop.getByRole('button', { name: 'Simpan Banner' }).click();
    await desktop.getByRole('heading', { name: 'Hero Uji Bertahap' }).waitFor();
    assert.equal(await desktop.locator('form').count(), 0);
    // Edit path + discard guard
    const createdBannerRow = desktop.locator('div.rounded-2xl').filter({ hasText: 'Hero Uji Bertahap' }).first();
    await createdBannerRow.getByRole('button', { name: 'Ubah' }).click();
    await desktop.locator('form').waitFor();
    await desktop.getByRole('button', { name: /Lanjut: Media & Crop/ }).click();
    await desktop.getByRole('button', { name: /Lanjut: Teks & Pratinjau/ }).click();
    await desktop.locator('#banner-title').fill('Perubahan Belum Disimpan');
    await desktop.getByRole('button', { name: 'Kembali ke Daftar' }).click();
    await desktop.getByRole('dialog').waitFor();
    await desktop.getByRole('button', { name: 'Buang', exact: true }).click();
    assert.equal(await desktop.locator('form').count(), 0);

    // 2) Inspirasi Gaya: Add, step 1 -> step 2 -> back preserving inputs -> validation -> save -> Edit + discard
    await desktop.goto(base + '/admin?tab=lookbooks');
    assert.equal(await desktop.locator('form').count(), 0);
    await desktop.getByRole('button', { name: 'Tambah Inspirasi Gaya' }).click();
    await desktop.locator('form').waitFor();
    assert.equal(await desktop.locator('#lookbook-title').count(), 0);
    await desktop.getByText('Pratinjau Kartu Gaya').waitFor();
    await desktop.getByRole('button', { name: /Lanjut: Tandai Produk/ }).click();
    await desktop.locator('#lookbook-title').waitFor();
    await desktop.locator('#lookbook-title').fill('Gaya Uji Bertahap');
    await desktop.locator('#lookbook-caption').fill('Keterangan tetap utuh saat kembali');
    await desktop.getByRole('button', { name: 'Kembali', exact: true }).click();
    await desktop.getByText('Pratinjau Kartu Gaya').waitFor();
    await desktop.getByRole('button', { name: /Lanjut: Tandai Produk/ }).click();
    assert.equal(await desktop.locator('#lookbook-title').inputValue(), 'Gaya Uji Bertahap');
    assert.equal(await desktop.locator('#lookbook-caption').inputValue(), 'Keterangan tetap utuh saat kembali');
    // Validation: empty title
    await desktop.locator('#lookbook-title').fill('');
    await desktop.getByRole('button', { name: 'Simpan Inspirasi Gaya' }).click();
    await desktop.getByRole('alert').filter({ hasText: 'Isi judul gaya' }).waitFor();
    await desktop.locator('#lookbook-title').fill('Gaya Uji Bertahap');
    await desktop.getByRole('button', { name: 'Simpan Inspirasi Gaya' }).click();
    await desktop.getByRole('heading', { name: 'Gaya Uji Bertahap' }).waitFor();
    assert.equal(await desktop.locator('form').count(), 0);
    const createdLookRow = desktop.locator('div.rounded-2xl').filter({ hasText: 'Gaya Uji Bertahap' }).first();
    await createdLookRow.getByRole('button', { name: 'Ubah' }).click();
    await desktop.getByRole('button', { name: /Lanjut: Tandai Produk/ }).click();
    await desktop.locator('#lookbook-title').fill('Diubah Lalu Dibuang');
    await desktop.getByRole('button', { name: 'Kembali ke Daftar' }).click();
    await desktop.getByRole('dialog').waitFor();
    await desktop.getByRole('button', { name: 'Buang', exact: true }).click();
    assert.equal(await desktop.locator('form').count(), 0);

    // 3) Artikel Blog: Add, validation on step 1, toolbar + preview, forward/back preserving inputs, step 2 validation, save, Edit + discard
    await desktop.goto(base + '/admin?tab=blog');
    assert.equal(await desktop.locator('form').count(), 0);
    await desktop.getByRole('button', { name: 'Tulis Artikel Baru' }).click();
    await desktop.locator('form').waitFor();
    assert.equal(await desktop.locator('#blog-status').count(), 0);
    // Validation before advancing with empty title/body
    await desktop.getByRole('button', { name: /Lanjut: Sampul & Terbit/ }).click();
    await desktop.getByRole('alert').filter({ hasText: 'Judul artikel minimal 5 karakter' }).waitFor();
    await desktop.locator('#blog-title').fill('Artikel Uji Bertahap');
    const toolbar = desktop.getByRole('toolbar', { name: 'Format teks artikel' });
    await toolbar.waitFor();
    await assertTouchTargetsNoOverlap(toolbar.getByRole('button'), 'blog-toolbar-desktop');
    await desktop.locator('#blog-body').fill('Paragraf pembuka panduan bahan katun linen untuk iklim tropis.');
    await toolbar.getByRole('button', { name: 'Cetak Tebal' }).click();
    assert.ok((await desktop.locator('#blog-body').inputValue()).includes('**teks tebal**'));
    await desktop.getByRole('button', { name: /Lanjut: Sampul & Terbit/ }).click();
    const options = await desktop.locator('#blog-status option').allTextContents();
    assert.deepEqual(options, ['Draf', 'Terjadwal', 'Terbit']);
    await desktop.locator('#blog-status').selectOption('draft');
    await desktop.locator('#blog-excerpt').fill('Ringkasan terjaga saat kembali');
    // Back to step 1 without losing inputs
    await desktop.getByRole('button', { name: 'Kembali', exact: true }).click();
    assert.equal(await desktop.locator('#blog-title').inputValue(), 'Artikel Uji Bertahap');
    assert.ok((await desktop.locator('#blog-body').inputValue()).includes('**teks tebal**'));
    await desktop.getByRole('button', { name: /Lanjut: Sampul & Terbit/ }).click();
    assert.equal(await desktop.locator('#blog-excerpt').inputValue(), 'Ringkasan terjaga saat kembali');
    assert.equal(await desktop.locator('#blog-status').inputValue(), 'draft');
    // Validation on empty excerpt
    await desktop.locator('#blog-excerpt').fill('');
    await desktop.getByRole('button', { name: 'Simpan Artikel' }).click();
    await desktop.getByRole('alert').filter({ hasText: 'Ringkasan singkat artikel minimal 10 karakter' }).waitFor();
    await desktop.locator('#blog-excerpt').fill('Ringkasan terjaga saat kembali');
    await desktop.locator('#blog-status').selectOption('scheduled');
    const publishTime = desktop.getByLabel('Waktu Terbit');
    const saveArticle = desktop.getByRole('button', { name: 'Simpan Artikel' });
    const initialPostCount = dbModule.db.getState().posts.length;
    const articleErrors: Error[] = [];
    const postWrites: string[] = [];
    desktop.on('pageerror', (error) => articleErrors.push(error));
    desktop.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/admin/posts') && request.method() !== 'GET') {
        postWrites.push(request.method());
      }
    });
    for (const value of ['', '10000-12-31T12:30']) {
      await publishTime.fill(value);
      assert.equal(await publishTime.inputValue(), value);
      await saveArticle.click();
      const dateError = desktop.getByRole('alert').filter({ hasText: 'Isi tanggal dan waktu terbit yang valid.' });
      await dateError.waitFor();
      assert.equal(await publishTime.getAttribute('aria-invalid'), 'true');
      assert.equal(await publishTime.getAttribute('aria-describedby'), await dateError.getAttribute('id'));
      assert.equal(await desktop.evaluate(() => document.activeElement?.id), 'blog-published-at');
      assert.equal(dbModule.db.getState().posts.length, initialPostCount);
      assert.deepEqual(postWrites, []);
      assert.deepEqual(articleErrors, []);
    }
    await publishTime.fill('2030-08-15T14:30');
    assert.equal(await publishTime.getAttribute('aria-invalid'), null);
    await saveArticle.click();
    await desktop.getByRole('heading', { name: 'Artikel Uji Bertahap' }).waitFor();
    const savedArticle = dbModule.db.getState().posts.find((post) => post.title === 'Artikel Uji Bertahap');
    assert.equal(savedArticle?.status, 'scheduled');
    assert.ok(Number.isFinite(Date.parse(savedArticle.publishedAt)));
    assert.equal(await desktop.locator('form').count(), 0);
    const createdBlogRow = desktop.locator('div.rounded-2xl').filter({ hasText: 'Artikel Uji Bertahap' }).first();
    await createdBlogRow.getByRole('button', { name: 'Ubah' }).click();
    await desktop.locator('#blog-title').fill('Artikel Diubah Lalu Dibuang');
    await desktop.getByRole('button', { name: 'Kembali ke Daftar' }).click();
    await desktop.getByRole('dialog').waitFor();
    await desktop.getByRole('button', { name: 'Buang', exact: true }).click();
    assert.equal(await desktop.locator('form').count(), 0);

    // T28.6: Desktop shell contextual subnav flush right of primary navbar (not right-edge card, full height, collapse, scroll, narrow 1024px)
    await desktop.goto(base + '/admin?tab=settings');
    assert.equal(await desktop.locator('#settings-subnav-mobile').count(), 0);
    const primaryNav = desktop.getByRole('complementary', { name: 'Navigasi utama pengelola toko' });
    const settingsSubnav = desktop.getByRole('complementary', { name: 'Navigasi pengaturan' });
    await primaryNav.waitFor();
    await settingsSubnav.waitFor();

    const mainNavBox = await primaryNav.boundingBox();
    const subNavBox = await settingsSubnav.boundingBox();
    const mainAreaBox = await desktop.locator('main').boundingBox();
    assert.ok(mainNavBox && subNavBox && mainAreaBox);
    // Flush adjacent to primary navbar, full viewport height, and to the left of main content
    assert.ok(Math.abs(mainNavBox.x + mainNavBox.width - subNavBox.x) <= 1);
    assert.ok(subNavBox.x + subNavBox.width <= mainAreaBox.x + 1);
    assert.equal(subNavBox.height, 900);
    assert.equal(mainNavBox.height, 900);
    await assertTouchTargetsNoOverlap(settingsSubnav.getByRole('tab'), 'settings-shell-subnav-desktop');

    // Collapse primary sidebar keeps subnav flush and zero overflow
    await desktop.getByRole('button', { name: 'Ciutkan sidebar' }).click();
    await desktop.waitForTimeout(250);
    const collapsedMainBox = await primaryNav.boundingBox();
    const subAfterCollapseBox = await settingsSubnav.boundingBox();
    assert.ok(collapsedMainBox && subAfterCollapseBox);
    assert.ok(collapsedMainBox.width < 100);
    assert.ok(Math.abs(collapsedMainBox.x + collapsedMainBox.width - subAfterCollapseBox.x) <= 1);
    await assertNoOverflow(desktop, 1440, 'admin-settings-collapsed-1440');
    await desktop.getByRole('button', { name: 'Perluas sidebar' }).click();
    await desktop.waitForTimeout(250);

    // Sticky height preserved on long scroll
    await desktop.evaluate(() => window.scrollTo(0, 600));
    const subScrollBox = await settingsSubnav.boundingBox();
    assert.ok(subScrollBox && subScrollBox.y === 0);
    await desktop.evaluate(() => window.scrollTo(0, 0));

    // Narrow desktop (1024x768) zero overflow with both sidebars open
    await desktop.setViewportSize({ width: 1024, height: 768 });
    await assertNoOverflow(desktop, 1024, 'admin-settings-desktop-1024');
    await desktop.setViewportSize({ width: 1440, height: 900 });

    // Clean arrow/Home/End roving tabindex navigation + deep links
    const storeTab = settingsSubnav.getByRole('tab', { name: 'Toko & Ongkir' });
    await storeTab.focus();
    assert.equal(await storeTab.getAttribute('tabindex'), '0');
    await desktop.keyboard.press('ArrowDown');
    const editorialTab = settingsSubnav.getByRole('tab', { name: 'Pengumuman & Bahan' });
    await desktop.getByRole('heading', { name: 'Bilah Pengumuman Atas' }).waitFor();
    assert.equal(await editorialTab.getAttribute('aria-selected'), 'true');
    assert.equal(await editorialTab.getAttribute('tabindex'), '0');
    assert.equal(await storeTab.getAttribute('tabindex'), '-1');
    assert.equal(await desktop.evaluate(() => document.activeElement?.id), 'settings-subtab-editorial');
    assert.ok(desktop.url().includes('bagian=editorial'));

    await desktop.keyboard.press('End');
    await desktop.getByRole('heading', { name: 'Serah terima kepemilikan' }).waitFor();
    assert.equal(await desktop.evaluate(() => document.activeElement?.id), 'settings-subtab-users');
    assert.ok(desktop.url().endsWith('#akses-pemilik'));

    await desktop.keyboard.press('ArrowDown');
    await desktop.locator('#set-hours').waitFor();
    assert.equal(await desktop.evaluate(() => document.activeElement?.id), 'settings-subtab-store');

    await desktop.keyboard.press('ArrowUp');
    await desktop.getByRole('heading', { name: 'Serah terima kepemilikan' }).waitFor();
    assert.equal(await desktop.evaluate(() => document.activeElement?.id), 'settings-subtab-users');

    await desktop.keyboard.press('Home');
    await desktop.locator('#set-hours').waitFor();
    assert.equal(await desktop.evaluate(() => document.activeElement?.id), 'settings-subtab-store');

    // Deep link direct load (#akses-pemilik & &bagian=editorial)
    await desktop.goto(base + '/admin?tab=settings#akses-pemilik');
    await desktop.getByRole('heading', { name: 'Serah terima kepemilikan' }).waitFor();
    assert.equal(await settingsSubnav.getByRole('tab', { name: 'Akses Pemilik' }).getAttribute('aria-selected'), 'true');
    await desktop.goto(base + '/admin?tab=settings&bagian=editorial');
    await desktop.getByRole('heading', { name: 'Bilah Pengumuman Atas' }).waitFor();
    assert.equal(await settingsSubnav.getByRole('tab', { name: 'Pengumuman & Bahan' }).getAttribute('aria-selected'), 'true');

    // Dirty guard preserved under arrow navigation: cancel keeps value & focus; confirm switches & focuses target tab
    await settingsSubnav.getByRole('tab', { name: 'Toko & Ongkir' }).click();
    await desktop.locator('#set-hours').fill('Setiap hari 08.00 - 20.00');
    await storeTab.focus();
    await desktop.keyboard.press('ArrowDown');
    await desktop.getByRole('dialog').waitFor();
    await desktop.getByRole('button', { name: 'Tetap Di Sini', exact: true }).click();
    await desktop.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.equal(await desktop.locator('#set-hours').inputValue(), 'Setiap hari 08.00 - 20.00');
    assert.equal(await storeTab.getAttribute('aria-selected'), 'true');
    assert.equal(await desktop.evaluate(() => document.activeElement?.id), 'settings-subtab-store');

    await editorialTab.click();
    await desktop.getByRole('dialog').waitFor();
    await desktop.getByRole('button', { name: 'Tetap Di Sini', exact: true }).click();
    await desktop.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.equal(await desktop.evaluate(() => document.activeElement?.id), 'settings-subtab-store');
    assert.equal(await desktop.locator('#set-hours').inputValue(), 'Setiap hari 08.00 - 20.00');

    await desktop.keyboard.press('ArrowDown');
    await desktop.getByRole('dialog').waitFor();
    await desktop.getByRole('button', { name: 'Tinggalkan & Buang', exact: true }).click();
    await desktop.getByRole('heading', { name: 'Bilah Pengumuman Atas' }).waitFor();
    assert.equal(await editorialTab.getAttribute('aria-selected'), 'true');
    await desktop.waitForFunction(() => document.activeElement?.id === 'settings-subtab-editorial');

    // Returning to Toko & Ongkir shows clean reset value
    await settingsSubnav.getByRole('tab', { name: 'Toko & Ongkir' }).click();
    assert.notEqual(await desktop.locator('#set-hours').inputValue(), 'Setiap hari 08.00 - 20.00');

    // Hero & Banner contextual subnav in shell + dirty guard when switching slot while editing
    await desktop.goto(base + '/admin?tab=banners');
    const bannersSubnav = desktop.getByRole('complementary', { name: 'Navigasi Hero & Banner' });
    await bannersSubnav.waitFor();
    assert.equal(await desktop.locator('main [role="tablist"]').count(), 0);
    await assertTouchTargetsNoOverlap(bannersSubnav.getByRole('tab'), 'banners-shell-subnav-desktop');
    await bannersSubnav.getByRole('tab', { name: /Banner Promo/ }).click();
    await desktop.getByRole('button', { name: 'Tambah Banner Promo' }).waitFor();
    assert.ok(desktop.url().includes('bagian=promo'));
    await desktop.getByRole('button', { name: 'Tambah Banner Promo' }).click();
    await desktop.getByRole('button', { name: /Lanjut: Media & Crop/ }).click();
    await desktop.getByRole('button', { name: /Lanjut: Teks & Pratinjau/ }).click();
    await desktop.locator('#banner-title').fill('Banner Kotor');
    await bannersSubnav.getByRole('tab', { name: /Kartu Kategori/ }).click();
    await desktop.getByRole('dialog').waitFor();
    await desktop.getByRole('button', { name: 'Tinggalkan & Buang', exact: true }).click();
    await desktop.getByRole('button', { name: 'Tambah Kartu Kategori' }).waitFor();

    // Mobile Admin checks (375px + 320px overflow, bundles card target, stepped content editors, drawer sub-items)
    await signInAdmin(mobile);
    await mobile.goto(base + '/admin?tab=products');
    await mobile.getByRole('button', { name: 'Kartu', exact: true }).tap();
    await assertNoOverflow(mobile, 375, 'admin-products-card-mobile');

    for (const width of [375, 320] as const) {
      await mobile.setViewportSize({ width, height: width === 320 ? 740 : 812 });
      await mobile.goto(base + '/admin?tab=bundles');
      await mobile.getByRole('button', { name: 'Kartu', exact: true }).tap();
      const mFirstCard = mobile.locator('article').first();
      await assertTouchTargetsNoOverlap(mFirstCard.locator('div.relative button'), `bundles-card-mobile-${width}`);
      await assertNoOverflow(mobile, width, `admin-bundles-card-mobile-${width}`);

      await mobile.goto(base + '/admin?tab=banners');
      await mobile.getByRole('button', { name: 'Tambah Hero Utama' }).tap();
      const mobileBannerNext = mobile.getByRole('button', { name: /Lanjut: Media & Crop/ });
      const mobileBannerMediaNext = mobile.getByRole('button', { name: /Lanjut: Teks & Pratinjau/ });
      const mobileBannerSave = mobile.getByRole('button', { name: 'Simpan Banner' });
      for (const [stepNumber, action] of [mobileBannerNext, mobileBannerMediaNext, mobileBannerSave].entries()) {
        await action.waitFor();
        const label = `banner step ${stepNumber + 1} at ${width}px`;
        await assertNoOverflow(mobile, width, label);
        const footerControls = action.locator('..').getByRole('button');
        await assertTouchTargetsNoOverlap(footerControls, label);
        for (const button of await footerControls.all()) {
          const box = await button.boundingBox();
          assert.ok(box && box.x >= 0 && box.x + box.width <= width, `${label} footer action is in bounds`);
        }
        assert.ok(await action.evaluate((button) => {
          const { x, y, width, height } = button.getBoundingClientRect();
          return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        }), `${label} footer action is touchable in the viewport`);
        await action.tap();
      }
      await mobile.getByRole('alert').filter({ hasText: 'Isi judul utama banner' }).waitFor();
      await mobile.getByRole('button', { name: 'Kembali', exact: true }).tap();
      await mobileBannerMediaNext.waitFor();
      await mobile.getByRole('button', { name: 'Batal', exact: true }).tap();
      await mobile.getByRole('button', { name: 'Tambah Hero Utama' }).waitFor();

      await mobile.goto(base + '/admin?tab=lookbooks');
      await mobile.getByRole('button', { name: 'Tambah Inspirasi Gaya' }).tap();
      await mobile.getByRole('button', { name: /Lanjut: Tandai Produk/ }).waitFor();
      await assertNoOverflow(mobile, width, `admin-lookbooks-editor-mobile-${width}`);
      await mobile.getByRole('button', { name: 'Kembali ke Daftar' }).tap();

      await mobile.goto(base + '/admin?tab=blog');
      await mobile.getByRole('button', { name: 'Tulis Artikel Baru' }).tap();
      await mobile.getByRole('button', { name: /Lanjut: Sampul & Terbit/ }).waitFor();
      const mToolbar = mobile.getByRole('toolbar', { name: 'Format teks artikel' });
      await assertTouchTargetsNoOverlap(mToolbar.getByRole('button'), `blog-toolbar-mobile-${width}`);
      await assertNoOverflow(mobile, width, `admin-blog-editor-mobile-${width}`);
      await mobile.getByRole('button', { name: 'Kembali ke Daftar' }).tap();
    }
    await mobile.setViewportSize({ width: 375, height: 812 });

    // Mobile Settings & Banners use main navigation drawer instead of content dropdown/cards
    await mobile.goto(base + '/admin?tab=settings');
    assert.equal(await mobile.locator('#settings-subnav-mobile').count(), 0);
    await mobile.getByRole('button', { name: 'Buka menu navigasi' }).tap();
    const drawerNav = mobile.getByRole('navigation', { name: 'Menu Pengelola Toko' });
    await drawerNav.waitFor();
    const settingsDrawerGroup = drawerNav.getByRole('group', { name: 'Bagian pengaturan' });
    await settingsDrawerGroup.waitFor();
    await assertTouchTargetsNoOverlap(settingsDrawerGroup.getByRole('button'), 'mobile-drawer-settings-subitems');
    await mobile.getByRole('button', { name: 'Tutup menu', exact: true }).tap();
    await mobile.locator('#set-hours').fill('Draf jam operasional mobile');
    const menuOpener = mobile.getByRole('button', { name: 'Buka menu navigasi' });
    await menuOpener.tap();
    const mobileEditorial = settingsDrawerGroup.getByRole('button', { name: 'Pengumuman & Bahan' });
    const mobileStore = settingsDrawerGroup.getByRole('button', { name: 'Toko & Ongkir' });
    const navigationDialog = mobile.getByRole('dialog', { name: 'Tinggalkan halaman ini?' });
    await mobileEditorial.tap();
    await navigationDialog.waitFor();
    assert.ok(await drawerNav.isVisible(), 'drawer stays open until navigation is accepted');
    await navigationDialog.getByRole('button', { name: 'Tetap Di Sini' }).tap();
    await navigationDialog.waitFor({ state: 'hidden' });
    assert.ok(await drawerNav.isVisible());
    assert.equal(await mobileStore.getAttribute('aria-current'), 'page');
    assert.ok(await mobileStore.evaluate((button) => document.activeElement === button));
    assert.equal(await mobile.locator('#set-hours').inputValue(), 'Draf jam operasional mobile');
    await mobileEditorial.tap();
    await navigationDialog.waitFor();
    await mobile.keyboard.press('Escape');
    await navigationDialog.waitFor({ state: 'hidden' });
    assert.ok(await drawerNav.isVisible(), 'Escape cancels the dialog and keeps the drawer open');
    assert.ok(await mobileStore.evaluate((button) => document.activeElement === button));
    await settingsDrawerGroup.getByRole('button', { name: 'Akses Pemilik' }).tap();
    await navigationDialog.getByRole('button', { name: 'Tinggalkan & Buang' }).tap();
    await mobile.getByRole('heading', { name: 'Serah terima kepemilikan' }).waitFor();
    await drawerNav.waitFor({ state: 'hidden' });
    assert.ok(await menuOpener.evaluate((button) => document.activeElement === button));
    await assertNoOverflow(mobile, 375, 'admin-settings-mobile');

    await mobile.goto(base + '/admin?tab=banners');
    await mobile.getByRole('button', { name: 'Buka menu navigasi' }).tap();
    const bannersDrawerGroup = drawerNav.getByRole('group', { name: 'Jenis banner' });
    await bannersDrawerGroup.waitFor();
    await assertTouchTargetsNoOverlap(bannersDrawerGroup.getByRole('button'), 'mobile-drawer-banners-subitems');
    await bannersDrawerGroup.getByRole('button', { name: /Banner Promo/ }).tap();
    await mobile.getByRole('button', { name: 'Tambah Banner Promo' }).waitFor();
    await assertNoOverflow(mobile, 375, 'admin-banners-mobile');
  } finally {
    await desktop.close();
    await mobile.close();
  }
});

test('R28.5 schedules survive local and Supabase reloads and edits in Asia/Jakarta', async () => {
  const page = await browser.newPage({
    timezoneId: 'Asia/Jakarta',
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const evidenceDir = process.env.FAZCH_SCHEDULE_EVIDENCE_DIR;
  if (evidenceDir) fs.mkdirSync(evidenceDir, { recursive: true });
  const screenshot = async (file: string) => {
    if (evidenceDir) await page.screenshot({ path: join(evidenceDir, file), animations: 'disabled' });
  };
  const writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
  const pageErrors: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    const method = request.method();
    if (['POST', 'PATCH'].includes(method) && /^\/api\/admin\/(posts|banners)(\/|$)/.test(path)) {
      writes.push({ method, path, body: request.postDataJSON() });
    }
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  try {
    await signInAdmin(page);
    const timezone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
    assert.equal(timezone, 'Asia/Jakarta');
    await page.goto(base + '/admin?tab=blog');
    await page.getByRole('button', { name: 'Tulis Artikel Baru' }).click();
    const articleTitle = 'Artikel Terjadwal Jakarta';
    await page.locator('#blog-title').fill(articleTitle);
    await page.locator('#blog-body').fill('Paragraf pembuka panduan bahan katun linen untuk iklim tropis.');
    const nextArticle = page.getByRole('button', { name: /Lanjut: Sampul & Terbit/ });
    await nextArticle.click();
    const excerpt = page.locator('#blog-excerpt');
    await excerpt.fill('Ringkasan awal artikel terjadwal.');
    const status = page.locator('#blog-status');
    await status.selectOption('scheduled');
    const publishTime = page.getByLabel('Waktu Terbit');
    const localTime = '2032-10-05T00:15';
    const utcTime = '2032-10-04T17:15:00.000Z';
    await publishTime.fill(localTime);
    await page.getByRole('button', { name: 'Simpan Artikel' }).click();
    const articleRow = page.locator('div.rounded-2xl').filter({ hasText: articleTitle }).first();
    await articleRow.getByRole('heading', { name: articleTitle }).waitFor();
    assert.equal(writes[0]?.method, 'POST');
    assert.equal(writes[0]?.body.publishedAt, utcTime);

    await page.reload();
    await articleRow.getByRole('button', { name: 'Ubah' }).click();
    await nextArticle.click();
    assert.equal(await status.inputValue(), 'scheduled');
    assert.equal(await publishTime.inputValue(), localTime);
    await publishTime.scrollIntoViewIfNeeded();
    await screenshot('article-reopened-jakarta.png');
    const updatedExcerpt = 'Ringkasan diperbarui tanpa mengubah jadwal.';
    await excerpt.fill(updatedExcerpt);
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
    await articleRow.getByRole('heading', { name: articleTitle }).waitFor();
    assert.equal(writes[1]?.method, 'PATCH');
    assert.equal(writes[1]?.body.publishedAt, utcTime);
    assert.equal(writes[1]?.body.excerpt, updatedExcerpt);
    const storedArticle = dbModule.db.getState().posts.find((post) => post.title === articleTitle);
    assert.equal(storedArticle?.publishedAt, utcTime);
    assert.equal(storedArticle?.excerpt, updatedExcerpt);

    await page.goto(base + '/admin?tab=banners');
    await page.getByRole('button', { name: 'Tambah Hero Utama' }).click();
    const nextBanner = async () => {
      await page.getByRole('button', { name: /Lanjut: Media & Crop/ }).click();
      await page.getByRole('button', { name: /Lanjut: Teks & Pratinjau/ }).click();
    };
    await nextBanner();
    const bannerTitle = 'Banner Jadwal Jakarta';
    await page.locator('#banner-title').fill(bannerTitle);
    await page.locator('#banner-subtitle').fill('Jadwal Banner yang dapat diubah.');
    const advanced = page.getByRole('button', { name: 'Pengaturan Lanjutan (Opsional)' });
    const start = page.getByLabel('Mulai Tayang');
    const end = page.getByLabel('Selesai Tayang');
    const saveBanner = page.getByRole('button', { name: 'Simpan Banner' });
    const originalCount = dbModule.db.getState().banners.length;
    await advanced.click();
    assert.equal(await end.inputValue(), '');

    const invalidDates = [
      { field: start, value: '', message: 'Isi tanggal mulai tayang yang valid.', collapse: true },
      { field: start, value: '10000-01-01', message: 'Isi tanggal mulai tayang yang valid.' },
      { field: end, value: '10000-01-01', message: 'Isi tanggal selesai tayang yang valid.' },
      { field: end, value: '2032-10-04', message: 'Tanggal selesai tayang harus sama dengan atau setelah tanggal mulai tayang.' },
    ];
    const validDay = '2032-10-05';
    const rejected: { value: string; fieldId: string | null; collapsed: boolean }[] = [];
    for (const [index, { field, value, message, collapse }] of invalidDates.entries()) {
      await field.fill(value);
      assert.equal(await field.inputValue(), value);
      if (collapse) {
        await advanced.click();
        assert.equal(await advanced.getAttribute('aria-expanded'), 'false');
      }
      await saveBanner.click();
      const alert = page.getByRole('alert').filter({ hasText: message });
      await alert.waitFor();
      const fieldId = await field.getAttribute('id');
      assert.equal(await page.evaluate(() => document.activeElement?.id), fieldId);
      assert.equal(await field.getAttribute('aria-invalid'), 'true');
      assert.equal(await field.getAttribute('aria-describedby'), await alert.getAttribute('id'));
      assert.equal(await advanced.getAttribute('aria-expanded'), 'true');
      assert.equal(writes.length, 2);
      assert.equal(dbModule.db.getState().banners.length, originalCount);
      assert.deepEqual(pageErrors, []);
      assert.equal(await page.locator('#banner-title').inputValue(), bannerTitle);
      rejected.push({ value, fieldId, collapsed: Boolean(collapse) });
      await screenshot(`banner-schedule-error-${index + 1}.png`);
      if (field === start) await start.fill(validDay);
    }

    await end.fill('');
    await saveBanner.click();
    const bannerRow = page.locator('div.rounded-2xl').filter({ hasText: bannerTitle }).first();
    await bannerRow.getByRole('heading', { name: bannerTitle }).waitFor();
    const utcStart = '2032-10-05T00:00:00.000Z';
    assert.equal(writes[2]?.method, 'POST');
    assert.equal(writes[2]?.body.startsAt, utcStart);
    assert.equal(writes[2]?.body.endsAt, '');

    const storedBanner = dbModule.db.getState().banners.find((banner) => banner.title === bannerTitle);
    assert.ok(storedBanner);
    const readLocalBanner = () => {
      const disk = JSON.parse(fs.readFileSync(join(dataDir, 'fazch-store.json'), 'utf8'));
      const banner = dbModule.hydrateDatabaseState(disk).banners.find((item) => item.id === storedBanner.id);
      assert.ok(banner);
      return banner;
    };
    const reopenBanner = async (expectedEnd: string) => {
      await page.reload();
      await bannerRow.getByRole('button', { name: 'Ubah' }).click();
      await nextBanner();
      await advanced.click();
      assert.equal(await start.inputValue(), validDay);
      assert.equal(await end.inputValue(), expectedEnd);
    };

    assert.equal(readLocalBanner().endsAt, '');
    await reopenBanner('');

    const { loadStateFromSupabase, syncStateToSupabase } = await import('../src/server/supabase');
    type BannerRow = { id: string; starts_at: string; ends_at: string | null };
    const rows = new Map<string, BannerRow>();
    const client = {
      from(table: string) {
        const result = Promise.resolve({ data: table === 'banners' ? [...rows.values()] : [], error: null });
        const query = {
          select: () => query,
          order: () => query,
          limit: () => query,
          then: result.then.bind(result),
          async upsert(records: BannerRow[]) {
            assert.equal(table, 'banners');
            for (const record of records) rows.set(record.id, record);
            return { error: null };
          },
        };
        return query;
      },
    } as unknown as Parameters<typeof syncStateToSupabase>[0];
    let previousBanners = dbModule.db.getState().banners.filter((banner) => banner.id !== storedBanner.id);
    const roundTrips: unknown[] = [];
    const roundTrip = async (expectedEnd: string) => {
      const state = dbModule.db.getState();
      await syncStateToSupabase(client, { ...state, banners: previousBanners }, state);
      const row = rows.get(storedBanner.id);
      assert.ok(row);
      assert.equal(row.starts_at, utcStart);
      assert.equal(row.ends_at, expectedEnd || null);
      const loaded = await loadStateFromSupabase(client);
      assert.ok(loaded);
      const banner = dbModule.hydrateDatabaseState(loaded).banners.find((item) => item.id === storedBanner.id);
      assert.ok(banner);
      assert.equal(banner.startsAt, utcStart);
      assert.equal(banner.endsAt, expectedEnd);
      const first = Date.parse(utcStart);
      const last = Date.parse(expectedEnd || '2033-01-01T00:00:00.000Z');
      const active = [first - 1, first, last, last + 1].map((now) => isBannerActiveInSlot(banner, 'hero', now));
      assert.deepEqual(active, [false, true, true, !expectedEnd]);
      roundTrips.push({ storedStart: row.starts_at, storedEnd: row.ends_at, loadedEnd: banner.endsAt, active });
      previousBanners = structuredClone(state.banners);
      Object.assign(storedBanner, banner);
    };

    await roundTrip('');
    await reopenBanner('');
    await end.scrollIntoViewIfNeeded();
    await screenshot('banner-no-expiry-after-supabase-reload.png');
    const saveChanges = page.getByRole('button', { name: 'Simpan Perubahan' });
    const updatedSubtitle = 'Subjudul diperbarui tanpa mengubah jadwal.';
    await page.locator('#banner-subtitle').fill(updatedSubtitle);
    await saveChanges.click();
    await bannerRow.getByText(updatedSubtitle).waitFor();
    assert.equal(writes[3]?.method, 'PATCH');
    assert.equal(writes[3]?.body.startsAt, utcStart);
    assert.equal(writes[3]?.body.endsAt, '');
    assert.equal(readLocalBanner().endsAt, '');
    await roundTrip('');

    await reopenBanner('');
    await end.fill(validDay);
    await end.scrollIntoViewIfNeeded();
    await screenshot('banner-valid-schedule.png');
    await saveChanges.click();
    await bannerRow.getByRole('heading', { name: bannerTitle }).waitFor();
    const utcEnd = '2032-10-05T23:59:59.000Z';
    assert.equal(writes[4]?.method, 'PATCH');
    assert.equal(writes[4]?.body.startsAt, utcStart);
    assert.equal(writes[4]?.body.endsAt, utcEnd);
    assert.equal(readLocalBanner().endsAt, utcEnd);
    await roundTrip(utcEnd);
    await reopenBanner(validDay);

    await end.fill('');
    await saveChanges.click();
    await bannerRow.getByRole('heading', { name: bannerTitle }).waitFor();
    assert.equal(writes[5]?.method, 'PATCH');
    assert.equal(writes[5]?.body.startsAt, utcStart);
    assert.equal(writes[5]?.body.endsAt, '');
    assert.equal(writes.length, 6);
    assert.equal(readLocalBanner().endsAt, '');
    await roundTrip('');
    await reopenBanner('');
    assert.deepEqual(pageErrors, []);
    if (evidenceDir) {
      fs.writeFileSync(join(evidenceDir, 'schedule-results.json'), JSON.stringify({ base, timezone, localTime, rejected, writes, roundTrips, pageErrors }, null, 2));
    }
  } finally {
    await page.close();
  }
});
