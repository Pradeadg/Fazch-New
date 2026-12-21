import { completeCustomerOtp } from './customerOtpFixture.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import test from 'node:test';
import { useTempDataDir } from './testDataDir.js';
import { filterReviews, REVIEW_TOPICS, reviewSummary } from '../utils/reviews.js';
import type { Review, ReviewTopic } from '../types/fazch.js';

const makeReview = (id: string, rating: number, extra?: Partial<Review>): Review => ({
  id, productId: 'prod-arkan', authorName: 'Nama Lama', verified: true, variantLabel: 'Varian Lama',
  body: 'Ulasan sintetis', createdAt: '2026-12-01T00:00:00.000Z', rating, ...extra,
});

test('T24.3–5 rating boundaries, rounding, filters, public status and deterministic sorting', () => {
  const cases: Array<[number, string]> = [
    [0, 'Sangat mengecewakan'], [29, 'Sangat mengecewakan'], [30, 'Mengecewakan'], [39, 'Mengecewakan'],
    [40, 'Tidak puas'], [54, 'Tidak puas'], [55, 'Cukup puas'], [69, 'Cukup puas'],
    [70, 'Puas'], [89, 'Puas'], [90, 'Sangat puas'], [100, 'Sangat puas'],
  ];
  const ratings = (total: number, good: number) => Array.from({ length: total }, (_, index) => makeReview(String(index), index < good ? 5 : 2));
  for (const [percentage, category] of cases) {
    const result = reviewSummary(ratings(100, percentage));
    assert.equal(result.percentage, percentage);
    assert.equal(result.category, category);
  }
  assert.equal(reviewSummary(ratings(200, 179)).percentage, 90);
  assert.equal(reviewSummary(ratings(200, 178)).percentage, 89);
  assert.equal(reviewSummary([5, 5, 5, 5, 5, 5, 5, 4, 4, 1].map((score, i) => makeReview(String(i), score))).avg, 4.4);
  assert.equal(reviewSummary([makeReview('pending', 5, { status: 'pending' }), makeReview('invalid', 6)]).percentage, null);

  const primary = makeReview('a', 5, { topics: [REVIEW_TOPICS[0]], helpful: 2 });
  const recent = makeReview('b', 1, { topics: [REVIEW_TOPICS[1]], helpful: 2, createdAt: '2026-12-02' });
  const image = makeReview('c', 4, { topics: [REVIEW_TOPICS[0]], photos: [{ id: 'photo', url: '/media' }] });
  const reviews = [primary, recent, image];
  const all = { photos: false, stars: [], topics: [] as ReviewTopic[] };
  assert.deepEqual(filterReviews(reviews, { ...all, sort: 'helpful' }), [recent, primary, image]);
  assert.deepEqual(filterReviews(reviews.map((review) => ({ ...review, helpful: 0 })), { ...all, sort: 'helpful' }).map((r) => r.id),
    filterReviews(reviews, { ...all, sort: 'newest' }).map((r) => r.id));
  assert.deepEqual(filterReviews(reviews, { ...all, sort: 'highest' }), [primary, image, recent]);
  assert.deepEqual(filterReviews(reviews, { ...all, sort: 'lowest' }), [recent, image, primary]);
  assert.deepEqual(filterReviews(reviews, { photos: true, stars: [4, 5], topics: [...REVIEW_TOPICS], sort: 'helpful' }), [image]);
  assert.deepEqual(filterReviews(reviews, { photos: true, stars: [5], topics: [REVIEW_TOPICS[0]], sort: 'helpful' }), []);
});

test('T24 API migrates legacy data and verifies identity, ownership, media lifecycle and votes', async (t) => {
  for (const name of Object.keys(process.env)) {
    if (/^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|VERCEL|FAZCH_(DATA_DIR|AUTH_ORIGIN)$)/.test(name)) delete process.env[name];
  }
  const dataDir = useTempDataDir();
  process.env.DOTENV_CONFIG_PATH = path.join(dataDir, 'no-dotenv');
  const storePath = path.join(dataDir, 'fazch-store.json');
  const legacy = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  const legacyProduct = legacy.products.find((product: { id: string }) => product.id === 'prod-arkan');
  legacyProduct.reviews.push(makeReview('legacy-public', 4), makeReview('legacy-hidden', 5, { status: 'hidden' }), makeReview('legacy-invalid', 7));
  fs.writeFileSync(storePath, JSON.stringify(legacy));

  const { createApp } = await import('../../server.js');
  const { db } = await import('./store.js');
  const { migrateReviews } = await import('./reviewData.js');
  const fixture = await import('./authTestFixture.js');
  const { default: sharp } = await import('sharp');
  const app = await createApp({ attachFrontend: false });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(dataDir, { recursive: true, force: true });
  });
  const base = 'http://localhost:' + (server.address() as AddressInfo).port;
  process.env.FAZCH_AUTH_ORIGIN = base;
  const reviewPath = '/api/products/prod-arkan/reviews';
  const request = (url: string, method = 'GET', body?: unknown, cookie?: string) => fetch(base + url, {
    method, headers: { Origin: base, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const login = async (email: string, device?: string) => fixture.readCookie(await completeCustomerOtp(await request(
    '/api/auth/login', 'POST', { email, password: fixture.FIXTURE_PASSWORD }, device,
  ), dataDir, email, body => request('/api/auth/customer-otp/verify', 'POST', body, device)));
  const reserve = async (url = reviewPath, cookie?: string) => {
    const response = await request(url + '/preview', 'POST', undefined, cookie);
    assert.equal(response.status, 200);
    return { ...(await response.json() as { token: string; name: string }), cookie: cookie ?? fixture.readCookie(response) };
  };
  const read = async (suffix = '', cookie?: string) => (await request(reviewPath + suffix, 'GET', undefined, cookie)).json();

  const before = await read();
  const migrated = before.reviews.find((review: Review) => review.id === 'legacy-public');
  assert.match(migrated.authorName, /^Anonim · FZ-[A-Z0-9]{4,}$/);
  assert.equal(migrated.verified, false);
  assert.equal(migrated.createdAt, '2026-12-01T00:00:00.000Z');
  assert.equal(migrated.body, 'Ulasan sintetis');
  assert.equal(before.summary.count, legacyProduct.reviews.length - 2);
  assert.equal(before.reviews.some((review: Review) => ['legacy-hidden', 'legacy-invalid'].includes(review.id)), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(storePath + '.before-review-migration', 'utf8')), legacy);
  const state = db.getState();
  const afterMigration = JSON.stringify(state.products);
  migrateReviews(state);
  assert.equal(JSON.stringify(state.products), afterMigration);

  const guest = await reserve();
  const another = await reserve(reviewPath, guest.cookie);
  assert.notEqual(guest.name, another.name);
  const sample = await sharp({ create: { width: 12, height: 10, channels: 3, background: '#654321' } })
    .png().withMetadata().toBuffer();
  const photo = { data: sample.toString('base64') };
  const postGuest = (body: object) => request(reviewPath, 'POST', { preview: guest.token, ...body }, guest.cookie);
  assert.equal((await postGuest({ rating: 0 })).status, 400);
  assert.equal((await postGuest({ rating: 5, authorName: 'Nama palsu', verified: true })).status, 400);
  assert.equal((await postGuest({ rating: 5, photos: [photo, photo, photo, photo] })).status, 400);
  assert.equal((await postGuest({ rating: 5, photos: [{ data: 'aW52YWxpZA==' }] })).status, 400);
  const submitted = await postGuest({
    rating: 5,
    body: 'Bahan adem dan <kurir> cepat sampai!',
    photos: [photo, photo],
    topics: ['Kemasan barang'],
  });
  assert.equal(submitted.status, 201);
  assert.deepEqual(await submitted.json(), { photoPending: true });
  assert.equal((await request(reviewPath, 'POST', { preview: another.token, rating: 1, body: 'Oke saja ya' }, guest.cookie)).status, 201);
  const pendingReviews = await read('?sort=newest');
  const guestReview = pendingReviews.reviews.find((review: Review) => review.authorName === guest.name);
  assert.equal(guestReview.body, 'Bahan adem dan kurir cepat sampai!');
  assert.equal(guestReview.verified, false);
  assert.deepEqual(guestReview.photos, []);
  assert.deepEqual(pendingReviews.gallery, []);
  assert.deepEqual(guestReview.topics, ['Kualitas barang', 'Pengiriman']);
  assert.equal((await read(`?stars=4,5&topics=${encodeURIComponent('Kualitas barang')}`)).total, 1);
  assert.equal((await read(`?stars=4,5&topics=${encodeURIComponent('Pengiriman')}`)).total, 1);
  assert.equal((await read(`?stars=4,5&topics=${encodeURIComponent('Kemasan barang')}`)).total, 0);
  const uncertainReview = pendingReviews.reviews.find((review: Review) => review.body === 'Oke saja ya');
  assert.deepEqual(uncertainReview?.topics, []);
  assert.ok((await read('')).reviews.some((review: Review) => review.id === uncertainReview?.id));
  const [firstPhoto, secondPhoto] = state.reviewData![guestReview.id].photos;
  const publicUrl = '/api/review-media/' + firstPhoto.id;
  const adminUrl = '/api/admin/review-photos/' + firstPhoto.id;
  assert.equal((await request(publicUrl)).status, 404);
  assert.equal((await request('/uploads/' + firstPhoto.id)).status, 404);
  assert.equal((await request(adminUrl)).status, 403);
  assert.equal((await read('?photos=1')).total, 0);
  const boot = await (await request('/api/bootstrap')).text();
  assert.equal(boot.includes(firstPhoto.id), false);
  assert.equal(boot.includes('reviewPurchaseAccounts'), false);

  const owner = await fixture.createAdminTestSession(base);
  const buyer = fixture.addTestAccount('user');
  const buyerCookie = await login(buyer.email);
  assert.equal((await request(adminUrl, 'PATCH', { status: 'approved' }, buyerCookie)).status, 403);
  assert.equal((await request(adminUrl, 'GET', undefined, owner)).status, 200);
  assert.equal((await request(adminUrl, 'PATCH', { status: 'approved' }, owner)).status, 204);
  const publicImage = await request(publicUrl);
  assert.equal(publicImage.status, 200);
  assert.match(publicImage.headers.get('Cache-Control') ?? '', /no-store/);
  const image = await sharp(Buffer.from(await publicImage.arrayBuffer())).metadata();
  assert.equal(image.format, 'webp');
  assert.equal(image.exif, undefined);
  assert.equal((await read('?photos=1')).total, 1);
  assert.deepEqual((await read('?photos=1')).summary, pendingReviews.summary);
  assert.equal((await read('?photos=1')).gallery[0].reviewId, guestReview.id);
  assert.equal((await request(adminUrl, 'PATCH', { status: 'rejected' }, owner)).status, 204);
  assert.equal((await request('/api/admin/review-photos/' + secondPhoto.id, 'PATCH', { status: 'rejected' }, owner)).status, 204);
  assert.equal((await request(publicUrl)).status, 404);
  assert.equal((await request('/api/review-media/' + secondPhoto.id)).status, 404);
  assert.equal((await read('?photos=1')).total, 0);
  assert.equal(state.reviewAudit?.length, 3);

  const vote = (cookie: string, selected = true) => request(reviewPath + '/' + guestReview.id + '/helpful', 'PUT', { selected }, cookie);
  const voted = await Promise.all([vote(guest.cookie), vote(guest.cookie)]);
  for (const response of voted) assert.deepEqual(await response.json(), { helped: true, helpful: 1 });
  assert.deepEqual(await (await vote(buyerCookie)).json(), { helped: true, helpful: 2 });
  const mergedSession = await login(buyer.email, guest.cookie);
  assert.equal((await read('?sort=helpful', mergedSession)).reviews[0].helpful, 1);
  assert.equal((await read('?sort=helpful', mergedSession)).reviews[0].helped, true);
  assert.deepEqual(await (await vote(mergedSession, false)).json(), { helped: false, helpful: 0 });

  const paid = state.orders.find((order) => order.paymentStatus === 'settlement')!;
  const orderProduct = paid.items[0].productId;
  const orderReviewPath = `/api/products/${orderProduct}/reviews`;
  const accountPreview = await reserve(orderReviewPath, mergedSession);
  assert.equal(accountPreview.name, 'Akun Uji');
  paid.customerPhone = '081234567890';
  paid.userId = buyer.id;
  assert.equal((await request(orderReviewPath, 'POST', { preview: accountPreview.token, rating: 4 }, mergedSession)).status, 201);
  const findAccountReviews = async () => (await (await request(orderReviewPath + '?sort=newest')).json()).reviews
    .filter((review: Review) => review.authorName === 'Akun Uji');
  assert.equal((await findAccountReviews()).every((review: Review) => !review.verified), true);

  (state.reviewPurchaseAccounts ??= {})[paid.id] = buyer.id;
  const qualified = await reserve(orderReviewPath, mergedSession);
  assert.equal((await request(orderReviewPath, 'POST', { preview: qualified.token, rating: 5 }, mergedSession)).status, 201);
  assert.equal((await findAccountReviews()).filter((review: Review) => review.verified).length, 1);
  const wrongProduct = state.products.find((product) => product.isActive && !paid.items.some((item) => item.productId === product.id))!;
  const wrongPath = '/api/products/' + wrongProduct.id + '/reviews';
  const wrongPreview = await reserve(wrongPath, mergedSession);
  assert.equal((await request(wrongPath, 'POST', { preview: wrongPreview.token, rating: 1 }, mergedSession)).status, 201);
  const wrongList = await (await request(wrongPath + '?sort=newest')).json();
  assert.equal(wrongList.reviews.find((review: Review) => review.authorName === 'Akun Uji').verified, false);
  paid.paymentStatus = 'pending';
  assert.equal((await findAccountReviews()).every((review: Review) => !review.verified), true);
});
