import React, { useId, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Crop,
  Film,
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CropAspectPresetId } from '../../utils/adminHelpers';
import { getAspectFrameClass, IMAGE_PRESETS, uploadAdminMedia } from './adminTypes';
import { ImageCropModal } from './ImageCropModal';
import { SafeImage, VideoBannerMedia } from '../ui/Primitives';

interface AdminMediaUploaderProps {
  label: string;
  helperText?: string;
  aspectRatio?: CropAspectPresetId;
  imageUrl: string;
  onChangeImageUrl: (url: string) => void;
  allowVideo?: boolean;
  videoUrl?: string;
  onChangeVideoUrl?: (url: string) => void;
  adminToken: string;
  required?: boolean;
  allowAspectSwitch?: boolean;
}

export function AdminMediaUploader({
  label,
  helperText,
  aspectRatio = '4:3',
  imageUrl,
  onChangeImageUrl,
  allowVideo = false,
  videoUrl = '',
  onChangeVideoUrl,
  adminToken,
  required = false,
  allowAspectSwitch = false,
}: AdminMediaUploaderProps) {
  const imageInputId = useId();
  const videoInputId = useId();
  const urlInputId = useId();

  const [dragActive, setDragActive] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUrlDrawer, setShowUrlDrawer] = useState(false);
  const [cropSource, setCropSource] = useState<string | null>(null);

  const handleImageFile = async (file: File) => {
    setError(null);
    setUploadingImage(true);
    try {
      const { url } = await uploadAdminMedia(file, adminToken, 'image');
      onChangeImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleVideoFile = async (file: File) => {
    if (!onChangeVideoUrl) return;
    setError(null);
    setUploadingVideo(true);
    try {
      const { url } = await uploadAdminMedia(file, adminToken, 'video');
      onChangeVideoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah video.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (allowVideo && file.type.startsWith('video/')) {
      await handleVideoFile(file);
      return;
    }
    await handleImageFile(file);
  };

  const frameClass = getAspectFrameClass(aspectRatio);
  const hasImage = Boolean(imageUrl.trim());
  const hasVideo = allowVideo && Boolean(videoUrl.trim());

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="block text-xs font-semibold text-[#1F1F1F]">
            {label}
            {required && ' *'}
          </span>
          {helperText && <p className="text-xs text-[#707070] mt-0.5">{helperText}</p>}
        </div>
        {hasImage && (
          <button
            type="button"
            onClick={() => setCropSource(imageUrl)}
            className="inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full border border-[#E1E1E1] bg-white text-xs font-semibold text-[#1F1F1F] hover:border-[#1F1F1F] transition-colors cursor-pointer"
          >
            <Crop className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Potong Gambar</span>
          </button>
        )}
      </div>

      {/* Dropzone & Instant Visual Frame Preview */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => void handleDrop(e)}
        className={`rounded-2xl border-2 border-dashed transition-colors overflow-hidden ${
          dragActive
            ? 'border-[#1F1F1F] bg-[#EEEEEE]'
            : hasImage
              ? 'border-[#E1E1E1] bg-[#FAFAFA]'
              : 'border-[#CACACA] bg-[#FAFAFA] hover:border-[#1F1F1F]'
        }`}
      >
        {hasImage ? (
          <div className="p-3 space-y-3">
            <div
              className={`relative ${frameClass} w-full max-w-md mx-auto rounded-xl overflow-hidden bg-[#EFEFF0] border border-[#E1E1E1]`}
            >
              {hasVideo ? (
                <VideoBannerMedia
                  imageUrl={imageUrl}
                  videoUrl={videoUrl}
                  alt={label}
                  imageClassName="h-full w-full object-cover object-top"
                  videoClassName="h-full w-full object-cover object-top"
                  showVideoBadge
                  badgePositionClass="top-2.5 left-2.5 z-20"
                  controlPositionClass="bottom-2.5 right-2.5 z-20"
                />
              ) : (
                <SafeImage
                  src={imageUrl}
                  alt={label}
                  className="h-full w-full object-cover object-top"
                />
              )}

              {(uploadingImage || uploadingVideo) && (
                <div className="absolute inset-0 z-30 bg-black/45 flex flex-col items-center justify-center gap-2 text-white text-xs font-medium">
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>{uploadingVideo ? 'Mengunggah video…' : 'Mengunggah foto…'}</span>
                </div>
              )}
            </div>

            {/* Clean Quick Actions */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <label
                htmlFor={imageInputId}
                className="inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploadingImage ? 'Mengunggah…' : 'Ganti Foto'}</span>
              </label>

              {allowVideo && onChangeVideoUrl && (
                <>
                  <label
                    htmlFor={videoInputId}
                    className="inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full border border-[#E1E1E1] bg-white text-xs font-semibold text-[#1F1F1F] hover:border-[#1F1F1F] transition-colors cursor-pointer"
                  >
                    <Film className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {uploadingVideo ? 'Mengunggah…' : hasVideo ? 'Ganti Video' : 'Tambah Video'}
                    </span>
                  </label>
                  {hasVideo && (
                    <button
                      type="button"
                      onClick={() => onChangeVideoUrl('')}
                      className="inline-flex items-center gap-1 min-h-11 px-4 rounded-full border border-[#E1E1E1] bg-white text-xs font-medium text-[#C62828] hover:bg-[#FDECEC] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hapus Video</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          <label
            htmlFor={imageInputId}
            className="flex flex-col items-center justify-center text-center py-8 px-5 cursor-pointer"
          >
            <div className="h-11 w-11 rounded-full bg-white border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F] mb-3">
              {uploadingImage ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm font-semibold text-[#1F1F1F]">
              {uploadingImage ? 'Mengunggah foto…' : 'Seret foto ke sini, atau klik untuk pilih'}
            </p>
            <p className="text-xs text-[#707070] mt-1">
              JPG, PNG, atau WebP (maks. 5 MB){allowVideo ? ' · Bisa ditambah video MP4/WebM' : ''}
            </p>
          </label>
        )}

        <input
          id={imageInputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploadingImage}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void handleImageFile(file);
          }}
          className="sr-only"
        />

        {allowVideo && (
          <input
            id={videoInputId}
            type="file"
            accept="video/mp4,video/webm"
            disabled={uploadingVideo}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleVideoFile(file);
            }}
            className="sr-only"
          />
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#C62828]">
          {error}
        </p>
      )}

      {/* Subtle Collapsible Secondary Option: Gallery Preset or Paste Link */}
      <div>
        <button
          type="button"
          aria-expanded={showUrlDrawer}
          onClick={() => setShowUrlDrawer((v) => !v)}
          className="inline-flex items-center gap-1.5 min-h-11 px-1 text-xs font-medium text-[#707070] hover:text-[#1F1F1F] cursor-pointer"
        >
          <span>Atau tempel link / pilih dari galeri</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              showUrlDrawer ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {showUrlDrawer && (
          <div className="mt-2 rounded-xl border border-[#E1E1E1] bg-[#FAFAFA] p-3 space-y-2.5">
            <div>
              <label htmlFor={`${urlInputId}-preset`} className="block text-xs font-medium text-[#403F3F] mb-1">
                Pilih Foto Galeri Studio
              </label>
              <select
                id={`${urlInputId}-preset`}
                value={IMAGE_PRESETS.some((p) => p.url === imageUrl) ? imageUrl : ''}
                onChange={(e) => {
                  if (e.target.value) onChangeImageUrl(e.target.value);
                }}
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
              >
                <option value="">Pilih dari koleksi foto studio…</option>
                {IMAGE_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={urlInputId} className="block text-xs font-medium text-[#403F3F] mb-1">
                Tautan Foto
              </label>
              <input
                id={urlInputId}
                type="text"
                required={required}
                value={imageUrl}
                onChange={(e) => onChangeImageUrl(e.target.value)}
                placeholder="https://… atau /assets/images/…"
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
              />
            </div>

            {allowVideo && onChangeVideoUrl && (
              <div>
                <label htmlFor={`${urlInputId}-video`} className="block text-xs font-medium text-[#403F3F] mb-1">
                  Tautan Video MP4/WebM (Opsional)
                </label>
                <input
                  id={`${urlInputId}-video`}
                  type="text"
                  value={videoUrl}
                  onChange={(e) => onChangeVideoUrl(e.target.value)}
                  placeholder="https://… atau /uploads/video.mp4"
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {cropSource && (
        <ImageCropModal
          open={Boolean(cropSource)}
          imageSrc={cropSource}
          initialAspect={aspectRatio}
          allowAspectSwitch={allowAspectSwitch}
          adminToken={adminToken}
          onClose={() => setCropSource(null)}
          onCropped={(newUrl) => onChangeImageUrl(newUrl)}
        />
      )}
    </div>
  );
}

export interface ProductGalleryImage {
  id?: string;
  url: string;
  alt: string;
  sortOrder: number;
}

interface AdminMultiImageUploaderProps {
  images: ProductGalleryImage[];
  productName: string;
  onChangeImages: (next: ProductGalleryImage[]) => void;
  adminToken: string;
  showAltFields?: boolean;
}

export function AdminMultiImageUploader({
  images,
  productName,
  onChangeImages,
  adminToken,
  showAltFields = false,
}: AdminMultiImageUploaderProps) {
  const inputId = useId();
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUrlDrawer, setShowUrlDrawer] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [cropIndex, setCropIndex] = useState<number | null>(null);

  const uploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const uploaded: ProductGalleryImage[] = [];
      for (const file of files) {
        const { url } = await uploadAdminMedia(file, adminToken, 'image');
        uploaded.push({
          url,
          alt: productName.trim() || 'Foto produk FAZCH',
          sortOrder: images.length + uploaded.length + 1,
        });
      }
      onChangeImages([...images, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  const addByUrl = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    onChangeImages([
      ...images,
      {
        url: trimmed,
        alt: productName.trim() || 'Foto produk FAZCH',
        sortOrder: images.length + 1,
      },
    ]);
    setUrlInput('');
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeImages(next.map((img, i) => ({ ...img, sortOrder: i + 1 })));
  };

  return (
    <div className="space-y-3">
      {/* Drag-and-drop multi-file uploader */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files?.length) void uploadFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border-2 border-dashed transition-colors ${
          dragActive
            ? 'border-[#1F1F1F] bg-[#EEEEEE]'
            : 'border-[#CACACA] bg-[#FAFAFA] hover:border-[#1F1F1F]'
        }`}
      >
        <label
          htmlFor={inputId}
          className="flex flex-col sm:flex-row items-center justify-center gap-3 py-5 px-4 text-center sm:text-left cursor-pointer"
        >
          <div className="h-10 w-10 rounded-full bg-white border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F] shrink-0">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-[#1F1F1F]">
              {uploading ? 'Mengunggah foto…' : 'Seret banyak foto produk ke sini, atau klik untuk pilih'}
            </p>
            <p className="text-xs text-[#707070]">
              JPG, PNG, atau WebP (maks. 5 MB per foto). Foto pertama tampil sebagai sampul utama.
            </p>
          </div>
        </label>
        <input
          id={inputId}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={uploading}
          onChange={(e) => {
            if (e.target.files?.length) void uploadFiles(e.target.files);
            e.target.value = '';
          }}
          className="sr-only"
        />
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#C62828]">
          {error}
        </p>
      )}

      {/* Visual Gallery Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {images.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className="rounded-xl border border-[#E1E1E1] bg-white p-2 space-y-2"
            >
              <div className="relative aspect-[5/7] rounded-lg overflow-hidden bg-[#EFEFF0]">
                <SafeImage
                  src={img.url}
                  alt={img.alt || productName || 'Foto produk'}
                  className="h-full w-full object-cover object-top"
                />
                {idx === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-[#1F1F1F] px-2.5 py-0.5 text-xs font-semibold text-[#FAFAFA]">
                    Foto Utama
                  </span>
                )}
              </div>

              {showAltFields && (
                <input
                  value={img.alt}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeImages(
                      images.map((item, i) => (i === idx ? { ...item, alt: val } : item))
                    );
                  }}
                  aria-label={`Keterangan foto ${idx + 1}`}
                  placeholder="Keterangan singkat foto…"
                  className="w-full min-h-11 h-11 px-2.5 rounded-lg bg-[#F5F5F5] text-xs text-[#1F1F1F]"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveImage(idx, -1)}
                    aria-label="Geser foto ke kiri"
                    className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-white inline-flex items-center justify-center text-[#1F1F1F] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === images.length - 1}
                    onClick={() => moveImage(idx, 1)}
                    aria-label="Geser foto ke kanan"
                    className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-white inline-flex items-center justify-center text-[#1F1F1F] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCropIndex(idx)}
                    aria-label={`Potong foto ${idx + 1}`}
                    title="Potong gambar"
                    className="min-h-11 min-w-11 h-11 px-3 rounded-lg border border-[#E1E1E1] bg-white inline-flex items-center gap-1 text-xs font-semibold text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer"
                  >
                    <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Potong</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeImages(
                        images
                          .filter((_, i) => i !== idx)
                          .map((item, i) => ({ ...item, sortOrder: i + 1 }))
                      )
                    }
                    aria-label={`Hapus foto ${idx + 1}`}
                    className="h-11 w-11 min-h-11 min-w-11 rounded-lg border border-[#E1E1E1] bg-white text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Subtle Secondary URL / Preset Toggle */}
      <div>
        <button
          type="button"
          aria-expanded={showUrlDrawer}
          onClick={() => setShowUrlDrawer((v) => !v)}
          className="inline-flex items-center gap-1.5 min-h-11 px-1 text-xs font-medium text-[#707070] hover:text-[#1F1F1F] cursor-pointer"
        >
          <span>Atau tempel link / pilih dari galeri</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              showUrlDrawer ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {showUrlDrawer && (
          <div className="mt-2 rounded-xl border border-[#E1E1E1] bg-[#FAFAFA] p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value=""
              aria-label="Pilih foto galeri studio"
              onChange={(e) => {
                if (e.target.value) addByUrl(e.target.value);
              }}
              className="min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
            >
              <option value="">Tambah dari foto galeri studio…</option>
              {IMAGE_PRESETS.map((img) => (
                <option key={img.url} value={img.url}>
                  {img.label}
                </option>
              ))}
            </select>

            <div className="flex gap-1.5">
              <input
                type="text"
                aria-label="Tautan foto eksternal"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://… atau /assets/images/…"
                className="flex-1 min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-xs text-[#1F1F1F]"
              />
              <button
                type="button"
                onClick={() => addByUrl(urlInput)}
                className="min-h-11 min-w-11 h-11 px-3.5 rounded-lg bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black cursor-pointer shrink-0"
              >
                Tambah
              </button>
            </div>
          </div>
        )}
      </div>

      {cropIndex !== null && images[cropIndex] && (
        <ImageCropModal
          open
          imageSrc={images[cropIndex].url}
          initialAspect="5:7"
          allowAspectSwitch
          adminToken={adminToken}
          onClose={() => setCropIndex(null)}
          onCropped={(newUrl) => {
            onChangeImages(
              images.map((item, i) => (i === cropIndex ? { ...item, url: newUrl } : item))
            );
          }}
        />
      )}
    </div>
  );
}

export function AdvancedSettingsAccordion({
  title = 'Pengaturan Lanjutan (Opsional)',
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-[#E1E1E1] bg-[#FAFAFA] overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-11 flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-[#403F3F] hover:text-[#1F1F1F] cursor-pointer"
      >
        <span>{title}</span>
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-[#E1E1E1]">{children}</div>}
    </div>
  );
}
