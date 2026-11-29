import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, FileText, Image, Lock, Package, Settings, ShoppingCart, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDateIndo, formatRupiah } from '../utils/format';
import type {
  Banner,
  BlogPost,
  FaqItem,
  FunnelMetrics,
  Order,
  OrderStatus,
  Product,
  SiteSettings,
} from '../types/fazch';
import { Button } from '../components/ui/Primitives';

type AdminTab = 'orders' | 'products' | 'banners' | 'blog' | 'settings' | 'analytics';

interface AdminOverview {
  products: Product[];
  orders: Order[];
  banners: Banner[];
  posts: BlogPost[];
  faqs: FaqItem[];
  settings: SiteSettings;
  funnel: FunnelMetrics;
}

const IMAGE_PRESETS = [
  { label: 'Koko Kurta Hitam Arang', url: '/src/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg' },
  { label: 'Koko Linen Putih Tulang', url: '/src/assets/images/prod_koko_linen_ivory_1795944073519.jpg' },
  { label: 'Setelan Koko Anak Taupe', url: '/src/assets/images/prod_koko_anak_taupe_1795944073224.jpg' },
  { label: 'Lookbook Muslim Pria', url: '/src/assets/images/cat_muslim_pria_1795944069844.jpg' },
  { label: 'Lookbook Muslim Anak', url: '/src/assets/images/cat_muslim_anak_1795944071571.jpg' },
  { label: 'Editorial Ayah & Anak', url: '/src/assets/images/hero_fazch_editorial_1795944070562.jpg' },
];

export function AdminPage() {
  const { refreshBootstrap, showToast } = useStore();
  // Keep admin token strictly in React memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('orders');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Order inline update state
  const [resiDrafts, setResiDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, OrderStatus>>({});

  // New Product form
  const [newProdName, setNewProdName] = useState('');
  const [newProdCat, setNewProdCat] = useState<'muslim-pria' | 'muslim-anak'>('muslim-pria');
  const [newProdPrice, setNewProdPrice] = useState('195000');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdMaterial, setNewProdMaterial] = useState('Katun Linen Jepang 165 GSM');
  const [newProdCare, setNewProdCare] = useState('Cuci dingin dengan deterjen lembut');
  const [newProdImage, setNewProdImage] = useState(IMAGE_PRESETS[0].url);

  // New Banner form
  const [banTitle, setBanTitle] = useState('');
  const [banSub, setBanSub] = useState('');
  const [banCta, setBanCta] = useState('Lihat Koleksi');
  const [banUrl, setBanUrl] = useState('/katalog');

  // New Blog Post form
  const [postTitle, setPostTitle] = useState('');
  const [postCat, setPostCat] = useState('Panduan Bahan');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postBody, setPostBody] = useState('');

  // New FAQ form
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');

  // Settings draft
  const [freeThreshold, setFreeThreshold] = useState('250000');
  const [freeEnabled, setFreeEnabled] = useState(true);
  const [exchangeEnabled, setExchangeEnabled] = useState(true);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d) => setNeedsSetup(Boolean(d.needsSetup)))
      .catch(() => setNeedsSetup(false));
  }, []);

  const loadOverview = useCallback(async (token: string) => {
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setAdminToken(null);
        return;
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      setFreeThreshold(String(data.settings.freeShippingThreshold));
      setFreeEnabled(data.settings.freeShippingEnabled);
      setExchangeEnabled(data.settings.exchangePolicyEnabled);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (adminToken) void loadOverview(adminToken);
  }, [adminToken, loadOverview]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.message || 'Gagal autentikasi admin.');
        return;
      }
      setAdminToken(data.token);
      setNeedsSetup(false);
      setPasswordInput('');
      showToast('Masuk ke Panel Admin FAZCH.', 'success');
    } catch {
      setAuthError('Koneksi bermasalah. Coba lagi.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateOrder = async (order: Order) => {
    if (!adminToken) return;
    const status = statusDrafts[order.id] ?? order.status;
    const trackingNo = resiDrafts[order.id] !== undefined ? resiDrafts[order.id] : order.trackingNo;
    const res = await fetch(`/api/admin/orders/${order.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status, trackingNo }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.message || 'Gagal memperbarui pesanan.', 'error');
      return;
    }
    showToast(`Pesanan ${order.orderNo} diperbarui & tercatat di Track History.`, 'success');
    await loadOverview(adminToken);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: newProdName,
        categorySlug: newProdCat,
        basePrice: Number(newProdPrice) || 195000,
        description: newProdDesc,
        material: newProdMaterial,
        care: newProdCare,
        imageUrl: newProdImage,
        sizes: newProdCat === 'muslim-anak' ? ['4T', '6T', '8T', '10T'] : ['S', 'M', 'L', 'XL'],
        stockPerSize: 10,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.message || 'Periksa isian produk.', 'error');
      return;
    }
    setNewProdName('');
    setNewProdDesc('');
    showToast('Produk baru berhasil ditambahkan ke katalog.', 'success');
    await Promise.all([loadOverview(adminToken), refreshBootstrap()]);
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/banners', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: banTitle,
        subtitle: banSub,
        ctaLabel: banCta,
        ctaUrl: banUrl,
        imageUrl: IMAGE_PRESETS[5].url,
        startsAt: new Date(Date.now() - 86400000).toISOString(),
        endsAt: new Date(Date.now() + 90 * 86400000).toISOString(),
        isActive: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.message || 'Gagal menambah banner.', 'error');
      return;
    }
    setBanTitle('');
    setBanSub('');
    showToast('Banner promo berhasil disimpan.', 'success');
    await Promise.all([loadOverview(adminToken), refreshBootstrap()]);
  };

  const handleToggleBanner = async (banner: Banner) => {
    if (!adminToken) return;
    await fetch(`/api/admin/banners/${banner.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: !banner.isActive }),
    });
    await Promise.all([loadOverview(adminToken), refreshBootstrap()]);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: postTitle,
        category: postCat,
        excerpt: postExcerpt,
        bodyMd: postBody,
        status: 'published',
        coverUrl: IMAGE_PRESETS[3].url,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.message || 'Gagal menerbitkan artikel.', 'error');
      return;
    }
    setPostTitle('');
    setPostExcerpt('');
    setPostBody('');
    showToast('Artikel blog berhasil diterbitkan.', 'success');
    await Promise.all([loadOverview(adminToken), refreshBootstrap()]);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        freeShippingThreshold: Number(freeThreshold) || 0,
        freeShippingEnabled: freeEnabled,
        exchangePolicyEnabled: exchangeEnabled,
      }),
    });
    if (res.ok) {
      showToast('Pengaturan toko diperbarui.', 'success');
      await Promise.all([loadOverview(adminToken), refreshBootstrap()]);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/faqs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ question: faqQ, answer: faqA }),
    });
    if (res.ok) {
      setFaqQ('');
      setFaqA('');
      showToast('FAQ baru ditambahkan.', 'success');
      await Promise.all([loadOverview(adminToken), refreshBootstrap()]);
    }
  };

  const handleDeleteFaq = async (id: string) => {
    if (!adminToken) return;
    await fetch(`/api/admin/faqs/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    await Promise.all([loadOverview(adminToken), refreshBootstrap()]);
  };

  // Auth Gate (First-Run Admin Setup or Admin Login — no hardcoded PIN)
  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 space-y-6">
        <div className="space-y-2 text-center">
          <div className="h-12 w-12 rounded-full bg-[#F5F5F5] border border-[#E1E1E1] flex items-center justify-center mx-auto">
            <Lock className="h-5 w-5 text-[#1F1F1F]" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
            {needsSetup ? 'Atur Kata Sandi Admin Pertama Kali' : 'Masuk Panel Admin FAZCH'}
          </h1>
          <p className="text-sm text-[#707070]">
            {needsSetup
              ? 'Belum ada kata sandi admin yang dikonfigurasi. Tetapkan kata sandi admin sekarang (minimal 8 karakter) untuk mengamankan panel pengelolaan toko.'
              : 'Masukkan kata sandi admin untuk mengelola produk, pesanan, banner, blog, dan pengaturan.'}
          </p>
        </div>

        <form onSubmit={handleAdminAuth} className="p-6 rounded-2xl border border-[#E1E1E1] space-y-4">
          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-[#1F1F1F] mb-1.5">
              Kata Sandi Admin
            </label>
            <input
              id="admin-password"
              type="password"
              required
              minLength={8}
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="w-full h-11 px-4 rounded-lg bg-[#EEEEEE] text-sm"
            />
          </div>
          {authError && (
            <p role="alert" className="text-xs text-[#C62828] font-medium">
              {authError}
            </p>
          )}
          <Button type="submit" variant="primary" fullWidth loading={authLoading}>
            {needsSetup ? 'Simpan & Masuk Admin' : 'Masuk Admin'}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-8 md:py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E1E1E1]">
        <div>
          <p className="text-xs text-[#707070]">Panel Pengelolaan Toko</p>
          <h1 className="font-display text-3xl font-semibold text-[#1F1F1F]">Admin FAZCH</h1>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setAdminToken(null)}>
          Keluar Admin
        </Button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'orders', label: 'Pesanan', icon: ShoppingCart },
            { id: 'products', label: 'Produk & Stok', icon: Package },
            { id: 'banners', label: 'Banner Promo', icon: Image },
            { id: 'blog', label: 'Artikel Blog', icon: FileText },
            { id: 'settings', label: 'FAQ & Pengaturan', icon: Settings },
            { id: 'analytics', label: 'Analitik Funnel', icon: BarChart3 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[42px] px-4 rounded-full text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                  : 'bg-[#F5F5F5] text-[#4B4B4B] hover:text-[#1F1F1F]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {loadingData || !overview ? (
        <p className="text-sm text-[#707070]">Memuat data admin…</p>
      ) : (
        <>
          {/* ORDERS TAB (R18.2–18.3) */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
                Daftar Pesanan ({overview.orders.length})
              </h2>
              <div className="space-y-4">
                {overview.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-5 rounded-2xl border border-[#E1E1E1] bg-white space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="font-semibold text-base text-[#1F1F1F] tabular-nums">
                          {ord.orderNo} · {ord.customerName}
                        </p>
                        <p className="text-xs text-[#707070] mt-0.5">
                          WA: {ord.customerPhone} · {ord.courier} {ord.service} ·{' '}
                          {formatDateIndo(ord.createdAt, true)} WIB
                        </p>
                        <p className="text-xs text-[#4B4B4B] mt-1">
                          {ord.items.map((i) => `${i.nameSnapshot} (${i.size}) ×${i.qty}`).join(', ')}
                        </p>
                      </div>
                      <p className="font-display text-lg font-semibold text-[#1F1F1F] tabular-nums">
                        {formatRupiah(ord.total)}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-[#E1E1E1]">
                      <div className="sm:col-span-4">
                        <label className="block text-xs text-[#707070] mb-1">Status Pesanan</label>
                        <select
                          value={statusDrafts[ord.id] ?? ord.status}
                          onChange={(e) =>
                            setStatusDrafts((prev) => ({
                              ...prev,
                              [ord.id]: e.target.value as OrderStatus,
                            }))
                          }
                          className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                        >
                          <option value="pending_payment">Menunggu Pembayaran</option>
                          <option value="paid">Dibayar (Terverifikasi)</option>
                          <option value="processing">Sedang Diproses</option>
                          <option value="shipped">Sedang Dikirim</option>
                          <option value="delivered">Sampai Tujuan</option>
                          <option value="completed">Selesai</option>
                          <option value="cancelled">Dibatalkan</option>
                        </select>
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block text-xs text-[#707070] mb-1">Nomor Resi Kurir</label>
                        <input
                          type="text"
                          value={resiDrafts[ord.id] !== undefined ? resiDrafts[ord.id] : ord.trackingNo || ''}
                          onChange={(e) =>
                            setResiDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder="Input nomor resi (mis. JNE04261129...)"
                          className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm font-mono"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-end">
                        <Button
                          variant="primary"
                          size="sm"
                          fullWidth
                          onClick={() => void handleUpdateOrder(ord)}
                        >
                          Perbarui
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {tab === 'products' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleCreateProduct}
                className="lg:col-span-5 p-6 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1] space-y-4"
              >
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                  Tambah Produk Baru
                </h2>
                <div>
                  <label className="block text-xs font-medium mb-1">Nama Produk</label>
                  <input
                    required
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    placeholder="Contoh: Koko Linen Minimalis Faris"
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Kategori</label>
                    <select
                      value={newProdCat}
                      onChange={(e) => setNewProdCat(e.target.value as 'muslim-pria' | 'muslim-anak')}
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                    >
                      <option value="muslim-pria">Muslim Pria</option>
                      <option value="muslim-anak">Muslim Anak</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Harga (Rp)</label>
                    <input
                      type="number"
                      required
                      min={10000}
                      value={newProdPrice}
                      onChange={(e) => setNewProdPrice(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Foto Studio</label>
                  <select
                    value={newProdImage}
                    onChange={(e) => setNewProdImage(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                  >
                    {IMAGE_PRESETS.map((p) => (
                      <option key={p.url} value={p.url}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Deskripsi</label>
                  <textarea
                    required
                    rows={3}
                    value={newProdDesc}
                    onChange={(e) => setNewProdDesc(e.target.value)}
                    placeholder="Jelaskan potongan, detail kerah, dan kenyamanan kain..."
                    className="w-full p-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                  />
                </div>
                <Button type="submit" variant="primary" size="sm" fullWidth>
                  Simpan Produk
                </Button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                  Katalog Aktif ({overview.products.length})
                </h2>
                {overview.products.map((p) => {
                  const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
                  return (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl border border-[#E1E1E1] flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold text-sm text-[#1F1F1F]">{p.name}</p>
                        <p className="text-xs text-[#707070]">
                          {p.categorySlug} · {p.variants.length} varian · Total stok: {totalStock}
                        </p>
                      </div>
                      <span className="font-semibold text-sm tabular-nums">
                        {formatRupiah(p.basePrice)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* BANNERS TAB (R4.2) */}
          {tab === 'banners' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleCreateBanner}
                className="lg:col-span-5 p-6 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1] space-y-3"
              >
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                  Buat Banner Promo Baru
                </h2>
                <input
                  required
                  value={banTitle}
                  onChange={(e) => setBanTitle(e.target.value)}
                  placeholder="Judul Banner"
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                />
                <textarea
                  required
                  rows={2}
                  value={banSub}
                  onChange={(e) => setBanSub(e.target.value)}
                  placeholder="Subjudul / detail promo"
                  className="w-full p-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    value={banCta}
                    onChange={(e) => setBanCta(e.target.value)}
                    placeholder="Teks Tombol"
                    className="h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                  />
                  <input
                    required
                    value={banUrl}
                    onChange={(e) => setBanUrl(e.target.value)}
                    placeholder="/katalog"
                    className="h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                  />
                </div>
                <Button type="submit" variant="primary" size="sm" fullWidth>
                  Terbitkan Banner
                </Button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {overview.banners.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl border border-[#E1E1E1] flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-semibold text-sm text-[#1F1F1F]">{b.title}</p>
                      <p className="text-xs text-[#707070]">{b.subtitle}</p>
                    </div>
                    <Button
                      variant={b.isActive ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => void handleToggleBanner(b)}
                    >
                      {b.isActive ? 'Aktif' : 'Nonaktif'}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BLOG TAB (R6.4) */}
          {tab === 'blog' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleCreatePost}
                className="lg:col-span-5 p-6 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1] space-y-3"
              >
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                  Tulis Artikel Blog (Markdown)
                </h2>
                <input
                  required
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="Judul artikel"
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                />
                <input
                  required
                  value={postCat}
                  onChange={(e) => setPostCat(e.target.value)}
                  placeholder="Kategori (mis. Panduan Bahan)"
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                />
                <input
                  required
                  value={postExcerpt}
                  onChange={(e) => setPostExcerpt(e.target.value)}
                  placeholder="Ringkasan singkat artikel"
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                />
                <textarea
                  required
                  rows={5}
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  placeholder="Tulis isi artikel (gunakan ## untuk subjudul)..."
                  className="w-full p-3 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                />
                <Button type="submit" variant="primary" size="sm" fullWidth>
                  Publikasikan Artikel
                </Button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {overview.posts.map((post) => (
                  <div
                    key={post.id}
                    className="p-4 rounded-xl border border-[#E1E1E1] flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-semibold text-sm text-[#1F1F1F]">{post.title}</p>
                      <p className="text-xs text-[#707070]">
                        {post.category} · {post.status} · {formatDateIndo(post.publishedAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS & FAQ TAB (R18.2, D1, D2) */}
          {tab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-5 p-6 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1] space-y-4"
              >
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                  Pengaturan Toko (Site Settings)
                </h2>
                <label className="flex items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={freeEnabled}
                    onChange={(e) => setFreeEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#1F1F1F]"
                  />
                  <span>Aktifkan Progress Gratis Ongkir</span>
                </label>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Ambang Gratis Ongkir (Rp)
                  </label>
                  <input
                    type="number"
                    value={freeThreshold}
                    onChange={(e) => setFreeThreshold(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                  />
                </div>
                <label className="flex items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={exchangeEnabled}
                    onChange={(e) => setExchangeEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#1F1F1F]"
                  />
                  <span>Tampilkan Badge Kebijakan Tukar Ukuran di PDP</span>
                </label>
                <Button type="submit" variant="primary" size="sm" fullWidth>
                  Simpan Pengaturan
                </Button>
              </form>

              <div className="lg:col-span-7 space-y-5">
                <form
                  onSubmit={handleAddFaq}
                  className="p-5 rounded-2xl border border-[#E1E1E1] space-y-3"
                >
                  <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">Tambah FAQ</h2>
                  <input
                    required
                    value={faqQ}
                    onChange={(e) => setFaqQ(e.target.value)}
                    placeholder="Pertanyaan FAQ"
                    className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                  />
                  <textarea
                    required
                    rows={2}
                    value={faqA}
                    onChange={(e) => setFaqA(e.target.value)}
                    placeholder="Jawaban FAQ"
                    className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    Tambah FAQ
                  </Button>
                </form>

                <div className="space-y-2.5">
                  {overview.faqs.map((f) => (
                    <div
                      key={f.id}
                      className="p-4 rounded-xl border border-[#E1E1E1] flex items-start justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1F1F1F]">{f.question}</p>
                        <p className="text-xs text-[#707070] mt-1">{f.answer}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteFaq(f.id)}
                        aria-label={`Hapus FAQ ${f.question}`}
                        className="p-2 text-[#707070] hover:text-[#C62828] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ANALYTICS FUNNEL TAB (R21 — zero PII) */}
          {tab === 'analytics' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
                  Analitik Funnel Konversi (Tanpa Data Pribadi)
                </h2>
                <p className="text-xs text-[#707070] mt-1">
                  Pengukuran nyata aktivitas pengunjung untuk menggantikan angka hipotesis desain.
                </p>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1]">
                  <p className="text-xs text-[#707070]">Conversion Rate</p>
                  <p className="font-display text-3xl font-semibold text-[#1F1F1F] tabular-nums mt-1">
                    {overview.funnel.conversionRatePct}%
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1]">
                  <p className="text-xs text-[#707070]">Checkout Abandonment</p>
                  <p className="font-display text-3xl font-semibold text-[#1F1F1F] tabular-nums mt-1">
                    {overview.funnel.cartAbandonmentRatePct}%
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1]">
                  <p className="text-xs text-[#707070]">Total Pesanan</p>
                  <p className="font-display text-3xl font-semibold text-[#1F1F1F] tabular-nums mt-1">
                    {overview.funnel.totalOrders}
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1]">
                  <p className="text-xs text-[#707070]">Pesanan Terbayar</p>
                  <p className="font-display text-3xl font-semibold text-[#2E7D5B] tabular-nums mt-1">
                    {overview.funnel.paidOrders}
                  </p>
                </div>
              </div>

              <div className="border border-[#E1E1E1] rounded-2xl overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F5F5F5] border-b border-[#E1E1E1]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Event Funnel</th>
                      <th className="py-3 px-4 font-semibold text-right">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E1E1E1] tabular-nums">
                    {Object.entries(overview.funnel.counts).map(([event, count]) => (
                      <tr key={event}>
                        <td className="py-2.5 px-4 font-mono text-xs text-[#4B4B4B]">{event}</td>
                        <td className="py-2.5 px-4 text-right font-semibold text-[#1F1F1F]">
                          {count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
