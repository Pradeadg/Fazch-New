import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Copy, LogOut, MapPin, RefreshCw, Trash2 } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { formatDateIndo, formatRupiah } from '../utils/format';
import { changePasswordSchema, IMAGE_UPLOAD_MAX_BYTES, loginSchema, registerSchema } from '../utils/schemas';
import type { Order, ShippingArea } from '../types/fazch';
import { AreaSearchInput } from '../components/shop/AreaSearchInput';
import { Button, ConfirmDialog, EmptyState, PasswordInput, Skeleton } from '../components/ui/Primitives';

type AccountTab = 'profile' | 'password' | 'orders';

export function AccountPage() {
  const { navigate, searchParams } = useRouter();
  const {
    authToken,
    userProfile,
    setUserProfile,
    loginUser,
    registerUser,
    logoutUser,
    showToast,
  } = useStore();

  const initialTab = (searchParams.get('tab') as AccountTab) || 'profile';
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [tab, setTab] = useState<AccountTab>(
    ['profile', 'password', 'orders'].includes(initialTab) ? initialTab : 'profile'
  );

  // Login / Register state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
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
    if (qTab && ['profile', 'password', 'orders'].includes(qTab)) {
      setTab(qTab);
    }
  }, [searchParams]);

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
    if (authMode === 'login') {
      const parsed = loginSchema.safeParse({ email, password });
      if (!parsed.success) {
        setAuthErr(parsed.error.issues[0]?.message || 'Periksa email dan kata sandi.');
        return;
      }
      setAuthLoading(true);
      const res = await loginUser(parsed.data.email, parsed.data.password);
      setAuthLoading(false);
      if (!res.ok) setAuthErr(res.error || 'Gagal masuk.');
    } else {
      const parsed = registerSchema.safeParse({ fullName, email, phone, password });
      if (!parsed.success) {
        setAuthErr(parsed.error.issues[0]?.message || 'Periksa isian pendaftaran.');
        return;
      }
      setAuthLoading(true);
      const res = await registerUser(parsed.data);
      setAuthLoading(false);
      if (!res.ok) setAuthErr(res.error || 'Gagal mendaftar.');
    }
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

  // Unauthenticated view (R14.1 — optional, never blocks guest checkout)
  if (!userProfile) {
    return (
      <div className="max-w-md mx-auto px-4 md:px-8 py-12 md:py-16 space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-semibold text-[#1F1F1F]">
            {authMode === 'login' ? 'Masuk ke Akun FAZCH' : 'Daftar Akun FAZCH'}
          </h1>
          <p className="text-sm text-[#707070] leading-relaxed">
            Akun bersifat opsional — Anda tetap bisa belanja dan melacak pesanan sebagai tamu. Masuk untuk menyinkronkan keranjang, wishlist, dan alamat.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-full bg-[#F5F5F5]">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setAuthErr(null);
            }}
            className={`min-h-[44px] px-5 rounded-full text-sm font-medium cursor-pointer ${
              authMode === 'login' ? 'bg-[#1F1F1F] text-[#FAFAFA]' : 'text-[#4B4B4B]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setAuthErr(null);
            }}
            className={`min-h-[44px] px-5 rounded-full text-sm font-medium cursor-pointer ${
              authMode === 'register' ? 'bg-[#1F1F1F] text-[#FAFAFA]' : 'text-[#4B4B4B]'
            }`}
          >
            Daftar Baru
          </button>
        </div>

        <form onSubmit={handleAuthSubmit} noValidate className="p-6 rounded-2xl border border-[#E1E1E1] bg-white space-y-4">
          {authMode === 'register' && (
            <>
              <div>
                <label htmlFor="acc-name" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="acc-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-11 px-4 rounded-full bg-white border border-[#E1E1E1] focus:border-[#1F1F1F] text-sm"
                />
              </div>
              <div>
                <label htmlFor="acc-phone" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                  Nomor WhatsApp
                </label>
                <input
                  id="acc-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full h-11 px-4 rounded-full bg-white border border-[#E1E1E1] focus:border-[#1F1F1F] text-sm tabular-nums"
                />
              </div>
            </>
          )}
          <div>
            <label htmlFor="acc-email" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
              Email
            </label>
            <input
              id="acc-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full h-11 px-4 rounded-full bg-white border border-[#E1E1E1] focus:border-[#1F1F1F] text-sm"
            />
          </div>
          <div>
            <label htmlFor="acc-password" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
              Kata Sandi
            </label>
            <PasswordInput
              id="acc-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              toggleLabel="kata sandi"
            />
          </div>

          {authErr && (
            <p role="alert" className="text-xs text-[#C62828] font-medium">
              {authErr}
            </p>
          )}

          <Button type="submit" variant="primary" fullWidth loading={authLoading}>
            {authMode === 'login' ? 'Masuk' : 'Buat Akun'}
          </Button>
        </form>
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
  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 lg:px-12 py-10 md:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Minimal Grouped Left Sidebar */}
        <aside className="lg:col-span-3 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#707070] px-3 mb-2">Pengaturan</p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setTab('profile')}
                className={`w-full min-h-[44px] px-3.5 rounded-full text-left text-sm cursor-pointer transition-colors ${
                  tab === 'profile'
                    ? 'bg-[#F5F5F5] text-[#1F1F1F] font-semibold'
                    : 'text-[#4B4B4B] hover:bg-[#FAFAFA]'
                }`}
              >
                Profil
              </button>
              <button
                type="button"
                onClick={() => setTab('password')}
                className={`w-full min-h-[44px] px-3.5 rounded-full text-left text-sm cursor-pointer transition-colors ${
                  tab === 'password'
                    ? 'bg-[#F5F5F5] text-[#1F1F1F] font-semibold'
                    : 'text-[#4B4B4B] hover:bg-[#FAFAFA]'
                }`}
              >
                Ubah Kata Sandi
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#707070] px-3 mb-2">Belanja</p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`w-full min-h-[44px] px-3.5 rounded-full text-left text-sm cursor-pointer transition-colors ${
                  tab === 'orders'
                    ? 'bg-[#F5F5F5] text-[#1F1F1F] font-semibold'
                    : 'text-[#4B4B4B] hover:bg-[#FAFAFA]'
                }`}
              >
                Pesanan Saya
              </button>
              <Link
                to="/wishlist"
                className="flex items-center min-h-[44px] px-3.5 rounded-full text-sm text-[#4B4B4B] hover:bg-[#FAFAFA]"
              >
                Wishlist Saya
              </Link>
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
        <div className="lg:col-span-9 space-y-10">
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
                        type="text"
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
                        type="email"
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
                        type="tel"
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
                        type="text"
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value)}
                        placeholder="Rumah / Kantor"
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
                      rows={2}
                      value={addrStreet}
                      onChange={(e) => setAddrStreet(e.target.value)}
                      placeholder="Nama jalan, nomor rumah, RT/RW"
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
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  toggleLabel="kata sandi lama"
                />
                {passErrors.currentPassword && (
                  <p role="alert" className="mt-1 text-xs text-[#C62828]">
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
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  toggleLabel="kata sandi baru"
                />
                {passErrors.newPassword && (
                  <p role="alert" className="mt-1 text-xs text-[#C62828]">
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
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  toggleLabel="konfirmasi kata sandi"
                />
                {passErrors.confirmPassword && (
                  <p role="alert" className="mt-1 text-xs text-[#C62828]">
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
                <p className="text-xs text-[#707070] mt-1">Riwayat transaksi yang terhubung dengan akun Anda.</p>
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
                  description="Pesanan yang Anda buat menggunakan akun atau nomor WhatsApp ini akan muncul di sini."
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
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-sm tabular-nums">
                          {formatRupiah(o.total)}
                        </span>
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
