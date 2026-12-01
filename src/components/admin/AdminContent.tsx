import React, { useMemo, useState } from 'react';
import { Edit3, Film, Plus, Trash2, Upload, X } from 'lucide-react';
import { formatDateIndo } from '../../utils/format';
import type { Banner, BannerSlot, BlogPost, Category } from '../../types/fazch';
import { IMAGE_PRESETS, uploadAdminMedia } from './adminTypes';
import { SafeMarkdown } from '../../pages/BlogPages';
import { Button, ConfirmDialog, SafeImage, VideoBannerMedia } from '../ui/Primitives';

/* =========================================================
   1. CATEGORIES CRUD (R18.3)
   ========================================================= */
interface AdminCategoriesProps {
  categories: Category[];
  adminToken: string;
  onSaveCategory: (
    payload: {
      name: string;
      slug?: string;
      description: string;
      imageUrl: string;
      sortOrder: number;
      isActive: boolean;
    },
    existingId?: string
  ) => Promise<boolean>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export function AdminCategories({
  categories,
  adminToken,
  onSaveCategory,
  onDeleteCategory,
}: AdminCategoriesProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(IMAGE_PRESETS[3].url);
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setDescription('');
    setImageUrl(IMAGE_PRESETS[3].url);
    setSortOrder(String(categories.length + 1));
    setIsActive(true);
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description);
    setImageUrl(cat.imageUrl);
    setSortOrder(String(cat.sortOrder));
    setIsActive(cat.isActive);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadAdminMedia(file, adminToken);
      setImageUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await onSaveCategory(
        {
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim(),
          imageUrl: imageUrl.trim(),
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
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Manajemen Kategori</h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Tambah, ubah, atau atur urutan kategori produk yang tampil di navigasi &amp; filter katalog.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? 'Edit Kategori' : 'Tambah Kategori Baru'}
            </h2>
            {editingId && (
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                Batal
              </Button>
            )}
          </div>

          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama Kategori (mis. Couple Ayah & Anak)"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
          />
          <input
            value={slug}
            onChange={(e) =>
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))
            }
            placeholder="Slug URL (mis. couple-ayah-anak)"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm font-mono"
          />
          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Deskripsi singkat kategori"
            className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
          />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#403F3F]">Gambar Kategori</label>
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
              <option value="">Pilih preset studio atau masukkan URL…</option>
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
              <span>Aktif di Storefront</span>
            </label>
          </div>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan Kategori' : 'Simpan Kategori'}
          </Button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-2xl border border-[#E1E1E1] bg-white p-4 flex items-center gap-4"
            >
              <SafeImage
                src={cat.imageUrl}
                alt={cat.name}
                className="h-16 w-20 rounded-xl object-cover bg-[#F5F5F5] shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-display text-base font-semibold text-[#1F1F1F] truncate">
                    {cat.name}
                  </p>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      cat.isActive
                        ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                        : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                    }`}
                  >
                    {cat.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <p className="text-xs font-mono text-[#707070]">
                  /{cat.slug} · Urutan #{cat.sortOrder}
                </p>
                <p className="text-xs text-[#4B4B4B] line-clamp-1 mt-0.5">{cat.description}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button variant="secondary" size="sm" onClick={() => startEdit(cat)}>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(cat)}
                  aria-label={`Hapus ${cat.name}`}
                  className="h-11 w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Kategori?"
        description={`Kategori "${deleteTarget?.name || ''}" akan dihapus.`}
        confirmLabel="Ya, Hapus Kategori"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteCategory(deleteTarget.id);
          } finally {
            setDeleting(false);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}

/* =========================================================
   2. HERO & BANNER SLOT MANAGER (R1, R2, R4, R18.4)
   ========================================================= */
interface AdminBannersProps {
  banners: Banner[];
  categories: Category[];
  adminToken: string;
  onSaveBanner: (
    payload: {
      slot: BannerSlot;
      eyebrow?: string;
      title: string;
      subtitle: string;
      ctaLabel: string;
      ctaUrl: string;
      imageUrl: string;
      videoUrl?: string;
      metadata?: Record<string, string>;
      startsAt: string;
      endsAt: string;
      sortOrder: number;
      isActive: boolean;
    },
    existingId?: string
  ) => Promise<boolean>;
  onDeleteBanner: (id: string) => Promise<void>;
  onToggleBanner: (banner: Banner) => Promise<void>;
}

const SLOT_LABELS: Record<BannerSlot, { label: string; desc: string }> = {
  hero: {
    label: 'Home Hero',
    desc: 'Slide utama di bagian paling atas halaman Home (R1.5).',
  },
  promo: {
    label: 'Promo Banner',
    desc: 'Banner promosi terjadwal di antara Latest Product & Rekomendasi (R4).',
  },
  category_tile: {
    label: 'Category Tiles',
    desc: 'Kartu kategori Pria / Anak / Couple di bawah Hero Home (R2.7).',
  },
};

export function AdminBanners({
  banners,
  categories,
  adminToken,
  onSaveBanner,
  onDeleteBanner,
  onToggleBanner,
}: AdminBannersProps) {
  const [activeSlot, setActiveSlot] = useState<BannerSlot>('hero');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eyebrow, setEyebrow] = useState('Koleksi Terbaru FAZCH');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Belanja Sekarang');
  const [ctaUrl, setCtaUrl] = useState('/katalog');
  const [imageUrl, setImageUrl] = useState<string>(IMAGE_PRESETS[5].url);
  const [videoUrl, setVideoUrl] = useState('');
  const [categorySlugMeta, setCategorySlugMeta] = useState(categories[0]?.slug || 'muslim-pria');
  const [startsAt, setStartsAt] = useState('2026-01-01');
  const [endsAt, setEndsAt] = useState('2028-12-31');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Banner | null>(null);
  const [deleting, setDeleting] = useState(false);

  const slotBanners = useMemo(
    () =>
      banners
        .filter((b) => (b.slot || 'promo') === activeSlot)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [banners, activeSlot]
  );

  const resetForm = (nextSlot: BannerSlot = activeSlot) => {
    setEditingId(null);
    setEyebrow(nextSlot === 'hero' ? 'Koleksi Terbaru FAZCH' : 'Penawaran Koleksi FAZCH');
    setTitle('');
    setSubtitle('');
    setCtaLabel(nextSlot === 'category_tile' ? 'Lihat Koleksi' : 'Belanja Sekarang');
    setCtaUrl(nextSlot === 'category_tile' ? `/katalog?kategori=${categories[0]?.slug || 'muslim-pria'}` : '/katalog');
    setImageUrl(nextSlot === 'category_tile' ? IMAGE_PRESETS[3].url : IMAGE_PRESETS[5].url);
    setVideoUrl('');
    setUploadError(null);
    setCategorySlugMeta(categories[0]?.slug || 'muslim-pria');
    setStartsAt('2026-01-01');
    setEndsAt('2028-12-31');
    setSortOrder(String(banners.filter((b) => (b.slot || 'promo') === nextSlot).length + 1));
    setIsActive(true);
  };

  const startEdit = (b: Banner) => {
    setActiveSlot(b.slot || 'promo');
    setEditingId(b.id);
    setEyebrow(b.eyebrow || '');
    setTitle(b.title);
    setSubtitle(b.subtitle);
    setCtaLabel(b.ctaLabel);
    setCtaUrl(b.ctaUrl);
    setImageUrl(b.imageUrl);
    setVideoUrl(b.videoUrl || '');
    setUploadError(null);
    setCategorySlugMeta(b.metadata?.categorySlug || 'muslim-pria');
    setStartsAt((b.startsAt || '2026-01-01').slice(0, 10));
    setEndsAt((b.endsAt || '2028-12-31').slice(0, 10));
    setSortOrder(String(b.sortOrder));
    setIsActive(b.isActive);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const { url } = await uploadAdminMedia(file, adminToken, 'image');
      setImageUrl(url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingVideo(true);
    setUploadError(null);
    try {
      const { url } = await uploadAdminMedia(file, adminToken, 'video');
      setVideoUrl(url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah video.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setUploadError(null);
    try {
      const metadata: Record<string, string> = {};
      if (activeSlot === 'category_tile' && categorySlugMeta) {
        metadata.categorySlug = categorySlugMeta;
      }
      const trimmedVideo = videoUrl.trim();
      const ok = await onSaveBanner(
        {
          slot: activeSlot,
          eyebrow: eyebrow.trim() || undefined,
          title: title.trim(),
          subtitle: subtitle.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          imageUrl: imageUrl.trim(),
          videoUrl: trimmedVideo ? trimmedVideo : editingId ? '' : undefined,
          metadata,
          startsAt: new Date(`${startsAt}T00:00:00.000Z`).toISOString(),
          endsAt: new Date(`${endsAt}T23:59:59.000Z`).toISOString(),
          sortOrder: Number(sortOrder) || 1,
          isActive,
        },
        editingId ?? undefined
      );
      if (ok) resetForm(activeSlot);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
          Hero &amp; Banner Slot Manager
        </h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Ubah gambar, headline, CTA, dan jadwal Home Hero, Promo Banner, serta Category Tiles tanpa mengubah kode.
        </p>
      </div>

      {/* Slot Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['hero', 'promo', 'category_tile'] as BannerSlot[]).map((slot) => {
          const active = activeSlot === slot;
          const count = banners.filter((b) => (b.slot || 'promo') === slot).length;
          return (
            <button
              key={slot}
              type="button"
              onClick={() => {
                setActiveSlot(slot);
                resetForm(slot);
              }}
              className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                  : 'bg-white border border-[#E1E1E1] text-[#4B4B4B] hover:border-[#1F1F1F]'
              }`}
            >
              <span>{SLOT_LABELS[slot].label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-[#F5F5F5] text-[#403F3F]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-[#707070]">{SLOT_LABELS[activeSlot].desc}</p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? `Edit ${SLOT_LABELS[activeSlot].label}` : `Tambah ${SLOT_LABELS[activeSlot].label}`}
            </h2>
            {editingId && (
              <Button type="button" variant="ghost" size="sm" onClick={() => resetForm(activeSlot)}>
                Batal
              </Button>
            )}
          </div>

          <input
            value={eyebrow}
            onChange={(e) => setEyebrow(e.target.value)}
            placeholder="Eyebrow / Label atas (opsional)"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
          />
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Headline / Judul"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
          />
          <textarea
            required
            rows={2}
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subjudul / Deskripsi"
            className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              required
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder="Label CTA"
              className="h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
            />
            <input
              required
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              placeholder="/katalog"
              className="h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm font-mono"
            />
          </div>

          {activeSlot === 'category_tile' && (
            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">
                Tautkan ke Slug Kategori
              </label>
              <select
                value={categorySlugMeta}
                onChange={(e) => {
                  setCategorySlugMeta(e.target.value);
                  setCtaUrl(`/katalog?kategori=${e.target.value}`);
                }}
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name} ({c.slug})
                  </option>
                ))}
                <option value="couple-ayah-anak">Couple Ayah &amp; Anak (ekstra R2.6)</option>
              </select>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#403F3F]">
                Gambar Poster / Fallback (wajib)
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] underline cursor-pointer">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploading ? 'Mengunggah…' : 'Upload Gambar'}</span>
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
              <option value="">Pilih preset studio atau masukkan URL…</option>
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

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#403F3F]">
                Video URL (MP4/WebM, opsional)
              </label>
              <div className="flex items-center gap-3">
                {videoUrl && (
                  <button
                    type="button"
                    onClick={() => setVideoUrl('')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C62828] hover:underline cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>Hapus Video</span>
                  </button>
                )}
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] underline cursor-pointer">
                  <Film className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingVideo ? 'Mengunggah…' : 'Upload Video'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={handleVideoUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
            <input
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="/uploads/...mp4 atau https://... (maks. 15 MB)"
              className="w-full h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs font-mono"
            />
            {uploadError && (
              <p role="alert" className="text-xs font-medium text-[#C62828]">
                {uploadError}
              </p>
            )}
            <div className="rounded-xl border border-[#E1E1E1] bg-[#F5F5F5] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#707070]">
                <span>Pratinjau Media Langsung</span>
                <span>{videoUrl.trim() ? 'Video + Poster' : 'Gambar Poster'}</span>
              </div>
              <div className="aspect-[16/9] rounded-lg overflow-hidden bg-[#1F1F1F] border border-[#E1E1E1]">
                <VideoBannerMedia
                  imageUrl={imageUrl}
                  videoUrl={videoUrl.trim() || undefined}
                  alt={title || 'Pratinjau Banner FAZCH'}
                  imageClassName="h-full w-full object-cover object-top"
                  videoClassName="h-full w-full object-cover object-top"
                  showVideoBadge={Boolean(videoUrl.trim())}
                  badgePositionClass="top-2 left-2 z-20"
                  controlPositionClass="bottom-2 right-2 z-20"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">Mulai</label>
              <input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">Selesai</label>
              <input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-xs tabular-nums"
              />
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
              <span>Aktif</span>
            </label>
          </div>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan Banner' : 'Simpan Banner'}
          </Button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {slotBanners.length === 0 ? (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-8 text-center text-sm text-[#707070]">
              Belum ada banner di slot {SLOT_LABELS[activeSlot].label}.
            </div>
          ) : (
            slotBanners.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-[#E1E1E1] bg-white p-4 flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <SafeImage
                  src={b.imageUrl}
                  alt={b.title}
                  className="h-20 w-28 rounded-xl object-cover bg-[#F5F5F5] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base font-semibold text-[#1F1F1F] truncate">
                      {b.title}
                    </p>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        b.isActive
                          ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                          : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                      }`}
                    >
                      {b.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                    {b.videoUrl && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#1F1F1F] text-[#FAFAFA]">
                        <Film className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Video</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4B4B4B] line-clamp-2 mt-0.5">{b.subtitle}</p>
                  <p className="text-[11px] text-[#707070] mt-1 tabular-nums">
                    Urutan #{b.sortOrder} · {b.ctaLabel} → {b.ctaUrl} · Jadwal:{' '}
                    {b.startsAt.slice(0, 10)} s/d {b.endsAt.slice(0, 10)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => void onToggleBanner(b)}>
                    {b.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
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
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Banner?"
        description={`Banner "${deleteTarget?.title || ''}" akan dihapus dari slot ${deleteTarget?.slot || ''}.`}
        confirmLabel="Ya, Hapus Banner"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteBanner(deleteTarget.id);
          } finally {
            setDeleting(false);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}

/* =========================================================
   3. BLOG MARKDOWN EDITOR (R6.4, R18.4)
   ========================================================= */
interface AdminBlogProps {
  posts: BlogPost[];
  adminToken: string;
  onSavePost: (
    payload: {
      title: string;
      slug?: string;
      category: string;
      excerpt: string;
      bodyMd: string;
      status: BlogPost['status'];
      publishedAt: string;
      coverUrl: string;
      metaTitle: string;
      metaDesc: string;
    },
    existingId?: string
  ) => Promise<boolean>;
  onDeletePost: (id: string) => Promise<void>;
}

export function AdminBlog({ posts, adminToken, onSavePost, onDeletePost }: AdminBlogProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('Panduan Bahan');
  const [excerpt, setExcerpt] = useState('');
  const [bodyMd, setBodyMd] = useState('');
  const [status, setStatus] = useState<BlogPost['status']>('published');
  const [publishedAt, setPublishedAt] = useState(new Date().toISOString().slice(0, 16));
  const [coverUrl, setCoverUrl] = useState<string>(IMAGE_PRESETS[3].url);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDesc, setMetaDesc] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setCategory('Panduan Bahan');
    setExcerpt('');
    setBodyMd('');
    setStatus('published');
    setPublishedAt(new Date().toISOString().slice(0, 16));
    setCoverUrl(IMAGE_PRESETS[3].url);
    setMetaTitle('');
    setMetaDesc('');
  };

  const startEdit = (post: BlogPost) => {
    setEditingId(post.id);
    setTitle(post.title);
    setSlug(post.slug);
    setCategory(post.category);
    setExcerpt(post.excerpt);
    setBodyMd(post.bodyMd);
    setStatus(post.status);
    setPublishedAt((post.publishedAt || new Date().toISOString()).slice(0, 16));
    setCoverUrl(post.coverUrl);
    setMetaTitle(post.metaTitle || '');
    setMetaDesc(post.metaDesc || '');
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadAdminMedia(file, adminToken);
      setCoverUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await onSavePost(
        {
          title: title.trim(),
          slug: slug.trim() || undefined,
          category: category.trim(),
          excerpt: excerpt.trim(),
          bodyMd: bodyMd.trim(),
          status,
          publishedAt: new Date(publishedAt).toISOString(),
          coverUrl: coverUrl.trim(),
          metaTitle: metaTitle.trim() || `${title.trim()} — Jurnal FAZCH`,
          metaDesc: metaDesc.trim() || excerpt.trim(),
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
            Blog &amp; Jurnal Markdown
          </h1>
          <p className="text-xs sm:text-sm text-[#707070]">
            Tulis artikel Markdown dengan pratinjau langsung, atur status draft/terjadwal/publish, dan metadata SEO.
          </p>
        </div>
        {editingId && (
          <Button variant="secondary" size="sm" onClick={resetForm}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Buat Artikel Baru
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? 'Edit Artikel' : 'Tulis Artikel Baru'}
            </h2>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="text-xs font-semibold px-3 py-1.5 rounded-full border border-[#E1E1E1] hover:border-[#1F1F1F] cursor-pointer"
            >
              {showPreview ? 'Mode Editor' : 'Pratinjau Markdown'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul Artikel *"
              className="h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
            />
            <input
              value={slug}
              onChange={(e) =>
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))
              }
              placeholder="Slug URL (opsional)"
              className="h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm font-mono"
            />
            <input
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Kategori (mis. Panduan Bahan)"
              className="h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BlogPost['status'])}
                className="h-10 px-3 rounded-lg bg-[#EEEEEE] text-xs font-medium"
              >
                <option value="published">Published</option>
                <option value="scheduled">Terjadwal (Scheduled)</option>
                <option value="draft">Draft</option>
              </select>
              <input
                type="datetime-local"
                value={publishedAt}
                onChange={(e) => setPublishedAt(e.target.value)}
                className="h-10 px-2.5 rounded-lg bg-[#EEEEEE] text-xs tabular-nums"
              />
            </div>
          </div>

          <input
            required
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Ringkasan singkat artikel (excerpt)"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#403F3F]">Cover Artikel</label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] underline cursor-pointer">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploading ? 'Mengunggah…' : 'Upload Cover'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUpload}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={IMAGE_PRESETS.some((p) => p.url === coverUrl) ? coverUrl : ''}
                onChange={(e) => {
                  if (e.target.value) setCoverUrl(e.target.value);
                }}
                className="h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs"
              >
                <option value="">Pilih preset studio…</option>
                {IMAGE_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                required
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                className="h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs font-mono"
              />
            </div>
          </div>

          {showPreview ? (
            <div className="rounded-xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 min-h-[220px]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#707070] mb-3">
                Pratinjau Artikel
              </p>
              <SafeMarkdown content={bodyMd || '_Belum ada isi artikel Markdown._'} />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">
                Isi Artikel (Markdown: `## Subjudul`, `- daftar`, `**tebal**`) *
              </label>
              <textarea
                required
                rows={8}
                value={bodyMd}
                onChange={(e) => setBodyMd(e.target.value)}
                placeholder="Tulis isi artikel Markdown di sini..."
                className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm font-mono"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EEEEEE]">
            <input
              value={metaTitle}
              onChange={(e) => setMetaTitle(e.target.value)}
              placeholder="SEO Meta Title (opsional)"
              className="h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs"
            />
            <input
              value={metaDesc}
              onChange={(e) => setMetaDesc(e.target.value)}
              placeholder="SEO Meta Description (opsional)"
              className="h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs"
            />
          </div>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan Artikel' : 'Simpan Artikel'}
          </Button>
        </form>

        <div className="xl:col-span-5 space-y-3">
          {posts.map((post) => (
            <div
              key={post.id}
              className="rounded-2xl border border-[#E1E1E1] bg-white p-4 space-y-2.5"
            >
              <div className="flex items-start gap-3">
                <SafeImage
                  src={post.coverUrl}
                  alt={post.title}
                  className="h-14 w-16 rounded-xl object-cover bg-[#F5F5F5] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        post.status === 'published'
                          ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                          : post.status === 'scheduled'
                            ? 'bg-[#FFF7E6] text-[#B26A00] border-[#F3D8A8]'
                            : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                      }`}
                    >
                      {post.status}
                    </span>
                    <span className="text-[11px] text-[#707070]">{post.category}</span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-[#1F1F1F] mt-1 line-clamp-2">
                    {post.title}
                  </h3>
                  <p className="text-[11px] text-[#707070] mt-0.5 tabular-nums">
                    Terbit: {formatDateIndo(post.publishedAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#EEEEEE]">
                <Button variant="secondary" size="sm" onClick={() => startEdit(post)}>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(post)}
                  aria-label={`Hapus ${post.title}`}
                  className="h-11 w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Artikel?"
        description={`Artikel "${deleteTarget?.title || ''}" akan dihapus permanen.`}
        confirmLabel="Ya, Hapus Artikel"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeletePost(deleteTarget.id);
          } finally {
            setDeleting(false);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
