import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bold, Edit3, Film, Heading2, Italic, Link2, List, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatDateIndo } from '../../utils/format';
import { formatPostStatusLabel, slugifyIndonesian } from '../../utils/adminHelpers';
import type { Banner, BannerSlot, BlogPost, Category } from '../../types/fazch';
import { IMAGE_PRESETS } from './adminTypes';
import { AdminMediaUploader, AdvancedSettingsAccordion } from './AdminMediaUploader';
import { SafeMarkdown } from '../../pages/BlogPages';
import { Button, ConfirmDialog, SafeImage, VideoBannerMedia } from '../ui/Primitives';
import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

/* =========================================================
   1. KATEGORI
   ========================================================= */
interface AdminCategoriesProps {
  categories: Category[];
  adminToken: string;
  onDirtyChange?: (dirty: boolean) => void;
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
  onDirtyChange,
  onSaveCategory,
  onDeleteCategory,
}: AdminCategoriesProps) {
  const { showToast } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(IMAGE_PRESETS[3].url);
  const [sortOrder, setSortOrder] = useState(String(categories.length + 1));
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currentSnapshot = JSON.stringify({
    editingId,
    name,
    slug,
    description,
    imageUrl,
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
    const nextSort = String(categories.length + 1);
    setEditingId(null);
    setName('');
    setSlug('');
    setSlugTouched(false);
    setDescription('');
    setImageUrl(IMAGE_PRESETS[3].url);
    setSortOrder(nextSort);
    setIsActive(true);
    setBaseline(
      JSON.stringify({
        editingId: null,
        name: '',
        slug: '',
        description: '',
        imageUrl: IMAGE_PRESETS[3].url,
        sortOrder: nextSort,
        isActive: true,
      })
    );
  };

  const startEdit = (cat: Category) => {
    const nextSort = String(cat.sortOrder);
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setSlugTouched(true);
    setDescription(cat.description);
    setImageUrl(cat.imageUrl);
    setSortOrder(nextSort);
    setIsActive(cat.isActive);
    setBaseline(
      JSON.stringify({
        editingId: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        imageUrl: cat.imageUrl,
        sortOrder: nextSort,
        isActive: cat.isActive,
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const autoSlug = slug.trim() || slugifyIndonesian(name.trim());
      const ok = await onSaveCategory(
        {
          name: name.trim(),
          slug: autoSlug || undefined,
          description: description.trim(),
          imageUrl: imageUrl.trim(),
          sortOrder: Number(sortOrder) || 1,
          isActive,
        },
        editingId ?? undefined
      );
      if (ok) resetForm();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan kategori. Periksa koneksi lalu coba lagi.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Kategori</h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Tambah, ubah, atau atur urutan kategori produk yang tampil di menu belanja dan filter katalog.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? 'Ubah Kategori' : 'Tambah Kategori'}
            </h2>
            {editingId && (
              <Button type="button" variant="ghost" size="sm" onClick={() => confirmDiscard(resetForm)}>
                Batal
              </Button>
            )}
          </div>

          <AdminMediaUploader
            label="Foto Kategori"
            aspectRatio="4:3"
            allowAspectSwitch
            imageUrl={imageUrl}
            onChangeImageUrl={setImageUrl}
            adminToken={adminToken}
            required
          />

          <div>
            <label htmlFor="cat-name" className="block text-xs font-medium text-[#403F3F] mb-1">
              Nama Kategori *
            </label>
            <input
              id="cat-name"
              required
              value={name}
              onChange={(e) => {
                const val = e.target.value;
                setName(val);
                if (!editingId && !slugTouched) setSlug(slugifyIndonesian(val));
              }}
              placeholder="Contoh: Couple Ayah & Anak…"
              className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          <div>
            <label htmlFor="cat-desc" className="block text-xs font-medium text-[#403F3F] mb-1">
              Deskripsi Singkat *
            </label>
            <textarea
              id="cat-desc"
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan koleksi yang ada di kategori ini…"
              className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          <AdvancedSettingsAccordion>
            <div className="space-y-3 pt-1">
              <div>
                <label htmlFor="cat-slug" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Tautan Kategori (otomatis dari nama)
                </label>
                <input
                  id="cat-slug"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'));
                  }}
                  placeholder="couple-ayah-anak"
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label htmlFor="cat-sort" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    id="cat-sort"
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
                  <span>Tampilkan di Toko</span>
                </label>
              </div>
            </div>
          </AdvancedSettingsAccordion>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan' : 'Simpan Kategori'}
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
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                      cat.isActive
                        ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                        : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                    }`}
                  >
                    {cat.isActive ? 'Aktif' : 'Disembunyikan'}
                  </span>
                </div>
                <p className="text-xs text-[#707070] tabular-nums">Urutan #{cat.sortOrder}</p>
                <p className="text-xs text-[#4B4B4B] line-clamp-1 mt-0.5">{cat.description}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button variant="secondary" size="sm" onClick={() => confirmDiscard(() => startEdit(cat))}>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Ubah
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(cat)}
                  aria-label={`Hapus ${cat.name}`}
                  className="h-11 w-11 min-h-11 min-w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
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
        description={`Kategori "${deleteTarget?.name || ''}" akan dihapus dari katalog.`}
        confirmLabel="Ya, Hapus Kategori"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteCategory(deleteTarget.id);
          } catch (err) {
            showToast(
              err instanceof Error
                ? err.message
                : 'Gagal menghapus kategori. Periksa koneksi lalu coba lagi.',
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

/* =========================================================
   2. HERO & BANNER
   ========================================================= */
interface AdminBannersProps {
  banners: Banner[];
  categories: Category[];
  adminToken: string;
  onDirtyChange?: (dirty: boolean) => void;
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
    label: 'Hero Utama',
    desc: 'Foto atau video besar di bagian paling atas halaman Beranda.',
  },
  promo: {
    label: 'Banner Promo',
    desc: 'Banner promosi terjadwal dan video kampanye di halaman Beranda.',
  },
  category_tile: {
    label: 'Kartu Kategori',
    desc: 'Kartu kategori Pria, Anak, atau Keluarga tepat di bawah Hero.',
  },
};

export function AdminBanners({
  banners,
  categories,
  adminToken,
  onDirtyChange,
  onSaveBanner,
  onDeleteBanner,
  onToggleBanner,
}: AdminBannersProps) {
  const { showToast } = useStore();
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
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Banner | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currentSnapshot = JSON.stringify({
    activeSlot,
    editingId,
    eyebrow,
    title,
    subtitle,
    ctaLabel,
    ctaUrl,
    imageUrl,
    videoUrl,
    categorySlugMeta,
    startsAt,
    endsAt,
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

  const slotBanners = useMemo(
    () =>
      banners
        .filter((b) => (b.slot || 'promo') === activeSlot)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [banners, activeSlot]
  );

  const resetForm = (nextSlot: BannerSlot = activeSlot) => {
    const nextEyebrow = nextSlot === 'hero' ? 'Koleksi Terbaru FAZCH' : 'Penawaran Koleksi FAZCH';
    const nextCtaLabel = nextSlot === 'category_tile' ? 'Lihat Koleksi' : 'Belanja Sekarang';
    const nextCtaUrl =
      nextSlot === 'category_tile'
        ? `/katalog?kategori=${categories[0]?.slug || 'muslim-pria'}`
        : '/katalog';
    const nextImageUrl = nextSlot === 'category_tile' ? IMAGE_PRESETS[3].url : IMAGE_PRESETS[5].url;
    const nextCatMeta = categories[0]?.slug || 'muslim-pria';
    const nextSort = String(banners.filter((b) => (b.slot || 'promo') === nextSlot).length + 1);

    setEditingId(null);
    setEyebrow(nextEyebrow);
    setTitle('');
    setSubtitle('');
    setCtaLabel(nextCtaLabel);
    setCtaUrl(nextCtaUrl);
    setImageUrl(nextImageUrl);
    setVideoUrl('');
    setCategorySlugMeta(nextCatMeta);
    setStartsAt('2026-01-01');
    setEndsAt('2028-12-31');
    setSortOrder(nextSort);
    setIsActive(true);
    setBaseline(
      JSON.stringify({
        activeSlot: nextSlot,
        editingId: null,
        eyebrow: nextEyebrow,
        title: '',
        subtitle: '',
        ctaLabel: nextCtaLabel,
        ctaUrl: nextCtaUrl,
        imageUrl: nextImageUrl,
        videoUrl: '',
        categorySlugMeta: nextCatMeta,
        startsAt: '2026-01-01',
        endsAt: '2028-12-31',
        sortOrder: nextSort,
        isActive: true,
      })
    );
  };

  const startEdit = (b: Banner) => {
    const nextSlot = b.slot || 'promo';
    const nextEyebrow = b.eyebrow || '';
    const nextVideo = b.videoUrl || '';
    const nextCatMeta = b.metadata?.categorySlug || 'muslim-pria';
    const nextStarts = (b.startsAt || '2026-01-01').slice(0, 10);
    const nextEnds = (b.endsAt || '2028-12-31').slice(0, 10);
    const nextSort = String(b.sortOrder);

    setActiveSlot(nextSlot);
    setEditingId(b.id);
    setEyebrow(nextEyebrow);
    setTitle(b.title);
    setSubtitle(b.subtitle);
    setCtaLabel(b.ctaLabel);
    setCtaUrl(b.ctaUrl);
    setImageUrl(b.imageUrl);
    setVideoUrl(nextVideo);
    setCategorySlugMeta(nextCatMeta);
    setStartsAt(nextStarts);
    setEndsAt(nextEnds);
    setSortOrder(nextSort);
    setIsActive(b.isActive);
    setBaseline(
      JSON.stringify({
        activeSlot: nextSlot,
        editingId: b.id,
        eyebrow: nextEyebrow,
        title: b.title,
        subtitle: b.subtitle,
        ctaLabel: b.ctaLabel,
        ctaUrl: b.ctaUrl,
        imageUrl: b.imageUrl,
        videoUrl: nextVideo,
        categorySlugMeta: nextCatMeta,
        startsAt: nextStarts,
        endsAt: nextEnds,
        sortOrder: nextSort,
        isActive: b.isActive,
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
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
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan banner. Periksa koneksi lalu coba lagi.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Hero &amp; Banner</h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Ubah foto, video, judul, dan tombol ajakan di halaman depan toko tanpa menyentuh kode.
        </p>
      </div>

      {/* Slot Tabs */}
      <div role="tablist" aria-label="Pilih lokasi banner" className="flex flex-wrap gap-2">
        {(['hero', 'promo', 'category_tile'] as BannerSlot[]).map((slot) => {
          const active = activeSlot === slot;
          const count = banners.filter((b) => (b.slot || 'promo') === slot).length;
          return (
            <button
              key={slot}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (slot === activeSlot) return;
                confirmDiscard(() => {
                  setActiveSlot(slot);
                  resetForm(slot);
                });
              }}
              className={`inline-flex items-center gap-2 min-h-11 px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                  : 'bg-white border border-[#E1E1E1] text-[#4B4B4B] hover:border-[#1F1F1F]'
              }`}
            >
              <span>{SLOT_LABELS[slot].label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-xs tabular-nums ${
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
          className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? `Ubah ${SLOT_LABELS[activeSlot].label}` : `Tambah ${SLOT_LABELS[activeSlot].label}`}
            </h2>
            {editingId && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => confirmDiscard(() => resetForm(activeSlot))}
              >
                Batal
              </Button>
            )}
          </div>

          {/* Media-First Uploader */}
          <AdminMediaUploader
            label="Foto & Video Banner"
            helperText="Unggah foto latar (wajib) dan tambahkan video MP4/WebM bila ingin bergerak."
            aspectRatio={activeSlot === 'category_tile' ? '4:3' : '16:9'}
            allowAspectSwitch
            allowVideo
            imageUrl={imageUrl}
            onChangeImageUrl={setImageUrl}
            videoUrl={videoUrl}
            onChangeVideoUrl={setVideoUrl}
            adminToken={adminToken}
            required
          />

          {/* Live Text-Over-Media Preview */}
          {(title.trim() || subtitle.trim()) && (
            <div className="rounded-xl border border-[#E1E1E1] overflow-hidden bg-[#1F1F1F] relative aspect-[16/9]">
              <VideoBannerMedia
                imageUrl={imageUrl}
                videoUrl={videoUrl.trim() || undefined}
                alt={title || 'Pratinjau Banner'}
                imageClassName="h-full w-full object-cover object-top"
                videoClassName="h-full w-full object-cover object-top"
                showControls={false}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/65 via-black/25 to-transparent p-4 flex flex-col justify-end text-white">
                <p className="font-display text-base font-semibold line-clamp-1">{title}</p>
                {subtitle && <p className="text-xs text-white/85 line-clamp-1 mt-0.5">{subtitle}</p>}
                {ctaLabel && (
                  <span className="mt-2 self-start rounded-full bg-white text-[#1F1F1F] px-3 py-1 text-xs font-semibold">
                    {ctaLabel}
                  </span>
                )}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="banner-title" className="block text-xs font-medium text-[#403F3F] mb-1">
              Judul Utama *
            </label>
            <input
              id="banner-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Koleksi Harmoni Keluarga…"
              className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          <div>
            <label htmlFor="banner-subtitle" className="block text-xs font-medium text-[#403F3F] mb-1">
              Subjudul / Deskripsi *
            </label>
            <textarea
              id="banner-subtitle"
              required
              rows={2}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Jelaskan pesan singkat untuk pengunjung…"
              className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="banner-cta-label" className="block text-xs font-medium text-[#403F3F] mb-1">
                Teks Tombol *
              </label>
              <input
                id="banner-cta-label"
                required
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Contoh: Belanja Sekarang…"
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
              />
            </div>
            <div>
              <label htmlFor="banner-cta-url" className="block text-xs font-medium text-[#403F3F] mb-1">
                Halaman Tujuan *
              </label>
              <input
                id="banner-cta-url"
                required
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="/katalog"
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
              />
            </div>
          </div>

          {activeSlot === 'category_tile' && (
            <div>
              <label htmlFor="banner-category-link" className="block text-xs font-medium text-[#403F3F] mb-1">
                Tautkan ke Kategori
              </label>
              <select
                id="banner-category-link"
                value={categorySlugMeta}
                onChange={(e) => {
                  setCategorySlugMeta(e.target.value);
                  setCtaUrl(`/katalog?kategori=${e.target.value}`);
                }}
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
                <option value="couple-ayah-anak">Couple Ayah &amp; Anak</option>
              </select>
            </div>
          )}

          <AdvancedSettingsAccordion>
            <div className="space-y-3 pt-1">
              <div>
                <label htmlFor="banner-eyebrow" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Label Kecil Atas (opsional)
                </label>
                <input
                  id="banner-eyebrow"
                  value={eyebrow}
                  onChange={(e) => setEyebrow(e.target.value)}
                  placeholder="Contoh: Koleksi Terbaru FAZCH…"
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="banner-starts" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Mulai Tayang
                  </label>
                  <input
                    id="banner-starts"
                    type="date"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="banner-ends" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Selesai Tayang
                  </label>
                  <input
                    id="banner-ends"
                    type="date"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label htmlFor="banner-sort" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    id="banner-sort"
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
                  <span>Tampilkan di Toko</span>
                </label>
              </div>
            </div>
          </AdvancedSettingsAccordion>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan' : 'Simpan Banner'}
          </Button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {slotBanners.length === 0 ? (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-8 text-center text-sm text-[#707070]">
              Belum ada banner di bagian {SLOT_LABELS[activeSlot].label}.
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
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        b.isActive
                          ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                          : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                      }`}
                    >
                      {b.isActive ? 'Aktif' : 'Disembunyikan'}
                    </span>
                    {b.videoUrl && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#1F1F1F] text-[#FAFAFA]">
                        <Film className="h-3 w-3" aria-hidden="true" />
                        <span>Video</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4B4B4B] line-clamp-2 mt-0.5">{b.subtitle}</p>
                  <p className="text-xs text-[#707070] mt-1 tabular-nums">
                    Urutan #{b.sortOrder} · Tombol &ldquo;{b.ctaLabel}&rdquo; · {formatDateIndo(b.startsAt)} s.d.{' '}
                    {formatDateIndo(b.endsAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => void onToggleBanner(b)}>
                    {b.isActive ? 'Sembunyikan' : 'Tampilkan'}
                  </Button>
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
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Banner?"
        description={`Banner "${deleteTarget?.title || ''}" akan dihapus dari halaman toko.`}
        confirmLabel="Ya, Hapus Banner"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteBanner(deleteTarget.id);
          } catch (err) {
            showToast(
              err instanceof Error
                ? err.message
                : 'Gagal menghapus banner. Periksa koneksi lalu coba lagi.',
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

/* =========================================================
   3. ARTIKEL BLOG
   ========================================================= */
interface AdminBlogProps {
  posts: BlogPost[];
  adminToken: string;
  onDirtyChange?: (dirty: boolean) => void;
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

export function AdminBlog({ posts, adminToken, onDirtyChange, onSavePost, onDeletePost }: AdminBlogProps) {
  const { showToast } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState('Panduan Bahan');
  const [excerpt, setExcerpt] = useState('');
  const [bodyMd, setBodyMd] = useState('');
  const [status, setStatus] = useState<BlogPost['status']>('published');
  const [publishedAt, setPublishedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [coverUrl, setCoverUrl] = useState<string>(IMAGE_PRESETS[3].url);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDesc, setMetaDesc] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const currentSnapshot = JSON.stringify({
    editingId,
    title,
    slug,
    category,
    excerpt,
    bodyMd,
    status,
    publishedAt,
    coverUrl,
    metaTitle,
    metaDesc,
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
    const nextPubAt = new Date().toISOString().slice(0, 16);
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setCategory('Panduan Bahan');
    setExcerpt('');
    setBodyMd('');
    setStatus('published');
    setPublishedAt(nextPubAt);
    setCoverUrl(IMAGE_PRESETS[3].url);
    setMetaTitle('');
    setMetaDesc('');
    setShowPreview(false);
    setBaseline(
      JSON.stringify({
        editingId: null,
        title: '',
        slug: '',
        category: 'Panduan Bahan',
        excerpt: '',
        bodyMd: '',
        status: 'published',
        publishedAt: nextPubAt,
        coverUrl: IMAGE_PRESETS[3].url,
        metaTitle: '',
        metaDesc: '',
      })
    );
  };

  const startEdit = (post: BlogPost) => {
    const nextPubAt = (post.publishedAt || new Date().toISOString()).slice(0, 16);
    const nextMetaTitle = post.metaTitle || '';
    const nextMetaDesc = post.metaDesc || '';
    setEditingId(post.id);
    setTitle(post.title);
    setSlug(post.slug);
    setSlugTouched(true);
    setCategory(post.category);
    setExcerpt(post.excerpt);
    setBodyMd(post.bodyMd);
    setStatus(post.status);
    setPublishedAt(nextPubAt);
    setCoverUrl(post.coverUrl);
    setMetaTitle(nextMetaTitle);
    setMetaDesc(nextMetaDesc);
    setShowPreview(false);
    setBaseline(
      JSON.stringify({
        editingId: post.id,
        title: post.title,
        slug: post.slug,
        category: post.category,
        excerpt: post.excerpt,
        bodyMd: post.bodyMd,
        status: post.status,
        publishedAt: nextPubAt,
        coverUrl: post.coverUrl,
        metaTitle: nextMetaTitle,
        metaDesc: nextMetaDesc,
      })
    );
  };

  const applyFormat = (prefix: string, suffix = '', placeholder = 'teks') => {
    const el = bodyRef.current;
    if (!el) {
      setBodyMd((prev) => `${prev}${prev ? '\n' : ''}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? bodyMd.length;
    const end = el.selectionEnd ?? bodyMd.length;
    const selected = bodyMd.slice(start, end) || placeholder;
    const next = bodyMd.slice(0, start) + prefix + selected + suffix + bodyMd.slice(end);
    setBodyMd(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const autoSlug = slug.trim() || slugifyIndonesian(title.trim());
      const ok = await onSavePost(
        {
          title: title.trim(),
          slug: autoSlug || undefined,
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
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan artikel. Periksa koneksi lalu coba lagi.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Artikel Blog</h1>
          <p className="text-xs sm:text-sm text-[#707070]">
            Tulis artikel panduan bahan, tips berpakaian, dan cerita merek dengan pratinjau langsung.
          </p>
        </div>
        {editingId && (
          <Button variant="secondary" size="sm" onClick={() => confirmDiscard(resetForm)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tulis Artikel Baru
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
              {editingId ? 'Ubah Artikel' : 'Tulis Artikel Baru'}
            </h2>
            <button
              type="button"
              aria-pressed={showPreview}
              onClick={() => setShowPreview((v) => !v)}
              className="min-h-11 text-xs font-semibold px-4 py-2 rounded-full border border-[#E1E1E1] hover:border-[#1F1F1F] cursor-pointer"
            >
              {showPreview ? 'Kembali Menulis' : 'Lihat Pratinjau'}
            </button>
          </div>

          <AdminMediaUploader
            label="Foto Sampul Artikel"
            aspectRatio="16:9"
            allowAspectSwitch
            imageUrl={coverUrl}
            onChangeImageUrl={setCoverUrl}
            adminToken={adminToken}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="blog-title" className="block text-xs font-medium text-[#403F3F] mb-1">
                Judul Artikel *
              </label>
              <input
                id="blog-title"
                required
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!editingId && !slugTouched) setSlug(slugifyIndonesian(val));
                }}
                placeholder="Contoh: Panduan Memilih Bahan Koko yang Sejuk…"
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
              />
            </div>

            <div>
              <label htmlFor="blog-category" className="block text-xs font-medium text-[#403F3F] mb-1">
                Topik / Kategori *
              </label>
              <input
                id="blog-category"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Contoh: Panduan Bahan…"
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="blog-status" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Status Terbit
                </label>
                <select
                  id="blog-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BlogPost['status'])}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-xs font-medium text-[#1F1F1F]"
                >
                  <option value="published">Terbit</option>
                  <option value="scheduled">Terjadwal</option>
                  <option value="draft">Draf</option>
                </select>
              </div>
              <div>
                <label htmlFor="blog-published-at" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Waktu Terbit
                </label>
                <input
                  id="blog-published-at"
                  type="datetime-local"
                  value={publishedAt}
                  onChange={(e) => setPublishedAt(e.target.value)}
                  className="w-full min-h-11 h-11 px-2.5 rounded-lg bg-[#EEEEEE] text-xs tabular-nums text-[#1F1F1F]"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="blog-excerpt" className="block text-xs font-medium text-[#403F3F] mb-1">
              Ringkasan Singkat *
            </label>
            <input
              id="blog-excerpt"
              required
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="1–2 kalimat pengantar yang tampil di daftar artikel…"
              className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          {showPreview ? (
            <div className="rounded-xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 min-h-[240px]">
              <p className="text-xs font-semibold text-[#707070] mb-3">Pratinjau Artikel</p>
              <SafeMarkdown content={bodyMd || '_Belum ada isi artikel._'} />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="blog-body" className="text-xs font-medium text-[#403F3F]">
                  Isi Artikel *
                </label>
                <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Format teks artikel">
                  <button
                    type="button"
                    onClick={() => applyFormat('\n## ', '', 'Subjudul Bagian')}
                    title="Subjudul"
                    aria-label="Sisipkan Subjudul"
                    className="min-h-11 min-w-11 h-11 px-3 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Subjudul</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('**', '**', 'teks tebal')}
                    title="Tebal"
                    aria-label="Cetak Tebal"
                    className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Bold className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('*', '*', 'teks miring')}
                    title="Miring"
                    aria-label="Cetak Miring"
                    className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Italic className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('\n- ', '', 'Poin penting')}
                    title="Daftar Poin"
                    aria-label="Sisipkan Daftar Poin"
                    className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] inline-flex items-center justify-center cursor-pointer"
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('[', '](/katalog)', 'Lihat Koleksi')}
                    title="Tautan"
                    aria-label="Sisipkan Tautan"
                    className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <textarea
                id="blog-body"
                ref={bodyRef}
                required
                rows={9}
                value={bodyMd}
                onChange={(e) => setBodyMd(e.target.value)}
                placeholder="Tulis cerita atau panduan lengkap untuk pembaca FAZCH di sini…"
                className="w-full p-3.5 rounded-xl bg-[#EEEEEE] text-sm text-[#1F1F1F] leading-relaxed"
              />
            </div>
          )}

          <AdvancedSettingsAccordion>
            <div className="space-y-3 pt-1">
              <div>
                <label htmlFor="blog-slug" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Tautan Artikel (otomatis dari judul)
                </label>
                <input
                  id="blog-slug"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'));
                  }}
                  placeholder="otomatis-dari-judul-artikel"
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="blog-meta-title" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Judul Pencarian Google (opsional)
                  </label>
                  <input
                    id="blog-meta-title"
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    placeholder="Kosongkan untuk pakai judul artikel…"
                    className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                  />
                </div>
                <div>
                  <label htmlFor="blog-meta-desc" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Deskripsi Pencarian Google (opsional)
                  </label>
                  <input
                    id="blog-meta-desc"
                    value={metaDesc}
                    onChange={(e) => setMetaDesc(e.target.value)}
                    placeholder="Kosongkan untuk pakai ringkasan…"
                    className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                  />
                </div>
              </div>
            </div>
          </AdvancedSettingsAccordion>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan' : 'Simpan Artikel'}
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
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        post.status === 'published'
                          ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                          : post.status === 'scheduled'
                            ? 'bg-[#FFF7E6] text-[#B26A00] border-[#F3D8A8]'
                            : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                      }`}
                    >
                      {formatPostStatusLabel(post.status)}
                    </span>
                    <span className="text-xs text-[#707070]">{post.category}</span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-[#1F1F1F] mt-1 line-clamp-2">
                    {post.title}
                  </h3>
                  <p className="text-xs text-[#707070] mt-0.5 tabular-nums">
                    Terbit: {formatDateIndo(post.publishedAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#EEEEEE]">
                <Button variant="secondary" size="sm" onClick={() => confirmDiscard(() => startEdit(post))}>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Ubah
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(post)}
                  aria-label={`Hapus ${post.title}`}
                  className="h-11 w-11 min-h-11 min-w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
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
          } catch (err) {
            showToast(
              err instanceof Error
                ? err.message
                : 'Gagal menghapus artikel. Periksa koneksi lalu coba lagi.',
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
