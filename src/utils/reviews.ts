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
  lowest: 'Rating terendah',
};
export type ReviewSort = keyof typeof REVIEW_SORTS;

const TOPIC_RULES: Array<{ topic: ReviewTopic; patterns: RegExp[] }> = [
  {
    topic: 'Kualitas barang',
    patterns: [
      /\b(bahan|bahannya|kain|kainnya|katun|linen|toyobo|madinah|serat|adem|sejuk|dingin|nyaman|lembut|halus|tebal|tipis|panas|gerah|kasar|kaku|nerawang|menerawang|jahitan|jahitannya|jahit|benang|obras|luntur|susut|mengecil|kusut|awet|kualitas|kualitasnya|murahan|premium|kancing|kancingnya|kerah|resleting|saku|kantong)\b/,
      /\bjahitan(?:nya)?\s+(?:rapi|rapih|kuat|bagus|jelek|kurang|lepas|berantakan)\b/,
      /\b(?:enak|nyaman|panas|gerah|gatal)\s+(?:dipakai|dipakainya|dipake|dipakenya|dikenakan)\b/,
      /\b(?:tidak|tak|gak|ga|nggak|kurang)\s+(?:adem|nyaman|lembut|halus|tebal|awet)\b/,
      /\b(?:baju|bajunya|kemeja|koko|kurta|celana|peci)\w*\s+(?:sobek|robek|cacat|bolong)\b/,
    ],
  },
  {
    topic: 'Pelayanan penjual',
    patterns: [
      /\b(penjual|penjualnya|seller|sellernya|admin|adminnya|cs|pelayanan|pelayanannya|layanan|layanannya|respon|respons|responnya|responsif|fast\s*respon|slow\s*respon|balas|membalas|balasannya|chat|dichat|komunikatif|ramah|sopan|judes|ketus|cuek|cepat\s+tanggap|tanggap|membantu|dibantu|amanah|penukaran|tukar\s+ukuran|retur)\b/,
      /\b(?:tidak|tak|gak|ga|nggak|kurang)\s+(?:ramah|sopan|responsif|membantu|tanggap)\b/,
    ],
  },
  {
    topic: 'Kemasan barang',
    patterns: [
      /\b(kemasan|kemasannya|kemas|dikemas|pengemasan|packaging|packing|packingnya|dipacking|kardus|kardusnya|dus|dusnya|box|kotak|plastik|polymailer|bubble\s*wrap|bubblewrap|bungkus|bungkusnya|dibungkus|pembungkus|terbungkus|segel|disegel|penyok|penyek|hangtag)\b/,
      /\b(?:paket|bungkus|kemasan|plastik|kardus|dus|box)\w*\s+(?:rapi|rapih|aman|tebal|bagus|penyok|sobek|robek|rusak|basah|terbuka|berantakan)\b/,
    ],
  },
  {
    topic: 'Sesuai deskripsi',
    patterns: [
      /\b(sesuai\s+(?:deskripsi|gambar|foto|iklan|katalog|pesanan|order|orderan|ekspektasi|harapan|ukuran|warna|model)|real\s*pict?|persis\s+(?:foto|gambar)|mirip\s+(?:foto|gambar)|sama\s+(?:seperti|dengan)\s+(?:foto|gambar|deskripsi)|deskripsi|ekspektasi|panduan\s+ukuran|size\s*chart)\b/,
      /\b(?:(?:tidak|tak|gak|ga|nggak|kurang)\s+sesuai|beda\s+(?:sama|dengan)\s+(?:foto|gambar|deskripsi|warna|ukuran)|warna\s+beda|ukuran\s+beda|salah\s+(?:kirim|ukuran|size|warna|barang)|keliru|kebesaran|kekecilan|kesempitan|kependekan|kepanjangan)\b/,
      /\b(?:ukuran|ukurannya|size|sizenya|warna|warnanya|model|modelnya)\s+(?:pas|sesuai|cocok|tepat|beda|salah|melenceng)\b/,
      /\bpas\s+(?:di\s+badan|dibadan|ukurannya|sizenya)\b/,
    ],
  },
  {
    topic: 'Pengiriman',
    patterns: [
      /\b(pengiriman|pengirimannya|kirim|dikirim|dikirimnya|pengantaran|diantar|kurir|kurirnya|ekspedisi|ekspedisinya|jne|jnt|sicepat|anteraja|pos\s+indonesia|ninja|gosend|grab|ongkir|ongkos\s+kirim|resi|fast\s+delivery|on\s*time|tepat\s+waktu)\b/,
      /\b(?:paket|barang|pesanan|orderan)\w*\s+(?:cepat\s+sampai|sampai\s+cepat|cepat\s+datang|cepat\s+nyampe|lama\s+sampai|lambat|telat|terlambat|molor|tertahan|nyasar|hilang|aman\s+sampai)\b/,
      /\b(?:sampai|sampainya|nyampe|nyampenya|datang|datangnya)\s+(?:cepat|cepet|kilat|lama|lambat|telat|terlambat|tepat\s+waktu)\b/,
      /\b(?:cepat|cepet)\s+(?:sampai|nyampe|dikirim|pengirimannya|datang)\b/,
      /\b(?:pengiriman|ekspedisi|kurir)\w*\s+(?:cepat|cepet|kilat|lama|lambat|telat|terlambat|molor|ramah|buruk)\b/,
    ],
  },
];

/**
 * Deterministic local Indonesian phrase/context topic classifier (R28.1).
 * Maps positive or negative review text to zero or more canonical topics without external AI.
 */
export function classifyReviewTopics(body: string): ReviewTopic[] {
  const lower = body.toLowerCase();
  const normalized = lower
    .replace(/j\s*&\s*t/g, ' jnt ')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];
  return TOPIC_RULES.filter(({ patterns }) => patterns.some((pattern) => pattern.test(normalized))).map(
    ({ topic }) => topic
  );
}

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
