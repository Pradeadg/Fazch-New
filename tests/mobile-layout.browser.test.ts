import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import { chromium, type Browser, type Locator, type Page } from 'playwright-core';
import { build } from 'vite';
import { useTempDataDir } from '../src/server/testDataDir';

const buildDir = mkdtempSync(join(tmpdir(), 'fazch-mobile-layout-'));
const evidenceDir = process.env.FAZCH_MOBILE_EVIDENCE_DIR;
const evidence: unknown[] = [];
const viewports = [
  { width: 320, height: 740 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
];
const products = [
  { slug: 'koko-kurta-linen-arkan', name: /Arkan/, size: 'M', color: 'Hitam Arang', variant: 'var-arkan-blk-m' },
  { slug: 'peci-mikihat-katun-sulaiman', name: /Sulaiman/, size: 'All Size', color: 'Cokelat Tanah', variant: 'var-peci-brn-all' },
];
let dataDir: string;
let server: Server;
let browser: Browser;
let base: string;

before(async () => {
  for (const name of Object.keys(process.env)) {
    if (/^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|GEMINI_|ADMIN_PASSWORD$|SESSION_SECRET$|VERCEL|FAZCH_DATA_DIR$)/.test(name)) {
      delete process.env[name];
    }
  }
  process.env.DOTENV_CONFIG_PATH = join(buildDir, 'no-dotenv');
  dataDir = useTempDataDir();
  const { createApp } = await import('../server');
  await build({ build: { outDir: buildDir }, logLevel: 'error' });
  const app = await createApp({ attachFrontend: false });
  app.use(express.static(buildDir));
  app.get('*', (_req, res) => res.sendFile(join(buildDir, 'index.html')));
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve).once('error', reject);
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  if (evidenceDir) mkdirSync(evidenceDir, { recursive: true });
});

after(async () => {
  if (evidenceDir && browser) {
    writeFileSync(join(evidenceDir, 'measurements.json'), JSON.stringify({ browser: browser.version(), evidence }, null, 2));
  }
  await browser?.close();
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(buildDir, { recursive: true, force: true });
  if (dataDir) rmSync(dataDir, { recursive: true, force: true });
});

const mobileBar = (page: Page) => page.getByRole('group', { name: 'Aksi pembelian' });

async function assertDocumentWidth(page: Page, width: number, state: string) {
  const geometry = await page.evaluate(() => {
    // A scrollable root moves on this request even with no horizontal scrollbar in mobile emulation.
    window.scrollTo(1000, window.scrollY);
    const { clientWidth, scrollWidth } = document.documentElement;
    const viewport = window.visualViewport!;
    return {
      clientWidth, scrollWidth, scrollX: window.scrollX, scrollY: window.scrollY,
      viewport: { left: viewport.offsetLeft, top: viewport.offsetTop, width: viewport.width, height: viewport.height },
    };
  });
  evidence.push({ route: new URL(page.url()).pathname, width, state, ...geometry });
  assert.equal(geometry.clientWidth, width, state);
  assert.equal(geometry.scrollWidth, width, state);
  assert.equal(geometry.scrollX, 0, state);
  return geometry.viewport;
}

async function assertTargets(controls: Locator, label: string) {
  const sizes = await controls.evaluateAll((elements) => elements.map((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { name: element.getAttribute('aria-label') || element.textContent?.trim(), x, y, width, height };
  }));
  assert.ok(sizes.length, label);
  evidence.push({ label, targets: sizes });
  for (const size of sizes) {
    assert.ok(size.width >= 44 && size.height >= 44, `${label}: ${JSON.stringify(size)}`);
  }
  for (const [index, first] of sizes.entries()) {
    for (const second of sizes.slice(index + 1)) {
      assert.ok(
        first.x + first.width <= second.x || second.x + second.width <= first.x ||
        first.y + first.height <= second.y || second.y + second.height <= first.y,
        `${label}: overlapping targets ${first.name} and ${second.name}`,
      );
    }
  }
}

async function assertBar(page: Page, width: number, state: string, safeBottom = 0) {
  const viewport = await assertDocumentWidth(page, width, state);
  const bar = mobileBar(page);
  for (const control of [bar, bar.getByRole('button', { name: 'Keranjang' }), bar.getByRole('button', { name: 'Beli' })]) {
    const rect = await control.boundingBox();
    assert.ok(rect);
    const inset = control === bar ? 0 : safeBottom;
    evidence.push({ width, state, control: await control.getAttribute('aria-label') || await control.innerText(), rect, safeBottom: inset });
    assert.ok(rect.x >= viewport.left && rect.y >= viewport.top, state);
    assert.ok(rect.x + rect.width <= viewport.left + viewport.width, state);
    assert.ok(rect.y + rect.height <= viewport.top + viewport.height - inset, state);
  }
}

async function tapVisible(page: Page, button: Locator) {
  const rect = await button.boundingBox();
  assert.ok(rect);
  await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
}

async function screenshot(page: Page, file: string) {
  if (evidenceDir) await page.screenshot({ path: join(evidenceDir, file), animations: 'disabled' });
}

async function openProduct(page: Page, product: typeof products[number]) {
  await page.goto(`${base}/produk/${product.slug}`);
  await page.getByRole('heading', { name: product.name, level: 1 }).waitFor();
  await page.evaluate(() => document.fonts.ready);
}

for (const viewport of viewports) {
  for (const product of products) {
    test(`PDP mobile ${viewport.width}: ${product.slug}`, async () => {
      const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      page.setDefaultTimeout(5000);
      try {
        await openProduct(page, product);
        const main = page.getByRole('main');
        const bar = mobileBar(page);
        const buy = bar.getByRole('button', { name: 'Beli', exact: true });
        const cart = bar.getByRole('button', { name: 'Keranjang', exact: true });
        await assertBar(page, viewport.width, 'initial');
        await assertTargets(bar.getByRole('button'), 'mobile purchase buttons');
        await assertTargets(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link'), 'breadcrumbs');
        await assertTargets(page.getByRole('contentinfo').getByRole('link'), 'footer links');

        const missingSize = main.getByRole('alert').filter({ hasText: 'Silakan pilih ukuran' });
        await tapVisible(page, buy);
        await missingSize.waitFor();
        await assertBar(page, viewport.width, 'missing size');
        await tapVisible(page, cart);
        await missingSize.waitFor();
        const colors = main.getByRole('button', { name: /^Pilih warna / });
        await assertTargets(colors, 'colors');
        const color = main.getByRole('button', { name: `Pilih warna ${product.color}`, exact: true });
        await color.tap();
        assert.equal(await color.getAttribute('aria-pressed'), 'true');
        await colors.first().focus();
        await page.keyboard.press('Tab');
        const nextColor = colors.nth(1);
        assert.equal(await nextColor.evaluate((el) => el === document.activeElement && el.matches(':focus-visible')), true);
        await page.keyboard.press('Space');
        assert.equal(await nextColor.getAttribute('aria-pressed'), 'true');
        await color.tap();

        const dots = main.getByRole('button', { name: /^Foto \d+$/ });
        const hero = main.getByRole('img', { name: product.name }).first();
        const image = await hero.getAttribute('src');
        if (await dots.count()) {
          await assertTargets(dots, 'gallery dots');
          const thumbnails = main.getByRole('button', { name: /^Lihat foto / });
          await assertTargets(thumbnails, 'gallery thumbnails');
          await dots.nth(1).tap();
          assert.notEqual(await hero.getAttribute('src'), image);
          await thumbnails.first().tap();
          assert.equal(await hero.getAttribute('src'), image);
          await dots.first().focus();
          await page.keyboard.press('Tab');
          assert.equal(await dots.nth(1).evaluate((el) => el === document.activeElement && el.matches(':focus-visible')), true);
          await page.keyboard.press('Space');
          assert.notEqual(await hero.getAttribute('src'), image);
        } else {
          assert.ok(image);
          await colors.first().tap();
          assert.equal(await hero.getAttribute('src'), image);
          await color.tap();
        }

        const guide = main.getByRole('button', { name: 'Panduan Ukuran', exact: true });
        if (await guide.count()) {
          await assertTargets(guide, 'size guide');
          await guide.tap();
          const dialog = page.getByRole('dialog');
          await dialog.getByRole('table').waitFor();
          await assertTargets(dialog.getByRole('button'), 'size guide dialog controls');
          await assertDocumentWidth(page, viewport.width, 'size guide');
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'hidden' });
        }
        const size = main.getByRole('button', { name: product.size, exact: true });
        await assertTargets(size, 'size');
        await size.tap();
        assert.equal(await size.getAttribute('aria-pressed'), 'true');
        await size.focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        assert.equal(await size.evaluate((el) => el === document.activeElement && el.matches(':focus-visible')), true);
        await page.keyboard.press('Space');
        assert.equal(await size.getAttribute('aria-pressed'), 'true');
        await assertBar(page, viewport.width, 'selected variant');

        const inlineCart = main.getByRole('button', { name: 'Tambah ke Keranjang', exact: true }).first();
        const wishlist = main.getByRole('button', { name: /wishlist/i }).first();
        await assertTargets(wishlist, 'wishlist');
        await wishlist.tap();
        assert.equal(await wishlist.getAttribute('aria-pressed'), 'true');
        await wishlist.tap();
        assert.equal(await wishlist.getAttribute('aria-pressed'), 'false');
        await inlineCart.focus();
        await page.keyboard.press('Tab');
        assert.equal(await wishlist.evaluate((el) => el === document.activeElement && el.matches(':focus-visible')), true);
        const focusRect = await wishlist.boundingBox();
        const barRect = await bar.boundingBox();
        assert.ok(focusRect && barRect && focusRect.y >= 0 && focusRect.y + focusRect.height + 4 <= barRect.y);
        await page.keyboard.press('Shift+Tab');
        assert.equal(await inlineCart.evaluate((el) => el === document.activeElement), true);
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        assert.equal(await wishlist.getAttribute('aria-pressed'), 'true');
        await page.keyboard.press('Enter');
        assert.equal(await wishlist.getAttribute('aria-pressed'), 'false');
        await screenshot(page, `${product.slug}-${viewport.width}-variant.png`);

        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await assertBar(page, viewport.width, 'end of document');
        await tapVisible(page, cart);
        const cartPanel = page.getByRole('dialog', { name: 'Keranjang Belanja' });
        await cartPanel.getByText(product.name).first().waitFor();
        await cartPanel.getByText(new RegExp(`${product.color}.*${product.size}`)).first().waitFor();
        await page.waitForFunction((variant) => {
          const items = JSON.parse(localStorage.getItem('fazch:v1:cart') ?? 'null')?.data;
          return items?.length === 1 && items[0].variantId === variant && items[0].qty === 1;
        }, product.variant);

        // Clear only the isolated browser fixture so Beli starts with an empty cart too.
        await page.evaluate(() => localStorage.removeItem('fazch:v1:cart'));
        await openProduct(page, product);
        await color.tap();
        await size.tap();
        await tapVisible(page, buy);
        await page.waitForURL('**/checkout');
        await page.getByRole('main').getByText(product.name).first().waitFor();
        await page.waitForFunction((variant) => {
          const items = JSON.parse(localStorage.getItem('fazch:v1:cart') ?? 'null')?.data;
          return items?.length === 1 && items[0].variantId === variant && items[0].qty === 1;
        }, product.variant);
      } finally {
        await page.close();
      }
    });
  }

  test(`Privacy mobile ${viewport.width}: CTA fits, cancel keeps data and confirm clears fixtures`, async () => {
    const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    page.setDefaultTimeout(5000);
    try {
      const fixture = {
        cart: [{ variantId: products[0].variant, qty: 1 }],
        wishlist: ['prod-arkan'],
        recent: ['prod-arkan'],
        checkout: {
          name: 'Pembeli Fixture',
          phone: '081200000001',
          streetAddress: 'Alamat contoh lokal',
          areaCode: '',
          areaLabel: '',
          city: '',
          district: '',
          postalCode: '',
          shippingRateId: '',
          paymentMethod: 'qris',
          remember: true,
        },
      };
      await page.addInitScript((data) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', 'true');
        for (const [key, value] of Object.entries(data)) {
          localStorage.setItem(`fazch:v1:${key}`, JSON.stringify({ version: 1, data: value }));
        }
      }, fixture);
      await page.goto(`${base}/privasi`);
      const deleteData = page.getByRole('button', { name: 'Hapus Semua Data Tersimpan di Perangkat Ini' });
      await deleteData.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await assertDocumentWidth(page, viewport.width, 'privacy initial');
      await assertTargets(deleteData, 'privacy delete');
      await assertTargets(page.getByRole('contentinfo').getByRole('link'), 'privacy footer links');
      assert.equal(await deleteData.evaluate((button) => {
        const text = document.createRange();
        text.selectNodeContents(button);
        const label = text.getBoundingClientRect();
        const bounds = button.getBoundingClientRect();
        return label.left >= bounds.left && label.right <= bounds.right &&
          label.top >= bounds.top && label.bottom <= bounds.bottom;
      }), true);
      await deleteData.scrollIntoViewIfNeeded();
      await screenshot(page, `privacy-${viewport.width}-cta.png`);
      await deleteData.tap();
      const dialog = page.getByRole('dialog', { name: 'Hapus Data Tersimpan?' });
      await dialog.waitFor();
      await assertDocumentWidth(page, viewport.width, 'privacy dialog');
      await assertTargets(dialog.getByRole('button'), 'privacy dialog controls');
      await screenshot(page, `privacy-${viewport.width}-dialog.png`);
      await dialog.getByRole('button', { name: 'Batal' }).tap();
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await deleteData.evaluate((el) => el === document.activeElement), true);
      const saved = await page.evaluate((keys) => Object.fromEntries(keys.map((key) => [
        key, JSON.parse(localStorage.getItem(`fazch:v1:${key}`) ?? 'null')?.data,
      ])), Object.keys(fixture));
      assert.deepEqual(saved, fixture);

      await page.keyboard.press('Enter');
      await dialog.waitFor();
      await dialog.getByRole('button', { name: 'Ya, Hapus Semua' }).press('Enter');
      await dialog.waitFor({ state: 'hidden' });
      await page.reload();
      await deleteData.waitFor();
      const cleared = await page.evaluate(() => ['cart', 'wishlist', 'recent', 'checkout'].map((key) =>
        localStorage.getItem(`fazch:v1:${key}`) ?? '',
      ));
      for (const [index, raw] of cleared.entries()) {
        if (!raw) continue;
        const stored = JSON.parse(raw).data;
        if (index < 3) assert.deepEqual(stored, []);
        else assert.equal(stored.streetAddress, '');
      }
      await assertDocumentWidth(page, viewport.width, 'privacy after confirm');
    } finally {
      await page.close();
    }
  });
}

test('PDP sticky CTA fits during route entry and respects an emulated safe area after resizing', { timeout: 10000 }, async () => {
  const viewport = viewports[0];
  const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(5000);
  try {
    await page.goto(`${base}/katalog`);
    const arkan = page.getByRole('link', { name: products[0].name }).first();
    await arkan.waitFor();
    const [entry] = await Promise.all([
      page.evaluate(() => new Promise<{ bottom: number; viewportBottom: number }>((resolve) => {
        new MutationObserver((_, observer) => {
          const bar = document.querySelector('[aria-label="Aksi pembelian"]');
          if (!bar) return;
          const viewport = window.visualViewport!;
          observer.disconnect();
          resolve({ bottom: bar.getBoundingClientRect().bottom, viewportBottom: viewport.offsetTop + viewport.height });
        }).observe(document.body, { childList: true, subtree: true });
      })),
      arkan.tap(),
    ]);
    evidence.push({ state: 'SPA entry frame', width: viewport.width, ...entry });
    assert.ok(entry.bottom <= entry.viewportBottom);
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 20, right: 20, bottom: 34 } });
    await page.setViewportSize({ ...viewport, height: viewport.height - 80 });
    await assertBar(page, viewport.width, 'simulated safe area and reduced height', 34);
    const rect = await mobileBar(page).getByRole('button', { name: 'Beli', exact: true }).boundingBox();
    assert.ok(rect && rect.x + rect.width <= viewport.width - 20);
    await screenshot(page, 'arkan-320-simulated-safe-area.png');
  } finally {
    await page.close();
  }
});

test('Desktop PDP keeps inline purchase controls and desktop Privacy confirmation opens', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  try {
    for (const product of products) {
      await openProduct(page, product);
      await assertDocumentWidth(page, 1440, 'desktop PDP');
      assert.equal(await mobileBar(page).isVisible(), false);
      await page.getByRole('button', { name: `Pilih warna ${product.color}`, exact: true }).click();
      await page.getByRole('main').getByRole('button', { name: product.size, exact: true }).click();
      await page.getByRole('main').getByRole('button', { name: 'Tambah ke Keranjang', exact: true }).first().click();
      await page.getByRole('dialog', { name: 'Keranjang Belanja' }).getByText(product.name).first().waitFor();
    }
    await page.goto(`${base}/privasi`);
    await page.getByRole('button', { name: 'Hapus Semua Data Tersimpan di Perangkat Ini' }).click();
    const dialog = page.getByRole('dialog', { name: 'Hapus Data Tersimpan?' });
    await dialog.waitFor();
    await assertDocumentWidth(page, 1440, 'desktop privacy dialog');
    await dialog.getByRole('button', { name: 'Batal' }).click();
    await dialog.waitFor({ state: 'hidden' });
  } finally {
    await page.close();
  }
});
