import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Heart,
  KeyRound,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link, useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { formatRupiah, OCCASION_LABELS, resolveAnnouncementText } from '../../utils/format';
import { track } from '../../utils/analytics';
import type { OccasionTag } from '../../types/fazch';
import { SafeImage, useFocusTrap } from '../ui/Primitives';
import { FazchLogo } from './TrustBand';

const OCCASION_ENTRIES: Array<{ key: OccasionTag; label: string }> = [
  { key: 'harian', label: OCCASION_LABELS.harian },
  { key: 'shalat', label: OCCASION_LABELS.shalat },
  { key: 'formal', label: OCCASION_LABELS.formal },
  { key: 'couple', label: OCCASION_LABELS.couple },
];

export function Header() {
  const { pathname, navigate } = useRouter();
  const {
    categories,
    products,
    settings,
    cartCount,
    wishlist,
    cartOpen,
    setCartOpen,
    userProfile,
    logoutUser,
  } = useStore();

  const [megaOpen, setMegaOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const searchRef = useRef<HTMLInputElement>(null);
  const megaRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const headerShellRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);

  useFocusTrap(mobileMenuOpen, mobileDrawerRef, () => setMobileMenuOpen(false));

  // R7.4: Debounce search suggestions <= 300ms
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (megaRef.current && !megaRef.current.contains(target)) {
        setMegaOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
      if (headerShellRef.current && !headerShellRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setAccountMenuOpen(false);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const featuredMegaProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => b.soldCount - a.soldCount)
      .slice(0, 2);
  }, [products]);

  const announcementText = useMemo(() => resolveAnnouncementText(settings), [settings]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) {
      map[p.categorySlug] = (map[p.categorySlug] ?? 0) + 1;
    }
    return map;
  }, [products]);

  const searchSuggestions = useMemo(() => {
    if (debouncedQuery.length < 2) return [];
    const q = debouncedQuery.toLowerCase();
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.collectionLabel.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [debouncedQuery, products]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSearchOpen(false);
    navigate(q ? `/katalog?q=${encodeURIComponent(q)}` : '/katalog');
  };

  return (
    <div ref={headerShellRef} className="sticky top-0 z-40">
      {/* Thin #1F1F1F Announcement Bar (R1.1, D1) */}
      <div className="bg-[#1F1F1F] text-[#FAFAFA] border-b border-black/20">
        <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 h-8 flex items-center justify-center text-center">
          <Link
            to="/katalog"
            className="text-[11px] sm:text-xs font-medium tracking-[0.04em] text-[#FAFAFA] hover:underline truncate"
          >
            {announcementText}
          </Link>
        </div>
      </div>

      <header className="bg-white/95 backdrop-blur border-b border-[#E1E1E1]">
        <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 h-16 md:h-[74px] flex items-center justify-between gap-4">
        {/* Left: Brand Wordmark */}
        <div className="flex items-center shrink-0">
          <Link to="/" className="whitespace-nowrap shrink-0 py-1">
            <FazchLogo className="text-xl md:text-[22px]" />
          </Link>
        </div>

        {/* Center: Clean Editorial Nav with Belanja Mega Menu (R1.2) */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-8 text-[14px] font-medium text-[#4B4B4B]"
        >
          <Link
            to="/"
            className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] border-b-2 ${
              pathname === '/'
                ? 'text-[#1F1F1F] font-semibold border-[#1F1F1F]'
                : 'border-transparent'
            }`}
          >
            Beranda
          </Link>

          <div
            ref={megaRef}
            className="relative"
            onMouseEnter={() => setMegaOpen(true)}
            onMouseLeave={() => setMegaOpen(false)}
          >
            <button
              type="button"
              aria-expanded={megaOpen}
              aria-haspopup="true"
              onClick={() => setMegaOpen((v) => !v)}
              className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] border-b-2 cursor-pointer ${
                pathname.startsWith('/katalog')
                  ? 'text-[#1F1F1F] font-semibold border-[#1F1F1F]'
                  : 'border-transparent'
              }`}
            >
              <span>Belanja</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${megaOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {megaOpen && (
              <div
                role="region"
                aria-label="Mega Menu Belanja FAZCH"
                className="absolute left-1/2 -translate-x-1/2 top-full pt-3 w-[680px] max-w-[calc(100vw-2rem)] z-50"
              >
                <div className="bg-white border border-[#E1E1E1] rounded-2xl fazch-popover p-6 grid grid-cols-12 gap-6">
                  {/* Quick Curation Links */}
                  <div className="col-span-3 space-y-2 border-r border-[#EEEEEE] pr-4">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-[#707070] mb-2.5">
                      Kurasi
                    </p>
                    <Link
                      to="/katalog?urut=populer"
                      onClick={() => setMegaOpen(false)}
                      className="block py-1.5 text-sm font-medium text-[#1F1F1F] hover:underline"
                    >
                      Terlaris
                    </Link>
                    <Link
                      to="/katalog?urut=terbaru"
                      onClick={() => setMegaOpen(false)}
                      className="block py-1.5 text-sm font-medium text-[#1F1F1F] hover:underline"
                    >
                      Terbaru
                    </Link>
                    <Link
                      to="/katalog"
                      onClick={() => setMegaOpen(false)}
                      className="block py-1.5 text-sm font-medium text-[#1F1F1F] hover:underline"
                    >
                      Semua Produk ({products.length})
                    </Link>

                    <div className="pt-2 border-t border-[#EEEEEE]">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-[#707070] mb-2">
                        Kategori
                      </p>
                      {categories.map((cat) => (
                        <Link
                          key={cat.id}
                          to={`/katalog?kategori=${cat.slug}`}
                          onClick={() => setMegaOpen(false)}
                          className="flex items-center justify-between py-1.5 text-sm text-[#4B4B4B] hover:text-[#1F1F1F]"
                        >
                          <span>{cat.slug === 'muslim-pria' ? 'Muslim Pria' : cat.slug === 'muslim-anak' ? 'Muslim Anak' : cat.name}</span>
                          <span className="text-xs text-[#707070] tabular-nums">
                            {categoryCounts[cat.slug] ?? 0}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>

                  {/* Momen Pemakaian */}
                  <div className="col-span-3 space-y-2 border-r border-[#EEEEEE] pr-4">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-[#707070] mb-2.5">
                      Per Momen
                    </p>
                    {OCCASION_ENTRIES.map((occ) => (
                      <Link
                        key={occ.key}
                        to={`/katalog?momen=${occ.key}`}
                        onClick={() => setMegaOpen(false)}
                        className="block py-1.5 text-sm text-[#4B4B4B] hover:text-[#1F1F1F] hover:underline"
                      >
                        {occ.label}
                      </Link>
                    ))}
                    <div className="pt-3">
                      <Link
                        to="/katalog"
                        onClick={() => setMegaOpen(false)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1F1F1F] hover:underline"
                      >
                        <span>Lihat Katalog</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  {/* 2 Featured Product Preview Cards */}
                  <div className="col-span-6 space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-[#707070]">
                      Sorotan Pilihan
                    </p>
                    <div className="grid grid-cols-2 gap-3.5">
                      {featuredMegaProducts.map((fp) => (
                        <Link
                          key={fp.id}
                          to={`/produk/${fp.slug}`}
                          onClick={() => setMegaOpen(false)}
                          className="group rounded-xl border border-[#E1E1E1] overflow-hidden bg-[#FAFAFA] hover:border-[#1F1F1F] transition-colors"
                        >
                          <div className="aspect-[4/3] bg-[#EAEAEA] overflow-hidden">
                            <SafeImage
                              src={fp.images[0]?.url}
                              alt={fp.name}
                              className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                            />
                          </div>
                          <div className="p-2.5">
                            <p className="text-[10px] font-medium uppercase tracking-wider text-[#707070] truncate">
                              {fp.collectionLabel}
                            </p>
                            <p className="font-display text-xs font-semibold text-[#1F1F1F] truncate mt-0.5">
                              {fp.name}
                            </p>
                            <p className="text-xs font-semibold text-[#1F1F1F] tabular-nums mt-1">
                              {formatRupiah(fp.basePrice)}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <Link
            to="/tentang"
            className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] border-b-2 ${
              pathname === '/tentang'
                ? 'text-[#1F1F1F] font-semibold border-[#1F1F1F]'
                : 'border-transparent'
            }`}
          >
            Tentang Kami
          </Link>

          <Link
            to="/kontak"
            className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] border-b-2 ${
              pathname === '/kontak'
                ? 'text-[#1F1F1F] font-semibold border-[#1F1F1F]'
                : 'border-transparent'
            }`}
          >
            Kontak Kami
          </Link>

          <Link
            to="/blog"
            className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] border-b-2 ${
              pathname.startsWith('/blog')
                ? 'text-[#1F1F1F] font-semibold border-[#1F1F1F]'
                : 'border-transparent'
            }`}
          >
            Blog
          </Link>
        </nav>

        {/* Right: Search + Mobile Burger (<= 768px) | Search, Account, Track Order icon-only, Cart (> 768px) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Cari produk"
            aria-expanded={searchOpen}
            onClick={() => {
              setMobileMenuOpen(false);
              setSearchOpen((v) => !v);
            }}
            className="h-11 w-11 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <Search className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
          </button>

          {/* Account Icon + Floating Dropdown (Desktop > 768px) */}
          <div ref={accountRef} className="relative hidden md:block">
            {userProfile ? (
              <>
                <button
                  type="button"
                  aria-label={`Menu akun ${userProfile.fullName}`}
                  aria-expanded={accountMenuOpen}
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="h-11 w-11 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
                >
                  {userProfile.avatarUrl ? (
                    <img
                      src={userProfile.avatarUrl}
                      alt={userProfile.fullName}
                      className="h-7 w-7 rounded-full object-cover border border-[#E1E1E1]"
                    />
                  ) : (
                    <User className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
                  )}
                </button>
                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-3 w-64 bg-white border border-[#E1E1E1] rounded-2xl fazch-popover p-4 space-y-3"
                  >
                    <div className="pb-3 border-b border-[#EEEEEE] flex items-center gap-3">
                      {userProfile.avatarUrl ? (
                        <img
                          src={userProfile.avatarUrl}
                          alt={userProfile.fullName}
                          className="h-9 w-9 rounded-full object-cover border border-[#E1E1E1] shrink-0"
                        />
                      ) : (
                        <span className="h-9 w-9 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold flex items-center justify-center shrink-0">
                          {userProfile.fullName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-display text-sm font-semibold text-[#1F1F1F] truncate">
                          Halo, {userProfile.fullName}
                        </p>
                        <p className="text-xs text-[#707070] truncate">{userProfile.email}</p>
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <Link
                        to="/akun"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                      >
                        <User className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                        <span>Profil</span>
                      </Link>
                      <Link
                        to="/akun?tab=password"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                      >
                        <KeyRound className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                        <span>Ubah Kata Sandi</span>
                      </Link>
                      <Link
                        to="/wishlist"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Heart className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                          <span>Wishlist Saya</span>
                        </span>
                        {wishlist.length > 0 && (
                          <span className="text-xs font-semibold text-[#707070] tabular-nums">
                            {wishlist.length}
                          </span>
                        )}
                      </Link>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        logoutUser();
                      }}
                      className="w-full min-h-[44px] rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-black cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <Link
                to="/akun"
                ariaLabel="Masuk atau Akun"
                className="h-11 w-11 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors"
              >
                <User className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
              </Link>
            )}
          </div>

          {/* Desktop Track Order: Icon-only (>= 44x44px) */}
          <Link
            to="/lacak"
            ariaLabel="Lacak Pesanan"
            title="Lacak Pesanan"
            className={`hidden md:inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              pathname === '/lacak'
                ? 'bg-[#F5F5F5] text-[#1F1F1F]'
                : 'text-[#1F1F1F] hover:bg-[#F5F5F5]'
            }`}
          >
            <Package className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
          </Link>

          {/* Desktop Cart Button (>= 44x44px) */}
          <button
            type="button"
            aria-label={`Keranjang belanja (${cartCount} item)`}
            aria-expanded={cartOpen}
            onClick={() => {
              const next = !cartOpen;
              setCartOpen(next);
              if (next) track('view_cart', { itemCount: cartCount });
            }}
            className="hidden md:inline-flex h-11 min-w-[44px] px-2.5 items-center justify-center gap-1 rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <ShoppingBag className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
            <span className="text-xs font-semibold tabular-nums text-[#1F1F1F]">
              ({cartCount})
            </span>
          </button>

          {/* Mobile Burger Toggle on Right (<= 768px) */}
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            onClick={() => {
              setSearchOpen(false);
              setMobileMenuOpen((v) => !v);
            }}
            className="md:hidden h-11 w-11 -mr-2 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Figma-style Floating Search Bar & Suggestions Dropdown (R7.4) */}
      {searchOpen && (
        <div
          className="fixed inset-0 top-24 md:top-[106px] z-50 bg-black/30 px-4 pt-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="max-w-xl mx-auto bg-white border border-[#E1E1E1] rounded-2xl fazch-popover overflow-hidden">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 px-4 py-3 border-b border-[#EEEEEE]">
              <Search className="h-4 w-4 text-[#707070] shrink-0" aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari di sini (contoh: koko linen, kurta, anak)..."
                aria-label="Kata kunci pencarian produk"
                className="flex-1 h-9 bg-transparent text-sm text-[#1F1F1F] placeholder:text-[#707070] focus:outline-none"
              />
              <button
                type="submit"
                className="h-11 px-5 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-medium hover:bg-black cursor-pointer whitespace-nowrap"
              >
                Cari
              </button>
              <button
                type="button"
                aria-label="Tutup pencarian"
                onClick={() => setSearchOpen(false)}
                className="h-11 w-11 inline-flex items-center justify-center rounded-full text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            <div className="p-3">
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#707070]">
                {debouncedQuery.length >= 2 ? 'Saran Produk' : 'Populer Dicari'}
              </p>
              {debouncedQuery.length >= 2 ? (
                searchSuggestions.length === 0 ? (
                  <p className="px-2 py-3 text-sm text-[#707070]">
                    Tidak ada saran produk untuk "{debouncedQuery}". Tekan Enter untuk melihat katalog.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F5F5F5]">
                    {searchSuggestions.map((p) => (
                      <Link
                        key={p.id}
                        to={`/produk/${p.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-[#F5F5F5] transition-colors"
                      >
                        <SafeImage
                          src={p.images[0]?.url}
                          alt={p.name}
                          className="h-11 w-9 rounded-lg object-cover bg-[#F5F5F5] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#1F1F1F] truncate">{p.name}</p>
                          <p className="text-xs text-[#707070]">{p.collectionLabel}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#1F1F1F] tabular-nums shrink-0">
                          {formatRupiah(p.basePrice)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )
              ) : (
                <div className="divide-y divide-[#F5F5F5]">
                  {products.slice(0, 4).map((p) => (
                    <Link
                      key={p.id}
                      to={`/produk/${p.slug}`}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center justify-between px-2 py-2.5 rounded-xl hover:bg-[#F5F5F5] text-sm text-[#1F1F1F]"
                    >
                      <span className="truncate">{p.name}</span>
                      <span className="text-xs text-[#707070] tabular-nums shrink-0 ml-2">
                        {formatRupiah(p.basePrice)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer (R1.4) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 z-50 bg-black/40 flex justify-end md:hidden"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <motion.nav
              ref={mobileDrawerRef}
              tabIndex={-1}
              aria-label="Navigasi seluler"
              initial={{ x: 28, opacity: 0.9 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 28, opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="w-full max-w-[340px] h-full bg-white border-l border-[#E1E1E1] flex flex-col justify-between overflow-y-auto focus:outline-none"
            >
              <div>
                {/* Drawer Header */}
                <div className="flex items-center justify-between px-6 h-16 border-b border-[#EEEEEE]">
                  <Link
                    to="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-1"
                  >
                    <FazchLogo className="text-xl" />
                  </Link>
                  <button
                    type="button"
                    aria-label="Tutup menu navigasi"
                    onClick={() => setMobileMenuOpen(false)}
                    className="h-11 w-11 -mr-2 rounded-full inline-flex items-center justify-center text-[#1F1F1F] hover:bg-[#F5F5F5] cursor-pointer"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Primary Desktop-Mirrored Links */}
                <div className="px-6 py-6 space-y-6">
                  <div className="space-y-1">
                    <Link
                      to="/"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center min-h-[44px] text-lg font-display font-semibold transition-colors ${
                        pathname === '/' ? 'text-[#1F1F1F]' : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
                      }`}
                    >
                      Beranda
                    </Link>

                    <div className="pt-2 pb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#707070] mb-1.5">
                        Belanja
                      </p>
                      <div className="space-y-0.5 pl-3 border-l border-[#E1E1E1]">
                        <Link
                          to="/katalog?kategori=muslim-pria"
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center min-h-[44px] text-[15px] font-medium text-[#1F1F1F] hover:opacity-70"
                        >
                          Muslim Pria
                        </Link>
                        <Link
                          to="/katalog?kategori=muslim-anak"
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center min-h-[44px] text-[15px] font-medium text-[#1F1F1F] hover:opacity-70"
                        >
                          Muslim Anak
                        </Link>
                        <Link
                          to="/katalog"
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center min-h-[44px] text-[15px] font-medium text-[#4B4B4B] hover:text-[#1F1F1F]"
                        >
                          Semua Produk
                        </Link>
                      </div>
                    </div>

                    <Link
                      to="/tentang"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center min-h-[44px] text-lg font-display font-semibold transition-colors ${
                        pathname === '/tentang' ? 'text-[#1F1F1F]' : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
                      }`}
                    >
                      Tentang Kami
                    </Link>

                    <Link
                      to="/kontak"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center min-h-[44px] text-lg font-display font-semibold transition-colors ${
                        pathname === '/kontak' ? 'text-[#1F1F1F]' : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
                      }`}
                    >
                      Kontak Kami
                    </Link>

                    <Link
                      to="/blog"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center min-h-[44px] text-lg font-display font-semibold transition-colors ${
                        pathname.startsWith('/blog') ? 'text-[#1F1F1F]' : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
                      }`}
                    >
                      Blog
                    </Link>
                  </div>

                  {/* Clean Mobile Action Rows (Keranjang, Lacak Pesanan, Akun / Masuk) */}
                  <div className="pt-5 border-t border-[#EEEEEE] space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setCartOpen(true);
                        track('view_cart', { itemCount: cartCount });
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-full bg-[#F5F5F5] hover:bg-[#EEEEEE] flex items-center justify-between text-sm font-medium text-[#1F1F1F] cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-3">
                        <ShoppingBag className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
                        <span>Keranjang</span>
                      </span>
                      <span className="min-w-[24px] h-6 px-2 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold tabular-nums inline-flex items-center justify-center">
                        {cartCount}
                      </span>
                    </button>

                    <Link
                      to="/lacak"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full min-h-[44px] px-3.5 rounded-full hover:bg-[#F5F5F5] flex items-center gap-3 text-sm font-medium text-[#1F1F1F] transition-colors"
                    >
                      <Package className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
                      <span>Lacak Pesanan</span>
                    </Link>

                    <Link
                      to="/akun"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full min-h-[44px] px-3.5 rounded-full hover:bg-[#F5F5F5] flex items-center justify-between text-sm font-medium text-[#1F1F1F] transition-colors"
                    >
                      <span className="inline-flex items-center gap-3 min-w-0">
                        <User className="h-[18px] w-[18px] stroke-[1.75] shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {userProfile ? `Akun (${userProfile.fullName})` : 'Akun / Masuk'}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#707070] shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
      </header>
    </div>
  );
}
