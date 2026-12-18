import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import { z } from 'zod';
import { REVIEW_PHOTO_BYTES, REVIEW_SORTS, REVIEW_TOPICS, classifyReviewTopics, filterReviews, reviewSummary, type ReviewSort } from '../utils/reviews.js';
import { reviewCreateSchema } from '../utils/schemas.js';
import { normalizeWhatsapp } from '../utils/format.js';
import { isLegacyAuth } from './legacyAuth.js';
import type { Review, ReviewTopic } from '../types/fazch.js';
import { configuredOrigin, noStore, optionalAuth, requireAdmin, type AuthRequest } from './auth.js';
import { accountVoter, availableAlias, guestReviewVoter, photoUrl, publicReviews, purchaseProof, type PhotoStatus, type StoredReviewPhoto } from './reviewData.js';
import { db, LOCAL_DATA_DIR } from './store.js';
import { hostedMode } from './hostedAuth.js';

const mediaDir = path.join(LOCAL_DATA_DIR, 'private-review-media');
const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
function writable(req: Request, res: Response): boolean {
  noStore(res);
  if (process.env.VERCEL || db.isUsingSupabase()) {
    res.status(503).json({ message: 'Pengiriman ulasan sedang tidak tersedia.' });
    return false;
  }
  const origin = configuredOrigin();
  if (origin && (req.headers.origin !== origin.origin || req.headers.host !== origin.host)) {
    res.status(403).json({ message: 'Alamat pemasangan tidak sesuai.' });
    return false;
  }
  return true;
}

function customer(req: AuthRequest) {
  if (req.session?.role !== 'user') return undefined;
  return db.getState().users.find((user) => user.id === req.session?.sub);
}

function findProduct(id: string) {
  return db.getState().products.find((product) => product.isActive && (product.id === id || product.slug === id));
}

function findPhoto(id: string) {
  if (!idPattern.test(id)) return;
  const state = db.getState();
  for (const product of state.products) {
    for (const review of product.reviews) {
      const photo = state.reviewData?.[review.id]?.photos.find((candidate) => candidate.id === id);
      if (photo) return { photo, product, review };
    }
  }
}

async function normalizePhoto(data: string) {
  const input = Buffer.from(data, 'base64');
  if (input.length > REVIEW_PHOTO_BYTES || input.toString('base64') !== data) throw new Error('File tidak valid');
  const { default: sharp } = await import('sharp');
  const image = sharp(input, { limitInputPixels: 25_000_000, failOn: 'warning' });
  const metadata = await image.metadata();
  if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '') || (metadata.pages ?? 1) !== 1) {
    throw new Error('Format tidak valid');
  }
  return image.autoOrient().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
}

const legacyReviewSchema = z.object({
  authorName: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(80, 'Nama maksimal 80 karakter')
    .optional(),
  rating: z
    .number()
    .int('Rating harus berupa bilangan bulat')
    .min(1, 'Pilih rating 1–5 bintang')
    .max(5, 'Rating maksimal 5 bintang'),
  body: z
    .string()
    .trim()
    .min(5, 'Komentar minimal 5 karakter')
    .max(1000, 'Komentar maksimal 1000 karakter'),
  variantLabel: z.string().trim().max(80).optional().default(''),
});

interface Preview {
  productId: string;
  voter: string;
  name: string;
  expires: number;
}

export function installReviewRoutes(app: Express): void {
  const previews = new Map<string, Preview>();
  const productRoute = '/api/products/:id/reviews';

  const sanitizePlainText = (input: string) =>
    input
      .replace(/\0/g, '')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  app.post(productRoute, optionalAuth, async (req: AuthRequest, res, next) => {
    if (!isLegacyAuth(req)) return next();
    const ip = req.ip;
    if (!db.checkRateLimit(`reviews:${ip}`, 10, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak ulasan dikirim. Tunggu sebentar lalu coba lagi.',
      });
      return;
    }

    const parsed = legacyReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0].message });
      return;
    }

    const state = db.getState();
    const product = state.products.find(
      (p) => p.isActive && (p.id === req.params.id || p.slug === req.params.id)
    );
    if (!product) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Produk tidak ditemukan.' });
      return;
    }

    const authUser =
      req.session && req.session.role === 'user'
        ? state.users.find((u) => u.id === req.session!.sub)
        : undefined;

    const cleanBody = sanitizePlainText(parsed.data.body);
    if (cleanBody.length < 5) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Komentar minimal 5 karakter yang valid.',
        fields: { body: 'Komentar minimal 5 karakter yang valid.' },
      });
      return;
    }

    const rawAuthor = parsed.data.authorName ?? authUser?.fullName ?? 'Pembeli FAZCH';
    const cleanAuthor = sanitizePlainText(rawAuthor);
    if (cleanAuthor.length < 2) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Nama minimal 2 karakter yang valid.',
        fields: { authorName: 'Nama minimal 2 karakter yang valid.' },
      });
      return;
    }

    const cleanVariant = sanitizePlainText(parsed.data.variantLabel || '');
    const isVerifiedBuyer = Boolean(
      authUser &&
        state.orders.some(
          (o) =>
            (o.userId === authUser.id ||
              normalizeWhatsapp(o.customerPhone) === normalizeWhatsapp(authUser.phone)) &&
            o.paymentStatus === 'settlement' &&
            o.items.some((item) => item.productId === product.id)
        )
    );

    const review: Review = {
      id: `rev-${crypto.randomUUID().slice(0, 10)}`,
      productId: product.id,
      authorName: cleanAuthor,
      verified: isVerifiedBuyer,
      rating: parsed.data.rating,
      body: cleanBody,
      topics: classifyReviewTopics(cleanBody),
      variantLabel: cleanVariant || 'Pengunjung FAZCH',
      createdAt: new Date().toISOString(),
    };

    product.reviews.unshift(review);
    await db.persist();
    res.status(201).json({ review });
  });

  app.get(productRoute, optionalAuth, (req: AuthRequest, res) => {
    noStore(res);
    const product = findProduct(req.params.id);
    if (!product) return void res.sendStatus(404);
    const user = customer(req);
    const voter = user ? accountVoter(user.id) : guestReviewVoter(req, configuredOrigin(), res);
    const all = publicReviews(db.getState(), product, voter);
    const stars = String(req.query.stars ?? '').split(',').map(Number).filter((star) => Number.isInteger(star) && star >= 1 && star <= 5);
    const rawTopics = String(req.query.topics ?? '').split(',');
    const topics = REVIEW_TOPICS.filter((topic) => rawTopics.includes(topic)) as ReviewTopic[];
    const sort = Object.keys(REVIEW_SORTS).find((key) => key === req.query.sort) as ReviewSort | undefined;
    const requestedPage = z.coerce.number().int().min(1).max(100000).catch(1).parse(req.query.page);
    const matches = filterReviews(all, { stars, topics, photos: req.query.photos === '1', sort: sort ?? 'helpful' });
    const position = matches.findIndex((review) => review.id === req.query.locate);
    const page = position >= 0 ? Math.floor(position / 6) + 1 : requestedPage;
    const gallery = all.flatMap((review) => (review.photos ?? []).map((photo) => ({ ...photo, reviewId: review.id, authorName: review.authorName })));
    const writeMode = isLegacyAuth(req) ? 'legacy' : process.env.VERCEL || db.isUsingSupabase() ? 'closed' : 'local';
    res.json({ writeMode, reviews: matches.slice((page - 1) * 6, page * 6), total: matches.length, page, summary: reviewSummary(all), gallery });
  });

  app.post(`${productRoute}/preview`, optionalAuth, (req: AuthRequest, res) => {
    if (!writable(req, res)) return;
    const product = findProduct(req.params.id);
    if (!product) return void res.sendStatus(404);
    if (!db.checkRateLimit(`review-preview:${req.ip}`, 40, 60_000)) {
      return void res.status(429).json({ message: 'Tunggu sebentar lalu buka kembali formulir.' });
    }
    const now = Date.now();
    for (const [token, preview] of previews) if (preview.expires <= now) previews.delete(token);
    if (previews.size >= 10000) return void res.status(429).json({ message: 'Tunggu sebentar lalu coba lagi.' });
    const user = customer(req);
    const voter = user ? accountVoter(user.id) : guestReviewVoter(req, configuredOrigin(), res)!;
    const taken = new Set([
      ...db.getState().products.flatMap((entry) => entry.reviews.map((review) => review.authorName ?? '')),
      ...[...previews.values()].map((preview) => preview.name),
    ]);
    const name = user?.fullName ?? availableAlias(taken);
    const token = randomUUID();
    previews.set(token, { productId: product.id, voter, name, expires: now + 30 * 60_000 });
    res.json({ token, name });
  });

  app.post(productRoute, optionalAuth, async (req: AuthRequest, res, next) => {
    if (!writable(req, res)) return;
    const product = findProduct(req.params.id);
    if (!product) return void res.sendStatus(404);
    if (!db.checkRateLimit(`review-create:${req.ip}`, 10, 60_000)) {
      return void res.status(429).json({ message: 'Terlalu banyak ulasan dikirim. Tunggu sebentar lalu coba lagi.' });
    }
    const parsed = reviewCreateSchema.safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ message: 'Pilih 1–5 bintang, isi teks 5–1.000 karakter jika perlu, dan gunakan maksimal 3 foto berukuran 5 MB.' });
    const user = customer(req);
    const voter = user ? accountVoter(user.id) : guestReviewVoter(req, configuredOrigin());
    const { preview: token, rating, body } = parsed.data;
    const topics = classifyReviewTopics(body);
    const preview = previews.get(token);
    const validPreview = () => preview && previews.get(token) === preview && preview.expires > Date.now()
      && preview.productId === product.id && preview.voter === voter && (!user || customer(req)?.fullName === preview.name);
    const expired = () => res.status(409).json({ code: 'REVIEW_PREVIEW_EXPIRED', message: 'Nama pratinjau perlu diperbarui. Tinjau nama dan kirim ulang.' });
    if (!preview || !validPreview()) return void expired();
    const normalized: Buffer[] = [];
    try {
      for (const photo of parsed.data.photos) normalized.push(await normalizePhoto(photo.data));
    } catch {
      return void res.status(400).json({ message: 'Foto gagal diproses. Ganti atau hapus foto. Gunakan JPEG, PNG, atau WebP hingga 5 MB.' });
    }
    if (!validPreview() || findProduct(req.params.id) !== product) return void expired();
    const photos: StoredReviewPhoto[] = [];
    try {
      if (normalized.length) fs.mkdirSync(mediaDir, { recursive: true, mode: 0o700 });
      for (const bytes of normalized) {
        const id = randomUUID();
        fs.writeFileSync(path.join(mediaDir, id), bytes, { flag: 'wx', mode: 0o600 });
        photos.push({ id, status: 'pending' });
      }
      db.commitLocalReviews((state) => {
        const proof = purchaseProof(state, user?.id, product.id);
        const review: Review = {
          id: randomUUID(), productId: product.id, authorName: preview.name, rating, body, topics,
          status: 'published', verified: Boolean(proof), variantLabel: proof?.variantLabel ?? '', createdAt: new Date().toISOString(),
        };
        product.reviews.unshift(review);
        (state.reviewData ??= {})[review.id] = {
          authorAccountId: user?.id, purchaseOrderId: proof?.orderId, photos, voters: [],
        };
      });
    } catch (error) {
      for (const photo of photos) fs.rmSync(path.join(mediaDir, photo.id), { force: true });
      return next(error);
    }
    previews.delete(token);
    res.status(201).json({ photoPending: photos.length > 0 });
  });

  app.put(`${productRoute}/:reviewId/helpful`, optionalAuth, (req: AuthRequest, res) => {
    if (!writable(req, res)) return;
    const product = findProduct(req.params.id);
    const state = db.getState();
    const review = product && publicReviews(state, product).find((entry) => entry.id === req.params.reviewId);
    const stored = review && state.reviewData?.[review.id];
    if (!stored) return void res.sendStatus(404);
    const selected = req.body?.selected;
    if (typeof selected !== 'boolean') return void res.sendStatus(400);
    const user = customer(req);
    const voter = user ? accountVoter(user.id) : guestReviewVoter(req, configuredOrigin());
    if (!voter) return void res.status(409).json({ message: 'Muat ulang ulasan sebelum memilih.' });
    if (!db.checkRateLimit(`review-vote-ip:${req.ip}`, 240, 60_000) || !db.checkRateLimit(`review-vote:${voter}`, 60, 60_000)) {
      return void res.status(429).json({ message: 'Tunggu sebentar sebelum memilih lagi.' });
    }
    if (stored.voters.includes(voter) !== selected) {
      db.commitLocalReviews(() => {
        stored.voters = selected ? [...stored.voters, voter] : stored.voters.filter((entry) => entry !== voter);
      });
    }
    res.json({ helped: selected, helpful: stored.voters.length });
  });

  app.get('/api/review-media/:id', (req, res) => {
    noStore(res);
    const result = findPhoto(req.params.id);
    if (!result || !result.product.isActive || result.photo.status !== 'approved'
      || !publicReviews(db.getState(), result.product).some((review) => review.id === result.review.id)) return void res.sendStatus(404);
    res.type('image/webp').sendFile(path.join(mediaDir, result.photo.id), { cacheControl: false });
  });

  app.get('/api/admin/review-photos', requireAdmin, (_req, res) => {
    const state = db.getState();
    res.json({ photos: state.products.flatMap((product) => product.reviews.flatMap((review) =>
      (state.reviewData?.[review.id]?.photos ?? []).map((photo) => ({
        ...photo, productName: product.name, authorName: review.authorName,
        url: photo.status === 'rejected' ? undefined : `/api/admin/review-photos/${photo.id}`,
        publicUrl: photo.status === 'approved' ? photoUrl(photo.id) : undefined,
      }))
    )) });
  });

  app.get('/api/admin/review-photos/:id', requireAdmin, async (req, res, next) => {
    const result = findPhoto(req.params.id);
    if (!result || result.photo.status === 'rejected') return void res.sendStatus(404);
    const filename = path.join(mediaDir, result.photo.id);
    if (!hostedMode()) return void res.type('image/webp').sendFile(filename, { cacheControl: false });
    try {
      res.type('image/webp').send(await fs.promises.readFile(filename));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return void res.sendStatus(404);
      next(error);
    }
  });

  app.patch('/api/admin/review-photos/:id', requireAdmin, (req: AuthRequest, res) => {
    if (!writable(req, res)) return;
    const result = findPhoto(req.params.id);
    if (!result) return void res.sendStatus(404);
    const status = req.body?.status as PhotoStatus;
    if (status !== 'approved' && status !== 'rejected') return void res.sendStatus(400);
    if (result.photo.status === status) return void res.sendStatus(204);
    if (result.photo.status === 'rejected') return void res.sendStatus(409);
    db.commitLocalReviews((state) => {
      result.photo.status = status;
      (state.reviewAudit ??= []).push({ photoId: result.photo.id, ownerId: req.session!.sub, status, at: new Date().toISOString() });
    });
    if (status === 'rejected') {
      try {
        fs.rmSync(path.join(mediaDir, result.photo.id), { force: true });
      } catch (error) {
        console.error('[FAZCH] Private rejected review photo cleanup failed', error);
      }
    }
    res.sendStatus(204);
  });
}
