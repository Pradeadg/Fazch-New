import { z } from 'zod';
import { isValidWhatsapp, normalizeWhatsapp } from './format';

export const whatsappSchema = z
  .string()
  .trim()
  .min(1, 'Nomor WhatsApp wajib diisi')
  .refine(isValidWhatsapp, 'Gunakan nomor WhatsApp Indonesia yang valid (10–13 digit, mis. 081234567890)')
  .transform(normalizeWhatsapp);

export function isValidMediaUrl(url: string): boolean {
  const u = url.trim();
  return u.startsWith('/src/assets/images/') || u.startsWith('/uploads/') || u.startsWith('https://');
}

export const mediaUrlSchema = z
  .string()
  .trim()
  .refine(isValidMediaUrl, 'URL gambar harus berasal dari upload studio (/uploads/), aset lokal, atau https://');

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
