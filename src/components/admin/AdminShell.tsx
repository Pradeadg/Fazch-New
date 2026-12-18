import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Layers,
  LogOut,
  Menu,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { formatRupiah } from '../../utils/format';
import { formatOrderStatusLabel } from '../../utils/adminHelpers';
import { useFocusTrap } from '../ui/Primitives';
import type { AdminNavigationOptions, AdminOverviewData, AdminSubNavConfig, AdminView } from './adminTypes';

interface AdminShellProps {
  activeView: AdminView;
  onSelectView: (view: AdminView, options?: AdminNavigationOptions) => void;
  navigationPending: boolean;
  subNavsByView?: Partial<Record<AdminView, AdminSubNavConfig>>;
  onQuickCreateProduct: () => void;
  onInspectOrder: (orderId: string) => void;
  onLogout: () => void;
  onViewStore: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onManageFactors?: () => void;
  reviewModeration: boolean;
  overview: AdminOverviewData | null;
  children: React.ReactNode;
}

interface NavItem {
  id: AdminView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface NavGroup {
  key: string;
  label: string;
  items: NavItem[];
}

export function AdminShell({
  activeView,
  onSelectView,
  navigationPending,
  subNavsByView,
  onQuickCreateProduct,
  onInspectOrder,
  onLogout,
  onViewStore,
  onManageFactors,
  reviewModeration,
  overview,
  children,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    sales: true,
    catalog: true,
    content: true,
    settings: true,
  });
  const [expandedMobileSubnav, setExpandedMobileSubnav] = useState<Record<string, boolean>>({
    banners: true,
    settings: true,
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const paletteContainerRef = useRef<HTMLDivElement>(null);
  const paletteInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  const closeDrawerAfterNavigation = () => {
    setMobileOpen(false);
    mobileMenuButtonRef.current?.focus({ preventScroll: true });
  };

  const drawerNavigationOptions = (button: HTMLButtonElement): AdminNavigationOptions => {
    button.closest('nav')?.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true });
    return { onNavigate: closeDrawerAfterNavigation };
  };

  useFocusTrap(paletteOpen, paletteContainerRef, () => setPaletteOpen(false));

  const pendingOrdersCount = useMemo(() => {
    if (!overview) return 0;
    return overview.orders.filter(
      (o) => o.status === 'pending_payment' || o.status === 'paid' || o.status === 'processing'
    ).length;
  }, [overview]);

  const urgentOrders = useMemo(() => {
    if (!overview) return [];
    return overview.orders
      .filter((o) => o.status === 'paid' || o.status === 'pending_payment' || o.status === 'processing')
      .slice(0, 4);
  }, [overview]);

  const lowStockCount = overview?.funnel.lowStockVariantsCount ?? 0;

  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        key: 'overview',
        label: 'Ringkasan',
        items: [{ id: 'overview', label: 'Ringkasan Toko', icon: BarChart3 }],
      },
      {
        key: 'sales',
        label: 'Penjualan',
        items: [
          {
            id: 'orders',
            label: 'Pesanan',
            icon: ShoppingCart,
            badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
          },
          { id: 'customers', label: 'Pelanggan', icon: Users },
          ...(reviewModeration ? [{ id: 'review-photos' as const, label: 'Foto Ulasan', icon: Camera }] : []),
        ],
      },
      {
        key: 'catalog',
        label: 'Katalog',
        items: [
          { id: 'products', label: 'Produk', icon: Package },
          { id: 'bundles', label: 'Paket Hemat', icon: Layers },
          { id: 'categories', label: 'Kategori', icon: FolderTree },
        ],
      },
      {
        key: 'content',
        label: 'Konten',
        items: [
          { id: 'banners', label: 'Hero & Banner', icon: ImageIcon },
          { id: 'lookbooks', label: 'Inspirasi Gaya', icon: Camera },
          { id: 'blog', label: 'Artikel Blog', icon: FileText },
        ],
      },
      {
        key: 'settings',
        label: 'Pengaturan',
        items: [{ id: 'settings', label: 'Pengaturan Toko', icon: Settings }],
      },
    ],
    [pendingOrdersCount, reviewModeration]
  );

  // Global Cmd+K / Ctrl+K shortcut for Quick Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        if (!navigationPending) setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigationPending]);

  useEffect(() => {
    if (paletteOpen) {
      setPaletteQuery('');
      window.setTimeout(() => paletteInputRef.current?.focus(), 30);
    }
  }, [paletteOpen]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const paletteResults = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    const entries: Array<{
      id: string;
      group: string;
      title: string;
      subtitle: string;
      onRun: () => void;
    }> = [];

    const pages: Array<{ id: AdminView; title: string; subtitle: string }> = [
      { id: 'overview', title: 'Ringkasan Toko', subtitle: 'Pendapatan, pesanan masuk, alur belanja, dan wilayah' },
      { id: 'orders', title: 'Pesanan', subtitle: 'Periksa pesanan, input resi, cetak faktur, dan kirim pesan WhatsApp' },
      { id: 'customers', title: 'Pelanggan', subtitle: 'Daftar pembeli tamu dan pelanggan terdaftar' },
      { id: 'review-photos', title: 'Foto Ulasan', subtitle: 'Moderasi foto pembeli' },
      { id: 'products', title: 'Produk', subtitle: 'Tambah atau ubah produk, foto, warna, ukuran, dan stok' },
      { id: 'bundles', title: 'Paket Hemat', subtitle: 'Kelola paket pasangan Ayah & Anak serta diskon paket' },
      { id: 'categories', title: 'Kategori', subtitle: 'Atur kategori busana pria, anak, dan keluarga' },
      { id: 'banners', title: 'Hero & Banner', subtitle: 'Ubah foto, video, dan teks halaman depan toko' },
      { id: 'lookbooks', title: 'Inspirasi Gaya', subtitle: 'Kelola galeri gaya berpakaian dan produk terkait' },
      { id: 'blog', title: 'Artikel Blog', subtitle: 'Tulis artikel panduan bahan, jadwal terbit, dan info pencarian' },
      { id: 'settings', title: 'Pengaturan Toko', subtitle: 'Ongkir gratis, tukar ukuran, pengumuman, FAQ, dan akses pemilik' },
    ];

    for (const p of pages) {
      if (!q || p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)) {
        entries.push({
          id: `nav-${p.id}`,
          group: 'Menu',
          title: p.title,
          subtitle: p.subtitle,
          onRun: () => {
            onSelectView(p.id);
            setPaletteOpen(false);
          },
        });
      }
    }

    if (!q || 'tambah produk baru'.includes(q)) {
      entries.push({
        id: 'act-new-product',
        group: 'Aksi Cepat',
        title: '+ Tambah Produk Baru',
        subtitle: 'Unggah foto produk, atur harga, dan tambahkan varian ukuran',
        onRun: () => {
          setPaletteOpen(false);
          onQuickCreateProduct();
        },
      });
    }

    if (overview) {
      for (const ord of overview.orders.slice(0, 20)) {
        if (
          !q ||
          ord.orderNo.toLowerCase().includes(q) ||
          ord.customerName.toLowerCase().includes(q) ||
          ord.customerPhone.includes(q)
        ) {
          entries.push({
            id: `ord-${ord.id}`,
            group: 'Pesanan',
            title: `${ord.orderNo} — ${ord.customerName}`,
            subtitle: `${formatRupiah(ord.total)} · ${formatOrderStatusLabel(ord.status)}`,
            onRun: () => {
              setPaletteOpen(false);
              onInspectOrder(ord.id);
            },
          });
        }
      }

      for (const prod of overview.products.slice(0, 20)) {
        if (
          !q ||
          prod.name.toLowerCase().includes(q) ||
          prod.collectionLabel.toLowerCase().includes(q) ||
          prod.variants.some((v) => v.sku.toLowerCase().includes(q))
        ) {
          entries.push({
            id: `prod-${prod.id}`,
            group: 'Produk',
            title: prod.name,
            subtitle: `${formatRupiah(prod.basePrice)} · ${prod.variants.length} varian`,
            onRun: () => {
              setPaletteOpen(false);
              onSelectView('products');
            },
          });
        }
      }

      for (const bnd of overview.bundles ?? []) {
        if (!q || bnd.title.toLowerCase().includes(q) || bnd.subtitle.toLowerCase().includes(q)) {
          entries.push({
            id: `bnd-${bnd.id}`,
            group: 'Paket Hemat',
            title: bnd.title,
            subtitle: bnd.subtitle,
            onRun: () => {
              setPaletteOpen(false);
              onSelectView('bundles');
            },
          });
        }
      }

      for (const look of overview.lookbooks ?? []) {
        if (!q || look.title.toLowerCase().includes(q) || look.caption.toLowerCase().includes(q)) {
          entries.push({
            id: `look-${look.id}`,
            group: 'Inspirasi Gaya',
            title: look.title,
            subtitle: `${look.productIds.length} produk ditautkan`,
            onRun: () => {
              setPaletteOpen(false);
              onSelectView('lookbooks');
            },
          });
        }
      }
    }

    if (subNavsByView) {
      for (const [viewKey, cfg] of Object.entries(subNavsByView)) {
        if (!cfg) continue;
        for (const sub of cfg.items) {
          if (!q || sub.label.toLowerCase().includes(q) || cfg.title.toLowerCase().includes(q)) {
            entries.push({
              id: `sub-${viewKey}-${sub.id}`,
              group: cfg.title,
              title: sub.label,
              subtitle: `Subbagian ${cfg.title}`,
              onRun: () => {
                setPaletteOpen(false);
                sub.onSelect();
              },
            });
          }
        }
      }
    }

    return entries.slice(0, 12);
  }, [paletteQuery, overview, subNavsByView, onSelectView, onQuickCreateProduct, onInspectOrder]);

  const activeSubNav = subNavsByView?.[activeView] ?? null;

  useEffect(() => {
    if (subNavsByView?.[activeView]) {
      setExpandedMobileSubnav((prev) => ({ ...prev, [activeView]: true }));
    }
  }, [activeView, subNavsByView]);

  const renderSidebarNav = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col bg-white text-[#1F1F1F]">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-[#E1E1E1] px-4">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1F1F1F] text-[#FAFAFA] font-display text-sm font-bold tracking-wider">
            FZ
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="flex flex-col leading-tight">
              <span className="font-display text-sm font-bold tracking-[0.14em] text-[#1F1F1F]">
                FAZCH
              </span>
              <span className="text-xs font-medium text-[#707070]">Pengelola Toko</span>
            </div>
          )}
        </div>
        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
            className="h-11 w-11 rounded-lg inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Nav Groups */}
      <nav aria-label="Menu Pengelola Toko" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {navGroups.map((group) => {
          const isOpen = openGroups[group.key] !== false;
          return (
            <div key={group.key}>
              {(!collapsed || isMobileDrawer) && (
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [group.key]: !isOpen }))
                  }
                  className="flex min-h-11 w-full items-center justify-between rounded-md px-2.5 py-2 text-xs font-semibold text-[#707070] hover:text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-150 ${
                      isOpen ? 'rotate-0' : '-rotate-90'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}

              {(isOpen || (collapsed && !isMobileDrawer)) && (
                <div className="mt-0.5 space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeView === item.id;
                    const itemSubNav = isMobileDrawer ? subNavsByView?.[item.id] : undefined;
                    const subOpen = Boolean(itemSubNav && (expandedMobileSubnav[item.id] ?? active));
                    return (
                      <div key={item.id} className="space-y-0.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => onSelectView(item.id, isMobileDrawer ? drawerNavigationOptions(e.currentTarget) : undefined)}
                            title={collapsed && !isMobileDrawer ? item.label : undefined}
                            aria-current={active && !itemSubNav ? 'page' : undefined}
                            className={`group relative flex-1 min-h-11 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer ${
                              active
                                ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                                : 'text-[#4B4B4B] hover:bg-[#F5F5F5] hover:text-[#1F1F1F]'
                            } ${collapsed && !isMobileDrawer ? 'justify-center px-2' : ''}`}
                          >
                            <Icon
                              className={`h-[18px] w-[18px] shrink-0 ${
                                active ? 'text-[#FAFAFA]' : 'text-[#707070] group-hover:text-[#1F1F1F]'
                              }`}
                              aria-hidden="true"
                            />
                            {(!collapsed || isMobileDrawer) && (
                              <>
                                <span className="flex-1 text-left truncate">{item.label}</span>
                                {item.badge !== undefined && (
                                  <span
                                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums ${
                                      active
                                        ? 'bg-white text-[#1F1F1F]'
                                        : 'bg-[#1F1F1F] text-[#FAFAFA]'
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </>
                            )}
                          </button>

                          {itemSubNav && (
                            <button
                              type="button"
                              aria-expanded={subOpen}
                              aria-label={`${subOpen ? 'Tutup' : 'Buka'} subbagian ${item.label}`}
                              onClick={() =>
                                setExpandedMobileSubnav((prev) => ({
                                  ...prev,
                                  [item.id]: !subOpen,
                                }))
                              }
                              className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-lg text-[#4B4B4B] hover:bg-[#F5F5F5] hover:text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
                            >
                              <ChevronDown
                                className={`h-4 w-4 transition-transform duration-150 ${
                                  subOpen ? 'rotate-0' : '-rotate-90'
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>

                        {itemSubNav && subOpen && (
                          <div
                            role="group"
                            aria-label={itemSubNav.tablistAriaLabel}
                            className="ml-4 space-y-0.5 border-l border-[#E1E1E1] pl-2.5 py-0.5"
                          >
                            {itemSubNav.items.map((sub) => (
                              <button
                                key={sub.id}
                                type="button"
                                aria-current={active && sub.active ? 'page' : undefined}
                                onClick={(e) => sub.onSelect(drawerNavigationOptions(e.currentTarget))}
                                className={`w-full min-h-11 flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer ${
                                  active && sub.active
                                    ? 'bg-[#EEEEEE] text-[#1F1F1F]'
                                    : 'text-[#4B4B4B] hover:bg-[#F5F5F5] hover:text-[#1F1F1F]'
                                }`}
                              >
                                <span className="truncate">{sub.label}</span>
                                {sub.badge !== undefined && (
                                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white border border-[#E1E1E1] px-1.5 text-[11px] font-semibold tabular-nums text-[#403F3F]">
                                    {sub.badge}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

      </nav>

      {/* Sidebar Footer */}
      <div className="border-t border-[#E1E1E1] p-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1F1F1F] text-xs font-bold text-[#FAFAFA]">
            AD
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#1F1F1F] truncate">Admin FAZCH</p>
              <p className="text-xs text-[#707070] truncate">Pengelola Toko</p>
            </div>
          )}
          {(!collapsed || isMobileDrawer) && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Keluar dari Pengelola Toko"
              title="Keluar"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#707070] hover:bg-[#F5F5F5] hover:text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F5F5] text-[#1F1F1F]">
      {/* Desktop Collapsible Primary Sidebar */}
      <aside
        aria-label="Navigasi utama pengelola toko"
        className={`no-print hidden lg:flex sticky left-0 top-0 z-40 h-screen shrink-0 flex-col border-r border-[#E1E1E1] bg-white transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        {renderSidebarNav(false)}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          className="group absolute -right-[22px] top-[10px] z-20 flex h-11 w-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E1E1E1] bg-white text-[#403F3F] shadow-sm group-hover:bg-[#F5F5F5]">
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </span>
        </button>
      </aside>

      {/* Desktop Contextual Sub-Navbar (flush right of primary navbar, full shell height) */}
      {activeSubNav && (
        <aside
          aria-label={activeSubNav.asideAriaLabel}
          className="no-print hidden lg:flex sticky top-0 z-30 h-screen w-[220px] xl:w-[244px] shrink-0 flex-col border-r border-[#E1E1E1] bg-[#FAFAFA]"
        >
          <div className="flex h-16 flex-col justify-center border-b border-[#E1E1E1] pl-6 pr-4">
            {activeSubNav.subtitle && (
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#707070]">
                {activeSubNav.subtitle}
              </span>
            )}
            <p className="font-display text-sm font-semibold text-[#1F1F1F] truncate">
              {activeSubNav.title}
            </p>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain p-3">
            <div
              role="tablist"
              aria-orientation="vertical"
              aria-label={activeSubNav.tablistAriaLabel}
              className="space-y-1"
            >
              {activeSubNav.items.map((sub, index) => (
                <button
                  key={sub.id}
                  id={sub.buttonId}
                  type="button"
                  role="tab"
                  aria-selected={sub.active}
                  tabIndex={sub.active ? 0 : -1}
                  onClick={(e) => {
                    e.currentTarget.closest('[role="tablist"]')
                      ?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
                    sub.onSelect({ moveFocus: true });
                  }}
                  onKeyDown={(e) => {
                    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
                    e.preventDefault();
                    const count = activeSubNav.items.length;
                    const nextIndex =
                      e.key === 'Home'
                        ? 0
                        : e.key === 'End'
                          ? count - 1
                          : e.key === 'ArrowDown'
                            ? (index + 1) % count
                            : (index - 1 + count) % count;
                    activeSubNav.items[nextIndex]?.onSelect({ moveFocus: true });
                  }}
                  className={`w-full min-h-11 flex items-center justify-between gap-2 rounded-xl px-3.5 text-left text-xs font-semibold transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#1F1F1F] focus-visible:outline-none ${
                    sub.active
                      ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                      : 'text-[#4B4B4B] hover:bg-white hover:text-[#1F1F1F]'
                  }`}
                >
                  <span className="truncate">{sub.label}</span>
                  {sub.badge !== undefined && (
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums shrink-0 ${
                        sub.active
                          ? 'bg-white/20 text-white'
                          : 'bg-[#EEEEEE] text-[#403F3F]'
                      }`}
                    >
                      {sub.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden bg-black/40"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="h-full w-[260px] border-r border-[#E1E1E1] bg-white shadow-xl">
            {renderSidebarNav(true)}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Topbar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-[#E1E1E1] bg-white/95 backdrop-blur px-3 sm:px-4 xl:px-6">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              type="button"
              ref={mobileMenuButtonRef}
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#403F3F] hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Buka pencarian cepat"
              className="relative flex h-11 w-11 sm:w-44 lg:w-36 xl:w-64 items-center rounded-lg border border-[#E1E1E1] bg-[#F5F5F5] sm:pl-9 sm:pr-3 text-left text-xs sm:text-sm text-[#707070] hover:border-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] transition-colors cursor-pointer"
            >
              <Search
                className="absolute left-1/2 -translate-x-1/2 sm:left-3 sm:translate-x-0 top-1/2 -translate-y-1/2 h-4 w-4 text-[#707070]"
                aria-hidden="true"
              />
              <span className="hidden truncate sm:inline">Cari pesanan, produk, menu…</span>
              <kbd className="hidden xl:inline-block ml-auto rounded border border-[#E1E1E1] bg-white px-1.5 py-0.5 text-xs font-semibold text-[#403F3F]">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <a href="/" onClick={onViewStore} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#4B4B4B] transition-colors hover:bg-[#F5F5F5] hover:text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
              <ExternalLink className="size-3.5" aria-hidden="true" />
              Lihat toko
            </a>
            <button
              type="button"
              onClick={onQuickCreateProduct}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1F1F1F] focus-visible:ring-offset-2 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Produk</span>
            </button>

            {/* Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi Toko"
                aria-expanded={notifOpen}
                className="relative flex h-11 w-11 items-center justify-center rounded-lg text-[#403F3F] hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {(pendingOrdersCount > 0 || lowStockCount > 0) && (
                  <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#C62828]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute -right-12 sm:right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-[#E1E1E1] bg-white p-4 fazch-popover z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-display text-sm font-semibold text-[#1F1F1F]">
                      Perlu Tindakan
                    </p>
                    <span className="text-xs font-medium text-[#707070] tabular-nums">
                      {pendingOrdersCount} pesanan · {lowStockCount} stok menipis
                    </span>
                  </div>
                  <div className="space-y-2">
                    {urgentOrders.length === 0 ? (
                      <p className="text-xs text-[#707070] py-2">
                        Semua pesanan sudah tertangani.
                      </p>
                    ) : (
                      urgentOrders.map((ord) => (
                        <button
                          key={ord.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            onInspectOrder(ord.id);
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-[#F5F5F5] hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1F1F1F]">
                            <span className="tabular-nums">{ord.orderNo}</span>
                            <span className="tabular-nums">{formatRupiah(ord.total)}</span>
                          </div>
                          <p className="text-xs text-[#707070] mt-0.5 truncate">
                            {ord.customerName} · {formatOrderStatusLabel(ord.status)}
                          </p>
                        </button>
                      ))
                    )}
                    {lowStockCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onSelectView('products');
                        }}
                        className="w-full min-h-11 flex items-center text-left p-2.5 rounded-xl border border-[#E1E1E1] hover:bg-[#F5F5F5] text-xs text-[#B26A00] font-medium cursor-pointer"
                      >
                        {lowStockCount} varian memiliki stok ≤ 3 unit. Periksa stok produk
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Menu Profil Admin"
                aria-expanded={profileOpen}
                className="group flex h-11 w-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-[#1F1F1F] focus-visible:ring-offset-2 cursor-pointer"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1F1F1F] text-xs font-bold text-[#FAFAFA] group-hover:bg-black transition-colors">
                  AD
                </span>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-[#E1E1E1] bg-white p-2 fazch-popover z-50">
                  <div className="px-3 py-2 border-b border-[#E1E1E1] mb-1">
                    <p className="text-xs font-semibold text-[#1F1F1F]">Admin FAZCH</p>
                    <p className="text-xs text-[#707070]">Sesi Aktif</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onSelectView('settings');
                    }}
                    className="w-full min-h-11 flex items-center text-left px-3 rounded-lg text-xs font-medium text-[#4B4B4B] hover:bg-[#F5F5F5] hover:text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
                  >
                    Pengaturan Toko
                  </button>
                  {onManageFactors && <button type="button" onClick={() => { setProfileOpen(false); onManageFactors(); }}
                    className="w-full min-h-11 flex items-center rounded-lg px-3 text-left text-xs font-medium text-[#4B4B4B] hover:bg-[#F5F5F5] hover:text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer">
                    Kelola faktor admin
                  </button>}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="w-full min-h-11 flex items-center text-left px-3 rounded-lg text-xs font-medium text-[#C62828] hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
                  >
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main View */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Quick Search Modal (⌘K) */}
      {paletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pencarian Cepat Pengelola Toko"
          className="no-print fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/45"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPaletteOpen(false);
          }}
        >
          <div
            ref={paletteContainerRef}
            tabIndex={-1}
            className="w-full max-w-xl rounded-2xl border border-[#E1E1E1] bg-white overflow-hidden fazch-popover focus:outline-none"
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E1E1E1]">
              <Search className="h-4 w-4 text-[#707070] shrink-0" aria-hidden="true" />
              <label htmlFor="admin-quick-search" className="sr-only">
                Pencarian cepat
              </label>
              <input
                id="admin-quick-search"
                ref={paletteInputRef}
                type="text"
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && paletteResults[0]) {
                    e.preventDefault();
                    paletteResults[0].onRun();
                  }
                }}
                placeholder="Ketik menu, nomor pesanan, atau nama produk…"
                className="flex-1 rounded-md px-1.5 py-1 text-sm text-[#1F1F1F] placeholder:text-[#707070] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center text-xs font-medium px-2.5 rounded border border-[#E1E1E1] text-[#707070] hover:text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto overscroll-contain p-2 space-y-1">
              {paletteResults.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#707070]">
                  Tidak ada hasil cocok untuk &ldquo;{paletteQuery}&rdquo;.
                </p>
              ) : (
                paletteResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onRun}
                    className="w-full min-h-11 flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1F1F1F] truncate">{item.title}</p>
                      <p className="text-xs text-[#707070] truncate">{item.subtitle}</p>
                    </div>
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#EEEEEE] text-[#403F3F] shrink-0">
                      {item.group}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
