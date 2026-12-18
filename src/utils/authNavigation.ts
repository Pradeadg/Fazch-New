export const ADMIN_TABS = [
  'overview', 'orders', 'products', 'bundles', 'categories', 'customers',
  'banners', 'lookbooks', 'blog', 'settings',
] as const;

export function adminTab(value: string | null | undefined): typeof ADMIN_TABS[number] {
  return ADMIN_TABS.find((tab) => tab === value) ?? 'overview';
}
