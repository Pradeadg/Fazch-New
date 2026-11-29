import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Heart,
  ImagePlus,
  Plus,
  ShoppingCart,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatRupiah } from '../../utils/format';
import type { Category, OccasionTag, Product } from '../../types/fazch';
import {
  CARE_PRESETS,
  COLOR_SWATCH_PRESETS,
  IMAGE_PRESETS,
  MATERIAL_PRESETS,
  OCCASION_OPTIONS,
  uploadAdminMedia,
} from './adminTypes';
import { Button, SafeImage } from '../ui/Primitives';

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
  onClose: () => void;
  onSave: (payload: ProductSavePayload, existingId?: string) => Promise<boolean>;
}

const SIZE_SUGGESTIONS = ['S', 'M', 'L', 'XL', '4T', '6T', '8T', '10T', 'All Size'];

export function AdminProductEditor({
  open,
  product,
  categories,
  adminToken,
  onClose,
  onSave,
}: AdminProductEditorProps) {
  const [name, setName] = useState(product?.name || '');
  const [slug, setSlug] = useState(product?.slug || '');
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

  const [images, setImages] = useState<
    Array<{ id?: string; url: string; alt: string; sortOrder: number }>
  >(
    product?.images.length
      ? product.images.map((i) => ({ ...i }))
      : [{ url: IMAGE_PRESETS[0].url, alt: '', sortOrder: 1 }]
  );
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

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

  const previewColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of variants) {
      if (v.colorHex) map.set(v.colorHex, v.colorName || v.colorHex);
    }
    return Array.from(map.entries());
  }, [variants]);

  const previewTotalStock = useMemo(
    () => variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0),
    [variants]
  );

  if (!open) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setUploadingImage(true);
    try {
      const { url } = await uploadAdminMedia(file, adminToken);
      setImages((prev) => [
        ...prev,
        { url, alt: name || 'Foto produk FAZCH', sortOrder: prev.length + 1 },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal upload gambar.');
    } finally {
      setUploadingImage(false);
    }
  };

  const addImageByUrl = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    setImages((prev) => [
      ...prev,
      { url: trimmed, alt: name || 'Foto produk FAZCH', sortOrder: prev.length + 1 },
    ]);
    setImageUrlInput('');
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next.map((img, i) => ({ ...img, sortOrder: i + 1 }));
    });
  };

  const addVariantRow = () => {
    const last = variants[variants.length - 1];
    const baseSku = (slug || name || 'FZC')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 4) || 'FZC';
    setVariants((prev) => [
      ...prev,
      {
        colorName: last?.colorName || 'Hitam Arang',
        colorHex: last?.colorHex || '#1F1F1F',
        size: 'XL',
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
      setError('Tambahkan minimal satu gambar produk.');
      return;
    }
    if (variants.length === 0) {
      setError('Tambahkan minimal satu varian produk.');
      return;
    }

    const parsedBasePrice = Number(basePrice);
    if (!Number.isFinite(parsedBasePrice) || parsedBasePrice < 10000) {
      setError('Harga dasar minimal Rp 10.000.');
      return;
    }

    const parsedCompare = comparePrice.trim() ? Number(comparePrice) : null;
    const payload: ProductSavePayload = {
      name: name.trim(),
      slug: slug.trim() || undefined,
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
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product ? `Edit ${product.name}` : 'Tambah Produk Baru'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-6xl max-h-[92vh] bg-white rounded-2xl border border-[#E1E1E1] flex flex-col overflow-hidden fazch-popover">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E1E1E1]">
          <div>
            <p className="text-xs font-medium text-[#707070]">
              {product ? 'Edit Produk & Varian' : 'Tambah Produk Baru'}
            </p>
            <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
              {name || 'Produk Tanpa Nama'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor produk"
            className="h-10 w-10 rounded-full inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#FDECEC] border border-[#F3BFC0] text-xs font-medium text-[#C62828]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Form Column */}
            <div className="lg:col-span-8 space-y-6">
              {/* Basic Info */}
              <div className="rounded-2xl border border-[#E1E1E1] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                    Informasi Dasar
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 accent-[#1F1F1F]"
                    />
                    <span>{isActive ? 'Aktif (Tampil di Toko)' : 'Draft (Disembunyikan)'}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Nama Produk *
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Mis. Koko Kurta Linen Arkan"
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Slug URL (opsional, huruf kecil &amp; tanda hubung)
                    </label>
                    <input
                      value={slug}
                      onChange={(e) =>
                        setSlug(
                          e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]+/g, '-')
                        )
                      }
                      placeholder="otomatis-dari-nama-produk"
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Kategori *
                    </label>
                    <select
                      value={categorySlug}
                      onChange={(e) => setCategorySlug(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Label Koleksi *
                    </label>
                    <input
                      required
                      value={collectionLabel}
                      onChange={(e) => setCollectionLabel(e.target.value)}
                      placeholder="Mis. Esensial Pria"
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Harga Dasar (Rp) *
                    </label>
                    <input
                      required
                      type="number"
                      min={10000}
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Harga Coret / Banding (opsional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={comparePrice}
                      onChange={(e) => setComparePrice(e.target.value)}
                      placeholder="Kosongkan jika tidak diskon"
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Berat (gram)
                    </label>
                    <input
                      type="number"
                      min={50}
                      value={weightGrams}
                      onChange={(e) => setWeightGrams(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Catatan Model (opsional, R8.8)
                    </label>
                    <input
                      value={modelNote}
                      onChange={(e) => setModelNote(e.target.value)}
                      placeholder="Model TB 176 cm / BB 70 kg memakai size L"
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#403F3F] mb-2">
                    Momen Pemakaian (Tab Home &amp; Filter Katalog)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {OCCASION_OPTIONS.map((opt) => {
                      const checked = occasions.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className={`inline-flex items-center gap-2 min-h-[36px] px-3.5 rounded-full border text-xs font-medium cursor-pointer transition-colors ${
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
                  <label className="block text-xs font-medium text-[#403F3F] mb-1">
                    Deskripsi Produk *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Jelaskan potongan, siluet, kenyamanan, dan momen pemakaian..."
                    className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#403F3F]">Bahan (Material) *</label>
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) setMaterial(e.target.value);
                        }}
                        className="text-[11px] bg-[#F5F5F5] border border-[#E1E1E1] rounded-md px-2 py-0.5 text-[#403F3F]"
                      >
                        <option value="">Pilih preset bahan…</option>
                        {MATERIAL_PRESETS.map((m) => (
                          <option key={m} value={m}>
                            {m.slice(0, 32)}…
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="w-full p-2.5 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#403F3F]">Perawatan (Care) *</label>
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) setCare(e.target.value);
                        }}
                        className="text-[11px] bg-[#F5F5F5] border border-[#E1E1E1] rounded-md px-2 py-0.5 text-[#403F3F]"
                      >
                        <option value="">Pilih preset perawatan…</option>
                        {CARE_PRESETS.map((c) => (
                          <option key={c} value={c}>
                            {c.slice(0, 32)}…
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={care}
                      onChange={(e) => setCare(e.target.value)}
                      className="w-full p-2.5 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F]"
                    />
                  </div>
                </div>
              </div>

              {/* Multi-Image Manager */}
              <div className="rounded-2xl border border-[#E1E1E1] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                      Galeri Gambar ({images.length})
                    </h3>
                    <p className="text-xs text-[#707070]">
                      Upload JPEG/PNG/WebP (maks 5 MB), pilih preset studio, atau tempel URL `https://`.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black cursor-pointer">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{uploadingImage ? 'Mengunggah…' : 'Upload Gambar'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingImage}
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) addImageByUrl(e.target.value);
                    }}
                    className="h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F]"
                  >
                    <option value="">+ Tambah dari Foto Studio Preset…</option>
                    {IMAGE_PRESETS.map((img) => (
                      <option key={img.url} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-1 min-w-[220px] gap-1.5">
                    <input
                      type="url"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="https://... (URL gambar eksternal)"
                      className="flex-1 h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F]"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => addImageByUrl(imageUrlInput)}
                    >
                      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Tambah
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  {images.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="flex items-center gap-3 p-2.5 rounded-xl border border-[#E1E1E1] bg-[#FAFAFA]"
                    >
                      <SafeImage
                        src={img.url}
                        alt={img.alt || name || 'Preview'}
                        className="h-14 w-11 rounded-lg object-cover bg-white shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-[11px] font-mono text-[#707070] truncate">{img.url}</p>
                        <input
                          value={img.alt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setImages((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, alt: val } : item))
                            );
                          }}
                          placeholder="Teks alt deskriptif gambar"
                          className="w-full h-8 px-2.5 rounded-md bg-white border border-[#E1E1E1] text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveImage(idx, -1)}
                          aria-label="Naikkan urutan gambar"
                          className="h-8 w-8 rounded-lg border border-[#E1E1E1] bg-white inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => moveImage(idx, 1)}
                          aria-label="Turunkan urutan gambar"
                          className="h-8 w-8 rounded-lg border border-[#E1E1E1] bg-white inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Hapus gambar"
                          className="h-8 w-8 rounded-lg border border-[#E1E1E1] bg-white text-[#C62828] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Variant Builder */}
              <div className="rounded-2xl border border-[#E1E1E1] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                      Variant Builder ({variants.length} varian)
                    </h3>
                    <p className="text-xs text-[#707070]">
                      Atur kombinasi warna (swatch hex), ukuran, SKU, harga override opsional, dan stok.
                    </p>
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={addVariantRow}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Tambah Varian
                  </Button>
                </div>

                {/* Preset Swatch Quick Helper */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#707070]">
                  <span>Preset warna produk:</span>
                  {COLOR_SWATCH_PRESETS.map((sw) => (
                    <span
                      key={sw.hex}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#F5F5F5] border border-[#E1E1E1] text-[11px] text-[#1F1F1F]"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: sw.hex }}
                      />
                      {sw.name}
                    </span>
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
                          aria-label="Pilih warna hex"
                          className="h-9 w-9 rounded-lg border border-[#E1E1E1] bg-white p-0.5 cursor-pointer shrink-0"
                        />
                        <input
                          value={v.colorName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, colorName: val } : item))
                            );
                          }}
                          placeholder="Nama warna"
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <input
                          list="fazch-size-list"
                          value={v.size}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, size: val } : item))
                            );
                          }}
                          placeholder="Ukuran"
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <input
                          value={v.sku}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, sku: val } : item))
                            );
                          }}
                          placeholder="SKU"
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs font-mono"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          min={0}
                          value={v.price}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, price: val } : item))
                            );
                          }}
                          placeholder="Harga khusus"
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums"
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
                          aria-label="Stok varian"
                          placeholder="Stok"
                          className="w-full h-9 px-2 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums text-center"
                        />
                      </div>

                      <div className="sm:col-span-1 text-right">
                        <button
                          type="button"
                          disabled={variants.length <= 1}
                          onClick={() =>
                            setVariants((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Hapus varian"
                          className="h-9 w-9 rounded-lg border border-[#E1E1E1] bg-white text-[#C62828] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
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
            </div>

            {/* Right Live ProductCard Preview */}
            <div className="lg:col-span-4 lg:sticky lg:top-0 space-y-4">
              <div className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#707070]">
                    Live ProductCard Preview
                  </p>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-[#E9F6EF] text-[#2E7D5B]'
                        : 'bg-[#EEEEEE] text-[#707070]'
                    }`}
                  >
                    {isActive ? 'Aktif' : 'Draft'}
                  </span>
                </div>

                <div className="max-w-[260px] mx-auto bg-white p-3 rounded-2xl border border-[#E1E1E1]">
                  <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#EAEAEA] mb-3">
                    <SafeImage
                      src={images[0]?.url}
                      alt={name || 'Preview Produk'}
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
                    <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#707070] truncate max-w-full mb-1">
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
                    {previewColors.length > 0 && (
                      <div className="mt-2 flex items-center gap-1.5">
                        {previewColors.slice(0, 4).map(([hex, cname]) => (
                          <span
                            key={hex}
                            title={cname}
                            className="h-2.5 w-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-[11px] text-[#707070] text-center tabular-nums">
                  Total stok: {previewTotalStock} pcs · {variants.length} varian
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#E1E1E1] flex items-center justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {product ? 'Simpan Perubahan Produk' : 'Simpan Produk Baru'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
