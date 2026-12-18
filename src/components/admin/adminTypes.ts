import type {
  AdminCustomerSummary,
  AdminUserSummary,
  AnalyticsPeriod,
  Banner,
  BlogPost,
  Bundle,
  Category,
  FaqItem,
  FunnelMetrics,
  LookbookItem,
  OccasionTag,
  Order,
  Product,
  SiteSettings,
} from '../../types/fazch';

export type AdminView =
  | 'overview'
  | 'orders'
  | 'products'
  | 'bundles'
  | 'categories'
  | 'customers'
  | 'review-photos'
  | 'banners'
  | 'lookbooks'
  | 'blog'
  | 'settings';

export type SettingsSubTab = 'store' | 'editorial' | 'faq' | 'users';

export interface AdminNavigationOptions {
  moveFocus?: boolean;
  onNavigate?: () => void;
}

export interface AdminSubNavItem {
  id: string;
  label: string;
  badge?: number;
  active: boolean;
  buttonId?: string;
  onSelect: (options?: AdminNavigationOptions) => void;
}

export interface AdminSubNavConfig {
  title: string;
  subtitle?: string;
  asideAriaLabel: string;
  tablistAriaLabel: string;
  items: AdminSubNavItem[];
}

export interface AdminOverviewData {
  categories: Category[];
  products: Product[];
  orders: Order[];
  banners: Banner[];
  bundles: Bundle[];
  lookbooks: LookbookItem[];
  posts: BlogPost[];
  faqs: FaqItem[];
  settings: SiteSettings;
  funnel: FunnelMetrics;
  customers: AdminCustomerSummary[];
  users: AdminUserSummary[];
}

export const OCCASION_OPTIONS: Array<{ id: OccasionTag; label: string }> = [
  { id: 'harian', label: 'Harian' },
  { id: 'shalat', label: 'Shalat & Kajian' },
  { id: 'formal', label: 'Formal / Hari Raya' },
  { id: 'couple', label: 'Ayah & Anak' },
];

export const IMAGE_PRESETS = [
  { label: 'Koko Kurta Hitam Arang', url: '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg' },
  { label: 'Koko Linen Putih Tulang', url: '/assets/images/prod_koko_linen_ivory_1795944073519.jpg' },
  { label: 'Setelan Koko Anak Taupe', url: '/assets/images/prod_koko_anak_taupe_1795944073224.jpg' },
  { label: 'Lookbook Muslim Pria', url: '/assets/images/cat_muslim_pria_1795944069844.jpg' },
  { label: 'Lookbook Muslim Anak', url: '/assets/images/cat_muslim_anak_1795944071571.jpg' },
  { label: 'Editorial Ayah & Anak', url: '/assets/images/hero_fazch_editorial_1795944070562.jpg' },
];

export const MATERIAL_PRESETS = [
  '100% Katun Linen Jepang 165 GSM — ringan, menyerap keringat, bertekstur halus.',
  'Katun Toyobo Fodu Premium — permukaan lembut, tidak menerawang, rapi sepanjang hari.',
  'Katun Madinah Combed — sejuk di kulit, ramah anak, dan tahan cuci berulang.',
  'Katun Slub Twill — tekstur natural berkarakter dengan sirkulasi udara tinggi.',
];

export const CARE_PRESETS = [
  'Cuci terpisah dengan air dingin dan deterjen lembut. Jemur di tempat teduh, setrika suhu sedang dari sisi dalam.',
  'Cuci mesin mode lembut atau cuci tangan. Hindari pemutih klorin.',
  'Cukup diangin-anginkan setelah dicuci dan setrika uap ringan agar serat tetap awet.',
];

export const COLOR_SWATCH_PRESETS = [
  { name: 'Hitam Arang', hex: '#1F1F1F' },
  { name: 'Putih Tulang', hex: '#EFECE6' },
  { name: 'Cokelat Tanah', hex: '#96734F' },
  { name: 'Hijau Sage', hex: '#58BD7F' },
  { name: 'Ungu Plum', hex: '#7054F1' },
  { name: 'Merah Marun', hex: '#F46A6C' },
];

export function formatPeriodLabel(period: AnalyticsPeriod): string {
  if (period === '7d') return '7 Hari Terakhir';
  if (period === '90d') return '90 Hari Terakhir';
  return '30 Hari Terakhir';
}

export function getAspectFrameClass(aspect: '16:9' | '5:7' | '4:3' | '1:1'): string {
  if (aspect === '16:9') return 'aspect-video';
  if (aspect === '5:7') return 'aspect-[5/7]';
  if (aspect === '1:1') return 'aspect-square';
  return 'aspect-[4/3]';
}

// Legacy Dashboard access stays in memory for the lifetime of the page.
let legacyAdminToken: string | undefined;

export function setLegacyAdminToken(token?: string): void {
  legacyAdminToken = token;
}

export function adminFetch(url: string, options: RequestInit = {}): Promise<Response> {
  if (!legacyAdminToken) return fetch(url, options);
  const headers = new Headers(options.headers);
  headers.set('Authorization', 'Bearer '+legacyAdminToken);
  return fetch(url, { ...options, headers });
}

export async function uploadAdminMedia(
  file: File,
  kind: 'image' | 'video' = 'image'
): Promise<{ url: string; mediaType?: 'image' | 'video' }> {
  const allowedImages = ['image/jpeg', 'image/png', 'image/webp'];
  const allowedVideos = ['video/mp4', 'video/webm'];
  const allowed = kind === 'video' ? allowedVideos : allowedImages;
  const maxBytes = kind === 'video' ? 15 * 1024 * 1024 : 5 * 1024 * 1024;

  if (!allowed.includes(file.type)) {
    throw new Error(
      kind === 'video'
        ? 'Format video harus MP4 atau WebM.'
        : 'Format gambar harus JPEG, PNG, atau WebP.'
    );
  }
  if (file.size > maxBytes) {
    throw new Error(
      kind === 'video' ? 'Ukuran video maksimal 15 MB.' : 'Ukuran gambar maksimal 5 MB.'
    );
  }

  const dataBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () =>
      reject(new Error(kind === 'video' ? 'Gagal membaca file video.' : 'Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const res = await adminFetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type,
      dataBase64,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data.message || (kind === 'video' ? 'Gagal mengunggah video.' : 'Gagal mengunggah gambar.')
    );
  }
  return { url: data.url as string, mediaType: data.mediaType as 'image' | 'video' | undefined };
}
