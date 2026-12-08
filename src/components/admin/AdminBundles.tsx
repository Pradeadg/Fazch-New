import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Layers, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { computeBundlePricingSummary, formatRupiah } from '../../utils/format';
import { slugifyIndonesian } from '../../utils/adminHelpers';
import type { Bundle, BundleItem, Product } from '../../types/fazch';
import { IMAGE_PRESETS } from './adminTypes';
import { AdminMediaUploader, AdvancedSettingsAccordion } from './AdminMediaUploader';
import { Button, ConfirmDialog, SafeImage } from '../ui/Primitives';
import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

interface AdminBundlesProps {
  bundles: Bundle[];
  products: Product[];
  adminToken: string;
  onDirtyChange?: (dirty: boolean) => void;
  onSaveBundle: (
    payload: {
      title: string;
      slug?: string;
      subtitle: string;
      description: string;
      imageUrl: string;
      items: BundleItem[];
      discountPercent: number | null;
      bundlePrice: number | null;
      sortOrder: number;
      isActive: boolean;
    },
    existingId?: string
  ) => Promise<boolean>;
  onDeleteBundle: (id: string) => Promise<void>;
  onToggleBundle: (bundle: Bundle) => Promise<void>;
}

export function AdminBundles({
  bundles,
  products,
  adminToken,
  onDirtyChange,
  onSaveBundle,
  onDeleteBundle,
  onToggleBundle,
}: AdminBundlesProps) {
  const { showToast } = useStore();
  const initialItems = () => {
    const p1 = products[0]?.id || '';
    const p2 = products[1]?.id || products[0]?.id || '';
    return p1 ? [{ productId: p1, qty: 1 }, ...(p2 ? [{ productId: p2, qty: 1 }] : [])] : [];
  };
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(IMAGE_PRESETS[5].url);
  const [items, setItems] = useState<BundleItem[]>(initialItems);
  const [pricingMode, setPricingMode] = useState<'percent' | 'fixed'>('percent');
  const [discountPercent, setDiscountPercent] = useState('12');
  const [bundlePrice, setBundlePrice] = useState('255000');
  const [sortOrder, setSortOrder] = useState(String(bundles.length + 1));
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Bundle | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currentSnapshot = JSON.stringify({
    editingId,
    title,
    slug,
    subtitle,
    description,
    imageUrl,
    items,
    pricingMode,
    discountPercent,
    bundlePrice,
    sortOrder,
    isActive,
  });
  const [baseline, setBaseline] = useState(currentSnapshot);
  const isDirty = currentSnapshot !== baseline;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  const { confirmDiscard, DiscardDialog } = useUnsavedChangesGuard({ isDirty });

  const resetForm = () => {
    const nextItems = initialItems();
    const nextSortOrder = String(bundles.length + 1);
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setSubtitle('');
    setDescription('');
    setImageUrl(IMAGE_PRESETS[5].url);
    setItems(nextItems);
    setPricingMode('percent');
    setDiscountPercent('12');
    setBundlePrice('255000');
    setSortOrder(nextSortOrder);
    setIsActive(true);
    setError(null);
    setBaseline(
      JSON.stringify({
        editingId: null,
        title: '',
        slug: '',
        subtitle: '',
        description: '',
        imageUrl: IMAGE_PRESETS[5].url,
        items: nextItems,
        pricingMode: 'percent',
        discountPercent: '12',
        bundlePrice: '255000',
        sortOrder: nextSortOrder,
        isActive: true,
      })
    );
  };

  const startEdit = (b: Bundle) => {
    const nextItems = b.items.map((i) => ({ ...i }));
    const nextMode: 'percent' | 'fixed' =
      b.bundlePrice !== null && b.bundlePrice > 0 ? 'fixed' : 'percent';
    const nextDiscount = nextMode === 'percent' ? String(b.discountPercent ?? 10) : discountPercent;
    const nextFixed = nextMode === 'fixed' ? String(b.bundlePrice) : bundlePrice;
    const nextSort = String(b.sortOrder);

    setEditingId(b.id);
    setTitle(b.title);
    setSlug(b.slug);
    setSlugTouched(true);
    setSubtitle(b.subtitle);
    setDescription(b.description);
    setImageUrl(b.imageUrl);
    setItems(nextItems);
    setPricingMode(nextMode);
    if (nextMode === 'fixed') {
      setBundlePrice(nextFixed);
    } else {
      setDiscountPercent(nextDiscount);
    }
    setSortOrder(nextSort);
    setIsActive(b.isActive);
    setError(null);
    setBaseline(
      JSON.stringify({
        editingId: b.id,
        title: b.title,
        slug: b.slug,
        subtitle: b.subtitle,
        description: b.description,
        imageUrl: b.imageUrl,
        items: nextItems,
        pricingMode: nextMode,
        discountPercent: nextDiscount,
        bundlePrice: nextFixed,
        sortOrder: nextSort,
        isActive: b.isActive,
      })
    );
  };

  const previewSummary = useMemo(() => {
    const draftBundle: Bundle = {
      id: editingId || 'preview',
      slug: slug || 'preview',
      title: title || 'Pratinjau',
      subtitle,
      description,
      imageUrl,
      items,
      discountPercent: pricingMode === 'percent' ? Number(discountPercent) || 0 : null,
      bundlePrice: pricingMode === 'fixed' ? Number(bundlePrice) || 0 : null,
      sortOrder: Number(sortOrder) || 1,
      isActive,
      createdAt: '',
    };
    return computeBundlePricingSummary(draftBundle, products);
  }, [
    editingId,
    slug,
    title,
    subtitle,
    description,
    imageUrl,
    items,
    pricingMode,
    discountPercent,
    bundlePrice,
    sortOrder,
    isActive,
    products,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (items.length < 2) {
      setError('Paket hemat minimal berisi 2 produk.');
      return;
    }
    if (pricingMode === 'fixed' && Number(bundlePrice) >= previewSummary.normalTotal) {
      setError('Harga paket harus lebih hemat daripada total harga normal produk.');
      return;
    }

    setSaving(true);
    try {
      const autoSlug = slug.trim() || slugifyIndonesian(title.trim());
      const ok = await onSaveBundle(
        {
          title: title.trim(),
          slug: autoSlug || undefined,
          subtitle: subtitle.trim(),
          description: description.trim(),
          imageUrl: imageUrl.trim(),
          items,
          discountPercent:
            pricingMode === 'percent' ? Math.max(1, Math.min(80, Number(discountPercent) || 10)) : null,
          bundlePrice: pricingMode === 'fixed' ? Math.max(10000, Number(bundlePrice) || 10000) : null,
          sortOrder: Number(sortOrder) || 1,
          isActive,
        },
        editingId ?? undefined
      );
      if (ok) resetForm();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan paket hemat. Periksa koneksi lalu coba lagi.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Paket Hemat</h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Buat paket pasangan Ayah &amp; Anak atau paket hemat agar potongan harga otomatis terhitung saat pembeli membayar.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Media-First Composer Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? 'Ubah Paket Hemat' : 'Buat Paket Hemat'}
            </h2>
            {editingId && (
              <Button type="button" variant="ghost" size="sm" onClick={() => confirmDiscard(resetForm)}>
                Batal
              </Button>
            )}
          </div>

          {error && (
            <p role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-xs font-medium text-[#C62828]">
              {error}
            </p>
          )}

          <AdminMediaUploader
            label="Foto Sampul Paket"
            aspectRatio="4:3"
            allowAspectSwitch
            imageUrl={imageUrl}
            onChangeImageUrl={setImageUrl}
            adminToken={adminToken}
            required
          />

          <div>
            <label htmlFor="bundle-title" className="block text-xs font-medium text-[#403F3F] mb-1">
              Judul Paket *
            </label>
            <input
              id="bundle-title"
              required
              value={title}
              onChange={(e) => {
                const val = e.target.value;
                setTitle(val);
                if (!editingId && !slugTouched) setSlug(slugifyIndonesian(val));
              }}
              placeholder="Contoh: Set Koko Ayah & Anak…"
              className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          <div>
            <label htmlFor="bundle-subtitle" className="block text-xs font-medium text-[#403F3F] mb-1">
              Subjudul Singkat *
            </label>
            <input
              id="bundle-subtitle"
              required
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Contoh: Kurta Arkan + Setelan Anak Rayyan…"
              className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          <div>
            <label htmlFor="bundle-desc" className="block text-xs font-medium text-[#403F3F] mb-1">
              Deskripsi Manfaat Paket
            </label>
            <textarea
              id="bundle-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ceritakan keunggulan paket ini untuk keluarga…"
              className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          {/* Items Builder */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1F1F1F]">
                Produk dalam Paket (min. 2)
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextProd = products[0]?.id;
                  if (nextProd) setItems((prev) => [...prev, { productId: nextProd, qty: 1 }]);
                }}
                className="inline-flex items-center gap-1 min-h-11 px-2 text-xs font-semibold text-[#1F1F1F] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Produk</span>
              </button>
            </div>

            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    aria-label={`Produk ke-${idx + 1} dalam paket`}
                    value={item.productId}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, productId: e.target.value } : row))
                      )
                    }
                    className="flex-1 min-h-11 h-11 px-2.5 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F]"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatRupiah(p.basePrice)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={item.qty}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, qty: Math.max(1, Number(e.target.value) || 1) } : row
                        )
                      )
                    }
                    aria-label={`Jumlah produk ke-${idx + 1}`}
                    className="w-16 min-h-11 h-11 px-2 rounded-lg bg-[#EEEEEE] text-xs text-center tabular-nums"
                  />
                  {items.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Hapus produk ke-${idx + 1}`}
                      className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] text-[#C62828] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Discount / Package Price Mode */}
          <div className="rounded-xl bg-[#F5F5F5] p-3.5 space-y-2.5">
            <div role="tablist" aria-label="Mode harga paket" className="flex gap-2">
              <button
                type="button"
                role="tab"
                aria-selected={pricingMode === 'percent'}
                onClick={() => setPricingMode('percent')}
                className={`flex-1 min-h-11 h-11 rounded-full text-xs font-semibold cursor-pointer ${
                  pricingMode === 'percent'
                    ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                    : 'bg-white border border-[#E1E1E1] text-[#4B4B4B]'
                }`}
              >
                Diskon Persen (%)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pricingMode === 'fixed'}
                onClick={() => setPricingMode('fixed')}
                className={`flex-1 min-h-11 h-11 rounded-full text-xs font-semibold cursor-pointer ${
                  pricingMode === 'fixed'
                    ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                    : 'bg-white border border-[#E1E1E1] text-[#4B4B4B]'
                }`}
              >
                Harga Paket (Rp)
              </button>
            </div>

            {pricingMode === 'percent' ? (
              <div>
                <label
                  htmlFor="bundle-discount-pct"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  Persentase Diskon (%)
                </label>
                <input
                  id="bundle-discount-pct"
                  type="number"
                  min={1}
                  max={80}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="bundle-fixed-price"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  Harga Paket Tetap (Rp)
                </label>
                <input
                  id="bundle-fixed-price"
                  type="number"
                  min={10000}
                  value={bundlePrice}
                  onChange={(e) => setBundlePrice(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                />
              </div>
            )}

            {/* Savings Preview */}
            <div className="pt-2 border-t border-[#E1E1E1] text-xs space-y-1">
              <div className="flex justify-between text-[#707070]">
                <span>Total Harga Normal:</span>
                <span className="tabular-nums line-through">{formatRupiah(previewSummary.normalTotal)}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#1F1F1F]">
                <span>Harga Paket:</span>
                <span className="tabular-nums">{formatRupiah(previewSummary.finalPrice)}</span>
              </div>
              <div className="flex justify-between font-medium text-[#2E7D5B]">
                <span>Pembeli Hemat:</span>
                <span className="tabular-nums">
                  {formatRupiah(previewSummary.savings)} ({previewSummary.discountPct}%)
                </span>
              </div>
            </div>
          </div>

          <AdvancedSettingsAccordion>
            <div className="space-y-3 pt-1">
              <div>
                <label htmlFor="bundle-slug" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Tautan Paket (otomatis dari judul)
                </label>
                <input
                  id="bundle-slug"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'));
                  }}
                  placeholder="otomatis-dari-judul-paket"
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label htmlFor="bundle-sort" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    id="bundle-sort"
                    type="number"
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                  />
                </div>
                <label className="min-h-11 flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-[#1F1F1F]"
                  />
                  <span>Tampilkan di Beranda</span>
                </label>
              </div>
            </div>
          </AdvancedSettingsAccordion>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan' : 'Simpan Paket Hemat'}
          </Button>
        </form>

        {/* List */}
        <div className="lg:col-span-7 space-y-3">
          {bundles.map((b) => {
            const summary = computeBundlePricingSummary(b, products);
            return (
              <div
                key={b.id}
                className="rounded-2xl border border-[#E1E1E1] bg-white p-4 flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <SafeImage
                  src={b.imageUrl}
                  alt={b.title}
                  className="h-20 w-24 rounded-xl object-cover bg-[#F5F5F5] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-semibold text-[#1F1F1F] truncate">
                      {b.title}
                    </span>
                    <button
                      type="button"
                      aria-pressed={b.isActive}
                      onClick={() => void onToggleBundle(b)}
                      className={`min-h-11 text-xs font-semibold px-3 py-1 rounded-full border cursor-pointer ${
                        b.isActive
                          ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                          : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                      }`}
                    >
                      {b.isActive ? 'Aktif' : 'Disembunyikan'}
                    </button>
                  </div>
                  <p className="text-xs text-[#707070] mt-0.5">{b.subtitle}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1F1F1F] tabular-nums">
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatRupiah(summary.finalPrice)}
                    </span>
                    <span className="text-[#707070] line-through tabular-nums">
                      {formatRupiah(summary.normalTotal)}
                    </span>
                    <span className="text-[#2E7D5B] font-medium tabular-nums">
                      Hemat {formatRupiah(summary.savings)} ({summary.discountPct}%)
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => confirmDiscard(() => startEdit(b))}>
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(b)}
                    aria-label={`Hapus ${b.title}`}
                    className="h-11 w-11 min-h-11 min-w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Paket Hemat?"
        description={`Paket "${deleteTarget?.title || ''}" akan dihapus dari halaman toko.`}
        confirmLabel="Ya, Hapus Paket"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteBundle(deleteTarget.id);
          } catch (err) {
            showToast(
              err instanceof Error
                ? err.message
                : 'Gagal menghapus paket hemat. Periksa koneksi lalu coba lagi.',
              'error'
            );
          } finally {
            setDeleting(false);
            setDeleteTarget(null);
          }
        }}
      />
      {DiscardDialog}
    </div>
  );
}
