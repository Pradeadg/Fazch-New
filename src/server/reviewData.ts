import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { parseCookie, stringifySetCookie } from 'cookie';
import type { Request, Response } from 'express';
import type { Product, Review } from '../types/fazch.js';
import { REVIEW_TOPICS, validPublicRating } from '../utils/reviews.js';
import type { DatabaseState } from './store.js';

export type PhotoStatus = 'pending' | 'approved' | 'rejected';
export interface StoredReviewPhoto {
  id: string;
  status: PhotoStatus;
}

export interface ReviewState {
  authorAccountId?: string;
  purchaseOrderId?: string;
  photos: StoredReviewPhoto[];
  voters: string[];
}

export function availableAlias(taken: Set<string>): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  for (let length = 4; ; length++) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const chars = [...randomBytes(length)].map((byte) => alphabet[byte % alphabet.length]).join('');
      const alias = `Anonim · FZ-${chars}`;
      if (!taken.has(alias)) return alias;
    }
  }
}

export function purchaseProof(state: DatabaseState, accountId: string | undefined, productId: string, orderId?: string) {
  if (!accountId) return;
  for (const order of state.orders) {
    if (orderId && order.id !== orderId) continue;
    if (state.reviewPurchaseAccounts?.[order.id] !== accountId || order.userId !== accountId
      || order.paymentStatus !== 'settlement' || order.status === 'cancelled') continue;
    const item = order.items.find((candidate) => candidate.productId === productId);
    if (item) return { orderId: order.id, variantLabel: [item.colorName, item.size].filter(Boolean).join(' / ') };
  }
}

export function migrateReviews(state: DatabaseState): void {
  const taken = new Set(state.products.flatMap((product) => product.reviews.map((review) => review.authorName ?? '')));
  for (const product of state.products) {
    for (const review of product.reviews) {
      if (!validPublicRating(review) || state.reviewData?.[review.id]) continue;
      const alias = availableAlias(taken);
      taken.add(alias);
      review.authorName = alias;
      review.verified = false;
      review.variantLabel = '';
      review.topics = [];
      (state.reviewData ??= {})[review.id] = { photos: [], voters: [] };
    }
  }
}

export function photoUrl(id: string): string {
  return `/api/review-media/${id}`;
}

export function publicReviews(state: DatabaseState, product: Product, voter?: string): Review[] {
  return product.reviews.filter(validPublicRating).map((review) => {
    const stored = state.reviewData?.[review.id];
    const proof = stored?.purchaseOrderId ? purchaseProof(state, stored.authorAccountId, product.id, stored.purchaseOrderId) : undefined;
    // Hosted legacy rows remain read-only until the transactional adapter is enabled.
    const authorName = stored && review.authorName
      ? review.authorName
      : `Anonim · FZ-${createHash('sha256').update(review.id).digest('hex').slice(0, 10).toUpperCase()}`;
    return {
      id: review.id, productId: product.id,
      authorName,
      verified: Boolean(proof),
      rating: review.rating, body: review.body, variantLabel: proof?.variantLabel ?? '', createdAt: review.createdAt,
      topics: stored && Array.isArray(review.topics)
        ? review.topics.filter((topic) => REVIEW_TOPICS.includes(topic))
        : [],
      photos: (stored?.photos ?? []).filter((photo) => photo.status === 'approved')
        .map((photo) => ({ id: photo.id, url: photoUrl(photo.id) })),
      helpful: stored?.voters.length ?? 0,
      helped: Boolean(voter && stored?.voters.includes(voter)),
    };
  });
}

export function projectProduct(state: DatabaseState, product: Product): Product {
  return { ...product, reviews: publicReviews(state, product) };
}

export function accountVoter(accountId: string): string {
  return `account:${accountId}`;
}

export function mergeReviewVotes(state: DatabaseState, guest: string | undefined, accountId: string): void {
  if (!guest) return;
  const changes = Object.entries(state.reviewData ?? {}).filter(([, review]) => review.voters.includes(guest));
  if (!changes.length) return;
  state.reviewData = { ...state.reviewData };
  for (const [id, review] of changes) {
    const voters = [...new Set(review.voters.map((voter) => voter === guest ? accountVoter(accountId) : voter))];
    state.reviewData[id] = { ...review, voters };
  }
}

export function guestReviewVoter(req: Request, origin: URL | null, res?: Response): string | undefined {
  const installation = createHash('sha256').update(origin?.origin ?? 'standalone').digest('hex').slice(0, 12);
  const name = `fazch_review_device_${installation}`;
  const existing = parseCookie(req.headers.cookie || '')[name];
  if (existing && /^[0-9a-f-]{36}$/.test(existing)) return `guest:${existing}`;
  if (!res) return;
  const id = randomUUID();
  res.append('Set-Cookie', stringifySetCookie({
    name, value: id, path: '/', maxAge: 365 * 24 * 60 * 60,
    httpOnly: true, sameSite: 'lax', secure: origin?.protocol === 'https:',
  }));
  return `guest:${id}`;
}
