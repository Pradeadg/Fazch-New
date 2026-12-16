import { z } from 'zod';
import { REVIEW_PHOTO_BYTES, REVIEW_PHOTO_LIMIT, REVIEW_TOPICS } from './reviews.js';
import { isValidWhatsapp, normalizeWhatsapp } from './format.js';

export const whatsappSchema = z
  .string()
  .trim()
  .min(1, 'Nomor WhatsApp wajib diisi')
  .refine(isValidWhatsapp, 'Gunakan nomor WhatsApp Indonesia yang valid (10–13 digit, mis. 081234567890)')
  .transform(normalizeWhatsapp);

export function isValidMediaUrl(url: string): boolean {
  const u = url.trim();
  return (
    u.startsWith('/assets/images/') ||
    u.startsWith('/src/assets/images/') ||
    u.startsWith('/uploads/') ||
    u.startsWith('https://')
  );
}

export const mediaUrlSchema = z
  .string()
  .trim()
  .refine(isValidMediaUrl, 'URL gambar harus berasal dari upload studio (/uploads/), aset lokal (/assets/images/), atau https://');

export function isValidVideoUrl(url: string): boolean {
  const u = url.trim();
  if (!u || /\s/.test(u)) return false;
  if (u.startsWith('/uploads/') || u.startsWith('/assets/') || u.startsWith('/src/assets/')) {
    return /\.(mp4|webm)(\?.*)?$/i.test(u);
  }
  if (u.startsWith('https://')) {
    try {
      const parsed = new URL(u);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return false;
}

export const optionalVideoUrlSchema = z
  .union([
    z.literal(''),
    z.null(),
    z
      .string()
      .trim()
      .refine(
        isValidVideoUrl,
        'URL video harus berformat .mp4 / .webm dari /uploads/ atau URL https:// yang valid'
      ),
  ])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

export type AllowedUploadMimeType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'video/mp4'
  | 'video/webm';

export const IMAGE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const VIDEO_UPLOAD_MAX_BYTES = 15 * 1024 * 1024;

export function detectMediaExtension(
  buf: Uint8Array,
  mimeType: AllowedUploadMimeType
): { ext: string; mediaType: 'image' | 'video'; maxBytes: number } | null {
  if (mimeType === 'image/jpeg' && buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mediaType: 'image', maxBytes: IMAGE_UPLOAD_MAX_BYTES };
  }
  if (
    mimeType === 'image/png' &&
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: 'png', mediaType: 'image', maxBytes: IMAGE_UPLOAD_MAX_BYTES };
  }
  if (
    mimeType === 'image/webp' &&
    buf.length >= 12 &&
    String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) === 'RIFF' &&
    String.fromCharCode(buf[8], buf[9], buf[10], buf[11]) === 'WEBP'
  ) {
    return { ext: 'webp', mediaType: 'image', maxBytes: IMAGE_UPLOAD_MAX_BYTES };
  }
  if (
    mimeType === 'video/mp4' &&
    buf.length >= 12 &&
    String.fromCharCode(buf[4], buf[5], buf[6], buf[7]) === 'ftyp'
  ) {
    return { ext: 'mp4', mediaType: 'video', maxBytes: VIDEO_UPLOAD_MAX_BYTES };
  }
  if (
    mimeType === 'video/webm' &&
    buf.length >= 8 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return { ext: 'webm', mediaType: 'video', maxBytes: VIDEO_UPLOAD_MAX_BYTES };
  }
  return null;
}

export const checkoutFormSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(80, 'Nama terlalu panjang'),
  phone: whatsappSchema,
  areaCode: z.string().trim().min(1, 'Pilih kelurahan/kecamatan/kota tujuan'),
  areaLabel: z.string().trim().min(1, 'Pilih kelurahan/kecamatan/kota tujuan'),
  city: z.string().trim().min(1),
  district: z.string().trim().min(1),
  postalCode: z.string().trim().min(4),
  streetAddress: z
    .string()
    .trim()
    .min(10, 'Masukkan alamat lengkap (jalan, nomor rumah, RT/RW, patokan)')
    .max(300, 'Alamat terlalu panjang'),
  shippingRateId: z.string().trim().min(1, 'Pilih metode pengiriman'),
  paymentMethod: z.enum([
    'qris',
    'va_bca',
    'va_mandiri',
    'va_bri',
    'va_bni',
    'ewallet_gopay',
    'ewallet_shopeepay',
    'ewallet_dana',
  ]),
  remember: z.boolean().default(true),
});

export const trackOrderSchema = z.object({
  orderNo: z.string().trim().min(4, 'Masukkan nomor pesanan yang valid').max(40),
  phone: whatsappSchema,
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  phone: whatsappSchema,
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(72),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Kata sandi lama wajib diisi'),
    newPassword: z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(72),
    confirmPassword: z.string().min(1, 'Konfirmasi kata sandi wajib diisi'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi kata sandi tidak cocok',
    path: ['confirmPassword'],
  });

export const newsletterSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid').toLowerCase(),
});

const photoSchema = z.object({
  data: z.string().max(4 * Math.ceil(REVIEW_PHOTO_BYTES / 3)).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});
export const reviewCreateSchema = z.object({
  preview: z.uuid(),
  rating: z.number().int().min(1).max(5),
  topics: z.array(z.enum(REVIEW_TOPICS)).max(REVIEW_TOPICS.length).default([])
    .refine((topics) => new Set(topics).size === topics.length),
  body: z.string().max(2000).default('').transform((value) => value.replace(/[\0<>]/g, '').trim())
    .refine((value) => !value.length || (value.length >= 5 && value.length <= 1000)),
  photos: z.array(photoSchema).max(REVIEW_PHOTO_LIMIT).default([]),
}).strict();
