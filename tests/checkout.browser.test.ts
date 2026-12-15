import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import { chromium, type Browser, type Locator, type Page } from 'playwright-core';
import { build } from 'vite';
import type { CheckoutDraft } from '../src/types/fazch';
import { useTempDataDir } from '../src/server/testDataDir';

// Run with Chromium from `npx playwright-core install chromium` or set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH.
const tebet = 'jks-tebet';
const natuna = 'natuna-bunguran';
const variantId = 'var-arkan-blk-m';
const buildDir = mkdtempSync(join(tmpdir(), 'fazch-checkout-build-'));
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
  process.env.FAZCH_AUTH_ORIGIN = base;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});

after(async () => {
  await browser?.close();
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(buildDir, { recursive: true, force: true });
  if (dataDir) rmSync(dataDir, { recursive: true, force: true });
});

async function openCheckout(page: Page) {
  await page.addInitScript((id) => {
    localStorage.setItem('fazch:v1:cart', JSON.stringify({ version: 1, data: [{ variantId: id, qty: 1 }] }));
  }, variantId);
  await page.goto(`${base}/checkout`);
  const name = page.locator('#checkout-name');
  await name.waitFor();
  await name.focus();
  await page.keyboard.insertText('Pembeli Uji');
  await page.keyboard.press('Tab');
  await page.keyboard.insertText('081200004321');
  await page.keyboard.press('Tab');
  const area = page.getByRole('combobox', { name: 'Kelurahan / Kecamatan / Kota / Kode Pos' });
  assert.equal(await area.evaluate((el) => el === document.activeElement), true);
  return area;
}

async function assertActive(area: Locator, option: Locator) {
  const relation = await option.evaluate((el) => ({
    id: el.id,
    listbox: el.closest('[role="listbox"]')?.id,
    selected: el.getAttribute('aria-selected'),
  }));
  assert.ok(relation.id);
  assert.ok(relation.listbox);
  assert.equal(relation.listbox, await area.getAttribute('aria-controls'));
  assert.equal(relation.id, await area.getAttribute('aria-activedescendant'));
  assert.equal(relation.selected, 'true');
  assert.equal(await area.evaluate((el) => el === document.activeElement), true);
}

async function assertClosed(area: Locator) {
  assert.equal(await area.getAttribute('aria-expanded'), 'false');
  assert.equal(await area.getAttribute('aria-controls'), null);
  assert.equal(await area.getAttribute('aria-activedescendant'), null);
}

async function interceptOrders(page: Page) {
  const orders: CheckoutDraft[] = [];
  await page.route('**/api/orders', async (route) => {
    orders.push(route.request().postDataJSON().checkout);
    await route.fulfill({ status: 503, json: { message: 'Pesanan uji dicegat' } });
  });
  return orders;
}

function signal() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

test('Checkout keyboard: editing a committed area clears rates, blocks submit, and sends only the new area and rate', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(5000);
  try {
    const orders = await interceptOrders(page);
    const area = await openCheckout(page);
    const keyboard = page.keyboard;
    const options = page.getByRole('option');
    const shipping = page.getByRole('radiogroup', { name: 'Pilih metode pengiriman' });
    const submit = page.getByRole('button', { name: 'Pesan Sekarang' });

    await keyboard.insertText('Jakarta Selatan');
    await options.nth(1).waitFor();
    await keyboard.press('ArrowDown');
    await assertActive(area, options.first());
    await keyboard.press('ArrowDown');
    const tebetOption = page.getByRole('option', { name: /^Tebet,/ });
    await assertActive(area, tebetOption);
    await keyboard.press('ArrowUp');
    await assertActive(area, options.first());
    await keyboard.press('Escape');
    await assertClosed(area);
    await keyboard.press('ArrowUp');
    await tebetOption.waitFor();
    await assertActive(area, tebetOption);
    await keyboard.press('Enter');
    await assertClosed(area);
    assert.match(await area.inputValue(), /^Tebet,/);
    await shipping.getByRole('radio', { checked: true, name: /JNE REG/ }).waitFor();
    assert.equal(orders.length, 0);

    await keyboard.press('ControlOrMeta+a');
    await keyboard.insertText('Natuna');
    await shipping.waitFor({ state: 'hidden' });
    await page.getByText('Pilih area tujuan dari hasil pencarian.').waitFor();
    await page.getByRole('option', { name: /Natuna/ }).waitFor();
    await keyboard.press('Tab');
    await assertClosed(area);
    assert.equal(await page.getByRole('button', { name: 'Hapus area tujuan' }).evaluate((el) => el === document.activeElement), true);
    await keyboard.press('Tab');
    assert.equal(await page.locator('#checkout-address').evaluate((el) => el === document.activeElement), true);
    await keyboard.insertText('Jalan Fixture No. 10, alamat fiktif');
    assert.equal(await area.inputValue(), 'Natuna');
    await page.waitForFunction(() => {
      const saved = JSON.parse(localStorage.getItem('fazch:v1:checkout') ?? 'null')?.data;
      return saved?.streetAddress && saved.areaCode === '' && saved.shippingRateId === '';
    });
    await page.locator('#checkout-phone').press('Enter');
    await page.getByText('Pilih kelurahan/kecamatan/kota tujuan', { exact: true }).waitFor();
    assert.equal(orders.length, 0);

    await page.getByRole('option', { name: /Natuna/ }).waitFor();
    await keyboard.press('ArrowDown');
    await assertActive(area, page.getByRole('option', { name: /Natuna/ }));
    await keyboard.press('Enter');
    await assertClosed(area);
    await shipping.getByRole('radio', { checked: true, name: /Pos Indonesia/ }).waitFor();
    assert.equal(orders.length, 0);
    await submit.press('Enter');
    await page.getByText('Pesanan uji dicegat').waitFor();
    assert.deepEqual(orders.map(({ areaCode, shippingRateId }) => ({ areaCode, shippingRateId })), [
      { areaCode: natuna, shippingRateId: 'pos-reguler' },
    ]);
    assert.match(orders[0].areaLabel, /Natuna/);
    assert.equal(orders[0].postalCode, '29783');
  } finally {
    await page.close();
  }
});

test('Checkout touch: a late Tebet response cannot replace a newer Natuna quote', { timeout: 20000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(5000);
  const tebetRequested = signal();
  const tebetReleased = signal();
  const natunaReleased = signal();
  try {
    // Simulate a transport that still delivers the response after cancellation.
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        if (input !== '/api/shipping/rates') return originalFetch(input, init);
        const response = await originalFetch(input, { ...init, signal: undefined });
        const parse = response.json.bind(response);
        response.json = async () => {
          const result = await parse();
          requestAnimationFrame(() => requestAnimationFrame(() => {
            document.documentElement.dataset.lastQuoteParsed = result.area.code;
          }));
          return result;
        };
        return response;
      };
    });
    await page.route('**/api/shipping/rates', async (route) => {
      const response = await route.fetch();
      if (route.request().postDataJSON().areaCode === tebet) {
        tebetRequested.resolve();
        await tebetReleased.promise;
      } else {
        await natunaReleased.promise;
      }
      await route.fulfill({ response });
    });
    const orders = await interceptOrders(page);
    const area = await openCheckout(page);
    await page.locator('#checkout-address').fill('Jalan Fixture No. 10, alamat fiktif');
    await area.fill('Tebet');
    await page.getByRole('option', { name: /Tebet/ }).tap();
    await tebetRequested.promise;
    await area.fill('Natuna');
    await page.getByRole('option', { name: /Natuna/ }).tap();
    const submit = page.getByRole('button', { name: 'Pesan Sekarang' });
    await submit.tap();
    await page.getByRole('alert').filter({ hasText: 'Tunggu hingga tarif pengiriman tersedia.' }).waitFor();
    assert.equal(orders.length, 0);
    natunaReleased.resolve();
    const shipping = page.getByRole('radiogroup', { name: 'Pilih metode pengiriman' });
    await shipping.getByRole('radio', { checked: true, name: /Pos Indonesia/ }).waitFor();
    tebetReleased.resolve();
    await page.locator(`html[data-last-quote-parsed="${tebet}"]`).waitFor({ state: 'attached' });
    assert.match(await area.inputValue(), /Natuna/);
    assert.equal(await shipping.getByRole('radio').count(), 1);
    assert.match(await shipping.innerText(), /Pos Indonesia/);
    await submit.tap();
    await page.getByText('Pesanan uji dicegat').waitFor();
    assert.equal(orders.length, 1);
    assert.equal(orders[0].areaCode, natuna);
    assert.equal(orders[0].shippingRateId, 'pos-reguler');
  } finally {
    tebetReleased.resolve();
    natunaReleased.resolve();
    await page.close();
  }
});

test('The shared combobox works with keyboard in cart and with a click in profile', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  try {
    await openCheckout(page);
    await page.getByRole('button', { name: 'Kembali ke Keranjang' }).click();
    const cart = page.getByRole('dialog', { name: 'Keranjang Belanja' });
    const cartArea = cart.getByRole('combobox');
    await cartArea.fill('Tebet');
    const cartOption = cart.getByRole('option', { name: /Tebet/ });
    await cartOption.waitFor();
    await cartArea.press('Escape');
    await assertClosed(cartArea);
    assert.equal(await cart.isVisible(), true);
    await cartArea.press('ArrowDown');
    await cartOption.waitFor();
    await assertActive(cartArea, cartOption);
    await cartArea.press('Enter');
    await cart.getByText(/JNE REG/).waitFor();
    await cartArea.fill('Natuna');
    await cartArea.press('Tab');
    await assertClosed(cartArea);
    assert.equal(await cart.getByText(/JNE REG/).isVisible(), false);
    await page.keyboard.press('Escape');
    await cart.waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#checkout-area-search').inputValue(), '');

    await page.goto(`${base}/akun`);
    await page.getByRole('button', { name: 'Buat akun', exact: true }).click();
    await page.getByRole('textbox', { name: 'Nama lengkap' }).fill('Pengguna Uji');
    await page.getByRole('textbox', { name: 'Nomor WhatsApp' }).fill('081200005432');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('checkout-browser@example.test');
    await page.locator('input[name=password]').fill('Browser-test-2026!');
    await page.locator('main form button[type=submit]').click();
    await page.getByRole('heading', { name: 'Verifikasi email kamu' }).waitFor();
    const message = JSON.parse(readFileSync(join(dataDir, 'auth-mail.jsonl'), 'utf8').trim());
    await page.goto(message.url);
    await page.getByRole('button', { name: 'Verifikasi email', exact: true }).click();
    await page.getByText('Email berhasil diverifikasi.', { exact: true }).waitFor();
    await page.getByRole('link', { name: 'Kembali ke Masuk' }).click();
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('checkout-browser@example.test');
    await page.locator('input[name=password]').fill('Browser-test-2026!');
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await page.getByRole('heading', { name: 'Profil Kamu' }).waitFor();
    await page.locator('#addr-label').fill('Alamat Fixture');
    const profileArea = page.locator('#acc-area-search');
    await profileArea.fill('Tebet');
    await page.getByRole('option', { name: /Tebet/ }).waitFor();
    await profileArea.press('ArrowDown');
    await assertActive(profileArea, page.getByRole('option', { name: /Tebet/ }));
    await profileArea.press('Enter');
    await assertClosed(profileArea);
    assert.match(await profileArea.inputValue(), /Tebet/);
    await profileArea.fill('Natuna');
    await page.getByRole('option', { name: /Natuna/ }).click();
    await assertClosed(profileArea);
    assert.match(await profileArea.inputValue(), /Natuna/);
    await page.locator('#addr-street').fill('Jalan Fixture No. 10, alamat fiktif');
    await page.getByRole('button', { name: 'Simpan Alamat' }).click();
    await page.getByText('Alamat Fixture', { exact: true }).waitFor();
  } finally {
    await page.close();
  }
});
