export const ADMIN_TABS = [
  'overview', 'orders', 'products', 'bundles', 'categories', 'customers', 'review-photos',
  'banners', 'lookbooks', 'blog', 'settings',
] as const;

export function adminTab(value: string | null | undefined): typeof ADMIN_TABS[number] {
  return ADMIN_TABS.find((tab) => tab === value) ?? 'overview';
}

const STOREFRONT = new Map<string, string[]>([
  ['/', []], ['/checkout', []], ['/wishlist', []], ['/lacak', []],
  ['/tentang', []], ['/kontak', []], ['/privasi', []],
  ['/akun', ['tab']], ['/blog', ['kategori', 'hal']],
  ['/katalog', ['kategori', 'momen', 'warna', 'ukuran', 'harga', 'urut', 'q', 'hal']],
]);

export function storefrontDestination(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 1200 || !raw.startsWith('/') || /^\/[\/\\]/.test(raw)) return '/akun';
  const origin = 'https://fazch.invalid';
  const url = new URL(raw, origin);
  if (url.origin !== origin) return '/akun';
  const detail = /^\/(produk|blog)\/[a-z0-9-]+$/.test(url.pathname);
  const query = STOREFRONT.get(url.pathname);
  if (!query && !detail) return '/akun';
  const params = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (query?.includes(key) && value.length <= 120 && !params.has(key)) params.set(key, value);
  }
  if (url.pathname === '/akun' && !['profile', 'orders', 'wishlist', 'addresses', 'password'].includes(params.get('tab') ?? '')) {
    params.delete('tab');
  }
  const hash = (detail || url.pathname === '/tentang' || url.pathname === '/' || url.pathname === '/katalog')
    && /^#[\w-]{1,80}$/.test(url.hash) ? url.hash : '';
  return `${url.pathname}${params.size ? `?${params}` : ''}${hash}`;
}
