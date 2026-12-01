import React, { useState } from 'react';
import { Edit3, Film, Trash2, Upload, X } from 'lucide-react';
import { formatRupiah } from '../../utils/format';
import type { LookbookItem, Product } from '../../types/fazch';
import { IMAGE_PRESETS, uploadAdminMedia } from './adminTypes';
import { Button, ConfirmDialog, SafeImage, VideoBannerMedia } from '../ui/Primitives';

interface AdminLookbookProps {
  lookbooks: LookbookItem[];
  products: Product[];
  adminToken: string;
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
  onSaveLookbook,
  onDeleteLookbook,
  onToggleLookbook,
}: AdminLookbookProps) {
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
  const [uploading, setUploading] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LookbookItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const resetForm = () => {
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

  const startEdit = (item: LookbookItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCaption(item.caption);
    setImageUrl(item.imageUrl);
    setVideoUrl(item.videoUrl || '');
    setProductIds([...item.productIds]);
    setSortOrder(String(item.sortOrder));
    setIsActive(item.isActive);
    setError(null);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await uploadAdminMedia(file, adminToken, 'image');
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal unggah foto lookbook.');
    } finally {
      setUploading(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingVideo(true);
    setError(null);
    try {
      const { url } = await uploadAdminMedia(file, adminToken, 'video');
      setVideoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal unggah video lookbook.');
    } finally {
      setUploadingVideo(false);
    }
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
      setError('Pilih minimal 1 produk untuk di-tag pada foto lookbook.');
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
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
          Lookbook — Shop the Look
        </h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Kelola foto editorial lookbook dan tag produk terkait agar pembeli bisa memilih varian langsung dari foto.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              {editingId ? 'Edit Lookbook' : 'Tambah Lookbook Baru'}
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
            placeholder="Judul Look (mis. Jumat Minimalis di Studio)"
            className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
          />
          <textarea
            required
            rows={2}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Caption editorial look..."
            className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#403F3F]">
                Foto Poster / Fallback (wajib)
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] underline cursor-pointer">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploading ? 'Mengunggah…' : 'Upload Foto'}</span>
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

          <div className="space-y-2">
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
            <div className="rounded-xl border border-[#E1E1E1] bg-[#F5F5F5] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#707070]">
                <span>Pratinjau Media Lookbook</span>
                <span>{videoUrl.trim() ? 'Video + Poster' : 'Foto Poster'}</span>
              </div>
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#1F1F1F] border border-[#E1E1E1]">
                <VideoBannerMedia
                  imageUrl={imageUrl}
                  videoUrl={videoUrl.trim() || undefined}
                  alt={title || 'Pratinjau Lookbook FAZCH'}
                  imageClassName="h-full w-full object-cover object-top"
                  videoClassName="h-full w-full object-cover object-top"
                  showVideoBadge={Boolean(videoUrl.trim())}
                  badgePositionClass="top-2 left-2 z-20"
                  controlPositionClass="bottom-2 right-2 z-20"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#1F1F1F]">
              Tag Produk dalam Foto ({productIds.length} dipilih)
            </label>
            <div className="max-h-48 overflow-y-auto rounded-xl border border-[#E1E1E1] divide-y divide-[#EEEEEE]">
              {products.map((p) => {
                const checked = productIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-3 p-2.5 cursor-pointer ${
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
                      <p className="text-[11px] text-[#707070] tabular-nums">
                        {formatRupiah(p.basePrice)}
                      </p>
                    </div>
                  </label>
                );
              })}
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
            {editingId ? 'Simpan Perubahan Look' : 'Simpan Lookbook'}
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
                  onClick={() => void onToggleLookbook(look)}
                  className={`absolute top-3 left-3 z-20 text-[10px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer ${
                    look.isActive
                      ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                      : 'bg-white text-[#707070] border-[#E1E1E1]'
                  }`}
                >
                  {look.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <p className="text-[11px] font-mono text-[#707070]">
                    Urutan #{look.sortOrder} · {look.productIds.length} produk ditag
                  </p>
                  <h3 className="font-display text-base font-semibold text-[#1F1F1F] mt-0.5">
                    {look.title}
                  </h3>
                  <p className="text-xs text-[#4B4B4B] line-clamp-2 mt-1">{look.caption}</p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#EEEEEE]">
                  <Button variant="secondary" size="sm" fullWidth onClick={() => startEdit(look)}>
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(look)}
                    aria-label={`Hapus ${look.title}`}
                    className="h-11 w-11 shrink-0 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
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
        title="Hapus Lookbook?"
        description={`Item lookbook "${deleteTarget?.title || ''}" akan dihapus dari storefront.`}
        confirmLabel="Ya, Hapus Lookbook"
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
