import React, { useMemo, useState } from 'react';
import { Edit3, Layers, Plus, Trash2, Upload } from 'lucide-react';
import { computeBundlePricingSummary, formatRupiah } from '../../utils/format';
import type { Bundle, BundleItem, Product } from '../../types/fazch';
import { IMAGE_PRESETS, uploadAdminMedia } from './adminTypes';
import { Button, ConfirmDialog, SafeImage } from '../ui/Primitives';

interface AdminBundlesProps {
  bundles: Bundle[];
  products: Product[];
  adminToken: string;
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
  onSaveBundle,
  onDeleteBundle,
  onToggleBundle,
}: AdminBundlesProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(IMAGE_PRESETS[5].url);
  const [items, setItems] = useState<BundleItem[]>(() => {
    const p1 = products[0]?.id || '';
    const p2 = products[1]?.id || products[0]?.id || '';
    return p1 ? [{ productId: p1, qty: 1 }, ...(p2 ? [{ productId: p2, qty: 1 }] : [])] : [];
  });
  const [pricingMode, setPricingMode] = useState<'percent' | 'fixed'>('percent');
  const [discountPercent, setDiscountPercent] = useState('12');
  const [bundlePrice, setBundlePrice] = useState('255000');
  const [sortOrder, setSortOrder] = useState(String(bundles.length + 1));
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Bundle | null>(null);
  const [deleting, setDeleting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSubtitle('');
    setDescription('');
    setImageUrl(IMAGE_PRESETS[5].url);
    const p1 = products[0]?.id || '';
    const p2 = products[1]?.id || products[0]?.id || '';
    setItems(p1 ? [{ productId: p1, qty: 1 }, ...(p2 ? [{ productId: p2, qty: 1 }] : [])] : []);
    setPricingMode('percent');
    setDiscountPercent('12');
    setBundlePrice('255000');
    setSortOrder(String(bundles.length + 1));
    setIsActive(true);
    setError(null);
  };

  const startEdit = (b: Bundle) => {
    setEditingId(b.id);
    setTitle(b.title);
    setSlug(b.slug);
    setSubtitle(b.subtitle);
    setDescription(b.description);
    setImageUrl(b.imageUrl);
    setItems(b.items.map((i) => ({ ...i })));
    if (b.bundlePrice !== null && b.bundlePrice > 0) {
      setPricingMode('fixed');
      setBundlePrice(String(b.bundlePrice));
    } else {
      setPricingMode('percent');
      setDiscountPercent(String(b.discountPercent ?? 10));
    }
    setSortOrder(String(b.sortOrder));
    setIsActive(b.isActive);
    setError(null);
  };

  const previewSummary = useMemo(() => {
    const draftBundle: Bundle = {
      id: editingId || 'preview',
      slug: slug || 'preview',
      title: title || 'Preview',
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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await uploadAdminMedia(file, adminToken);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal unggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (items.length < 2) {
      setError('Bundle minimal berisi 2 produk.');
      return;
    }
    if (pricingMode === 'fixed' && Number(bundlePrice) >= previewSummary.normalTotal) {
      setError('Harga paket harus lebih rendah dari total harga normal produk.');
      return;
    }

    setSaving(true);
    try {
      const ok = await onSaveBundle(
        {
          title: title.trim(),
          slug: slug.trim() || undefined,
          subtitle: subtitle.trim(),
          description: description.trim(),
          imageUrl: imageUrl.trim(),
          items,
          discountPercent: pricingMode === 'percent' ? Math.max(1, Math.min(80, Number(discountPercent) || 10)) : null,
          bundlePrice: pricingMode === 'fixed' ? Math.max(10000, Number(bundlePrice) || 10000) : null,
          sortOrder: Number(sortOrder) || 1,
          isActive,
        },
        editingId ?? undefined
      );
      if (ok) resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
          Manajemen Bundles &amp; Paket Hemat
        </h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Atur paket Ayah &amp; Anak atau paket hemat dengan diskon otomatis yang tervalidasi server di keranjang &amp; checkout.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? 'Edit Bundle' : 'Tambah Bundle Baru'}
            </h2>
            {editingId && (
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                Batal
              </Button>
            )}
          </div>

          {error && (
            <p role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-xs font-medium text-[#C62828]">
              {error}
            </p>
          )}

          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul Bundle (mis. Set Koko Ayah & Anak)"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
          />
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))}
            placeholder="Slug URL (opsional)"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-xs font-mono"
          />
          <input
            required
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subjudul singkat (mis. Kurta Arkan + Setelan Anak Rayyan)"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Deskripsi manfaat paket..."
            className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
          />

          {/* Image Upload / Preset */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#403F3F]">Foto Sampul Bundle</label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] underline cursor-pointer">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploading ? 'Mengunggah…' : 'Upload File'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUpload}
                  className="sr-only"
                />
              </label>
            </div>
            <select
              value={IMAGE_PRESETS.some((p) => p.url === imageUrl) ? imageUrl : ''}
              onChange={(e) => {
                if (e.target.value) setImageUrl(e.target.value);
              }}
              className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-xs"
            >
              <option value="">Pilih preset studio atau tempel URL…</option>
              {IMAGE_PRESETS.map((p) => (
                <option key={p.url} value={p.url}>
                  {p.label}
                </option>
              ))}
            </select>
            <input
              required
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="/assets/images/... atau https://..."
              className="w-full h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs font-mono"
            />
          </div>

          {/* Items Builder */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#1F1F1F]">Item dalam Paket (min. 2)</label>
              <button
                type="button"
                onClick={() => {
                  const nextProd = products[0]?.id;
                  if (nextProd) setItems((prev) => [...prev, { productId: nextProd, qty: 1 }]);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F1F1F] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Item</span>
              </button>
            </div>

            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={item.productId}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, productId: e.target.value } : row))
                      )
                    }
                    className="flex-1 h-9 px-2.5 rounded-lg bg-[#EEEEEE] text-xs"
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
                    aria-label="Jumlah item"
                    className="w-16 h-9 px-2 rounded-lg bg-[#EEEEEE] text-xs text-center tabular-nums"
                  />
                  {items.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Hapus item"
                      className="h-9 w-9 rounded-lg border border-[#E1E1E1] text-[#C62828] inline-flex items-center justify-center cursor-pointer"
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
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPricingMode('percent')}
                className={`flex-1 h-8 rounded-full text-xs font-semibold cursor-pointer ${
                  pricingMode === 'percent'
                    ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                    : 'bg-white border border-[#E1E1E1] text-[#4B4B4B]'
                }`}
              >
                Diskon Persen (%)
              </button>
              <button
                type="button"
                onClick={() => setPricingMode('fixed')}
                className={`flex-1 h-8 rounded-full text-xs font-semibold cursor-pointer ${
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
                <label className="block text-xs font-medium text-[#403F3F] mb-1">
                  Persentase Diskon (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">
                  Harga Paket Tetap (Rp)
                </label>
                <input
                  type="number"
                  min={10000}
                  value={bundlePrice}
                  onChange={(e) => setBundlePrice(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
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

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">Urutan</label>
              <input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm tabular-nums"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#1F1F1F]"
              />
              <span>Aktif di Home</span>
            </label>
          </div>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan Bundle' : 'Simpan Bundle'}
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
                      onClick={() => void onToggleBundle(b)}
                      className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border cursor-pointer ${
                        b.isActive
                          ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                          : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                      }`}
                    >
                      {b.isActive ? 'Aktif' : 'Nonaktif'}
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
                  <Button variant="secondary" size="sm" onClick={() => startEdit(b)}>
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(b)}
                    aria-label={`Hapus ${b.title}`}
                    className="h-11 w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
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
        title="Hapus Bundle?"
        description={`Bundle "${deleteTarget?.title || ''}" akan dihapus dari storefront.`}
        confirmLabel="Ya, Hapus Bundle"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteBundle(deleteTarget.id);
          } finally {
            setDeleting(false);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
