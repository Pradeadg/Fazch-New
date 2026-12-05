import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Camera, Copy, Heart, LogOut, MapPin, RefreshCw, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { formatDateIndo, formatRupiah } from '../utils/format';
import { changePasswordSchema, IMAGE_UPLOAD_MAX_BYTES, loginSchema, registerSchema } from '../utils/schemas';
import type { Order, ShippingArea } from '../types/fazch';
import { FazchLogo } from '../components/layout/TrustBand';
import { AreaSearchInput } from '../components/shop/AreaSearchInput';
import { ProductCard } from '../components/shop/ProductCard';
import { Button, ConfirmDialog, EmptyState, PasswordInput, Skeleton } from '../components/ui/Primitives';

type AccountTab = 'profile' | 'password' | 'orders' | 'wishlist';
const VALID_TABS: AccountTab[] = ['profile', 'password', 'orders', 'wishlist'];

export function AccountPage() {
  const { navigate, searchParams, setQueryParams } = useRouter();
  const {
    authToken,
    userProfile,
    setUserProfile,
    loginUser,
    registerUser,
    logoutUser,
    wishlist,
    products,
    showToast,
  } = useStore();

  const initialTab = (searchParams.get('tab') as AccountTab) || 'profile';
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [tab, setTab] = useState<AccountTab>(
    VALID_TABS.includes(initialTab) ? initialTab : 'profile'
  );

  // Login / Register state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [authFieldErrors, setAuthFieldErrors] = useState<Record<string, string>>({});
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Profile edit + Avatar
  const [editName, setEditName] = useState(userProfile?.fullName || '');
  const [editPhone, setEditPhone] = useState(userProfile?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);

  // Address form + Delete confirmation
  const [addrLabel, setAddrLabel] = useState('Rumah');
  const [addrArea, setAddrArea] = useState<ShippingArea | null>(null);
  const [addrStreet, setAddrStreet] = useState('');
  const [addingAddr, setAddingAddr] = useState(false);
  const [confirmDeleteAddrId, setConfirmDeleteAddrId] = useState<string | null>(null);
  const [deletingAddr, setDeletingAddr] = useState(false);

  // Password change
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passErrors, setPassErrors] = useState<Record<string, string>>({});
  const [changingPass, setChangingPass] = useState(false);

  // Orders list
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  useEffect(() => {
    const qTab = searchParams.get('tab') as AccountTab | null;
    if (qTab && VALID_TABS.includes(qTab)) {
      setTab(qTab);
    }
  }, [searchParams]);

  const selectTab = (next: AccountTab) => {
    setTab(next);
    setQueryParams({ tab: next }, false);
  };

  const savedWishlistProducts = useMemo(
    () =>
      wishlist
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [wishlist, products]
  );

  useEffect(() => {
    if (userProfile) {
      setEditName(userProfile.fullName);
      setEditPhone(userProfile.phone);
    }
  }, [userProfile]);

  const fetchOrders = useCallback(async () => {
    if (!authToken) return;
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const res = await fetch('/api/auth/orders', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setOrdersError(data.message || 'Gagal memuat riwayat pesanan.');
        return;
      }
      setMyOrders(data.orders || []);
    } catch {
      setOrdersError('Koneksi bermasalah saat memuat riwayat pesanan.');
    } finally {
      setLoadingOrders(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (authToken && tab === 'orders') {
      void fetchOrders();
    }
  }, [authToken, tab, fetchOrders]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErr(null);
    setAuthFieldErrors({});

    const collectFieldErrors = (issues: Array<{ path: PropertyKey[]; message: string }>) => {
      const next: Record<string, string> = {};
      for (const issue of issues) {
        const key = String(issue.path[0] || 'form');
        if (!next[key]) next[key] = issue.message;
      }
      return next;
    };

    if (authMode === 'login') {
      const parsed = loginSchema.safeParse({ email, password });
      if (!parsed.success) {
        setAuthFieldErrors(collectFieldErrors(parsed.error.issues));
        return;
      }
      setAuthLoading(true);
      const res = await loginUser(parsed.data.email, parsed.data.password);
      setAuthLoading(false);
      if (!res.ok) setAuthErr(res.error || 'Gagal masuk.');
    } else {
      const parsed = registerSchema.safeParse({ fullName, email, phone, password });
      if (!parsed.success) {
        setAuthFieldErrors(collectFieldErrors(parsed.error.issues));
        return;
      }
      setAuthLoading(true);
      const res = await registerUser(parsed.data);
      setAuthLoading(false);
      if (!res.ok) setAuthErr(res.error || 'Gagal mendaftar.');
    }
  };

  const clearAuthFieldError = (field: string) => {
    setAuthFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !authToken) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      showToast('Format foto profil harus JPEG, PNG, atau WebP.', 'error');
      return;
    }
    if (file.size > IMAGE_UPLOAD_MAX_BYTES) {
      showToast('Ukuran foto profil maksimal 5 MB.', 'error');
      return;
    }

    setAvatarLoading(true);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/auth/avatar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          dataBase64,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Gagal mengunggah foto profil.', 'error');
        return;
      }
      setUserProfile(data.profile);
      showToast('Foto profil berhasil diperbarui.', 'success');
    } catch {
      showToast('Gagal mengunggah foto profil.', 'error');
    } finally {
      setAvatarLoading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!authToken) return;
    setAvatarLoading(true);
    try {
      const res = await fetch('/api/auth/avatar', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Gagal menghapus foto profil.', 'error');
        return;
      }
      setUserProfile(data.profile);
      showToast('Foto profil dihapus.', 'info');
    } catch {
      showToast('Foto profil belum terhapus. Periksa koneksi internet lalu coba lagi.', 'error');
    } finally {
      setAvatarLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSavingProfile(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ fullName: editName, phone: editPhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Gagal memperbarui profil.', 'error');
        return;
      }
      setUserProfile(data.profile);
      showToast('Profil berhasil diperbarui.', 'success');
    } catch {
      showToast('Profil belum tersimpan. Periksa koneksi internet lalu coba lagi.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !userProfile || !addrArea || addrStreet.trim().length < 10) {
      showToast('Pilih area dan masukkan alamat lengkap minimal 10 karakter.', 'error');
      return;
    }
    setAddingAddr(true);
    try {
      const res = await fetch('/api/auth/addresses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          label: addrLabel || 'Rumah',
          recipientName: userProfile.fullName,
          phone: userProfile.phone,
          areaCode: addrArea.code,
          areaLabel: addrArea.label,
          city: addrArea.city,
          district: addrArea.district,
          postalCode: addrArea.postalCode,
          streetAddress: addrStreet.trim(),
          isDefault: userProfile.addresses.length === 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Gagal menambah alamat.', 'error');
        return;
      }
      setUserProfile(data.profile);
      setAddrArea(null);
      setAddrStreet('');
      showToast('Alamat baru tersimpan.', 'success');
    } catch {
      showToast('Alamat belum tersimpan. Periksa koneksi internet lalu coba lagi; isian kamu tetap di sini.', 'error');
    } finally {
      setAddingAddr(false);
    }
  };

  const handleConfirmDeleteAddress = async () => {
    if (!authToken || !confirmDeleteAddrId) return;
    setDeletingAddr(true);
    try {
      const res = await fetch(`/api/auth/addresses/${confirmDeleteAddrId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.profile) {
        setUserProfile(data.profile);
        showToast('Alamat dihapus.', 'info');
      } else {
        showToast(data.message || 'Gagal menghapus alamat.', 'error');
      }
    } catch {
      showToast('Alamat belum terhapus. Periksa koneksi internet lalu coba lagi.', 'error');
    } finally {
      setDeletingAddr(false);
      setConfirmDeleteAddrId(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    const parsed = changePasswordSchema.safeParse({
      currentPassword: curPass,
      newPassword: newPass,
      confirmPassword: confirmPass,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0] || 'form')] = i.message;
      setPassErrors(errs);
      return;
    }
    setPassErrors({});
    setChangingPass(true);
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        setPassErrors(data.fields || { currentPassword: data.message });
        return;
      }
      setCurPass('');
      setNewPass('');
      setConfirmPass('');
      showToast('Kata sandi berhasil diperbarui.', 'success');
    } catch {
      showToast('Kata sandi belum berubah. Periksa koneksi internet lalu coba lagi.', 'error');
    } finally {
      setChangingPass(false);
    }
  };

  const handleCopyResi = async (resi: string) => {
    try {
      await navigator.clipboard.writeText(resi);
      showToast('Nomor resi berhasil disalin.', 'success');
    } catch {
      showToast(`Nomor resi: ${resi}`, 'info');
    }
  };

  // Unauthenticated view (R14.1 — Minimal D2C sign-in/join flow)
  if (!userProfile) {
    const minimalInputClass = (hasError?: boolean) =>
      `w-full h-11 px-3.5 rounded-xl bg-white border text-sm text-[#1F1F1F] placeholder:text-[#707070] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]/25 focus-visible:ring-offset-0 ${
        hasError ? 'border-[#C62828] focus:border-[#C62828]' : 'border-[#D9D9D9] focus:border-[#1F1F1F]'
      }`;

    return (
      <div className="max-w-[440px] mx-auto px-5 sm:px-6 py-12 md:py-16">
        <div className="space-y-6">
          {/* Brand Mark + Dynamic Concise Headline */}
          <div className="space-y-3">
            <FazchLogo className="text-lg" />
            <div className="space-y-1">
              <h1 className="font-display text-[28px] leading-[34px] sm:text-[32px] sm:leading-[38px] font-semibold tracking-tight text-[#1F1F1F]">
                {authMode === 'login' ? 'Masuk' : 'Buat Akun'}
              </h1>
              <p className="text-sm text-[#707070]">
                {authMode === 'login'
                  ? 'Akses riwayat pesanan, alamat, dan wishlist kamu.'
                  : 'Simpan wishlist, alamat, dan riwayat pesanan di satu akun.'}
              </p>
            </div>
          </div>

          {/* Minimal Mode Switch */}
          <div role="tablist" aria-label="Mode autentikasi" className="grid grid-cols-2 border-b border-[#E1E1E1]">
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              onClick={() => {
                setAuthMode('login');
                setAuthErr(null);
                setAuthFieldErrors({});
              }}
              className={`relative min-h-[44px] pb-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                authMode === 'login' ? 'text-[#1F1F1F]' : 'text-[#707070] hover:text-[#1F1F1F]'
              }`}
            >
              Masuk
              {authMode === 'login' && (
                <motion.span
                  layoutId="auth-mode-indicator"
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1F1F1F]"
                />
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              onClick={() => {
                setAuthMode('register');
                setAuthErr(null);
                setAuthFieldErrors({});
              }}
              className={`relative min-h-[44px] pb-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                authMode === 'register' ? 'text-[#1F1F1F]' : 'text-[#707070] hover:text-[#1F1F1F]'
              }`}
            >
              Buat Akun
              {authMode === 'register' && (
                <motion.span
                  layoutId="auth-mode-indicator"
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1F1F1F]"
                />
              )}
            </button>
          </div>

          {/* Borderless Minimal Form */}
          <form onSubmit={handleAuthSubmit} noValidate className="space-y-4">
            <AnimatePresence mode="wait" initial={false}>
              {authMode === 'register' && (
                <motion.div
                  key="register-fields"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                >
                  <div>
                    <label htmlFor="acc-name" className="block text-xs font-medium text-[#403F3F] mb-1.5">
                      Nama Lengkap
                    </label>
                    <input
                      id="acc-name"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearAuthFieldError('fullName');
                      }}
                      placeholder="Ahmad Fauzi…"
                      aria-invalid={Boolean(authFieldErrors.fullName)}
                      aria-describedby={authFieldErrors.fullName ? 'acc-name-err' : undefined}
                      className={minimalInputClass(Boolean(authFieldErrors.fullName))}
                    />
                    {authFieldErrors.fullName && (
                      <p id="acc-name-err" role="alert" className="mt-1.5 text-xs text-[#C62828] font-medium">
                        {authFieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="acc-phone" className="block text-xs font-medium text-[#403F3F] mb-1.5">
                      Nomor WhatsApp
                    </label>
                    <input
                      id="acc-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      spellCheck={false}
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearAuthFieldError('phone');
                      }}
                      placeholder="081234567890"
                      aria-invalid={Boolean(authFieldErrors.phone)}
                      aria-describedby={authFieldErrors.phone ? 'acc-phone-err' : undefined}
                      className={`${minimalInputClass(Boolean(authFieldErrors.phone))} tabular-nums`}
                    />
                    {authFieldErrors.phone && (
                      <p id="acc-phone-err" role="alert" className="mt-1.5 text-xs text-[#C62828] font-medium">
                        {authFieldErrors.phone}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label htmlFor="acc-email" className="block text-xs font-medium text-[#403F3F] mb-1.5">
                Email
              </label>
              <input
                id="acc-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearAuthFieldError('email');
                }}
                placeholder="nama@email.com"
                aria-invalid={Boolean(authFieldErrors.email)}
                aria-describedby={authFieldErrors.email ? 'acc-email-err' : undefined}
                className={minimalInputClass(Boolean(authFieldErrors.email))}
              />
              {authFieldErrors.email && (
                <p id="acc-email-err" role="alert" className="mt-1.5 text-xs text-[#C62828] font-medium">
                  {authFieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="acc-password" className="block text-xs font-medium text-[#403F3F] mb-1.5">
                Kata Sandi
              </label>
              <PasswordInput
                id="acc-password"
                name="password"
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearAuthFieldError('password');
                }}
                placeholder={authMode === 'login' ? 'Kata sandi kamu…' : 'Min. 8 karakter…'}
                toggleLabel="kata sandi"
                aria-invalid={Boolean(authFieldErrors.password)}
                aria-describedby={authFieldErrors.password ? 'acc-password-err' : undefined}
                inputClassName={`w-full h-11 pl-3.5 pr-12 rounded-xl bg-white border text-sm text-[#1F1F1F] placeholder:text-[#707070] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]/25 focus-visible:ring-offset-0 ${
                  authFieldErrors.password
                    ? 'border-[#C62828] focus:border-[#C62828]'
                    : 'border-[#D9D9D9] focus:border-[#1F1F1F]'
                }`}
              />
              {authFieldErrors.password && (
                <p id="acc-password-err" role="alert" className="mt-1.5 text-xs text-[#C62828] font-medium">
                  {authFieldErrors.password}
                </p>
              )}
            </div>

            {authErr && (
              <div
                role="alert"
                className="px-4 py-3 rounded-xl bg-[#FDECEC] border border-[#C62828]/30 text-xs text-[#C62828] font-medium"
              >
                {authErr}
              </div>
            )}

            <div className="pt-1">
              <Button type="submit" variant="primary" size="lg" fullWidth loading={authLoading}>
                {authMode === 'login' ? 'Masuk' : 'Buat Akun'}
              </Button>
            </div>
          </form>

          <p className="text-xs text-[#707070]">
            Dengan melanjutkan, kamu menyetujui{' '}
            <Link to="/privasi" className="text-[#1F1F1F] underline underline-offset-2 hover:opacity-75">
              Kebijakan Privasi
            </Link>
            .
          </p>
        </div>
      </div>
    );
  }

  const initials = userProfile.fullName
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Authenticated view (Profil, Ubah Kata Sandi, Pesanan Saya, Wishlist Saya, Keluar)
  const mobileTabItems: Array<{ id: AccountTab; label: string }> = [
    { id: 'profile', label: 'Profil' },
    { id: 'orders', label: 'Pesanan Saya' },
    { id: 'wishlist', label: `Wishlist (${savedWishlistProducts.length})` },
    { id: 'password', label: 'Kata Sandi' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 lg:px-12 py-10 md:py-14">
      {/* Mobile Horizontal Scroll Tab Bar (< lg) */}
      <div
        role="tablist"
        aria-label="Navigasi akun"
        className="lg:hidden flex items-center gap-2 flex-nowrap overflow-x-auto snap-x snap-mandatory pb-4 mb-6 border-b border-[#EEEEEE] -mx-4 px-4"
      >
        {mobileTabItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(item.id)}
              className={`relative shrink-0 snap-start whitespace-nowrap min-h-[44px] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-[#FAFAFA]'
                  : 'bg-[#F5F5F5] text-[#4B4B4B] hover:text-[#1F1F1F]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="account-mobile-tab"
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 rounded-full bg-[#1F1F1F]"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={logoutUser}
          className="shrink-0 snap-start whitespace-nowrap min-h-[44px] px-4 rounded-full border border-[#C62828]/30 text-xs font-semibold text-[#C62828] hover:bg-[#FDECEC]/60 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Desktop Grouped Left Sidebar (>= lg) */}
        <aside className="hidden lg:block lg:col-span-3 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#707070] px-3 mb-2">Pengaturan</p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => selectTab('profile')}
                className={`relative w-full min-h-[44px] px-3.5 rounded-full text-left text-sm cursor-pointer transition-colors ${
                  tab === 'profile'
                    ? 'text-[#1F1F1F] font-semibold'
                    : 'text-[#4B4B4B] hover:bg-[#FAFAFA]'
                }`}
              >
                {tab === 'profile' && (
                  <motion.span
                    layoutId="account-desktop-tab"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-full bg-[#F5F5F5]"
                  />
                )}
                <span className="relative z-10">Profil</span>
              </button>
              <button
                type="button"
                onClick={() => selectTab('password')}
                className={`relative w-full min-h-[44px] px-3.5 rounded-full text-left text-sm cursor-pointer transition-colors ${
                  tab === 'password'
                    ? 'text-[#1F1F1F] font-semibold'
                    : 'text-[#4B4B4B] hover:bg-[#FAFAFA]'
                }`}
              >
                {tab === 'password' && (
                  <motion.span
                    layoutId="account-desktop-tab"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-full bg-[#F5F5F5]"
                  />
                )}
                <span className="relative z-10">Ubah Kata Sandi</span>
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#707070] px-3 mb-2">Belanja</p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => selectTab('orders')}
                className={`relative w-full min-h-[44px] px-3.5 rounded-full text-left text-sm cursor-pointer transition-colors ${
                  tab === 'orders'
                    ? 'text-[#1F1F1F] font-semibold'
                    : 'text-[#4B4B4B] hover:bg-[#FAFAFA]'
                }`}
              >
                {tab === 'orders' && (
                  <motion.span
                    layoutId="account-desktop-tab"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-full bg-[#F5F5F5]"
                  />
                )}
                <span className="relative z-10">Pesanan Saya</span>
              </button>
              <button
                type="button"
                onClick={() => selectTab('wishlist')}
                className={`relative w-full min-h-[44px] px-3.5 rounded-full text-left text-sm flex items-center justify-between cursor-pointer transition-colors ${
                  tab === 'wishlist'
                    ? 'text-[#1F1F1F] font-semibold'
                    : 'text-[#4B4B4B] hover:bg-[#FAFAFA]'
                }`}
              >
                {tab === 'wishlist' && (
                  <motion.span
                    layoutId="account-desktop-tab"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-full bg-[#F5F5F5]"
                  />
                )}
                <span className="relative z-10">Wishlist Saya</span>
                {savedWishlistProducts.length > 0 && (
                  <span className="relative z-10 text-xs text-[#707070] tabular-nums">
                    {savedWishlistProducts.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-[#EEEEEE]">
            <button
              type="button"
              onClick={logoutUser}
              className="w-full min-h-[44px] px-3.5 rounded-full flex items-center gap-2 text-sm font-medium text-[#C62828] hover:bg-[#FDECEC]/60 cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="lg:col-span-9 space-y-10 min-w-0">
          {tab === 'profile' && (
            <>
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Profil Kamu</h1>
                  <p className="text-xs text-[#707070] mt-1">
                    Perbarui foto profil, informasi kontak, dan alamat pengiriman kamu di sini.
                  </p>
                </div>

                {/* Avatar Upload / Remove (<= 5 MB, JPEG/PNG/WebP) */}
                <div className="flex flex-wrap items-center gap-5 p-5 rounded-2xl bg-[#F5F5F5]">
                  <div className="h-20 w-20 rounded-full overflow-hidden bg-[#1F1F1F] text-[#FAFAFA] flex items-center justify-center shrink-0 border border-[#E1E1E1]">
                    {userProfile.avatarUrl ? (
                      <img
                        src={userProfile.avatarUrl}
                        alt={`Foto profil ${userProfile.fullName}`}
                        width={80}
                        height={80}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-xl font-semibold">{initials || 'FZ'}</span>
                    )}
                  </div>

                  <div className="space-y-2 flex-1 min-w-[200px]">
                    <p className="text-sm font-semibold text-[#1F1F1F]">Foto Profil</p>
                    <p className="text-xs text-[#707070]">
                      Format JPEG, PNG, atau WebP dengan ukuran maksimal 5 MB.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <label
                        className={`min-h-[44px] px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold inline-flex items-center gap-2 hover:bg-black transition-colors ${
                          avatarLoading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                        }`}
                      >
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {avatarLoading
                            ? 'Mengunggah…'
                            : userProfile.avatarUrl
                              ? 'Ubah Foto'
                              : 'Unggah Foto'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={avatarLoading}
                          onChange={(e) => void handleAvatarUpload(e)}
                          className="sr-only"
                        />
                      </label>

                      {userProfile.avatarUrl && (
                        <button
                          type="button"
                          disabled={avatarLoading}
                          onClick={() => void handleRemoveAvatar()}
                          className="min-h-[44px] px-4 rounded-full border border-[#E1E1E1] bg-white text-xs font-medium text-[#C62828] hover:border-[#C62828] disabled:opacity-50 cursor-pointer"
                        >
                          Hapus Foto
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-5">
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                        Nama Lengkap
                      </label>
                      <input
                        id="prof-name"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full h-11 px-4 rounded-full bg-white border border-[#E1E1E1] focus:border-[#1F1F1F] text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-email" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                        Email
                      </label>
                      <input
                        id="prof-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        spellCheck={false}
                        value={userProfile.email}
                        disabled
                        className="w-full h-11 px-4 rounded-full bg-[#F5F5F5] border border-[#E1E1E1] text-sm text-[#707070]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-phone" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                        No. Telp / WhatsApp
                      </label>
                      <input
                        id="prof-phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        spellCheck={false}
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full h-11 px-4 rounded-full bg-white border border-[#E1E1E1] focus:border-[#1F1F1F] text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <Button type="submit" variant="primary" size="sm" loading={savingProfile}>
                    Simpan
                  </Button>
                </form>
              </div>

              {/* Saved Addresses CRUD (R14.3) */}
              <div className="pt-8 border-t border-[#EEEEEE] space-y-5 max-w-2xl">
                <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
                  Alamat Tersimpan
                </h2>

                {userProfile.addresses.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {userProfile.addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="p-4 rounded-2xl bg-[#F5F5F5] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-[#1F1F1F] inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {addr.label}
                            </span>
                            {addr.isDefault && (
                              <span className="text-xs font-medium text-[#2E7D5B]">Utama</span>
                            )}
                          </div>
                          <p className="text-xs text-[#4B4B4B]">{addr.streetAddress}</p>
                          <p className="text-xs text-[#707070]">{addr.areaLabel}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAddrId(addr.id)}
                          className="self-start min-h-[44px] inline-flex items-center gap-1.5 text-xs text-[#C62828] hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus Alamat</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddAddress} className="space-y-3 pt-2">
                  <p className="text-sm font-semibold text-[#1F1F1F]">Tambah Alamat Baru</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="addr-label" className="block text-xs font-medium text-[#4B4B4B] mb-1">
                        Label
                      </label>
                      <input
                        id="addr-label"
                        name="addrLabel"
                        type="text"
                        autoComplete="off"
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value)}
                        placeholder="Rumah / Kantor…"
                        className="w-full h-11 px-4 rounded-full bg-white border border-[#E1E1E1] focus:border-[#1F1F1F] text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <AreaSearchInput
                        id="acc-area-search"
                        label="Kecamatan / Kota"
                        selectedLabel={addrArea?.label || ''}
                        onSelect={setAddrArea}
                        compact
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="addr-street" className="block text-xs font-medium text-[#4B4B4B] mb-1">
                      Alamat Lengkap
                    </label>
                    <textarea
                      id="addr-street"
                      name="streetAddress"
                      rows={2}
                      autoComplete="street-address"
                      value={addrStreet}
                      onChange={(e) => setAddrStreet(e.target.value)}
                      placeholder="Nama jalan, nomor rumah, RT/RW…"
                      className="w-full p-3.5 rounded-2xl bg-white border border-[#E1E1E1] focus:border-[#1F1F1F] text-sm"
                    />
                  </div>
                  <Button type="submit" variant="secondary" size="sm" loading={addingAddr}>
                    Simpan Alamat
                  </Button>
                </form>
              </div>
            </>
          )}

          {tab === 'password' && (
            <form onSubmit={handleChangePassword} noValidate className="space-y-5 max-w-xl">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
                  Ubah Kata Sandi
                </h1>
                <p className="text-xs text-[#707070] mt-1">
                  Pastikan kata sandi kamu panjang dan unik sehingga akun tetap aman.
                </p>
              </div>

              <div>
                <label htmlFor="cur-pass" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                  Kata Sandi Lama
                </label>
                <PasswordInput
                  id="cur-pass"
                  name="currentPassword"
                  autoComplete="current-password"
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  toggleLabel="kata sandi lama"
                  aria-invalid={Boolean(passErrors.currentPassword)}
                  aria-describedby={passErrors.currentPassword ? 'cur-pass-err' : undefined}
                />
                {passErrors.currentPassword && (
                  <p id="cur-pass-err" role="alert" className="mt-1 text-xs text-[#C62828]">
                    {passErrors.currentPassword}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="new-pass" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                  Kata Sandi Baru
                </label>
                <PasswordInput
                  id="new-pass"
                  name="newPassword"
                  autoComplete="new-password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  toggleLabel="kata sandi baru"
                  aria-invalid={Boolean(passErrors.newPassword)}
                  aria-describedby={passErrors.newPassword ? 'new-pass-err' : undefined}
                />
                {passErrors.newPassword && (
                  <p id="new-pass-err" role="alert" className="mt-1 text-xs text-[#C62828]">
                    {passErrors.newPassword}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="conf-pass" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                  Konfirmasi Kata Sandi
                </label>
                <PasswordInput
                  id="conf-pass"
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  toggleLabel="konfirmasi kata sandi"
                  aria-invalid={Boolean(passErrors.confirmPassword)}
                  aria-describedby={passErrors.confirmPassword ? 'conf-pass-err' : undefined}
                />
                {passErrors.confirmPassword && (
                  <p id="conf-pass-err" role="alert" className="mt-1 text-xs text-[#C62828]">
                    {passErrors.confirmPassword}
                  </p>
                )}
              </div>

              <Button type="submit" variant="primary" size="sm" loading={changingPass}>
                Simpan
              </Button>
            </form>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Pesanan Saya</h1>
                <p className="text-xs text-[#707070] mt-1">Riwayat transaksi yang terhubung dengan akun kamu.</p>
              </div>
              {loadingOrders ? (
                <div className="space-y-3" aria-busy="true" aria-label="Memuat riwayat pesanan">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : ordersError ? (
                <div role="alert" className="p-5 rounded-2xl bg-[#FDECEC] border border-[#F5C6C6] flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[#C62828] font-medium">{ordersError}</p>
                  <Button variant="secondary" size="sm" onClick={() => void fetchOrders()}>
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Coba Lagi</span>
                  </Button>
                </div>
              ) : myOrders.length === 0 ? (
                <EmptyState
                  title="Belum Ada Pesanan"
                  description="Pesanan yang kamu buat menggunakan akun atau nomor WhatsApp ini akan muncul di sini."
                  actionLabel="Mulai Belanja"
                  onAction={() => navigate('/katalog')}
                />
              ) : (
                <div className="space-y-3">
                  {myOrders.map((o) => (
                    <div
                      key={o.id}
                      className="p-5 rounded-2xl border border-[#E1E1E1] bg-white flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold text-sm text-[#1F1F1F] tabular-nums">
                          {o.orderNo}
                        </p>
                        <p className="text-xs text-[#707070]">
                          {formatDateIndo(o.createdAt)} · {o.items.length} item · Status:{' '}
                          <strong className="text-[#1F1F1F]">{o.status}</strong>
                        </p>
                        <p className="text-xs text-[#4B4B4B]">
                          {o.courier} {o.service}
                          {o.trackingNo ? (
                            <>
                              {' · Resi: '}
                              <span className="font-mono">{o.trackingNo}</span>
                            </>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-semibold text-sm tabular-nums">
                          {formatRupiah(o.total)}
                        </span>
                        <Link
                          to={`/lacak?orderNo=${encodeURIComponent(o.orderNo)}&phone=${encodeURIComponent(
                            o.customerPhone || userProfile.phone
                          )}`}
                          className="min-h-[44px] px-3.5 rounded-full border border-[#E1E1E1] text-xs font-medium text-[#1F1F1F] hover:border-[#1F1F1F] inline-flex items-center"
                        >
                          Lacak
                        </Link>
                        {o.trackingNo && (
                          <button
                            type="button"
                            onClick={() => void handleCopyResi(o.trackingNo!)}
                            aria-label={`Salin resi ${o.trackingNo}`}
                            className="min-h-[44px] px-3.5 rounded-full border border-[#E1E1E1] text-xs font-medium text-[#1F1F1F] inline-flex items-center gap-1.5 hover:border-[#1F1F1F] cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Salin Resi</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Wishlist Saya</h1>
                <p className="text-xs text-[#707070] mt-1">
                  {savedWishlistProducts.length > 0
                    ? `Daftar busana pilihanmu (${savedWishlistProducts.length} produk tersimpan).`
                    : 'Simpan busana favorit kamu untuk dibeli kapan saja.'}
                </p>
              </div>
              {savedWishlistProducts.length === 0 ? (
                <EmptyState
                  icon={<Heart className="h-9 w-9 stroke-[1.5]" aria-hidden="true" />}
                  title="Wishlist Masih Kosong"
                  description="Ketuk ikon hati pada produk yang kamu sukai agar mudah ditemukan kembali nanti."
                  actionLabel="Jelajahi Koleksi"
                  onAction={() => navigate('/katalog')}
                />
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10 md:gap-x-7">
                  {savedWishlistProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteAddrId)}
        onClose={() => setConfirmDeleteAddrId(null)}
        title="Hapus Alamat Tersimpan?"
        description="Alamat yang dihapus tidak dapat dipulihkan dan harus dimasukkan ulang saat checkout berikutnya."
        confirmLabel="Ya, Hapus Alamat"
        loading={deletingAddr}
        onConfirm={handleConfirmDeleteAddress}
      />
    </div>
  );
}
