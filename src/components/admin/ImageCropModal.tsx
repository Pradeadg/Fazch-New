import React, { useEffect, useRef, useState } from 'react';
import { Crop, Minus, Plus, RotateCcw, X } from 'lucide-react';
import {
  clampCropOffset,
  computeCropSourceRect,
  CROP_ASPECT_PRESETS,
  type CropAspectPresetId,
} from '../../utils/adminHelpers';
import { uploadAdminMedia } from './adminTypes';
import { Button, useFocusTrap } from '../ui/Primitives';

interface ImageCropModalProps {
  open: boolean;
  imageSrc: string;
  initialAspect?: CropAspectPresetId;
  allowAspectSwitch?: boolean;
  adminToken: string;
  onClose: () => void;
  onCropped: (uploadedUrl: string) => void;
}

export function ImageCropModal({
  open,
  imageSrc,
  initialAspect = '4:3',
  allowAspectSwitch = false,
  adminToken,
  onClose,
  onCropped,
}: ImageCropModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ pointerX: number; pointerY: number; startX: number; startY: number } | null>(null);

  useFocusTrap(open, panelRef, onClose);

  const [aspect, setAspect] = useState<CropAspectPresetId>(initialAspect);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 360, h: 270 });
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAspect(initialAspect);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setError(null);
    setNaturalSize(null);
  }, [open, imageSrc, initialAspect]);

  useEffect(() => {
    if (!open || !frameRef.current || typeof ResizeObserver === 'undefined') return;
    const el = frameRef.current;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, aspect]);

  const preset = CROP_ASPECT_PRESETS[aspect];
  const clamped = clampCropOffset({
    naturalWidth: naturalSize?.w ?? preset.outputWidth,
    naturalHeight: naturalSize?.h ?? preset.outputHeight,
    frameWidth: frameSize.w,
    frameHeight: frameSize.h,
    zoom,
    offsetX: offset.x,
    offsetY: offset.y,
  });

  const isSameOriginOrBlob =
    imageSrc.startsWith('/') ||
    imageSrc.startsWith('blob:') ||
    imageSrc.startsWith('data:') ||
    (typeof window !== 'undefined' && imageSrc.startsWith(window.location.origin));

  const handleZoomChange = (nextZoom: number) => {
    const safeZoom = Math.min(3, Math.max(1, Number(nextZoom.toFixed(2))));
    setZoom(safeZoom);
    if (naturalSize) {
      const next = clampCropOffset({
        naturalWidth: naturalSize.w,
        naturalHeight: naturalSize.h,
        frameWidth: frameSize.w,
        frameHeight: frameSize.h,
        zoom: safeZoom,
        offsetX: offset.x,
        offsetY: offset.y,
      });
      setOffset({ x: next.offsetX, y: next.offsetY });
    }
  };

  const handleKeyPan = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 24 : 8;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    const next = clampCropOffset({
      naturalWidth: naturalSize?.w ?? preset.outputWidth,
      naturalHeight: naturalSize?.h ?? preset.outputHeight,
      frameWidth: frameSize.w,
      frameHeight: frameSize.h,
      zoom,
      offsetX: offset.x + dx,
      offsetY: offset.y + dy,
    });
    setOffset({ x: next.offsetX, y: next.offsetY });
  };

  const handleExportCrop = async () => {
    const imgEl = imgRef.current;
    if (!imgEl || !naturalSize) {
      setError('Gambar belum selesai dimuat. Tunggu sebentar lalu coba lagi.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const { sx, sy, sw, sh } = computeCropSourceRect({
        naturalWidth: naturalSize.w,
        naturalHeight: naturalSize.h,
        frameWidth: frameSize.w,
        frameHeight: frameSize.h,
        zoom,
        offsetX: clamped.offsetX,
        offsetY: clamped.offsetY,
      });

      const canvas = document.createElement('canvas');
      canvas.width = preset.outputWidth;
      canvas.height = preset.outputHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Browser tidak mendukung pemotongan gambar.');
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) => {
        try {
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9);
        } catch {
          resolve(null);
        }
      });

      if (!blob) {
        throw new Error(
          'Gambar dari tautan eksternal ini tidak dapat dipotong langsung. Unggah file gambar dari perangkat kamu untuk memotongnya.'
        );
      }

      const file = new File([blob], `fazch-crop-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const { url } = await uploadAdminMedia(file, adminToken, 'image');
      onCropped(url);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memotong gambar. Pastikan file gambar valid.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Potong & Atur Posisi Gambar"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl border border-[#E1E1E1] bg-white fazch-popover focus:outline-none"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E1E1E1]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#F5F5F5] flex items-center justify-center text-[#1F1F1F]">
              <Crop className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Potong &amp; Posisikan Foto
              </h2>
              <p className="text-xs text-[#707070]">
                Geser foto untuk mengatur fokus, lalu sesuaikan zoom.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup pemotong gambar"
            className="h-11 w-11 rounded-full inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {allowAspectSwitch && (
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Rasio potongan">
              {(Object.keys(CROP_ASPECT_PRESETS) as CropAspectPresetId[]).map((key) => {
                const active = aspect === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setAspect(key);
                      setOffset({ x: 0, y: 0 });
                    }}
                    className={`min-h-11 px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                        : 'bg-[#F5F5F5] text-[#4B4B4B] hover:text-[#1F1F1F]'
                    }`}
                  >
                    {CROP_ASPECT_PRESETS[key].label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Interactive Crop Frame */}
          <div className="flex justify-center rounded-2xl bg-[#1F1F1F] p-4">
            <div
              ref={frameRef}
              tabIndex={0}
              role="application"
              aria-label="Area geser posisi foto. Gunakan mouse, sentuhan, atau tombol panah keyboard."
              onKeyDown={handleKeyPan}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(true);
                dragStartRef.current = {
                  pointerX: e.clientX,
                  pointerY: e.clientY,
                  startX: clamped.offsetX,
                  startY: clamped.offsetY,
                };
              }}
              onPointerMove={(e) => {
                const start = dragStartRef.current;
                if (!start) return;
                const dx = e.clientX - start.pointerX;
                const dy = e.clientY - start.pointerY;
                const next = clampCropOffset({
                  naturalWidth: naturalSize?.w ?? preset.outputWidth,
                  naturalHeight: naturalSize?.h ?? preset.outputHeight,
                  frameWidth: frameSize.w,
                  frameHeight: frameSize.h,
                  zoom,
                  offsetX: start.startX + dx,
                  offsetY: start.startY + dy,
                });
                setOffset({ x: next.offsetX, y: next.offsetY });
              }}
              onPointerUp={() => {
                dragStartRef.current = null;
                setDragging(false);
              }}
              onPointerCancel={() => {
                dragStartRef.current = null;
                setDragging(false);
              }}
              style={{ aspectRatio: String(preset.ratio) }}
              className={`relative w-full overflow-hidden rounded-xl border border-white/30 bg-black select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                aspect === '5:7' ? 'max-w-[270px]' : aspect === '1:1' ? 'max-w-[320px]' : 'max-w-[440px]'
              } ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            >
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Pratinjau potongan gambar"
                crossOrigin={isSameOriginOrBlob ? undefined : 'anonymous'}
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                  }
                }}
                onError={() =>
                  setError('Gambar gagal dimuat untuk dipotong. Coba unggah langsung dari perangkat.')
                }
                style={{
                  width: `${clamped.drawWidth}px`,
                  height: `${clamped.drawHeight}px`,
                  transform: `translate(${(frameSize.w - clamped.drawWidth) / 2 + clamped.offsetX}px, ${
                    (frameSize.h - clamped.drawHeight) / 2 + clamped.offsetY
                  }px)`,
                  maxWidth: 'none',
                }}
                className="pointer-events-none block select-none"
              />

              {/* Subtle 3x3 Composition Grid */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
              >
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/15" />
                ))}
              </div>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="rounded-xl bg-[#F5F5F5] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="crop-zoom-slider" className="font-semibold text-[#1F1F1F]">
                Perbesaran (Zoom)
              </label>
              <span className="font-semibold text-[#4B4B4B] tabular-nums">
                {zoom.toFixed(2).replace(/\.00$/, '')}× · Hasil {preset.outputWidth} × {preset.outputHeight} px
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Perkecil zoom"
                onClick={() => handleZoomChange(zoom - 0.15)}
                className="h-11 w-11 min-h-11 min-w-11 rounded-full bg-white border border-[#E1E1E1] inline-flex items-center justify-center text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer shrink-0"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                id="crop-zoom-slider"
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                className="flex-1 min-h-11 accent-[#1F1F1F] cursor-pointer"
              />
              <button
                type="button"
                aria-label="Perbesar zoom"
                onClick={() => handleZoomChange(zoom + 0.15)}
                className="h-11 w-11 min-h-11 min-w-11 rounded-full bg-white border border-[#E1E1E1] inline-flex items-center justify-center text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="min-h-11 h-11 px-3.5 rounded-full bg-white border border-[#E1E1E1] text-xs font-medium text-[#403F3F] hover:border-[#1F1F1F] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-xs font-medium text-[#C62828]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={saving}>
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={saving}
              disabled={!naturalSize}
              onClick={() => void handleExportCrop()}
            >
              Terapkan Potongan
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
