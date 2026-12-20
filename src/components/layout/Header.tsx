import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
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
  const { pathname, search, hash, navigate } = useRouter();
  const {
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
  const [momentOpen, setMomentOpen] = useState(false);
  const [mobileMomentOpen, setMobileMomentOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showDashboard, setShowDashboard] = useState(false);
  const [logoutAttempt, setLogoutAttempt] = useState(0);
  const ownerLogout = (
    <button type="button" className="flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm font-medium hover:bg-[#F5F5F5] focus-visible:ring-2"
      onClick={async () => {
        await logoutUser();
        setMobileMenuOpen(false);
        setLogoutAttempt(value => value + 1);
      }}>
      <LogOut className="size-4" aria-hidden="true" />Keluar
    </button>
  );
  const signIn = `/masuk?next=${encodeURIComponent(pathname + search + hash)}`;
  const dashboardLinkStyle = 'min-h-11 items-center rounded-full px-3.5 text-sm font-medium text-[#1F1F1F] hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] transition-colors';

  useEffect(() => {
    let current: AbortController | undefined;
    const refresh = async () => {
      current?.abort();
      const request = new AbortController();
      current = request;
      try {
        const response = await fetch('/api/auth/admin-navigation', { signal: request.signal });
        const data = await response.json();
        if (!request.signal.aborted) setShowDashboard(response.ok && data.allowed === true);
      } catch {
        if (!request.signal.aborted) setShowDashboard(false);
      }
    };
    const checkVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
    void refresh();
    const timer = window.setInterval(checkVisible, 3000);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', checkVisible);
    return () => {
      current?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', checkVisible);
    };
  }, [pathname, search, mobileMenuOpen, userProfile?.id, logoutAttempt]);

  const searchRef = useRef<HTMLInputElement>(null);
  const searchDialogRef = useRef<HTMLDivElement>(null);
  const megaRef = useRef<HTMLDivElement>(null);
  const megaOpenedByHoverRef = useRef(false);
  const momentOpenedByHoverRef = useRef(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const headerShellRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);

  useFocusTrap(mobileMenuOpen, mobileDrawerRef, () => setMobileMenuOpen(false));
  useFocusTrap(searchOpen, searchDialogRef, () => setSearchOpen(false));

  // R7.4: Debounce search suggestions <= 300ms
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchRef.current?.focus(), 40);
    } else {
      setSearchInput('');
      setDebouncedQuery('');
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!megaOpen) {
      setMomentOpen(false);
      megaOpenedByHoverRef.current = false;
      momentOpenedByHoverRef.current = false;
    }
  }, [megaOpen]);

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
        if (momentOpen) {
          setMomentOpen(false);
        } else {
          setMegaOpen(false);
        }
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
  }, [momentOpen]);

  const featuredSearchProducts = useMemo(() => {
    return [...products]
      .filter((p) => p.isActive)
      .sort((a, b) => b.soldCount - a.soldCount)
      .slice(0, 4);
  }, [products]);

  const announcementText = useMemo(() => resolveAnnouncementText(settings), [settings]);

  const searchSuggestions = useMemo(() => {
    if (debouncedQuery.length < 2) return [];
    const q = debouncedQuery.toLowerCase();
    return products
      .filter(
        (p) =>
          p.isActive &&
          (p.name.toLowerCase().includes(q) ||
            p.collectionLabel.toLowerCase().includes(q) ||
            p.material.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [debouncedQuery, products]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSearchOpen(false);
    navigate(q ? `/katalog?q=${encodeURIComponent(q)}` : '/katalog');
  };

  const shopActive = pathname.startsWith('/katalog') || pathname.startsWith('/produk/');

  return (
    <div ref={headerShellRef}>
      <div className="sticky top-0 z-40">
        {/* Thin #1F1F1F Announcement Bar (R1.1, D1) */}
        <div className="bg-[#1F1F1F] text-[#FAFAFA] border-b border-black/20">
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 h-8 flex items-center justify-center text-center">
            <Link
              to="/katalog"
              className="text-xs sm:text-xs font-medium tracking-[0.04em] text-[#FAFAFA] hover:underline truncate"
            >
              {announcementText}
            </Link>
          </div>
        </div>

        <header className="bg-white/95 backdrop-blur border-b border-[#E1E1E1]">
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 h-16 md:h-[74px] flex items-center justify-between gap-4">
            {/* Left: Brand Wordmark */}
            <Link to="/" className="flex min-w-0 items-center py-1" title={settings.storeName}>
              <FazchLogo name={settings.storeName} className="max-w-full truncate text-xl md:text-[22px]" />
            </Link>

            {/* Center: Clean Editorial Nav with Belanja Dropdown & Right-Side Moment Flyout (R1.2) */}
            <nav
              aria-label="Navigasi utama"
              className="hidden md:flex items-center gap-4 min-[880px]:gap-8 text-[14px] font-medium text-[#4B4B4B]"
            >
              <Link
                to="/"
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] ${
                  pathname === '/' ? 'text-[#1F1F1F] font-semibold' : ''
                }`}
              >
                <span>Beranda</span>
                {pathname === '/' && (
                  <motion.span
                    layoutId="header-nav-underline"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1F1F1F]"
                  />
                )}
              </Link>

              <div
                ref={megaRef}
                className="relative"
                onMouseEnter={() => {
                  if (!megaOpen) megaOpenedByHoverRef.current = true;
                  setMegaOpen(true);
                }}
                onMouseLeave={() => {
                  megaOpenedByHoverRef.current = false;
                  momentOpenedByHoverRef.current = false;
                  setMegaOpen(false);
                  setMomentOpen(false);
                }}
              >
                <button
                  type="button"
                  aria-expanded={megaOpen}
                  aria-haspopup="true"
                  onClick={() => {
                    if (megaOpenedByHoverRef.current) {
                      megaOpenedByHoverRef.current = false;
                      setMegaOpen(true);
                      return;
                    }
                    setMegaOpen((v) => !v);
                  }}
                  className={`relative inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] cursor-pointer ${
                    shopActive ? 'text-[#1F1F1F] font-semibold' : ''
                  }`}
                >
                  <span>Belanja</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${megaOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                  {shopActive && (
                    <motion.span
                      layoutId="header-nav-underline"
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1F1F1F]"
                    />
                  )}
                </button>

                <AnimatePresence>
                  {megaOpen && (
                    <motion.div
                      role="region"
                      aria-label="Menu Belanja FAZCH"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.16, ease: [0.16, 1, 0.3, 1] },
                      }}
                      exit={{
                        opacity: 0,
                        y: 3,
                        transition: { duration: 0.11, ease: 'easeOut' },
                      }}
                      className="absolute left-0 top-full pt-3 w-60 z-50"
                    >
                      <div className="bg-white border border-[#E1E1E1] rounded-2xl fazch-popover p-2 space-y-0.5">
                        <Link
                          to="/katalog?kategori=muslim-pria"
                          onMouseEnter={() => {
                            momentOpenedByHoverRef.current = false;
                            setMomentOpen(false);
                          }}
                          onFocus={() => setMomentOpen(false)}
                          onClick={() => setMegaOpen(false)}
                          className="flex items-center min-h-[44px] px-3.5 rounded-xl text-sm font-medium text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors"
                        >
                          Muslim Pria
                        </Link>
                        <Link
                          to="/katalog?kategori=muslim-anak"
                          onMouseEnter={() => {
                            momentOpenedByHoverRef.current = false;
                            setMomentOpen(false);
                          }}
                          onFocus={() => setMomentOpen(false)}
                          onClick={() => setMegaOpen(false)}
                          className="flex items-center min-h-[44px] px-3.5 rounded-xl text-sm font-medium text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors"
                        >
                          Muslim Anak
                        </Link>

                        {/* Moment -> Flyout cleanly to the RIGHT on desktop */}
                        <div
                          className="relative"
                          onMouseEnter={() => {
                            if (!momentOpen) momentOpenedByHoverRef.current = true;
                            setMomentOpen(true);
                          }}
                          onMouseLeave={() => {
                            momentOpenedByHoverRef.current = false;
                            setMomentOpen(false);
                          }}
                        >
                          <button
                            type="button"
                            aria-expanded={momentOpen}
                            aria-haspopup="menu"
                            onFocus={(e) => {
                              if (e.currentTarget.matches(':focus-visible')) {
                                setMomentOpen(true);
                              }
                            }}
                            onClick={() => {
                              if (momentOpenedByHoverRef.current) {
                                momentOpenedByHoverRef.current = false;
                                setMomentOpen(true);
                                return;
                              }
                              setMomentOpen((v) => !v);
                            }}
                            className={`w-full flex items-center justify-between min-h-[44px] px-3.5 rounded-xl text-sm font-medium text-[#1F1F1F] transition-colors cursor-pointer ${
                              momentOpen ? 'bg-[#F5F5F5]' : 'hover:bg-[#F5F5F5]'
                            }`}
                          >
                            <span>Moment</span>
                            <ChevronRight
                              className={`h-4 w-4 text-[#707070] transition-transform duration-150 ${
                                momentOpen ? 'translate-x-0.5 text-[#1F1F1F]' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>

                          <AnimatePresence>
                            {momentOpen && (
                              <motion.div
                                role="menu"
                                aria-label="Pilih Momen Pemakaian"
                                initial={{ opacity: 0, x: -6 }}
                                animate={{
                                  opacity: 1,
                                  x: 0,
                                  transition: { duration: 0.15, ease: [0.16, 1, 0.3, 1] },
                                }}
                                exit={{
                                  opacity: 0,
                                  x: -4,
                                  transition: { duration: 0.1, ease: 'easeOut' },
                                }}
                                className="absolute left-full top-0 pl-2 w-56 z-50"
                              >
                                <div className="bg-white border border-[#E1E1E1] rounded-2xl fazch-popover p-2 space-y-0.5">
                                  {OCCASION_ENTRIES.map((occ) => (
                                    <Link
                                      key={occ.key}
                                      role="menuitem"
                                      to={`/katalog?momen=${occ.key}`}
                                      onClick={() => {
                                        setMomentOpen(false);
                                        setMegaOpen(false);
                                      }}
                                      className="flex items-center min-h-[44px] px-3.5 rounded-xl text-[13px] font-medium text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors"
                                    >
                                      {occ.label}
                                    </Link>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        <div className="pt-1 mt-1 border-t border-[#EEEEEE]">
                          <Link
                            to="/katalog"
                            onMouseEnter={() => {
                              momentOpenedByHoverRef.current = false;
                              setMomentOpen(false);
                            }}
                            onFocus={() => setMomentOpen(false)}
                            onClick={() => setMegaOpen(false)}
                            className="flex items-center justify-between min-h-[44px] px-3.5 rounded-xl text-sm font-semibold text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors"
                          >
                            <span>Lihat semua</span>
                            <ArrowRight className="h-3.5 w-3.5 text-[#707070]" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                to="/tentang"
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] ${
                  pathname === '/tentang' ? 'text-[#1F1F1F] font-semibold' : ''
                }`}
              >
                <span>Tentang Kami</span>
                {pathname === '/tentang' && (
                  <motion.span
                    layoutId="header-nav-underline"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1F1F1F]"
                  />
                )}
              </Link>

              <Link
                to="/kontak"
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] ${
                  pathname === '/kontak' ? 'text-[#1F1F1F] font-semibold' : ''
                }`}
              >
                <span>Kontak Kami</span>
                {pathname === '/kontak' && (
                  <motion.span
                    layoutId="header-nav-underline"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1F1F1F]"
                  />
                )}
              </Link>

              <Link
                to="/blog"
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[#1F1F1F] ${
                  pathname.startsWith('/blog') ? 'text-[#1F1F1F] font-semibold' : ''
                }`}
              >
                <span>Blog</span>
                {pathname.startsWith('/blog') && (
                  <motion.span
                    layoutId="header-nav-underline"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1F1F1F]"
                  />
                )}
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
                {showDashboard ? ownerLogout : userProfile ? (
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
                          width={28}
                          height={28}
                          className="h-7 w-7 rounded-full object-cover border border-[#E1E1E1]"
                        />
                      ) : (
                        <User className="h-[19px] w-[19px] stroke-[1.75]" aria-hidden="true" />
                      )}
                    </button>
                    <AnimatePresence>
                      {accountMenuOpen && (
                        <motion.div
                          role="menu"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.15, ease: [0.16, 1, 0.3, 1] },
                          }}
                          exit={{
                            opacity: 0,
                            y: 3,
                            transition: { duration: 0.1, ease: 'easeOut' },
                          }}
                          className="absolute right-0 top-full mt-3 w-64 bg-white border border-[#E1E1E1] rounded-2xl fazch-popover p-4 space-y-3"
                        >
                          <div className="pb-3 border-b border-[#EEEEEE] flex items-center gap-3">
                            {userProfile.avatarUrl ? (
                              <img
                                src={userProfile.avatarUrl}
                                alt={userProfile.fullName}
                                width={36}
                                height={36}
                                className="h-9 w-9 rounded-full object-cover border border-[#E1E1E1] shrink-0"
                              />
                            ) : (
                              <span className="h-9 w-9 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold flex items-center justify-center shrink-0">
                                {userProfile.fullName.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <span className="block font-display text-sm font-semibold text-[#1F1F1F] truncate">
                                Halo, {userProfile.fullName}
                              </span>
                              <span
                                className="block text-xs text-[#707070] truncate"
                                title={userProfile.email}
                              >
                                {userProfile.email}
                              </span>
                            </div>
                          </div>
                          <div className="space-y-0.5">
                            <Link
                              to="/akun?tab=profile"
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                            >
                              <User className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                              <span>Profil</span>
                            </Link>
                            <Link
                              to="/akun?tab=orders"
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                            >
                              <Package className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                              <span>Pesanan Saya</span>
                            </Link>
                            <Link
                              to="/akun?tab=wishlist"
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center justify-between gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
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
                            <Link
                              to="/akun?tab=password"
                              role="menuitem"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-sm text-[#1F1F1F] hover:bg-[#F5F5F5]"
                            >
                              <KeyRound className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
                              <span>Ubah Kata Sandi</span>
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
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                ) : (
                  <Link
                    to={signIn}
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

              {/* Mobile Burger Toggle on Right (<= 768px) with Cart Badge */}
              <button
                type="button"
                aria-label={
                  mobileMenuOpen
                    ? 'Tutup menu navigasi'
                    : cartCount > 0
                      ? `Buka menu navigasi (${cartCount} item di keranjang)`
                      : 'Buka menu navigasi'
                }
                aria-expanded={mobileMenuOpen}
                onClick={() => {
                  setSearchOpen(false);
                  setMobileMenuOpen((v) => !v);
                }}
                className="md:hidden relative h-11 w-11 -mr-2 inline-flex items-center justify-center rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
                {!mobileMenuOpen && cartCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold tabular-nums inline-flex items-center justify-center">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
          {showDashboard && (
            <div className="hidden border-t border-[#EEEEEE] md:block">
              <div className="mx-auto flex max-w-7xl justify-end px-8 lg:px-12">
                <a href="/admin/kembali" className={`inline-flex gap-1.5 ${dashboardLinkStyle}`}>
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Kembali ke Dashboard</span>
                </a>
              </div>
            </div>
          )}
        </header>
      </div>

      {/* Search Overlay rendered OUTSIDE <header className="... backdrop-blur"> so fixed inset-0 is viewport-scoped */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Cari produk FAZCH"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] px-4 pt-6 sm:pt-12 pb-8 overflow-y-auto overscroll-contain"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSearchOpen(false);
            }}
          >
            <motion.div
              ref={searchDialogRef}
              tabIndex={-1}
              initial={{ opacity: 0, y: -8 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
              }}
              exit={{
                opacity: 0,
                y: -6,
                transition: { duration: 0.12, ease: 'easeOut' },
              }}
              className="max-w-3xl mx-auto bg-white border border-[#E1E1E1] rounded-2xl fazch-popover overflow-hidden focus:outline-none"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center gap-2.5 px-4 sm:px-5 py-3 border-b border-[#EEEEEE]"
              >
                <Search className="h-4 w-4 text-[#707070] shrink-0" aria-hidden="true" />
                <label htmlFor="header-search-input" className="sr-only">
                  Kata kunci pencarian produk
                </label>
                <input
                  id="header-search-input"
                  ref={searchRef}
                  name="q"
                  type="search"
                  autoComplete="off"
                  spellCheck={false}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari koko linen, kurta, atau baju anak…"
                  className="flex-1 min-w-0 h-11 bg-transparent text-sm text-[#1F1F1F] placeholder:text-[#707070] appearance-none rounded-md focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                />
                <button
                  type="submit"
                  className="h-11 px-5 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black cursor-pointer whitespace-nowrap"
                >
                  Cari
                </button>
                <button
                  type="button"
                  aria-label="Tutup pencarian"
                  onClick={() => setSearchOpen(false)}
                  className="h-11 w-11 -mr-1.5 inline-flex items-center justify-center rounded-full text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              <div className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 pb-3">
                  <p className="text-xs font-semibold text-[#403F3F]">
                    {debouncedQuery.length >= 2 ? 'Saran Produk' : 'Produk Populer'}
                  </p>
                  <Link
                    to="/katalog"
                    onClick={() => setSearchOpen(false)}
                    className="text-xs font-medium text-[#1F1F1F] hover:underline"
                  >
                    Lihat Semua
                  </Link>
                </div>

                {debouncedQuery.length >= 2 ? (
                  searchSuggestions.length === 0 ? (
                    <p className="py-4 text-sm text-[#707070]">
                      Tidak ada saran produk untuk “{debouncedQuery}”. Tekan Enter untuk melihat katalog.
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
                            width={72}
                            height={88}
                            className="h-12 w-10 rounded-lg object-cover object-top bg-[#F5F5F5] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[#1F1F1F] truncate">{p.name}</p>
                            <p className="text-xs text-[#707070] truncate">{p.collectionLabel}</p>
                          </div>
                          <span className="text-xs font-semibold text-[#1F1F1F] tabular-nums shrink-0">
                            {formatRupiah(p.basePrice)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                    {featuredSearchProducts.map((p) => (
                      <Link
                        key={p.id}
                        to={`/produk/${p.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="group rounded-xl overflow-hidden bg-[#F5F5F5] hover:bg-[#EEEEEE] transition-colors flex flex-col"
                      >
                        <div className="aspect-[4/5] bg-[#EAEAEA] overflow-hidden">
                          <SafeImage
                            src={p.images[0]?.url}
                            alt={p.name}
                            width={400}
                            height={500}
                            className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        </div>
                        <div className="p-2.5 space-y-0.5">
                          <p className="font-display text-xs sm:text-sm font-semibold text-[#1F1F1F] truncate">
                            {p.name}
                          </p>
                          <p className="text-xs font-medium text-[#4B4B4B] tabular-nums">
                            {formatRupiah(p.basePrice)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Navigation Drawer rendered OUTSIDE <header className="... backdrop-blur"> (R1.4) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi seluler"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 z-50 bg-black/45 flex justify-end md:hidden overscroll-contain"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <motion.nav
              ref={mobileDrawerRef}
              tabIndex={-1}
              aria-label="Navigasi seluler"
              initial={{ x: 28, opacity: 0.9 }}
              animate={{
                x: 0,
                opacity: 1,
                transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
              }}
              exit={{
                x: 28,
                opacity: 0,
                transition: { duration: 0.12, ease: 'easeOut' },
              }}
              className="w-full max-w-[340px] h-dvh max-h-dvh bg-white border-l border-[#E1E1E1] flex flex-col justify-between overflow-y-auto overscroll-contain focus:outline-none"
            >
              <div>
                {/* Drawer Header */}
                <div className="flex items-center justify-between px-6 h-16 border-b border-[#EEEEEE]">
                  <Link
                    to="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-w-0 py-1"
                    title={settings.storeName}
                  >
                    <FazchLogo name={settings.storeName} className="block truncate text-xl" />
                  </Link>
                  <button
                    type="button"
                    aria-label="Tutup menu navigasi"
                    onClick={() => setMobileMenuOpen(false)}
                    className="h-11 w-11 -mr-2 shrink-0 rounded-full inline-flex items-center justify-center text-[#1F1F1F] hover:bg-[#F5F5F5] cursor-pointer"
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
                      <p className="text-xs font-semibold text-[#707070] mb-1.5">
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
                        <div>
                          <button
                            type="button"
                            aria-expanded={mobileMomentOpen}
                            onClick={() => setMobileMomentOpen((v) => !v)}
                            className="w-full flex items-center justify-between min-h-[44px] text-[15px] font-medium text-[#1F1F1F] cursor-pointer"
                          >
                            <span>Moment</span>
                            <ChevronDown
                              className={`h-4 w-4 text-[#707070] transition-transform duration-150 ${
                                mobileMomentOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                          <AnimatePresence initial={false}>
                            {mobileMomentOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{
                                  height: 'auto',
                                  opacity: 1,
                                  transition: { duration: 0.16, ease: [0.16, 1, 0.3, 1] },
                                }}
                                exit={{
                                  height: 0,
                                  opacity: 0,
                                  transition: { duration: 0.12, ease: 'easeOut' },
                                }}
                                className="pl-3 space-y-0.5 overflow-hidden"
                              >
                                {OCCASION_ENTRIES.map((occ) => (
                                  <Link
                                    key={occ.key}
                                    to={`/katalog?momen=${occ.key}`}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="flex items-center min-h-[44px] text-sm text-[#4B4B4B] hover:text-[#1F1F1F]"
                                  >
                                    {occ.label}
                                  </Link>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                        <Link
                          to="/katalog"
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center justify-between min-h-[44px] text-[15px] font-semibold text-[#1F1F1F] hover:opacity-70"
                        >
                          <span>Lihat semua</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#707070]" aria-hidden="true" />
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

                    {showDashboard && (
                      <a
                        href="/admin/kembali"
                        className="w-full min-h-[44px] px-3.5 rounded-full hover:bg-[#F5F5F5] flex items-center gap-3 text-sm font-medium text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] transition-colors"
                      >
                        <ArrowLeft className="h-[18px] w-[18px] stroke-[1.75] shrink-0" aria-hidden="true" />
                        <span>Kembali ke Dashboard</span>
                      </a>
                    )}

                    {showDashboard ? ownerLogout : <Link
                      to={userProfile ? '/akun' : signIn}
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
                    </Link>}
                  </div>
                </div>
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
