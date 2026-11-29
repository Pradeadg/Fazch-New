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
import { Link, useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { formatRupiah } from '../../utils/format';
import { track } from '../../utils/analytics';
import { SafeImage } from '../ui/Primitives';
import { FazchLogo } from './TrustBand';

export function Header() {
  const { pathname, navigate } = useRouter();
  const {
    categories,
    products,
    cartCount,
    wishlist,
    cartOpen,
    setCartOpen,
    userProfile,
    logoutUser,
  } = useStore();

  const [catOpen, setCatOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const searchRef = useRef<HTMLInputElement>(null);
  const catRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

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
      if (catRef.current && !catRef.current.contains(target)) {
        setCatOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCatOpen(false);
        setAccountMenuOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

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
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#EEEEEE]">
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 h-16 md:h-[76px] flex items-center justify-between gap-4">
        {/* Left: Brand Wordmark + Mobile Hamburger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden h-11 w-11 -ml-2 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link to="/" className="whitespace-nowrap shrink-0 py-1">
            <FazchLogo className="text-xl md:text-[22px]" />
          </Link>
        </div>

        {/* Center: Clean Editorial Nav matching Figma order (Home, About, Kontak Kami, Kategori, Blog) */}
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
            Home
          </Link>

          <Link
            to="/tentang"
            className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] border-b-2 ${
              pathname === '/tentang'
                ? 'text-[#1F1F1F] font-semibold border-[#1F1F1F]'
                : 'border-transparent'
            }`}
          >
            About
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

          <div ref={catRef} className="relative">
            <button
              type="button"
              aria-expanded={catOpen}
              aria-haspopup="menu"
              onClick={() => setCatOpen((v) => !v)}
              className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] border-b-2 cursor-pointer ${
                pathname.startsWith('/katalog')
                  ? 'text-[#1F1F1F] font-semibold border-[#1F1F1F]'
                  : 'border-transparent'
              }`}
            >
              <span>Kategori</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${catOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {catOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-3 w-72 bg-white border border-[#E1E1E1] rounded-2xl fazch-popover p-2.5 space-y-1"
              >
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/katalog?kategori=${cat.slug}`}
                    role="menuitem"
                    onClick={() => setCatOpen(false)}
                    className="group flex items-center justify-between px-4 py-3 rounded-xl hover:bg-[#F5F5F5] text-sm font-medium text-[#1F1F1F]"
                  >
                    <div className="flex items-center gap-2">
                      <span>{cat.slug === 'muslim-pria' ? 'Muslim Pria' : 'Muslim Anak'}</span>
                      <span className="text-xs text-[#707070] tabular-nums">
                        ({categoryCounts[cat.slug] ?? 0})
                      </span>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-[#707070] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#1F1F1F]"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
                <div className="pt-1 mt-1 border-t border-[#EEEEEE]">
                  <Link
                    to="/katalog"
                    role="menuitem"
                    onClick={() => setCatOpen(false)}
                    className="group flex items-center justify-between px-4 py-2.5 rounded-xl hover:bg-[#F5F5F5] text-xs font-medium text-[#707070] hover:text-[#1F1F1F]"
                  >
                    <span>Semua Koleksi ({products.length})</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </div>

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

        {/* Right: Search, Account (with Figma dropdown), Wishlist, Cart with (N) */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            aria-label="Cari produk"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((v) => !v)}
            className="h-11 w-11 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <Search className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
          </button>

          {/* Account Icon + Figma-style Floating Dropdown when logged in */}
          <div ref={accountRef} className="relative hidden sm:block">
            {userProfile ? (
              <>
                <button
                  type="button"
                  aria-label={`Menu akun ${userProfile.fullName}`}
                  aria-expanded={accountMenuOpen}
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="h-11 w-11 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
                >
                  <User className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
                </button>
                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-3 w-64 bg-white border border-[#E1E1E1] rounded-2xl fazch-popover p-4 space-y-3"
                  >
                    <div className="pb-3 border-b border-[#EEEEEE]">
                      <p className="font-display text-sm font-semibold text-[#1F1F1F] truncate">
                        Halo, {userProfile.fullName}
                      </p>
                      <p className="text-xs text-[#707070] truncate">{userProfile.email}</p>
                    </div>
                    <div className="space-y-0.5">
                      <Link
                        to="/akun"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                      >
                        <User className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                        <span>Profile</span>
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
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                      >
                        <Heart className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                        <span>My Wishlist</span>
                      </Link>
                      <Link
                        to="/lacak"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                      >
                        <Package className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                        <span>Track Order</span>
                      </Link>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        logoutUser();
                      }}
                      className="w-full min-h-[40px] rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-black cursor-pointer"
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

          <Link
            to="/wishlist"
            ariaLabel={`Wishlist (${wishlist.length} item)`}
            className="relative h-11 w-11 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors"
          >
            <Heart className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
            {wishlist.length > 0 && (
              <span className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {wishlist.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            aria-label={`Keranjang belanja (${cartCount} item)`}
            aria-expanded={cartOpen}
            onClick={() => {
              const next = !cartOpen;
              setCartOpen(next);
              if (next) track('view_cart', { itemCount: cartCount });
            }}
            className="h-11 px-2.5 inline-flex items-center justify-center gap-1 rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <ShoppingBag className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
            <span className="text-xs font-semibold tabular-nums text-[#1F1F1F]">
              ({cartCount})
            </span>
          </button>
        </div>
      </div>

      {/* Figma-style Floating Search Bar & Suggestions Dropdown (R7.4) */}
      {searchOpen && (
        <div
          className="fixed inset-0 top-16 md:top-[76px] z-50 bg-black/30 px-4 pt-4"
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
                className="h-9 px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-medium hover:bg-black cursor-pointer whitespace-nowrap"
              >
                Cari
              </button>
              <button
                type="button"
                aria-label="Tutup pencarian"
                onClick={() => setSearchOpen(false)}
                className="h-9 w-9 inline-flex items-center justify-center rounded-full text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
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
      {mobileMenuOpen && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden border-t border-[#EEEEEE] bg-white px-4 py-4 space-y-1"
        >
          {[
            { label: 'Home', to: '/' },
            { label: 'Semua Koleksi', to: '/katalog' },
            { label: `Muslim Pria (${categoryCounts['muslim-pria'] ?? 0})`, to: '/katalog?kategori=muslim-pria' },
            { label: `Muslim Anak (${categoryCounts['muslim-anak'] ?? 0})`, to: '/katalog?kategori=muslim-anak' },
            { label: 'Blog & Panduan', to: '/blog' },
            { label: 'Track Order', to: '/lacak' },
            { label: 'About', to: '/tentang' },
            { label: 'Kontak Kami', to: '/kontak' },
            { label: userProfile ? `Akun (${userProfile.fullName})` : 'Akun & Pesanan', to: '/akun' },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center min-h-[44px] px-3 rounded-xl text-[15px] font-medium text-[#1F1F1F] hover:bg-[#F5F5F5]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
