import type { Review, ReviewTopic } from '../types/fazch';

export const REVIEW_TOPICS = [
  'Kualitas barang', 'Pelayanan penjual', 'Kemasan barang', 'Sesuai deskripsi', 'Pengiriman',
] as const satisfies readonly ReviewTopic[];
export const REVIEW_PHOTO_LIMIT = 3;
export const REVIEW_PHOTO_BYTES = 5 * 1024 * 1024;
export const REVIEW_SORTS = {
  helpful: 'Paling membantu',
  newest: 'Terbaru',
  highest: 'Rating tertinggi',
  lowest: 'Rating rendah',
};
export type ReviewSort = keyof typeof REVIEW_SORTS;

export function validPublicRating(review: Review): boolean {
  return (review.status === undefined || review.status === 'published')
    && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5;
}

export function reviewSummary(reviews: Review[]) {
  const ratings = reviews.filter(validPublicRating);
  const count = ratings.length;
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const review of ratings) distribution[review.rating]++;
  if (!count) return { count, avg: 0, percentage: null, category: null, distribution };

  const avg = Math.round(ratings.reduce((total, review) => total + review.rating, 0) * 10 / count) / 10;
  const percentage = Math.round(ratings.filter((review) => review.rating >= 4).length * 100 / count);
  const category = percentage >= 90 ? 'Sangat puas'
    : percentage >= 70 ? 'Puas'
    : percentage >= 55 ? 'Cukup puas'
    : percentage >= 40 ? 'Tidak puas'
    : percentage >= 30 ? 'Mengecewakan'
    : 'Sangat mengecewakan';
  return { count, avg, percentage, category, distribution };
}

export function filterReviews(reviews: Review[], filters: {
  photos: boolean; stars: number[]; topics: ReviewTopic[]; sort: ReviewSort;
}) {
  return reviews.filter((review) =>
    (!filters.photos || Boolean(review.photos?.length))
      && (!filters.stars.length || filters.stars.includes(review.rating))
      && (!filters.topics.length || filters.topics.some((topic) => review.topics?.includes(topic)))
  ).sort((a, b) => {
    const priority = {
      helpful: (b.helpful ?? 0) - (a.helpful ?? 0),
      newest: 0,
      highest: b.rating - a.rating,
      lowest: a.rating - b.rating,
    }[filters.sort];
    return priority || Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id);
  });
}
