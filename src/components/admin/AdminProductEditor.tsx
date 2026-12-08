import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatRupiah } from '../../utils/format';
import { slugifyIndonesian } from '../../utils/adminHelpers';
import type { Category, OccasionTag, Product } from '../../types/fazch';
import {
  CARE_PRESETS,
  COLOR_SWATCH_PRESETS,
  IMAGE_PRESETS,
  MATERIAL_PRESETS,
  OCCASION_OPTIONS,
} from './adminTypes';
import {
  AdminMultiImageUploader,
  AdvancedSettingsAccordion,
  type ProductGalleryImage,
} from './AdminMediaUploader';
import { Button, SafeImage, useFocusTrap } from '../ui/Primitives';
import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

export interface ProductSavePayload {
  name: string;
  slug?: string;
  categorySlug: string;
  collectionLabel: string;
  basePrice: number;
  comparePrice: number | null;
  weightGrams: number;
  occasions: OccasionTag[];
  modelNote?: string;
  description: string;
  material: string;
  care: string;
  isActive: boolean;
  images: Array<{ id?: string; url: string; alt: string; sortOrder: number }>;
  variants: Array<{
    id?: string;
    colorName: string;
    colorHex: string;
    size: string;
    sku: string;
    price: number | null;
    stock: number;
  }>;
}

interface AdminProductEditorProps {
  open: boolean;
  product: Product | null;
  categories: Category[];
  adminToken: string;
  onDirtyChange?: (dirty: boolean) => void;
  onClose: () => void;
  onSave: (payload: ProductSavePayload, existingId?: string) => Promise<boolean>;
}

const SIZE_SUGGESTIONS = ['S', 'M', 'L', 'XL', '4T', '6T', '8T', '10T', 'All Size'];

export function AdminProductEditor({
  open,
  product,
  categories,
  adminToken,
  onDirtyChange,
  onClose,
  onSave,
}: AdminProductEditorProps) {
  const { showToast } = useStore();
  const modalRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState(product?.name || '');
  const [slug, setSlug] = useState(product?.slug || '');
  const [slugTouched, setSlugTouched] = useState(Boolean(product?.slug));
  const [categorySlug, setCategorySlug] = useState(
    product?.categorySlug || categories[0]?.slug || 'muslim-pria'
  );
  const [collectionLabel, setCollectionLabel] = useState(
    product?.collectionLabel || 'Esensial Pria'
  );
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [basePrice, setBasePrice] = useState(String(product?.basePrice ?? 215000));
  const [comparePrice, setComparePrice] = useState(
    product?.comparePrice ? String(product.comparePrice) : ''
  );
  const [weightGrams, setWeightGrams] = useState(String(product?.weightGrams ?? 320));
  const [occasions, setOccasions] = useState<OccasionTag[]>(
    product?.occasions && product.occasions.length > 0 ? product.occasions : ['harian']
  );
  const [modelNote, setModelNote] = useState(product?.modelNote || '');
  const [description, setDescription] = useState(product?.description || '');
  const [material, setMaterial] = useState(product?.material || MATERIAL_PRESETS[0]);
  const [care, setCare] = useState(product?.care || CARE_PRESETS[0]);
  const [showAltFields, setShowAltFields] = useState(false);

  const [images, setImages] = useState<ProductGalleryImage[]>(
    product?.images.length
      ? product.images.map((i) => ({ ...i }))
      : [{ url: IMAGE_PRESETS[0].url, alt: '', sortOrder: 1 }]
  );

  const [variants, setVariants] = useState<
    Array<{
      id?: string;
      colorName: string;
      colorHex: string;
      size: string;
      sku: string;
      price: string;
      stock: string;
    }>
  >(
    product?.variants.length
      ? product.variants.map((v) => ({
          id: v.id,
          colorName: v.colorName,
          colorHex: v.colorHex,
          size: v.size,
          sku: v.sku,
          price: v.price !== null ? String(v.price) : '',
          stock: String(v.stock),
        }))
      : [
          {
            colorName: 'Hitam Arang',
            colorHex: '#1F1F1F',
            size: 'M',
            sku: 'FZC-NEW-BLK-M',
            price: '',
            stock: '10',
          },
          {
            colorName: 'Hitam Arang',
            colorHex: '#1F1F1F',
            size: 'L',
            sku: 'FZC-NEW-BLK-L',
            price: '',
            stock: '10',
          },
        ]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentSnapshot = JSON.stringify({
    name,
    slug,
    categorySlug,
    collectionLabel,
    isActive,
    basePrice,
    comparePrice,
    weightGrams,
    occasions,
    modelNote,
    description,
    material,
    care,
    images,
    variants,
  });
  const initialSnapshotRef = useRef<string>(currentSnapshot);
  const isDirty = open && currentSnapshot !== initialSnapshotRef.current;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  const { confirmDiscard, DiscardDialog, showConfirm } = useUnsavedChangesGuard({ isDirty });

  const handleRequestClose = useCallback(() => {
    if (showConfirm) return;
    confirmDiscard(onClose);
  }, [showConfirm, confirmDiscard, onClose]);

  useFocusTrap(open, modalRef, handleRequestClose);

  const previewTotalStock = useMemo(
    () => variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0),
    [variants]
  );

  if (!open) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (!product && !slugTouched) {
      setSlug(slugifyIndonesian(val));
    }
  };

  const addVariantRow = (swatch?: { name: string; hex: string }) => {
    const last = variants[variants.length - 1];
    const baseSku = (slug || slugifyIndonesian(name) || 'FZC')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 4) || 'FZC';
    setVariants((prev) => [
      ...prev,
      {
        colorName: swatch?.name || last?.colorName || 'Hitam Arang',
        colorHex: swatch?.hex || last?.colorHex || '#1F1F1F',
        size: swatch ? 'M' : 'XL',
        sku: `FZC-${baseSku}-${prev.length + 1}`,
        price: '',
        stock: '8',
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (images.length === 0) {
      setError('Tambahkan minimal satu foto produk.');
      return;
    }
    if (variants.length === 0) {
      setError('Tambahkan minimal satu pilihan warna & ukuran.');
      return;
    }

    const parsedBasePrice = Number(basePrice);
    if (!Number.isFinite(parsedBasePrice) || parsedBasePrice < 10000) {
      setError('Harga jual minimal Rp 10.000.');
      return;
    }

    const parsedCompare = comparePrice.trim() ? Number(comparePrice) : null;
    const autoSlug = slug.trim() || slugifyIndonesian(name.trim());
    const payload: ProductSavePayload = {
      name: name.trim(),
      slug: autoSlug || undefined,
      categorySlug,
      collectionLabel: collectionLabel.trim(),
      basePrice: Math.round(parsedBasePrice),
      comparePrice: parsedCompare && parsedCompare > 0 ? Math.round(parsedCompare) : null,
      weightGrams: Math.max(50, Math.round(Number(weightGrams) || 300)),
      occasions: occasions.length > 0 ? occasions : ['harian'],
      modelNote: modelNote.trim() || undefined,
      description: description.trim(),
      material: material.trim(),
      care: care.trim(),
      isActive,
      images: images.map((img, i) => ({
        id: img.id,
        url: img.url.trim(),
        alt: img.alt.trim() || name.trim(),
        sortOrder: i + 1,
      })),
      variants: variants.map((v, idx) => ({
        id: v.id,
        colorName: v.colorName.trim() || 'Hitam Arang',
        colorHex: /^#[0-9A-Fa-f]{6}$/.test(v.colorHex) ? v.colorHex : '#1F1F1F',
        size: v.size.trim() || 'M',
        sku: v.sku.trim() || `FZC-VAR-${idx + 1}`,
        price: v.price.trim() ? Math.round(Number(v.price)) : null,
        stock: Math.max(0, Math.round(Number(v.stock) || 0)),
      })),
    };

    setSaving(true);
    try {
      const ok = await onSave(payload, product?.id);
      if (ok) {
        initialSnapshotRef.current = currentSnapshot;
        onClose();
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan produk. Periksa koneksi lalu coba lagi.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product ? `Ubah ${product.name}` : 'Tambah Produk Baru'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleRequestClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-6xl max-h-[92dvh] bg-white rounded-2xl border border-[#E1E1E1] flex flex-col overflow-hidden fazch-popover focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E1E1E1]">
          <div>
            <p className="text-xs font-medium text-[#707070]">
              {product ? 'Ubah Produk' : 'Produk Baru'}
            </p>
            <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
              {name || 'Produk Tanpa Nama'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Tutup editor produk"
            className="h-11 w-11 min-h-11 min-w-11 rounded-full inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto overscroll-contain p-6">
          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-[#FDECEC] border border-[#F3BFC0] text-xs font-medium text-[#C62828]"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Media-First Composer Column */}
            <div className="lg:col-span-8 space-y-6">
              {/* 1. Foto Produk (Media First) */}
              <div className="rounded-2xl border border-[#E1E1E1] p-5 space-y-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                    Foto Produk ({images.length})
                  </h3>
                  <p className="text-xs text-[#707070]">
                    Unggah banyak foto sekaligus, potong ukuran 5:7 agar seragam, dan atur urutan tampilnya.
                  </p>
                </div>

                <AdminMultiImageUploader
                  images={images}
                  productName={name}
                  onChangeImages={setImages}
                  adminToken={adminToken}
                  showAltFields={showAltFields}
                />
              </div>

              {/* 2. Informasi Utama */}
              <div className="rounded-2xl border border-[#E1E1E1] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                    Informasi Produk
                  </h3>
                  <label className="min-h-11 inline-flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 accent-[#1F1F1F]"
                    />
                    <span>{isActive ? 'Tampilkan di Toko' : 'Simpan sebagai Draf'}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prod-name"
                      className="block text-xs font-medium text-[#403F3F] mb-1"
                    >
                      Nama Produk *
                    </label>
                    <input
                      id="prod-name"
                      required
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="Contoh: Koko Kurta Linen Arkan…"
                      className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-category"
                      className="block text-xs font-medium text-[#403F3F] mb-1"
                    >
                      Kategori *
                    </label>
                    <select
                      id="prod-category"
                      value={categorySlug}
                      onChange={(e) => setCategorySlug(e.target.value)}
                      className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="prod-collection"
                      className="block text-xs font-medium text-[#403F3F] mb-1"
                    >
                      Label Koleksi *
                    </label>
                    <input
                      id="prod-collection"
                      required
                      value={collectionLabel}
                      onChange={(e) => setCollectionLabel(e.target.value)}
                      placeholder="Contoh: Esensial Pria…"
                      className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-price"
                      className="block text-xs font-medium text-[#403F3F] mb-1"
                    >
                      Harga Jual (Rp) *
                    </label>
                    <input
                      id="prod-price"
                      required
                      type="number"
                      min={10000}
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F] tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-compare-price"
                      className="block text-xs font-medium text-[#403F3F] mb-1"
                    >
                      Harga Sebelum Diskon (opsional)
                    </label>
                    <input
                      id="prod-compare-price"
                      type="number"
                      min={0}
                      value={comparePrice}
                      onChange={(e) => setComparePrice(e.target.value)}
                      placeholder="Kosongkan jika harga normal…"
                      className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#403F3F] mb-2">
                    Momen Pemakaian
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {OCCASION_OPTIONS.map((opt) => {
                      const checked = occasions.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className={`inline-flex items-center gap-2 min-h-11 px-4 rounded-full border text-xs font-medium cursor-pointer transition-colors ${
                            checked
                              ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#FAFAFA]'
                              : 'border-[#E1E1E1] bg-white text-[#4B4B4B] hover:border-[#1F1F1F]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setOccasions((prev) =>
                                prev.includes(opt.id)
                                  ? prev.filter((x) => x !== opt.id)
                                  : [...prev, opt.id]
                              )
                            }
                            className="sr-only"
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="prod-description"
                    className="block text-xs font-medium text-[#403F3F] mb-1"
                  >
                    Deskripsi Produk *
                  </label>
                  <textarea
                    id="prod-description"
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ceritakan potongan, bahan, dan kenyamanan saat dipakai…"
                    className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="prod-material" className="text-xs font-medium text-[#403F3F]">
                        Bahan Kain *
                      </label>
                      <select
                        aria-label="Pilih template bahan kain"
                        value=""
                        onChange={(e) => {
                          if (e.target.value) setMaterial(e.target.value);
                        }}
                        className="min-h-11 text-xs bg-[#F5F5F5] border border-[#E1E1E1] rounded-md px-2.5 py-1 text-[#403F3F]"
                      >
                        <option value="">Isi cepat…</option>
                        {MATERIAL_PRESETS.map((m) => (
                          <option key={m} value={m}>
                            {m.slice(0, 32)}…
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      id="prod-material"
                      required
                      rows={2}
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="w-full p-2.5 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="prod-care" className="text-xs font-medium text-[#403F3F]">
                        Cara Perawatan *
                      </label>
                      <select
                        aria-label="Pilih template cara perawatan"
                        value=""
                        onChange={(e) => {
                          if (e.target.value) setCare(e.target.value);
                        }}
                        className="min-h-11 text-xs bg-[#F5F5F5] border border-[#E1E1E1] rounded-md px-2.5 py-1 text-[#403F3F]"
                      >
                        <option value="">Isi cepat…</option>
                        {CARE_PRESETS.map((c) => (
                          <option key={c} value={c}>
                            {c.slice(0, 32)}…
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      id="prod-care"
                      required
                      rows={2}
                      value={care}
                      onChange={(e) => setCare(e.target.value)}
                      className="w-full p-2.5 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Pilihan Warna & Ukuran */}
              <div className="rounded-2xl border border-[#E1E1E1] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                      Pilihan Warna &amp; Ukuran ({variants.length} varian)
                    </h3>
                    <p className="text-xs text-[#707070]">
                      Atur warna, ukuran, kode barang, harga khusus bila ada, dan jumlah stok.
                    </p>
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={() => addVariantRow()}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Tambah Varian
                  </Button>
                </div>

                {/* Clickable Preset Color Swatch Helper */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#707070]">
                  <span>Tambah cepat warna:</span>
                  {COLOR_SWATCH_PRESETS.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => addVariantRow(sw)}
                      className="inline-flex items-center gap-1.5 min-h-11 px-3 py-1 rounded-full bg-[#F5F5F5] border border-[#E1E1E1] text-xs font-medium text-[#1F1F1F] hover:border-[#1F1F1F] transition-colors cursor-pointer"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>+ {sw.name}</span>
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {variants.map((v, idx) => (
                    <div
                      key={v.id || idx}
                      className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center p-3 rounded-xl border border-[#E1E1E1] bg-[#FAFAFA]"
                    >
                      <div className="col-span-2 sm:col-span-3 flex items-center gap-1.5">
                        <input
                          type="color"
                          value={v.colorHex}
                          onChange={(e) => {
                            const hex = e.target.value.toUpperCase();
                            const preset = COLOR_SWATCH_PRESETS.find(
                              (p) => p.hex.toUpperCase() === hex
                            );
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      colorHex: hex,
                                      colorName: preset ? preset.name : item.colorName,
                                    }
                                  : item
                              )
                            );
                          }}
                          aria-label={`Pilih warna varian ${idx + 1}`}
                          className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-white p-1 cursor-pointer shrink-0"
                        />
                        <input
                          value={v.colorName}
                          aria-label={`Nama warna varian ${idx + 1}`}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, colorName: val } : item))
                            );
                          }}
                          placeholder="Nama warna…"
                          className="w-full min-h-11 h-11 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <input
                          list="fazch-size-list"
                          value={v.size}
                          aria-label={`Ukuran varian ${idx + 1}`}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, size: val } : item))
                            );
                          }}
                          placeholder="Ukuran"
                          className="w-full min-h-11 h-11 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <input
                          value={v.sku}
                          aria-label={`Kode SKU varian ${idx + 1}`}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, sku: val } : item))
                            );
                          }}
                          placeholder="Kode SKU"
                          className="w-full min-h-11 h-11 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          min={0}
                          value={v.price}
                          aria-label={`Harga khusus varian ${idx + 1}`}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, price: val } : item))
                            );
                          }}
                          placeholder="Harga khusus"
                          className="w-full min-h-11 h-11 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-1">
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, stock: val } : item))
                            );
                          }}
                          aria-label={`Stok varian ${idx + 1}`}
                          placeholder="Stok"
                          className="w-full min-h-11 h-11 px-2 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums text-center"
                        />
                      </div>

                      <div className="sm:col-span-1 text-right">
                        <button
                          type="button"
                          disabled={variants.length <= 1}
                          onClick={() =>
                            setVariants((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Hapus varian ${idx + 1}`}
                          className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-white text-[#C62828] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <datalist id="fazch-size-list">
                    {SIZE_SUGGESTIONS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* 4. Pengaturan Lanjutan (Opsional) */}
              <AdvancedSettingsAccordion>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  <div>
                    <label
                      htmlFor="prod-slug"
                      className="block text-xs font-medium text-[#403F3F] mb-1"
                    >
                      Tautan Halaman Produk (otomatis dari nama)
                    </label>
                    <input
                      id="prod-slug"
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'));
                      }}
                      placeholder="otomatis-dari-nama-produk"
                      className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-weight"
                      className="block text-xs font-medium text-[#403F3F] mb-1"
                    >
                      Berat Pengiriman (gram)
                    </label>
                    <input
                      id="prod-weight"
                      type="number"
                      min={50}
                      value={weightGrams}
                      onChange={(e) => setWeightGrams(e.target.value)}
                      className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F] tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prod-model-note"
                      className="block text-xs font-medium text-[#403F3F] mb-1"
                    >
                      Catatan Ukuran Model (opsional)
                    </label>
                    <input
                      id="prod-model-note"
                      value={modelNote}
                      onChange={(e) => setModelNote(e.target.value)}
                      placeholder="Contoh: Model TB 176 cm / BB 70 kg memakai ukuran L…"
                      className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                    />
                  </div>
                  <label className="sm:col-span-2 min-h-11 inline-flex items-center gap-2 text-xs text-[#403F3F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showAltFields}
                      onChange={(e) => setShowAltFields(e.target.checked)}
                      className="h-4 w-4 accent-[#1F1F1F]"
                    />
                    <span>Atur keterangan teks gambar secara manual</span>
                  </label>
                </div>
              </AdvancedSettingsAccordion>
            </div>

            {/* Right Live Preview Column */}
            <div className="lg:col-span-4 lg:sticky lg:top-0 space-y-4">
              <div className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#707070]">Pratinjau di Toko</p>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-[#E9F6EF] text-[#2E7D5B]'
                        : 'bg-[#EEEEEE] text-[#707070]'
                    }`}
                  >
                    {isActive ? 'Aktif' : 'Draf'}
                  </span>
                </div>

                <div className="max-w-[260px] mx-auto bg-white p-3 rounded-2xl border border-[#E1E1E1]">
                  <div className="relative aspect-[5/7] w-full rounded-2xl overflow-hidden bg-[#EAEAEA] mb-3">
                    <SafeImage
                      src={images[0]?.url}
                      alt={name || 'Pratinjau Produk'}
                      className={`h-full w-full object-cover object-top ${
                        previewTotalStock <= 0 ? 'opacity-55 grayscale' : ''
                      }`}
                    />
                    <div className="absolute top-3 right-3 flex flex-col gap-1.5">
                      <span className="h-9 w-9 rounded-full bg-white/95 border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F]">
                        <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="h-9 w-9 rounded-full bg-white/95 border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F]">
                        <Heart className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                    {previewTotalStock <= 0 && (
                      <div className="absolute inset-x-3 bottom-3 bg-white/95 border border-[#E1E1E1] rounded-full py-1.5 text-center text-xs font-semibold text-[#403F3F]">
                        Habis
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-center text-center px-1">
                    <span className="text-xs font-medium uppercase tracking-[0.08em] text-[#707070] truncate max-w-full mb-1">
                      {collectionLabel || 'Koleksi FAZCH'}
                    </span>
                    <p className="font-display text-sm font-semibold text-[#1F1F1F] line-clamp-2 mb-1">
                      {name || 'Nama Produk FAZCH'}
                    </p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                        {formatRupiah(Number(basePrice) || 0)}
                      </span>
                      {Number(comparePrice) > Number(basePrice) && (
                        <span className="text-xs text-[#707070] line-through tabular-nums">
                          {formatRupiah(Number(comparePrice))}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#707070] text-center tabular-nums">
                  Total stok: {previewTotalStock} pcs · {variants.length} varian
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#E1E1E1] flex items-center justify-end gap-3">
            <Button type="button" variant="secondary" onClick={handleRequestClose}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {product ? 'Simpan Perubahan' : 'Simpan Produk'}
            </Button>
          </div>
        </form>
        {DiscardDialog}
      </div>
    </div>
  );
}
