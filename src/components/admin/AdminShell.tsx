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
import { Link } from '../../context/RouterContext';
import { formatRupiah } from '../../utils/format';
import type { AdminOverviewData, AdminView } from './adminTypes';

interface AdminShellProps {
  activeView: AdminView;
  onSelectView: (view: AdminView) => void;
  onQuickCreateProduct: () => void;
  onInspectOrder: (orderId: string) => void;
  onLogout: () => void;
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
  onQuickCreateProduct,
  onInspectOrder,
  onLogout,
  overview,
  children,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    commerce: true,
    content: true,
    system: true,
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const paletteInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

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
        label: 'Overview',
        items: [{ id: 'overview', label: 'Dashboard & Analitik', icon: BarChart3 }],
      },
      {
        key: 'commerce',
        label: 'Commerce',
        items: [
          {
            id: 'orders',
            label: 'Pesanan',
            icon: ShoppingCart,
            badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
          },
          { id: 'products', label: 'Produk & Varian', icon: Package },
          { id: 'bundles', label: 'Bundles', icon: Layers },
          { id: 'categories', label: 'Kategori', icon: FolderTree },
          { id: 'customers', label: 'Pelanggan', icon: Users },
        ],
      },
      {
        key: 'content',
        label: 'Content',
        items: [
          { id: 'banners', label: 'Hero & Banners', icon: ImageIcon },
          { id: 'lookbooks', label: 'Lookbook', icon: Camera },
          { id: 'blog', label: 'Blog & Jurnal', icon: FileText },
        ],
      },
      {
        key: 'system',
        label: 'System',
        items: [{ id: 'settings', label: 'Pengaturan & FAQ', icon: Settings }],
      },
    ],
    [pendingOrdersCount]
  );

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

    // Navigation & quick actions
    const pages: Array<{ id: AdminView; title: string; subtitle: string }> = [
      { id: 'overview', title: 'Dashboard & Analitik', subtitle: 'KPI, Conversion Funnel, Tren & Wilayah' },
      { id: 'orders', title: 'Manajemen Pesanan', subtitle: 'Filter status, input resi, cetak invoice & WA' },
      { id: 'products', title: 'Produk & Varian', subtitle: 'Tambah/edit produk, momen, gambar, stok inline' },
      { id: 'bundles', title: 'Bundles & Paket Hemat', subtitle: 'Kelola Set Ayah & Anak & diskon paket' },
      { id: 'categories', title: 'Kategori Koleksi', subtitle: 'Kelola kategori Muslim Pria & Anak' },
      { id: 'customers', title: 'Daftar Pelanggan', subtitle: 'Riwayat belanja tamu & akun terdaftar' },
      { id: 'banners', title: 'Hero & Banner Slot Manager', subtitle: 'Atur Hero Home, Promo Banner, Category Tiles' },
      { id: 'lookbooks', title: 'Lookbook (Shop the Look)', subtitle: 'Kelola foto editorial & tag produk' },
      { id: 'blog', title: 'Blog & Jurnal', subtitle: 'Editor Markdown, jadwal terbit & SEO' },
      { id: 'settings', title: 'Pengaturan Toko, FAQ & Users', subtitle: 'Announcement, Material Craftsmanship, ongkir, kontak & role' },
    ];

    for (const p of pages) {
      if (!q || p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)) {
        entries.push({
          id: `nav-${p.id}`,
          group: 'Halaman Admin',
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
        subtitle: 'Buka editor produk lengkap beserta live preview',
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
            subtitle: `${formatRupiah(ord.total)} · Status: ${ord.status}`,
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
            group: 'Bundles',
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
            group: 'Lookbook',
            title: look.title,
            subtitle: `${look.productIds.length} produk ditag`,
            onRun: () => {
              setPaletteOpen(false);
              onSelectView('lookbooks');
            },
          });
        }
      }
    }

    return entries.slice(0, 12);
  }, [paletteQuery, overview, onSelectView, onQuickCreateProduct, onInspectOrder]);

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
              <span className="font-display text-sm font-bold tracking-[0.18em] text-[#1F1F1F]">
                FAZCH
              </span>
              <span className="text-[10px] font-medium uppercase tracking-widest text-[#707070]">
                Admin Studio
              </span>
            </div>
          )}
        </div>
        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu admin"
            className="h-9 w-9 rounded-lg inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Nav Groups */}
      <nav aria-label="Navigasi Admin" className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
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
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#707070] hover:text-[#1F1F1F] cursor-pointer"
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
                <div className="mt-1 space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectView(item.id);
                          setMobileOpen(false);
                        }}
                        title={collapsed && !isMobileDrawer ? item.label : undefined}
                        aria-current={active ? 'page' : undefined}
                        className={`group relative w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 cursor-pointer ${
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
                                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums ${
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
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <div className="my-2 border-t border-[#E1E1E1]" />

        <Link
          to="/"
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#4B4B4B] hover:bg-[#F5F5F5] hover:text-[#1F1F1F] transition-colors duration-150 ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          }`}
          title="Buka Storefront"
        >
          <ExternalLink className="h-[18px] w-[18px] shrink-0 text-[#707070]" aria-hidden="true" />
          {(!collapsed || isMobileDrawer) && <span>Lihat Storefront</span>}
        </Link>
      </nav>

      {/* Sidebar Footer */}
      <div className="border-t border-[#E1E1E1] p-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1F1F1F] text-[11px] font-bold text-[#FAFAFA]">
            AD
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#1F1F1F] truncate">Admin FAZCH</p>
              <p className="text-[11px] text-[#707070] truncate">Role: admin</p>
            </div>
          )}
          {(!collapsed || isMobileDrawer) && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Keluar dari Admin"
              title="Keluar"
              className="rounded-lg p-1.5 text-[#707070] hover:bg-[#F5F5F5] hover:text-[#1F1F1F] cursor-pointer"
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
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`no-print hidden lg:flex fixed left-0 top-0 z-40 h-screen flex-col border-r border-[#E1E1E1] bg-white transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        {renderSidebarNav(false)}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          className="absolute -right-3 top-20 flex h-6 w-6 items-center justify-center rounded-full border border-[#E1E1E1] bg-white text-[#403F3F] shadow-sm hover:bg-[#F5F5F5] cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </aside>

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
      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[260px]'
        }`}
      >
        {/* Sticky Topbar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E1E1E1] bg-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#403F3F] hover:bg-[#F5F5F5] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="relative flex h-9 w-48 sm:w-72 items-center rounded-lg border border-[#E1E1E1] bg-[#F5F5F5] pl-9 pr-3 text-left text-xs sm:text-sm text-[#707070] hover:border-[#1F1F1F] transition-colors cursor-pointer"
            >
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#707070]"
                aria-hidden="true"
              />
              <span className="truncate">Cari pesanan, produk, menu...</span>
              <kbd className="hidden sm:inline-block ml-auto rounded border border-[#E1E1E1] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#403F3F]">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onQuickCreateProduct}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Produk</span>
            </button>

            {/* Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi Operasional"
                aria-expanded={notifOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-lg text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {(pendingOrdersCount > 0 || lowStockCount > 0) && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#C62828]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E1E1E1] bg-white p-4 fazch-popover z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-display text-sm font-semibold text-[#1F1F1F]">
                      Ringkasan Perlu Tindakan
                    </p>
                    <span className="text-[11px] font-medium text-[#707070] tabular-nums">
                      {pendingOrdersCount} order · {lowStockCount} stok tipis
                    </span>
                  </div>
                  <div className="space-y-2">
                    {urgentOrders.length === 0 ? (
                      <p className="text-xs text-[#707070] py-2">
                        Tidak ada pesanan menunggu proses saat ini.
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
                            <span>{ord.orderNo}</span>
                            <span className="tabular-nums">{formatRupiah(ord.total)}</span>
                          </div>
                          <p className="text-[11px] text-[#707070] mt-0.5 truncate">
                            {ord.customerName} · Status: {ord.status}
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
                        className="w-full text-left p-2.5 rounded-xl border border-[#E1E1E1] hover:bg-[#F5F5F5] text-xs text-[#B26A00] font-medium cursor-pointer"
                      >
                        {lowStockCount} varian memiliki stok ≤ 3 unit → Cek Produk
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
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1F1F1F] text-xs font-bold text-[#FAFAFA] hover:bg-black cursor-pointer"
              >
                AD
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-[#E1E1E1] bg-white p-2 fazch-popover z-50">
                  <div className="px-3 py-2 border-b border-[#E1E1E1] mb-1">
                    <p className="text-xs font-semibold text-[#1F1F1F]">Admin FAZCH</p>
                    <p className="text-[11px] text-[#707070]">Sesi Terautentikasi</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onSelectView('settings');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#4B4B4B] hover:bg-[#F5F5F5] hover:text-[#1F1F1F] cursor-pointer"
                  >
                    Pengaturan &amp; Users
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#C62828] hover:bg-[#F5F5F5] cursor-pointer"
                  >
                    Keluar Admin
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main View */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Command Palette Modal (⌘K) */}
      {paletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette Admin"
          className="no-print fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/45"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPaletteOpen(false);
          }}
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#E1E1E1] bg-white overflow-hidden fazch-popover">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E1E1E1]">
              <Search className="h-4 w-4 text-[#707070] shrink-0" aria-hidden="true" />
              <input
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
                placeholder="Ketik perintah, nomor pesanan, nama produk, atau menu..."
                className="flex-1 text-sm text-[#1F1F1F] placeholder:text-[#707070] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="text-[11px] font-medium px-2 py-1 rounded border border-[#E1E1E1] text-[#707070] hover:text-[#1F1F1F] cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-2 space-y-1">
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
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-[#F5F5F5] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1F1F1F] truncate">{item.title}</p>
                      <p className="text-xs text-[#707070] truncate">{item.subtitle}</p>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#EEEEEE] text-[#403F3F] shrink-0">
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
