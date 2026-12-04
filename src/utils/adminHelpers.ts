import type { BlogPost, Order, OrderStatus, PaymentMethodId } from '../types/fazch.js';

export type CropAspectPresetId = '16:9' | '5:7' | '4:3' | '1:1';

export interface CropAspectPreset {
  id: CropAspectPresetId;
  label: string;
  ratio: number;
  outputWidth: number;
  outputHeight: number;
}

export const CROP_ASPECT_PRESETS: Record<CropAspectPresetId, CropAspectPreset> = {
  '16:9': {
    id: '16:9',
    label: '16:9 (Banner / Sampul)',
    ratio: 16 / 9,
    outputWidth: 1600,
    outputHeight: 900,
  },
  '5:7': {
    id: '5:7',
    label: '5:7 (Foto Produk / Gaya)',
    ratio: 5 / 7,
    outputWidth: 1000,
    outputHeight: 1400,
  },
  '4:3': {
    id: '4:3',
    label: '4:3 (Kategori / Kartu)',
    ratio: 4 / 3,
    outputWidth: 1200,
    outputHeight: 900,
  },
  '1:1': {
    id: '1:1',
    label: '1:1 (Persegi)',
    ratio: 1,
    outputWidth: 1080,
    outputHeight: 1080,
  },
};

/**
 * Generates a clean URL slug from an Indonesian title or product name.
 */
export function slugifyIndonesian(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

/**
 * Clamps pan offsets so the scaled image always covers the crop frame without empty edges.
 */
export function clampCropOffset(params: {
  naturalWidth: number;
  naturalHeight: number;
  frameWidth: number;
  frameHeight: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
}): { offsetX: number; offsetY: number; drawWidth: number; drawHeight: number; scale: number } {
  const nw = Math.max(1, params.naturalWidth);
  const nh = Math.max(1, params.naturalHeight);
  const fw = Math.max(1, params.frameWidth);
  const fh = Math.max(1, params.frameHeight);
  const zoom = Math.min(3, Math.max(1, params.zoom));

  const baseScale = Math.max(fw / nw, fh / nh);
  const scale = baseScale * zoom;
  const drawWidth = nw * scale;
  const drawHeight = nh * scale;

  const maxX = Math.max(0, (drawWidth - fw) / 2);
  const maxY = Math.max(0, (drawHeight - fh) / 2);

  return {
    offsetX: Math.min(maxX, Math.max(-maxX, params.offsetX)),
    offsetY: Math.min(maxY, Math.max(-maxY, params.offsetY)),
    drawWidth,
    drawHeight,
    scale,
  };
}

/**
 * Computes source rectangle (sx, sy, sw, sh) in natural image coordinates for HTML5 Canvas drawImage.
 */
export function computeCropSourceRect(params: {
  naturalWidth: number;
  naturalHeight: number;
  frameWidth: number;
  frameHeight: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
}): { sx: number; sy: number; sw: number; sh: number } {
  const clamped = clampCropOffset(params);
  const imgLeft = (params.frameWidth - clamped.drawWidth) / 2 + clamped.offsetX;
  const imgTop = (params.frameHeight - clamped.drawHeight) / 2 + clamped.offsetY;

  const sx = Math.max(0, -imgLeft / clamped.scale);
  const sy = Math.max(0, -imgTop / clamped.scale);
  const sw = Math.min(params.naturalWidth - sx, params.frameWidth / clamped.scale);
  const sh = Math.min(params.naturalHeight - sy, params.frameHeight / clamped.scale);

  return {
    sx: Math.round(sx),
    sy: Math.round(sy),
    sw: Math.max(1, Math.round(sw)),
    sh: Math.max(1, Math.round(sh)),
  };
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; cls: string }> = {
  pending_payment: { label: 'Menunggu Pembayaran', cls: 'bg-[#FFF7E6] text-[#B26A00] border-[#F3D8A8]' },
  paid: { label: 'Dibayar', cls: 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]' },
  processing: { label: 'Diproses', cls: 'bg-[#F5F5F5] text-[#1F1F1F] border-[#E1E1E1]' },
  shipped: { label: 'Dikirim', cls: 'bg-[#1F1F1F] text-[#FAFAFA] border-[#1F1F1F]' },
  delivered: { label: 'Sampai', cls: 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]' },
  completed: { label: 'Selesai', cls: 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]' },
  expired: { label: 'Kadaluarsa', cls: 'bg-[#FDECEC] text-[#C62828] border-[#F3BFC0]' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-[#FDECEC] text-[#C62828] border-[#F3BFC0]' },
  failed: { label: 'Gagal', cls: 'bg-[#FDECEC] text-[#C62828] border-[#F3BFC0]' },
};

export function formatOrderStatusLabel(status: OrderStatus | string): string {
  return ORDER_STATUS_META[status as OrderStatus]?.label ?? status;
}

const PAYMENT_STATUS_LABELS: Record<Order['paymentStatus'], string> = {
  pending: 'Menunggu Pembayaran',
  settlement: 'Lunas',
  expired: 'Kadaluarsa',
  failed: 'Gagal',
};

export function formatPaymentStatusLabel(status: Order['paymentStatus'] | string): string {
  return PAYMENT_STATUS_LABELS[status as Order['paymentStatus']] ?? status;
}

const PAYMENT_METHOD_LABELS: Record<PaymentMethodId, string> = {
  qris: 'QRIS',
  va_bca: 'Virtual Account BCA',
  va_mandiri: 'Virtual Account Mandiri',
  va_bri: 'Virtual Account BRI',
  va_bni: 'Virtual Account BNI',
  ewallet_gopay: 'GoPay',
  ewallet_shopeepay: 'ShopeePay',
  ewallet_dana: 'DANA',
};

export function formatPaymentMethodLabel(method: PaymentMethodId | string): string {
  return PAYMENT_METHOD_LABELS[method as PaymentMethodId] ?? method;
}

const POST_STATUS_LABELS: Record<BlogPost['status'], string> = {
  published: 'Terbit',
  scheduled: 'Terjadwal',
  draft: 'Draf',
};

export function formatPostStatusLabel(status: BlogPost['status']): string {
  return POST_STATUS_LABELS[status] ?? status;
}

const ANALYTICS_EVENT_LABELS: Record<string, string> = {
  view_item: 'Lihat Produk',
  add_to_cart: 'Tambah ke Keranjang',
  wishlist_add: 'Simpan ke Wishlist',
  view_cart: 'Buka Keranjang',
  begin_checkout: 'Mulai Checkout',
  add_shipping_info: 'Isi Alamat Pengiriman',
  payment_initiated: 'Lanjut ke Pembayaran',
  payment_success: 'Pembayaran Berhasil',
  payment_expired: 'Pembayaran Kadaluarsa',
  promo_banner_click: 'Klik Banner Promo',
  blog_view: 'Baca Artikel Blog',
};

export function formatAnalyticsEventLabel(event: string): string {
  return ANALYTICS_EVENT_LABELS[event] ?? event.replace(/_/g, ' ');
}
