import React, { useEffect, useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatRupiah } from '../../utils/format';
import type { LookbookItem, Product } from '../../types/fazch';
import { IMAGE_PRESETS } from './adminTypes';
import { AdminMediaUploader, AdvancedSettingsAccordion } from './AdminMediaUploader';
import { Button, ConfirmDialog, SafeImage, VideoBannerMedia } from '../ui/Primitives';
import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

interface AdminLookbookProps {
  lookbooks: LookbookItem[];
  products: Product[];
  adminToken: string;
  onDirtyChange?: (dirty: boolean) => void;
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
  adminToken,
  onDirtyChange,
  onSaveLookbook,
  onDeleteLookbook,
  onToggleLookbook,
}: AdminLookbookProps) {
  const { showToast } = useStore();
  const initialProductIds = () => (products[0]?.id ? [products[0].id] : []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(IMAGE_PRESETS[5].url);
  const [videoUrl, setVideoUrl] = useState('');
  const [productIds, setProductIds] = useState<string[]>(initialProductIds);
  const [sortOrder, setSortOrder] = useState(String(lookbooks.length + 1));
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LookbookItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currentSnapshot = JSON.stringify({
    editingId,
    title,
    caption,
    imageUrl,
    videoUrl,
    productIds,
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
    const nextProductIds = initialProductIds();
    const nextSortOrder = String(lookbooks.length + 1);
    setEditingId(null);
    setTitle('');
    setCaption('');
    setImageUrl(IMAGE_PRESETS[5].url);
    setVideoUrl('');
    setProductIds(nextProductIds);
    setSortOrder(nextSortOrder);
    setIsActive(true);
    setError(null);
    setBaseline(
      JSON.stringify({
        editingId: null,
        title: '',
        caption: '',
        imageUrl: IMAGE_PRESETS[5].url,
        videoUrl: '',
        productIds: nextProductIds,
        sortOrder: nextSortOrder,
        isActive: true,
      })
    );
  };

  const startEdit = (item: LookbookItem) => {
    const nextProductIds = [...item.productIds];
    const nextSortOrder = String(item.sortOrder);
    const nextVideo = item.videoUrl || '';
    setEditingId(item.id);
    setTitle(item.title);
    setCaption(item.caption);
    setImageUrl(item.imageUrl);
    setVideoUrl(nextVideo);
    setProductIds(nextProductIds);
    setSortOrder(nextSortOrder);
    setIsActive(item.isActive);
    setError(null);
    setBaseline(
      JSON.stringify({
        editingId: item.id,
        title: item.title,
        caption: item.caption,
        imageUrl: item.imageUrl,
        videoUrl: nextVideo,
        productIds: nextProductIds,
        sortOrder: nextSortOrder,
        isActive: item.isActive,
      })
    );
  };

  const toggleProductTag = (pid: string) => {
    setProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (productIds.length === 0) {
      setError('Tandai minimal 1 produk yang dikenakan pada foto atau video ini.');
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
      if (ok) resetForm();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan inspirasi gaya. Periksa koneksi lalu coba lagi.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Inspirasi Gaya</h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Unggah foto atau video pendek gaya berpakaian dan tandai produknya agar pembeli bisa memilih varian langsung dari foto.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? 'Ubah Inspirasi Gaya' : 'Tambah Inspirasi Gaya'}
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

          {/* Media-First Social Composer */}
          <AdminMediaUploader
            label="Foto atau Video Gaya"
            helperText="Unggah foto (5:7) dan opsional tambahkan video pendek MP4/WebM."
            aspectRatio="5:7"
            allowAspectSwitch
            allowVideo
            imageUrl={imageUrl}
            onChangeImageUrl={setImageUrl}
            videoUrl={videoUrl}
            onChangeVideoUrl={setVideoUrl}
            adminToken={adminToken}
            required
          />

          <div>
            <label htmlFor="lookbook-title" className="block text-xs font-medium text-[#403F3F] mb-1">
              Judul Gaya *
            </label>
            <input
              id="lookbook-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Jumat Minimalis di Studio…"
              className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          <div>
            <label htmlFor="lookbook-caption" className="block text-xs font-medium text-[#403F3F] mb-1">
              Keterangan Gaya *
            </label>
            <textarea
              id="lookbook-caption"
              required
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Ceritakan paduan busana yang dikenakan…"
              className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#1F1F1F]">
              Tandai Produk dalam Foto ({productIds.length} dipilih)
            </span>
            <div className="max-h-48 overflow-y-auto rounded-xl border border-[#E1E1E1] divide-y divide-[#EEEEEE]">
              {products.map((p) => {
                const checked = productIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`min-h-11 flex items-center gap-3 p-2.5 cursor-pointer ${
                      checked ? 'bg-[#F5F5F5]' : 'bg-white hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProductTag(p.id)}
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

          <AdvancedSettingsAccordion>
            <div className="grid grid-cols-2 gap-3 items-center pt-1">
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
          </AdvancedSettingsAccordion>

          <Button type="submit" variant="primary" size="sm" fullWidth loading={saving}>
            {editingId ? 'Simpan Perubahan' : 'Simpan Inspirasi Gaya'}
          </Button>
        </form>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {lookbooks.map((look) => (
            <div
              key={look.id}
              className="rounded-2xl border border-[#E1E1E1] bg-white overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-[#EAEAEA]">
                <VideoBannerMedia
                  imageUrl={look.imageUrl}
                  videoUrl={look.videoUrl}
                  alt={look.title}
                  imageClassName="h-full w-full object-cover object-top"
                  videoClassName="h-full w-full object-cover object-top"
                  showVideoBadge={Boolean(look.videoUrl)}
                  badgePositionClass="top-3 right-3 z-20"
                  controlPositionClass="bottom-3 right-3 z-20"
                />
                <button
                  type="button"
                  aria-pressed={look.isActive}
                  onClick={() => void onToggleLookbook(look)}
                  className={`absolute top-3 left-3 z-20 min-h-11 text-xs font-semibold px-3 py-1 rounded-full border cursor-pointer ${
                    look.isActive
                      ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                      : 'bg-white text-[#707070] border-[#E1E1E1]'
                  }`}
                >
                  {look.isActive ? 'Aktif' : 'Disembunyikan'}
                </button>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <p className="text-xs font-medium text-[#707070] tabular-nums">
                    Urutan #{look.sortOrder} · {look.productIds.length} produk ditautkan
                  </p>
                  <h3 className="font-display text-base font-semibold text-[#1F1F1F] mt-0.5">
                    {look.title}
                  </h3>
                  <p className="text-xs text-[#4B4B4B] line-clamp-2 mt-1">{look.caption}</p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#EEEEEE]">
                  <Button variant="secondary" size="sm" fullWidth onClick={() => confirmDiscard(() => startEdit(look))}>
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(look)}
                    aria-label={`Hapus ${look.title}`}
                    className="h-11 w-11 min-h-11 min-w-11 shrink-0 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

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
          } catch (err) {
            showToast(
              err instanceof Error
                ? err.message
                : 'Gagal menghapus inspirasi gaya. Periksa koneksi lalu coba lagi.',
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
