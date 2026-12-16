import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFormDirtySnapshot, useUnsavedChangesGuard } from './useUnsavedChangesGuard';
import {
  ArrowLeft,
  ArrowRight,
  Bold,
  Edit3,
  Film,
  Heading2,
  Italic,
  Link2,
  List,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatDateIndo } from '../../utils/format';
import { formatPostStatusLabel, slugifyIndonesian } from '../../utils/adminHelpers';
import type { Banner, BannerSlot, BlogPost, Category } from '../../types/fazch';
import { IMAGE_PRESETS } from './adminTypes';
import { AdminMediaUploader, AdvancedSettingsAccordion } from './AdminMediaUploader';
import { AdminEditorStepper, type EditorStepItem } from './AdminEditorStepper';
import { AdminViewToggle, type AdminViewMode } from './AdminViewToggle';
import { SafeMarkdown } from '../../pages/BlogPages';
import { Button, ConfirmDialog, SafeImage, VideoBannerMedia } from '../ui/Primitives';

/* =========================================================
   1. KATEGORI
   ========================================================= */
interface AdminCategoriesProps {
  categories: Category[];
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
  onSaveCategory,
  onDeleteCategory,
}: AdminCategoriesProps) {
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
  const [viewMode, setViewMode] = useState<AdminViewMode>('list');
  const [cardFormOpen, setCardFormOpen] = useState(false);

  // Unsaved-changes guard (R22.10, EC-10): baseline resets on every resetForm / startEdit
  const [formVersion, setFormVersion] = useState(0);
  const isDirty = useFormDirtySnapshot({ name, slug, description, imageUrl, sortOrder, isActive }, formVersion);
  const { confirmDiscard, DiscardDialog } = useUnsavedChangesGuard({
    isDirty,
    confirmBody: 'Perubahan kategori ini belum disimpan. Buang perubahan?',
  });

  const resetForm = () => {
    setFormVersion((v) => v + 1);
    setEditingId(null);
    setName('');
    setSlug('');
    setSlugTouched(false);
    setDescription('');
    setImageUrl(IMAGE_PRESETS[3].url);
    setSortOrder(String(categories.length + 1));
    setIsActive(true);
    setCardFormOpen(false);
  };

  const startEdit = (cat: Category) => {
    setFormVersion((v) => v + 1);
    setEditingId(cat.id);
    setCardFormOpen(true);
    setName(cat.name);
    setSlug(cat.slug);
    setSlugTouched(true);
    setDescription(cat.description);
    setImageUrl(cat.imageUrl);
    setSortOrder(String(cat.sortOrder));
    setIsActive(cat.isActive);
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
    } finally {
      setSaving(false);
    }
  };

  const showFormInCard = viewMode === 'card' && (cardFormOpen || Boolean(editingId) || isDirty);

  const renderForm = (extraClassName: string) => (
    <form
      onSubmit={handleSubmit}
      className={`${extraClassName} rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4`}
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
          {editingId ? 'Ubah Kategori' : 'Tambah Kategori'}
        </h2>
        {(editingId || isDirty || viewMode === 'card') && (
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
          className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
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
              className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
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
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] pt-5 cursor-pointer">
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
  );

  return (
    <div className="space-y-5">
      {DiscardDialog}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Kategori</h1>
          <p className="text-xs sm:text-sm text-[#707070]">
            Tambah, ubah, atau atur urutan kategori produk yang tampil di menu belanja dan filter katalog.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {viewMode === 'card' && !showFormInCard && (
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                confirmDiscard(() => {
                  resetForm();
                  setCardFormOpen(true);
                })
              }
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Kategori
            </Button>
          )}
          <AdminViewToggle value={viewMode} onChange={setViewMode} label="Tampilan daftar atau kartu kategori" />
        </div>
      </div>

      {viewMode === 'card' ? (
        <div className="space-y-6">
          {showFormInCard && renderForm('max-w-xl')}
          {categories.length === 0 ? (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-10 text-center text-sm text-[#707070]">
              Belum ada kategori.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {categories.map((cat) => (
                <article
                  key={cat.id}
                  className="flex flex-col rounded-2xl border border-[#E1E1E1] bg-white p-3.5 transition-shadow hover:fazch-media-shadow"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F5F5F5] mb-3.5">
                    <SafeImage
                      src={cat.imageUrl}
                      alt={cat.name}
                      className={`h-full w-full object-cover object-top ${cat.isActive ? '' : 'opacity-65 grayscale'}`}
                    />
                    <span
                      className={`absolute top-2.5 left-2.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        cat.isActive
                          ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                          : 'bg-white text-[#707070] border-[#E1E1E1]'
                      }`}
                    >
                      {cat.isActive ? 'Aktif' : 'Disembunyikan'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cat)}
                      aria-label={`Hapus ${cat.name}`}
                      className="absolute top-2 right-2 h-11 w-11 rounded-full border border-[#E1E1E1] bg-white/95 text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col space-y-1 px-0.5">
                    <p className="text-xs text-[#707070] tabular-nums">Urutan #{cat.sortOrder}</p>
                    <h2 className="font-display text-base font-semibold text-[#1F1F1F] leading-snug line-clamp-2">
                      {cat.name}
                    </h2>
                    <p className="text-xs text-[#4B4B4B] line-clamp-2">{cat.description}</p>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#EEEEEE]">
                    <Button variant="secondary" size="sm" fullWidth onClick={() => confirmDiscard(() => startEdit(cat))}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ubah
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {renderForm('lg:col-span-5')}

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
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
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
                    className="h-11 w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
   2. HERO & BANNER
   ========================================================= */
interface AdminBannersProps {
  banners: Banner[];
  categories: Category[];
  activeSlot: BannerSlot;
  onSelectSlot?: (slot: BannerSlot) => void;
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

const SLOT_LABELS: Record<BannerSlot, { label: string; desc: string; aspectHint: string }> = {
  hero: {
    label: 'Hero Utama',
    desc: 'Foto atau video besar di bagian paling atas halaman Beranda.',
    aspectHint: 'Rasio ideal 16:9 (lebar penuh)',
  },
  promo: {
    label: 'Banner Promo',
    desc: 'Banner promosi terjadwal dan video kampanye di halaman Beranda.',
    aspectHint: 'Rasio ideal 16:9',
  },
  category_tile: {
    label: 'Kartu Kategori',
    desc: 'Kartu kategori Pria, Anak, atau Keluarga tepat di bawah Hero.',
    aspectHint: 'Rasio ideal 4:3',
  },
};

const BANNER_STEPS: EditorStepItem[] = [
  { id: 'slot', label: 'Posisi Tayang' },
  { id: 'media', label: 'Media & Crop' },
  { id: 'text', label: 'Teks & Pratinjau' },
];

function bannerDateInput(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().split('T')[0] : '';
}

export function AdminBanners({
  banners,
  categories,
  activeSlot,
  onSelectSlot,
  onSaveBanner,
  onDeleteBanner,
  onToggleBanner,
}: AdminBannersProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [furthestStep, setFurthestStep] = useState(0);
  const [formSlot, setFormSlot] = useState<BannerSlot>(activeSlot);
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
  const [endsAt, setEndsAt] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [scheduleError, setScheduleError] = useState<{ field: 'start' | 'end'; message: string } | null>(null);
  const startRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLInputElement>(null);
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Banner | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!scheduleError) return;
    const field = scheduleError.field === 'start' ? startRef : endRef;
    field.current?.focus();
  }, [scheduleError]);

  const slotBanners = useMemo(
    () =>
      banners
        .filter((b) => (b.slot || 'promo') === activeSlot)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [banners, activeSlot]
  );

  // Unsaved-changes guard (R22.10, EC-10): active only when editor is open
  const [formVersion, setFormVersion] = useState(0);
  const snapshotDirty = useFormDirtySnapshot(
    {
      formSlot,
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
    },
    formVersion
  );
  const isDirty = editorOpen && snapshotDirty;
  const { confirmDiscard, DiscardDialog } = useUnsavedChangesGuard({
    isDirty,
    confirmBody: 'Perubahan banner ini belum disimpan. Buang perubahan?',
  });

  const resetForm = (nextSlot: BannerSlot = activeSlot) => {
    setFormVersion((v) => v + 1);
    setStep(0);
    setFurthestStep(0);
    setStepError(null);
    setFormSlot(nextSlot);
    setEditingId(null);
    setEyebrow(nextSlot === 'hero' ? 'Koleksi Terbaru FAZCH' : 'Penawaran Koleksi FAZCH');
    setTitle('');
    setSubtitle('');
    setCtaLabel(nextSlot === 'category_tile' ? 'Lihat Koleksi' : 'Belanja Sekarang');
    setCtaUrl(
      nextSlot === 'category_tile'
        ? `/katalog?kategori=${categories[0]?.slug || 'muslim-pria'}`
        : '/katalog'
    );
    setImageUrl(nextSlot === 'category_tile' ? IMAGE_PRESETS[3].url : IMAGE_PRESETS[5].url);
    setVideoUrl('');
    setCategorySlugMeta(categories[0]?.slug || 'muslim-pria');
    setStartsAt('2026-01-01');
    setEndsAt('');
    setAdvancedOpen(false);
    setScheduleError(null);
    setSortOrder(String(banners.filter((b) => (b.slot || 'promo') === nextSlot).length + 1));
    setIsActive(true);
  };

  useEffect(() => {
    setEditorOpen(false);
    resetForm(activeSlot);
  }, [activeSlot]);

  const openCreate = () => {
    resetForm(activeSlot);
    setEditorOpen(true);
  };

  const startEdit = (b: Banner) => {
    const slot = b.slot || 'promo';
    setFormVersion((v) => v + 1);
    setStep(0);
    setFurthestStep(0);
    setStepError(null);
    setFormSlot(slot);
    setEditingId(b.id);
    setEyebrow(b.eyebrow || '');
    setTitle(b.title);
    setSubtitle(b.subtitle);
    setCtaLabel(b.ctaLabel);
    setCtaUrl(b.ctaUrl);
    setImageUrl(b.imageUrl);
    setVideoUrl(b.videoUrl || '');
    setCategorySlugMeta(b.metadata?.categorySlug || 'muslim-pria');
    setStartsAt(bannerDateInput(b.startsAt));
    setEndsAt(bannerDateInput(b.endsAt));
    setAdvancedOpen(false);
    setScheduleError(null);
    setSortOrder(String(b.sortOrder));
    setIsActive(b.isActive);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    confirmDiscard(() => {
      resetForm(activeSlot);
      setEditorOpen(false);
    });
  };

  const handleFormSlotChange = (slot: BannerSlot) => {
    if (slot === formSlot) return;
    setFormSlot(slot);
    setStepError(null);
    if (!editingId && furthestStep === 0) {
      setEyebrow(slot === 'hero' ? 'Koleksi Terbaru FAZCH' : 'Penawaran Koleksi FAZCH');
      setCtaLabel(slot === 'category_tile' ? 'Lihat Koleksi' : 'Belanja Sekarang');
      setCtaUrl(
        slot === 'category_tile'
          ? `/katalog?kategori=${categories[0]?.slug || 'muslim-pria'}`
          : '/katalog'
      );
      setImageUrl(slot === 'category_tile' ? IMAGE_PRESETS[3].url : IMAGE_PRESETS[5].url);
      setSortOrder(String(banners.filter((b) => (b.slot || 'promo') === slot).length + 1));
    }
  };

  const validateBannerStep = (targetStep: number): boolean => {
    if (targetStep === 1 && !imageUrl.trim()) {
      setStepError('Unggah atau pilih foto latar banner terlebih dahulu.');
      return false;
    }
    if (targetStep === 2) {
      if (!title.trim()) {
        setStepError('Isi judul utama banner terlebih dahulu.');
        return false;
      }
      if (!subtitle.trim()) {
        setStepError('Isi subjudul atau deskripsi singkat banner terlebih dahulu.');
        return false;
      }
      if (!ctaLabel.trim()) {
        setStepError('Isi teks tombol ajakan terlebih dahulu.');
        return false;
      }
      if (!ctaUrl.trim()) {
        setStepError('Isi halaman tujuan tombol terlebih dahulu.');
        return false;
      }
    }
    return true;
  };

  const maxSelectableStep = Math.max(step + 1, furthestStep);
  const goToStep = (nextStep: number) => {
    if (nextStep === step || nextStep > maxSelectableStep) return;
    if (nextStep < step) {
      setStepError(null);
      setAdvancedOpen(false);
      setScheduleError(null);
      setStep(nextStep);
      return;
    }
    for (let idx = step; idx < nextStep; idx += 1) {
      if (!validateBannerStep(idx)) return;
    }
    setStepError(null);
    setStep(nextStep);
    setFurthestStep(Math.max(nextStep, furthestStep));
  };

  const showScheduleError = (field: 'start' | 'end', message: string) => {
    setAdvancedOpen(true);
    setScheduleError({ field, message });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 2) return;
    setStepError(null);
    if (!validateBannerStep(1)) {
      setStep(1);
      return;
    }
    if (!validateBannerStep(2)) {
      setStep(2);
      return;
    }
    const start = `${startsAt}T00:00:00.000Z`;
    const end = endsAt ? `${endsAt}T23:59:59.000Z` : '';
    if (!startsAt || bannerDateInput(start) !== startsAt || startRef.current?.validity.badInput) {
      showScheduleError('start', 'Isi tanggal mulai tayang yang valid.');
      return;
    }
    if ((end && bannerDateInput(end) !== endsAt) || endRef.current?.validity.badInput) {
      showScheduleError('end', 'Isi tanggal selesai tayang yang valid.');
      return;
    }
    const original = banners.find((banner) => banner.id === editingId);
    const savedStart = original && startsAt === bannerDateInput(original.startsAt) ? original.startsAt : start;
    const savedEnd = end && original && endsAt === bannerDateInput(original.endsAt) ? original.endsAt : end;
    if (savedEnd && Date.parse(savedEnd) < Date.parse(savedStart)) {
      showScheduleError('end', 'Tanggal selesai tayang harus sama dengan atau setelah tanggal mulai tayang.');
      return;
    }
    setScheduleError(null);
    setSaving(true);
    try {
      const metadata: Record<string, string> = {};
      if (formSlot === 'category_tile' && categorySlugMeta) {
        metadata.categorySlug = categorySlugMeta;
      }
      const trimmedVideo = videoUrl.trim();
      const ok = await onSaveBanner(
        {
          slot: formSlot,
          eyebrow: eyebrow.trim() || undefined,
          title: title.trim(),
          subtitle: subtitle.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          imageUrl: imageUrl.trim(),
          videoUrl: trimmedVideo ? trimmedVideo : editingId ? '' : undefined,
          metadata,
          startsAt: savedStart,
          endsAt: savedEnd,
          sortOrder: Number(sortOrder) || 1,
          isActive,
        },
        editingId ?? undefined
      );
      if (ok) {
        const targetSlot = formSlot;
        resetForm(targetSlot);
        setEditorOpen(false);
        if (targetSlot !== activeSlot) onSelectSlot?.(targetSlot);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {DiscardDialog}

      {!editorOpen ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Hero &amp; Banner</h1>
                <span className="rounded-full border border-[#E1E1E1] bg-white px-3 py-0.5 text-xs font-semibold text-[#403F3F]">
                  {SLOT_LABELS[activeSlot].label}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#707070] mt-0.5">
                {SLOT_LABELS[activeSlot].desc}
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah {SLOT_LABELS[activeSlot].label}
            </Button>
          </div>

          <div className="space-y-3">
            {slotBanners.length === 0 ? (
              <div className="rounded-2xl border border-[#E1E1E1] bg-white p-10 text-center text-sm text-[#707070]">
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
                      <h2 className="font-display text-base font-semibold text-[#1F1F1F] truncate">
                        {b.title}
                      </h2>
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
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-[#1F1F1F] text-[#FAFAFA]">
                          <Film className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>Video</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4B4B4B] line-clamp-1 mt-0.5">{b.subtitle}</p>
                    <p className="text-xs text-[#707070] mt-1 tabular-nums">
                      Urutan #{b.sortOrder} · Tombol &ldquo;{b.ctaLabel}&rdquo; · {formatDateIndo(b.startsAt)}
                      {b.endsAt && ` s.d. ${formatDateIndo(b.endsAt)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button variant="ghost" size="sm" onClick={() => void onToggleBanner(b)}>
                      {b.isActive ? 'Sembunyikan' : 'Tampilkan'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => startEdit(b)}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ubah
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
        </>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={closeEditor}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E1E1] bg-white px-4 text-xs font-semibold text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kembali ke Daftar</span>
              </button>
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#1F1F1F]">
                {editingId ? `Ubah ${SLOT_LABELS[formSlot].label}` : `Tambah ${SLOT_LABELS[formSlot].label}`}
              </h1>
            </div>
          </div>

          <AdminEditorStepper
            steps={BANNER_STEPS}
            currentStep={step}
            maxSelectableStep={maxSelectableStep}
            onSelectStep={goToStep}
            ariaLabel="Tahapan editor banner"
          />

          {stepError && (
            <p role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-xs font-medium text-[#C62828]">
              {stepError}
            </p>
          )}

          {step === 0 && (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">Pilih Posisi Tayang</h2>
                <p className="text-xs text-[#707070] mt-0.5">
                  Tentukan letak banner ini di halaman depan toko sebelum menyiapkan media.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3" role="radiogroup" aria-label="Pilih posisi tayang banner">
                {(['hero', 'promo', 'category_tile'] as BannerSlot[]).map((slot) => {
                  const active = formSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleFormSlotChange(slot)}
                      className={`min-h-11 rounded-xl border p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F] ${
                        active
                          ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#FAFAFA]'
                          : 'border-[#E1E1E1] bg-[#FAFAFA] text-[#1F1F1F] hover:border-[#1F1F1F]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-base font-semibold">{SLOT_LABELS[slot].label}</span>
                        <span
                          className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                            active ? 'bg-white/15 text-white' : 'bg-white text-[#707070] border border-[#E1E1E1]'
                          }`}
                        >
                          {SLOT_LABELS[slot].aspectHint}
                        </span>
                      </div>
                      <p className={`text-xs mt-1 ${active ? 'text-white/85' : 'text-[#4B4B4B]'}`}>
                        {SLOT_LABELS[slot].desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                  Unggah &amp; Potong Media ({SLOT_LABELS[formSlot].label})
                </h2>
                <p className="text-xs text-[#707070] mt-0.5">
                  {SLOT_LABELS[formSlot].aspectHint}. Unggah foto latar (wajib) dan video MP4/WebM bila perlu.
                </p>
              </div>
              <AdminMediaUploader
                label="Media Latar Banner"
                helperText="Unggah foto latar (wajib) atau potong manual, lalu tambahkan video MP4/WebM bila ingin bergerak."
                aspectRatio={formSlot === 'category_tile' ? '4:3' : '16:9'}
                allowAspectSwitch
                allowVideo
                imageUrl={imageUrl}
                onChangeImageUrl={(val) => {
                  setImageUrl(val);
                  if (stepError) setStepError(null);
                }}
                videoUrl={videoUrl}
                onChangeVideoUrl={setVideoUrl}
                required
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {/* Live Text-Over-Media Preview */}
              <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-2.5">
                <p className="text-xs font-semibold text-[#707070]">Pratinjau Teks di Atas Media</p>
                <div
                  className={`rounded-xl border border-[#E1E1E1] overflow-hidden bg-[#1F1F1F] relative ${
                    formSlot === 'category_tile' ? 'aspect-[4/3] max-w-md' : 'aspect-[16/9]'
                  }`}
                >
                  <VideoBannerMedia
                    imageUrl={imageUrl}
                    videoUrl={videoUrl.trim() || undefined}
                    alt={title || 'Pratinjau Banner'}
                    imageClassName="h-full w-full object-cover object-top"
                    videoClassName="h-full w-full object-cover object-top"
                    showControls={false}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/65 via-black/25 to-transparent p-4 flex flex-col justify-end text-white">
                    {eyebrow.trim() && (
                      <p className="text-[11px] uppercase tracking-[0.12em] text-white/80">{eyebrow}</p>
                    )}
                    <p className="font-display text-base font-semibold line-clamp-1">
                      {title.trim() || 'Judul Utama Banner'}
                    </p>
                    <p className="text-xs text-white/85 line-clamp-1 mt-0.5">
                      {subtitle.trim() || 'Subjudul atau deskripsi singkat tampil di sini.'}
                    </p>
                    {ctaLabel.trim() && (
                      <span className="mt-2 self-start rounded-full bg-white text-[#1F1F1F] px-3 py-1 text-xs font-semibold">
                        {ctaLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">Teks &amp; Tombol Ajakan</h2>

                <div>
                  <label htmlFor="banner-title" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Judul Utama *
                  </label>
                  <input
                    id="banner-title"
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (stepError) setStepError(null);
                    }}
                    placeholder="Contoh: Koleksi Harmoni Keluarga…"
                    className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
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
                    onChange={(e) => {
                      setSubtitle(e.target.value);
                      if (stepError) setStepError(null);
                    }}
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
                      onChange={(e) => {
                        setCtaLabel(e.target.value);
                        if (stepError) setStepError(null);
                      }}
                      placeholder="Contoh: Belanja Sekarang…"
                      className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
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
                      onChange={(e) => {
                        setCtaUrl(e.target.value);
                        if (stepError) setStepError(null);
                      }}
                      placeholder="/katalog"
                      className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    />
                  </div>
                </div>

                {formSlot === 'category_tile' && (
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
                      className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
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

                <AdvancedSettingsAccordion open={advancedOpen} onOpenChange={setAdvancedOpen}>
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
                        className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="banner-starts" className="block text-xs font-medium text-[#403F3F] mb-1">
                          Mulai Tayang
                        </label>
                        <input
                          id="banner-starts"
                          ref={startRef}
                          type="date"
                          required
                          value={startsAt}
                          aria-invalid={scheduleError?.field === 'start' || undefined}
                          aria-describedby={scheduleError?.field === 'start' ? 'banner-starts-error' : undefined}
                          onChange={(e) => {
                            setStartsAt(e.target.value);
                            setScheduleError(null);
                          }}
                          className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums"
                        />
                        {scheduleError?.field === 'start' && (
                          <p id="banner-starts-error" role="alert" className="mt-1 text-xs font-medium text-[#C62828]">
                            {scheduleError.message}
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="banner-ends" className="block text-xs font-medium text-[#403F3F] mb-1">
                          Selesai Tayang (opsional)
                        </label>
                        <input
                          id="banner-ends"
                          ref={endRef}
                          type="date"
                          value={endsAt}
                          aria-invalid={scheduleError?.field === 'end' || undefined}
                          aria-describedby={scheduleError?.field === 'end' ? 'banner-ends-error' : undefined}
                          onChange={(e) => {
                            setEndsAt(e.target.value);
                            setScheduleError(null);
                          }}
                          className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs tabular-nums"
                        />
                        {scheduleError?.field === 'end' && (
                          <p id="banner-ends-error" role="alert" className="mt-1 text-xs font-medium text-[#C62828]">
                            {scheduleError.message}
                          </p>
                        )}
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
                          className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] pt-5 cursor-pointer">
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
              </div>
            </div>
          )}

          <div className="sticky bottom-2 z-20 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-[#E1E1E1] bg-white/95 p-3.5 backdrop-blur shadow-sm lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
            {step > 0 ? (
              <Button type="button" variant="secondary" size="sm" className="mr-auto" onClick={() => goToStep(step - 1)}>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali
              </Button>
            ) : (
              <Button type="button" variant="secondary" size="sm" className="mr-auto" onClick={closeEditor}>
                Batal
              </Button>
            )}
            {step > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={closeEditor}>
                Batal
              </Button>
            )}
            {step < 2 ? (
              <Button key="banner-next-btn" type="button" variant="primary" size="sm" onClick={() => goToStep(step + 1)}>
                <span>{step === 0 ? 'Lanjut: Media & Crop' : 'Lanjut: Teks & Pratinjau'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Button key="banner-submit-btn" type="submit" variant="primary" size="sm" loading={saving}>
                {editingId ? 'Simpan Perubahan' : 'Simpan Banner'}
              </Button>
            )}
          </div>
        </form>
      )}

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
   3. ARTIKEL BLOG
   ========================================================= */
interface AdminBlogProps {
  posts: BlogPost[];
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

const BLOG_STEPS: EditorStepItem[] = [
  { id: 'write', label: 'Judul & Isi Artikel' },
  { id: 'publish', label: 'Sampul & Status Terbit' },
];

function localPublicationTime(date: Date): string {
  if (!Number.isFinite(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminBlog({ posts, onSavePost, onDeletePost }: AdminBlogProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState('Panduan Bahan');
  const [excerpt, setExcerpt] = useState('');
  const [bodyMd, setBodyMd] = useState('');
  const [status, setStatus] = useState<BlogPost['status']>('published');
  const [publishedAt, setPublishedAt] = useState(() => localPublicationTime(new Date()));
  const [publishedAtError, setPublishedAtError] = useState(false);
  const publishedAtRef = useRef<HTMLInputElement>(null);
  const originalPublication = useRef<Date | null>(null);
  const [coverUrl, setCoverUrl] = useState<string>(IMAGE_PRESETS[3].url);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDesc, setMetaDesc] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Unsaved-changes guard (R22.10, EC-10): active only when editor is open
  const [formVersion, setFormVersion] = useState(0);
  const snapshotDirty = useFormDirtySnapshot(
    { title, slug, category, excerpt, bodyMd, status, publishedAt, coverUrl, metaTitle, metaDesc },
    formVersion
  );
  const isDirty = editorOpen && snapshotDirty;
  const { confirmDiscard, DiscardDialog } = useUnsavedChangesGuard({
    isDirty,
    confirmBody: 'Artikel ini belum disimpan. Tutup dan buang draf yang baru saja kamu tulis?',
  });

  const resetForm = () => {
    setFormVersion((v) => v + 1);
    setStep(0);
    setStepError(null);
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setCategory('Panduan Bahan');
    setExcerpt('');
    setBodyMd('');
    setStatus('published');
    originalPublication.current = null;
    setPublishedAt(localPublicationTime(new Date()));
    setPublishedAtError(false);
    setCoverUrl(IMAGE_PRESETS[3].url);
    setMetaTitle('');
    setMetaDesc('');
    setShowPreview(false);
  };

  const openCreate = () => {
    resetForm();
    setEditorOpen(true);
  };

  const startEdit = (post: BlogPost) => {
    setFormVersion((v) => v + 1);
    setStep(0);
    setStepError(null);
    setEditingId(post.id);
    setTitle(post.title);
    setSlug(post.slug);
    setSlugTouched(true);
    setCategory(post.category);
    setExcerpt(post.excerpt);
    setBodyMd(post.bodyMd);
    setStatus(post.status);
    originalPublication.current = post.publishedAt ? new Date(post.publishedAt) : null;
    setPublishedAt(localPublicationTime(originalPublication.current ?? new Date()));
    setPublishedAtError(false);
    setCoverUrl(post.coverUrl);
    setMetaTitle(post.metaTitle || '');
    setMetaDesc(post.metaDesc || '');
    setShowPreview(false);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    confirmDiscard(() => {
      resetForm();
      setEditorOpen(false);
    });
  };

  const validateBlogStep = (targetStep: number): boolean => {
    if (targetStep === 0) {
      if (title.trim().length < 5) {
        setStepError('Judul artikel minimal 5 karakter.');
        return false;
      }
      if (bodyMd.trim().length < 20) {
        setStepError('Isi artikel minimal 20 karakter.');
        return false;
      }
    }
    if (targetStep === 1) {
      if (category.trim().length < 2) {
        setStepError('Topik atau kategori artikel minimal 2 karakter.');
        return false;
      }
      if (excerpt.trim().length < 10) {
        setStepError('Ringkasan singkat artikel minimal 10 karakter.');
        return false;
      }
      if (!coverUrl.trim()) {
        setStepError('Unggah atau pilih foto sampul artikel terlebih dahulu.');
        return false;
      }
    }
    return true;
  };

  const goToStep = (nextStep: number) => {
    if (nextStep === step) return;
    if (nextStep < step) {
      setStepError(null);
      setShowPreview(false);
      setStep(nextStep);
      return;
    }
    if (nextStep === 1 && validateBlogStep(0)) {
      setStepError(null);
      setShowPreview(false);
      setStep(1);
    }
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
    if (step !== 1) return;
    setStepError(null);
    if (!validateBlogStep(0)) {
      setStep(0);
      return;
    }
    if (!validateBlogStep(1)) {
      setStep(1);
      return;
    }
    const original = originalPublication.current;
    // Preserve seconds and the original instant when a local clock time repeats at a DST transition.
    const publicationDate = original && publishedAt === localPublicationTime(original)
      ? original
      : new Date(publishedAt);
    if (!Number.isFinite(publicationDate.getTime()) || publishedAtRef.current?.validity.badInput) {
      setPublishedAtError(true);
      publishedAtRef.current?.focus();
      return;
    }
    setPublishedAtError(false);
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
          publishedAt: publicationDate.toISOString(),
          coverUrl: coverUrl.trim(),
          metaTitle: metaTitle.trim() || `${title.trim()} — Jurnal FAZCH`,
          metaDesc: metaDesc.trim() || excerpt.trim(),
        },
        editingId ?? undefined
      );
      if (ok) {
        resetForm();
        setEditorOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {DiscardDialog}

      {!editorOpen ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
                Artikel Blog ({posts.length})
              </h1>
              <p className="text-xs sm:text-sm text-[#707070]">
                Tulis artikel panduan bahan, tips berpakaian, dan cerita merek dengan pratinjau langsung.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tulis Artikel Baru
            </Button>
          </div>

          {posts.length === 0 ? (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-10 text-center text-sm text-[#707070]">
              Belum ada artikel blog. Klik &ldquo;Tulis Artikel Baru&rdquo; untuk memulai.
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div
                  key={post.id}
                  className="rounded-2xl border border-[#E1E1E1] bg-white p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <SafeImage
                    src={post.coverUrl}
                    alt={post.title}
                    className="h-16 w-24 rounded-xl object-cover bg-[#F5F5F5] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold text-[#1F1F1F] truncate">
                        {post.title}
                      </h2>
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
                    </div>
                    <p className="text-xs text-[#4B4B4B] line-clamp-1 mt-0.5">{post.excerpt}</p>
                    <p className="text-xs text-[#707070] mt-1 tabular-nums">
                      {post.category} · Terbit: {formatDateIndo(post.publishedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button variant="secondary" size="sm" onClick={() => startEdit(post)}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ubah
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
          )}
        </>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={closeEditor}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E1E1] bg-white px-4 text-xs font-semibold text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kembali ke Daftar</span>
              </button>
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#1F1F1F]">
                {editingId ? 'Ubah Artikel' : 'Tulis Artikel Baru'}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="min-h-11 text-xs font-semibold px-4 rounded-full border border-[#E1E1E1] bg-white hover:border-[#1F1F1F] cursor-pointer"
            >
              {showPreview ? (step === 0 ? 'Kembali Menulis' : 'Tutup Pratinjau') : 'Lihat Pratinjau'}
            </button>
          </div>

          <AdminEditorStepper
            steps={BLOG_STEPS}
            currentStep={step}
            onSelectStep={goToStep}
            ariaLabel="Tahapan editor artikel blog"
          />

          {stepError && (
            <p role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-xs font-medium text-[#C62828]">
              {stepError}
            </p>
          )}

          {step === 0 ? (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
              <div>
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
                    if (stepError) setStepError(null);
                  }}
                  placeholder="Contoh: Panduan Memilih Bahan Koko yang Sejuk…"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#EEEEEE] font-display text-base font-semibold text-[#1F1F1F]"
                />
              </div>

              {showPreview ? (
                <div className="rounded-xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 min-h-[280px] space-y-3">
                  <p className="text-xs font-semibold text-[#707070]">Pratinjau Artikel</p>
                  {title.trim() && (
                    <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">{title}</h2>
                  )}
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
                        className="min-h-11 min-w-11 px-3 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Subjudul</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormat('**', '**', 'teks tebal')}
                        title="Tebal"
                        aria-label="Cetak Tebal"
                        className="h-11 w-11 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Bold className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormat('*', '*', 'teks miring')}
                        title="Miring"
                        aria-label="Cetak Miring"
                        className="h-11 w-11 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Italic className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormat('\n- ', '', 'Poin penting')}
                        title="Daftar Poin"
                        aria-label="Sisipkan Daftar Poin"
                        className="h-11 w-11 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] inline-flex items-center justify-center cursor-pointer"
                      >
                        <List className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormat('[', '](/katalog)', 'Lihat Koleksi')}
                        title="Tautan"
                        aria-label="Sisipkan Tautan"
                        className="h-11 w-11 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] hover:bg-[#EEEEEE] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="blog-body"
                    ref={bodyRef}
                    required
                    rows={11}
                    value={bodyMd}
                    onChange={(e) => {
                      setBodyMd(e.target.value);
                      if (stepError) setStepError(null);
                    }}
                    placeholder="Tulis cerita atau panduan lengkap untuk pembaca FAZCH di sini…"
                    className="w-full p-3.5 rounded-xl bg-[#EEEEEE] text-sm text-[#1F1F1F] leading-relaxed"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {showPreview && (
                <div className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#707070]">Pratinjau Artikel</p>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full border border-[#E1E1E1] bg-white text-[#1F1F1F]">
                      {formatPostStatusLabel(status)} · {category || 'Artikel'}
                    </span>
                  </div>
                  {coverUrl.trim() && (
                    <div className="aspect-video w-full overflow-hidden rounded-xl bg-[#EAEAEA]">
                      <SafeImage
                        src={coverUrl}
                        alt={title || 'Sampul artikel'}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
                    {title.trim() || 'Judul Artikel'}
                  </h2>
                  {excerpt.trim() && <p className="text-sm text-[#4B4B4B]">{excerpt}</p>}
                  <SafeMarkdown content={bodyMd || '_Belum ada isi artikel._'} />
                </div>
              )}

              <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
                <AdminMediaUploader
                  label="Foto Sampul Artikel"
                  aspectRatio="16:9"
                  allowAspectSwitch
                  imageUrl={coverUrl}
                  onChangeImageUrl={(val) => {
                    setCoverUrl(val);
                    if (stepError) setStepError(null);
                  }}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="blog-status" className="block text-xs font-medium text-[#403F3F] mb-1">
                      Status Terbit
                    </label>
                    <select
                      id="blog-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as BlogPost['status'])}
                      className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm font-medium text-[#1F1F1F]"
                    >
                      <option value="draft">Draf</option>
                      <option value="scheduled">Terjadwal</option>
                      <option value="published">Terbit</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="blog-published-at" className="block text-xs font-medium text-[#403F3F] mb-1">
                      Waktu Terbit
                    </label>
                    <input
                      id="blog-published-at"
                      ref={publishedAtRef}
                      type="datetime-local"
                      value={publishedAt}
                      aria-invalid={publishedAtError || undefined}
                      aria-describedby={publishedAtError ? 'blog-published-at-error' : undefined}
                      onChange={(e) => {
                        setPublishedAt(e.target.value);
                        setPublishedAtError(false);
                      }}
                      className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-xs tabular-nums text-[#1F1F1F]"
                    />
                    {publishedAtError && (
                      <p id="blog-published-at-error" role="alert" className="mt-1 text-xs font-medium text-[#C62828]">
                        Isi tanggal dan waktu terbit yang valid.
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="blog-category" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Topik / Kategori *
                  </label>
                  <input
                    id="blog-category"
                    required
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      if (stepError) setStepError(null);
                    }}
                    placeholder="Contoh: Panduan Bahan…"
                    className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                  />
                </div>

                <div>
                  <label htmlFor="blog-excerpt" className="block text-xs font-medium text-[#403F3F] mb-1">
                    Ringkasan Singkat *
                  </label>
                  <input
                    id="blog-excerpt"
                    required
                    value={excerpt}
                    onChange={(e) => {
                      setExcerpt(e.target.value);
                      if (stepError) setStepError(null);
                    }}
                    placeholder="1–2 kalimat pengantar yang tampil di daftar artikel…"
                    className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                  />
                </div>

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
                        className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                      />
                    </div>
                    <div>
                      <label htmlFor="blog-meta-title" className="block text-xs font-medium text-[#403F3F] mb-1">
                        Judul Pencarian Google (opsional)
                      </label>
                      <input
                        id="blog-meta-title"
                        value={metaTitle}
                        onChange={(e) => setMetaTitle(e.target.value)}
                        placeholder="Kosongkan untuk pakai judul artikel…"
                        className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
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
                        className="w-full h-9 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                      />
                    </div>
                  </div>
                </AdvancedSettingsAccordion>
              </div>
            </div>
          )}

          <div className="sticky bottom-2 z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E1E1E1] bg-white/95 p-3.5 backdrop-blur shadow-sm lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
            <div className="flex items-center gap-2">
              {step > 0 ? (
                <Button type="button" variant="secondary" size="sm" onClick={() => goToStep(0)}>
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Kembali
                </Button>
              ) : (
                <Button type="button" variant="secondary" size="sm" onClick={closeEditor}>
                  Batal
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {step > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={closeEditor}>
                  Batal
                </Button>
              )}
              {step === 0 ? (
                <Button key="blog-next-btn" type="button" variant="primary" size="sm" onClick={() => goToStep(1)}>
                  <span>Lanjut: Sampul &amp; Terbit</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : (
                <Button key="blog-submit-btn" type="submit" variant="primary" size="sm" loading={saving}>
                  {editingId ? 'Simpan Perubahan' : 'Simpan Artikel'}
                </Button>
              )}
            </div>
          </div>
        </form>
      )}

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
