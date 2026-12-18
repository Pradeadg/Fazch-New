import React, { useState } from 'react';
import { useFormDirtySnapshot, useUnsavedChangesGuard } from './useUnsavedChangesGuard';
import { ArrowLeft, ArrowRight, Edit3, Film, Plus, Trash2 } from 'lucide-react';
import { formatRupiah } from '../../utils/format';
import type { LookbookItem, Product } from '../../types/fazch';
import { IMAGE_PRESETS } from './adminTypes';
import { AdminMediaUploader, AdvancedSettingsAccordion } from './AdminMediaUploader';
import { AdminEditorStepper, type EditorStepItem } from './AdminEditorStepper';
import { Button, ConfirmDialog, SafeImage, VideoBannerMedia } from '../ui/Primitives';

const LOOKBOOK_STEPS: EditorStepItem[] = [
  { id: 'media', label: 'Media & Preview' },
  { id: 'details', label: 'Tandai Produk & Rincian' },
];

interface AdminLookbookProps {
  lookbooks: LookbookItem[];
  products: Product[];
  onSaveLookbook: (
    payload: {
      title: string;
      caption: string;
      imageUrl: string;
      videoUrl?: string;
      productIds: string[];
      sortOrder: number;
      isActive: boolean;
    },
    existingId?: string
  ) => Promise<boolean>;
  onDeleteLookbook: (id: string) => Promise<void>;
  onToggleLookbook: (item: LookbookItem) => Promise<void>;
}

export function AdminLookbook({
  lookbooks,
  products,
  onSaveLookbook,
  onDeleteLookbook,
  onToggleLookbook,
}: AdminLookbookProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(IMAGE_PRESETS[5].url);
  const [videoUrl, setVideoUrl] = useState('');
  const [productIds, setProductIds] = useState<string[]>(() =>
    products[0]?.id ? [products[0].id] : []
  );
  const [sortOrder, setSortOrder] = useState(String(lookbooks.length + 1));
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LookbookItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formVersion, setFormVersion] = useState(0);
  const snapshotDirty = useFormDirtySnapshot(
    { title, caption, imageUrl, videoUrl, productIds, sortOrder, isActive },
    formVersion
  );
  const isDirty = editorOpen && snapshotDirty;
  const { confirmDiscard, DiscardDialog } = useUnsavedChangesGuard({
    isDirty,
    confirmBody: 'Perubahan inspirasi gaya ini belum disimpan. Buang perubahan?',
  });

  const resetForm = () => {
    setFormVersion((v) => v + 1);
    setStep(0);
    setEditingId(null);
    setTitle('');
    setCaption('');
    setImageUrl(IMAGE_PRESETS[5].url);
    setVideoUrl('');
    setProductIds(products[0]?.id ? [products[0].id] : []);
    setSortOrder(String(lookbooks.length + 1));
    setIsActive(true);
    setError(null);
  };

  const openCreate = () => {
    resetForm();
    setEditorOpen(true);
  };

  const startEdit = (item: LookbookItem) => {
    setFormVersion((v) => v + 1);
    setStep(0);
    setEditingId(item.id);
    setTitle(item.title);
    setCaption(item.caption);
    setImageUrl(item.imageUrl);
    setVideoUrl(item.videoUrl || '');
    setProductIds([...item.productIds]);
    setSortOrder(String(item.sortOrder));
    setIsActive(item.isActive);
    setError(null);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    confirmDiscard(() => {
      resetForm();
      setEditorOpen(false);
    });
  };

  const validateStep = (targetStep: number): boolean => {
    if (targetStep === 0 && !imageUrl.trim()) {
      setError('Unggah atau pilih foto inspirasi gaya terlebih dahulu.');
      return false;
    }
    return true;
  };

  const goToStep = (nextStep: number) => {
    if (nextStep === step) return;
    if (nextStep < step) {
      setError(null);
      setStep(nextStep);
      return;
    }
    if (nextStep === 1 && validateStep(0)) {
      setError(null);
      setStep(1);
    }
  };

  const toggleProductTag = (pid: string) => {
    setProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 1) return;
    setError(null);
    if (!imageUrl.trim()) {
      setError('Unggah atau pilih foto inspirasi gaya terlebih dahulu.');
      setStep(0);
      return;
    }
    if (productIds.length === 0) {
      setError('Tandai minimal 1 produk yang dikenakan pada foto atau video ini.');
      return;
    }
    if (!title.trim()) {
      setError('Isi judul gaya terlebih dahulu.');
      return;
    }
    if (!caption.trim()) {
      setError('Isi keterangan gaya terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      const trimmedVideo = videoUrl.trim();
      const ok = await onSaveLookbook(
        {
          title: title.trim(),
          caption: caption.trim(),
          imageUrl: imageUrl.trim(),
          videoUrl: trimmedVideo ? trimmedVideo : editingId ? '' : undefined,
          productIds,
          sortOrder: Number(sortOrder) || 1,
          isActive,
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
                Inspirasi Gaya ({lookbooks.length})
              </h1>
              <p className="text-xs sm:text-sm text-[#707070]">
                Unggah foto atau video pendek gaya berpakaian dan tandai produknya agar pembeli bisa memilih varian langsung dari foto.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Inspirasi Gaya
            </Button>
          </div>

          {lookbooks.length === 0 ? (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-10 text-center text-sm text-[#707070]">
              Belum ada inspirasi gaya. Klik &ldquo;Tambah Inspirasi Gaya&rdquo; untuk membuat yang pertama.
            </div>
          ) : (
            <div className="space-y-3">
              {lookbooks.map((look) => (
                <div
                  key={look.id}
                  className="rounded-2xl border border-[#E1E1E1] bg-white p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <SafeImage
                    src={look.imageUrl}
                    alt={look.title}
                    className="h-20 w-16 rounded-xl object-cover object-top bg-[#F5F5F5] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold text-[#1F1F1F] truncate">
                        {look.title}
                      </h2>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                          look.isActive
                            ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                            : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                        }`}
                      >
                        {look.isActive ? 'Aktif' : 'Disembunyikan'}
                      </span>
                      {look.videoUrl && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-[#1F1F1F] text-[#FAFAFA]">
                          <Film className="h-3 w-3" aria-hidden="true" />
                          <span>Video</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4B4B4B] line-clamp-1 mt-0.5">{look.caption}</p>
                    <p className="text-xs text-[#707070] mt-1 tabular-nums">
                      Urutan #{look.sortOrder} · {look.productIds.length} produk ditautkan
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button variant="ghost" size="sm" onClick={() => void onToggleLookbook(look)}>
                      {look.isActive ? 'Sembunyikan' : 'Tampilkan'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => startEdit(look)}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ubah
                    </Button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(look)}
                      aria-label={`Hapus ${look.title}`}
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
                {editingId ? 'Ubah Inspirasi Gaya' : 'Tambah Inspirasi Gaya'}
              </h1>
            </div>
          </div>

          <AdminEditorStepper
            steps={LOOKBOOK_STEPS}
            currentStep={step}
            onSelectStep={goToStep}
            ariaLabel="Tahapan editor inspirasi gaya"
          />

          {error && (
            <p role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-xs font-medium text-[#C62828]">
              {error}
            </p>
          )}

          {step === 0 ? (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-5">
              <AdminMediaUploader
                label="Unggah Foto atau Video Gaya"
                helperText="Unggah foto (5:7) atau potong manual, lalu periksa pratinjaunya sebelum menandai produk."
                aspectRatio="5:7"
                allowAspectSwitch
                allowVideo
                imageUrl={imageUrl}
                onChangeImageUrl={(val) => {
                  setImageUrl(val);
                  if (error) setError(null);
                }}
                videoUrl={videoUrl}
                onChangeVideoUrl={setVideoUrl}
                required
              />

              <div className="space-y-2 pt-3 border-t border-[#EEEEEE]">
                <p className="text-xs font-semibold text-[#707070]">Pratinjau Kartu Gaya</p>
                <div className="max-w-xs rounded-xl border border-[#E1E1E1] overflow-hidden bg-[#F5F5F5]">
                  <div className="relative aspect-[5/7] bg-[#EAEAEA]">
                    <VideoBannerMedia
                      imageUrl={imageUrl}
                      videoUrl={videoUrl.trim() || undefined}
                      alt={title || 'Pratinjau Inspirasi Gaya'}
                      imageClassName="h-full w-full object-cover object-top"
                      videoClassName="h-full w-full object-cover object-top"
                      showControls={false}
                    />
                  </div>
                  <div className="bg-white p-3 space-y-1">
                    <p className="font-display text-sm font-semibold text-[#1F1F1F] truncate">
                      {title.trim() || 'Judul Inspirasi Gaya'}
                    </p>
                    <p className="text-xs text-[#707070] tabular-nums">
                      {productIds.length} produk ditautkan
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#1F1F1F]">
                  Tandai Produk dalam Foto ({productIds.length} dipilih) *
                </span>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-[#E1E1E1] divide-y divide-[#EEEEEE]">
                  {products.map((p) => {
                    const checked = productIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex min-h-11 items-center gap-3 p-2.5 cursor-pointer ${
                          checked ? 'bg-[#F5F5F5]' : 'bg-white hover:bg-[#FAFAFA]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            toggleProductTag(p.id);
                            if (error) setError(null);
                          }}
                          className="h-4 w-4 accent-[#1F1F1F]"
                        />
                        <SafeImage
                          src={p.images[0]?.url}
                          alt={p.name}
                          className="h-9 w-8 rounded-md object-cover bg-[#EAEAEA] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#1F1F1F] truncate">{p.name}</p>
                          <p className="text-xs text-[#707070] tabular-nums">
                            {formatRupiah(p.basePrice)}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="lookbook-title" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Judul Gaya *
                </label>
                <input
                  id="lookbook-title"
                  required
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Contoh: Jumat Minimalis di Studio…"
                  className="w-full h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                />
              </div>

              <div>
                <label htmlFor="lookbook-caption" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Keterangan Gaya *
                </label>
                <textarea
                  id="lookbook-caption"
                  required
                  rows={3}
                  value={caption}
                  onChange={(e) => {
                    setCaption(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Ceritakan paduan busana yang dikenakan…"
                  className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                />
              </div>

              <AdvancedSettingsAccordion>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
                  <div>
                    <label htmlFor="lookbook-sort" className="block text-xs font-medium text-[#403F3F] mb-1">
                      Urutan Tampil
                    </label>
                    <input
                      id="lookbook-sort"
                      type="number"
                      min={0}
                      value={sortOrder}
                      onChange={(e) => setSortOrder(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                    />
                  </div>
                  <label className="flex min-h-11 items-center gap-2 text-xs font-semibold text-[#1F1F1F] sm:pt-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 accent-[#1F1F1F]"
                    />
                    <span>Tampilkan di Beranda</span>
                  </label>
                </div>
              </AdvancedSettingsAccordion>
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
                <Button key="lookbook-next-btn" type="button" variant="primary" size="sm" onClick={() => goToStep(1)}>
                  <span>Lanjut: Tandai Produk</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : (
                <Button key="lookbook-submit-btn" type="submit" variant="primary" size="sm" loading={saving}>
                  {editingId ? 'Simpan Perubahan' : 'Simpan Inspirasi Gaya'}
                </Button>
              )}
            </div>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Inspirasi Gaya?"
        description={`Inspirasi gaya "${deleteTarget?.title || ''}" akan dihapus dari halaman toko.`}
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteLookbook(deleteTarget.id);
          } finally {
            setDeleting(false);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
