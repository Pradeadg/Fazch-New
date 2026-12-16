import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from 'lucide-react';
import { SafeImage } from '../ui/Primitives';
import { StoreDialog } from './StoreDialog';

type Photo = { id: string; url: string; alt: string };
type Point = { x: number; y: number };
const center = { x: 0, y: 0 };
const control = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/60 disabled:opacity-40';

export function PhotoGallery({ photos, index, setIndex, trigger, onClose }: {
  photos: Photo[];
  index: number;
  setIndex: (index: number) => void;
  trigger: HTMLElement;
  onClose: () => void;
}) {
  const [scale, setScale] = useState(1);
  const currentScale = useRef(1);
  const [offset, setOffset] = useState<Point>(center);
  const currentOffset = useRef<Point>(center);
  const frame = useRef<HTMLButtonElement>(null);
  const points = useRef(new Map<number, Point>());
  const initial = useRef<Point>(center);
  const distance = useRef(0);
  const suppressClick = useRef(false);

  function move(x: number, y: number, zoom: number) {
    const horizontal = (frame.current?.clientWidth ?? 0) * (zoom - 1) / 2;
    const vertical = (frame.current?.clientHeight ?? 0) * (zoom - 1) / 2;
    const next = { x: Math.max(-horizontal, Math.min(horizontal, x)), y: Math.max(-vertical, Math.min(vertical, y)) };
    currentOffset.current = next;
    setOffset(next);
  }
  function zoom(next: number) {
    const clamped = Math.round(Math.min(3, Math.max(1, next)) * 1000) / 1000;
    currentScale.current = clamped;
    setScale(clamped);
    move(currentOffset.current.x, currentOffset.current.y, clamped);
  }
  function pick(next: number) {
    setIndex((next + photos.length) % photos.length);
    zoom(1);
  }

  const active = photos[index] ?? photos[0];
  if (!active) return null;

  return (
    <StoreDialog title="Galeri foto" mode="gallery" trigger={trigger} onClose={onClose} onKeyDown={(event) => {
        const delta: Record<string, Point> = {
          ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
        };
        const direction = delta[event.key];
        if (!direction) return;
        if (scale > 1) {
          event.preventDefault();
          move(offset.x + direction.x * 45, offset.y + direction.y * 45, scale);
        } else if (direction.x && photos.length > 1) {
          event.preventDefault();
          pick(index + direction.x);
        }
      }}>
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <p role="status" className="text-center text-sm">Foto {index + 1} dari {photos.length} · {Math.round(scale * 100)}%</p>
        <button ref={frame} type="button" aria-label={scale > 1 ? 'Atur ulang zoom foto' : 'Perbesar foto'}
          className="relative min-h-16 flex-1 touch-none overflow-hidden rounded-lg bg-black"
          onPointerDown={(event) => {
            const point = { x: event.clientX, y: event.clientY };
            if (!points.current.size) {
              initial.current = point;
              suppressClick.current = false;
            }
            points.current.set(event.pointerId, point);
            event.currentTarget.setPointerCapture(event.pointerId);
            if (points.current.size === 2) {
              const [first, second] = points.current.values();
              distance.current = Math.hypot(first.x - second.x, first.y - second.y);
              suppressClick.current = true;
            }
          }}
          onPointerMove={(event) => {
            const previous = points.current.get(event.pointerId);
            if (!previous) return;
            const point = { x: event.clientX, y: event.clientY };
            points.current.set(event.pointerId, point);
            if (points.current.size === 2) {
              const [first, second] = points.current.values();
              const next = Math.hypot(first.x - second.x, first.y - second.y);
              if (distance.current > 0) zoom(currentScale.current * next / distance.current);
              distance.current = next;
            } else if (Math.hypot(point.x - initial.current.x, point.y - initial.current.y) > 8) {
              suppressClick.current = true;
              if (currentScale.current > 1) {
                move(currentOffset.current.x + point.x - previous.x, currentOffset.current.y + point.y - previous.y, currentScale.current);
              }
            }
          }}
          onPointerUp={(event) => {
            const dx = event.clientX - initial.current.x;
            const dy = event.clientY - initial.current.y;
            const swipe = points.current.size === 1 && !distance.current && currentScale.current === 1
              && photos.length > 1 && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy);
            points.current.delete(event.pointerId);
            if (!points.current.size) distance.current = 0;
            if (swipe) {
              suppressClick.current = true;
              pick(index + (dx < 0 ? 1 : -1));
            }
          }}
          onPointerCancel={(event) => {
            points.current.delete(event.pointerId);
            if (!points.current.size) distance.current = 0;
          }}
          onClick={(event) => {
            if (!event.detail || !suppressClick.current) zoom(scale > 1 ? 1 : 2);
          }}>
          <div className="pointer-events-none absolute inset-0"
            style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}>
            <SafeImage key={active.id} src={active.url} alt={active.alt} fallbackTitle={active.alt}
              className="h-full w-full object-contain" />
          </div>
        </button>
        <div className="flex justify-center gap-2">
          {photos.length > 1 && <button type="button" className={control} aria-label="Foto sebelumnya" onClick={() => pick(index - 1)}><ChevronLeft aria-hidden="true" /></button>}
          <button type="button" className={control} aria-label="Perkecil" disabled={scale <= 1} onClick={() => zoom(scale - .5)}><Minus aria-hidden="true" /></button>
          <button type="button" className={control} aria-label="Atur ulang zoom" disabled={scale <= 1} onClick={() => zoom(1)}><RotateCcw aria-hidden="true" /></button>
          <button type="button" className={control} aria-label="Perbesar" disabled={scale >= 3} onClick={() => zoom(scale + .5)}><Plus aria-hidden="true" /></button>
          {photos.length > 1 && <button type="button" className={control} aria-label="Foto berikutnya" onClick={() => pick(index + 1)}><ChevronRight aria-hidden="true" /></button>}
        </div>
        {scale > 1 && (
          <div className="flex justify-center gap-2" role="group" aria-label="Geser foto">
            <button type="button" className={control} aria-label="Geser ke kiri" onClick={() => move(offset.x - 45, offset.y, scale)}><ArrowLeft aria-hidden="true" /></button>
            <button type="button" className={control} aria-label="Geser ke atas" onClick={() => move(offset.x, offset.y - 45, scale)}><ArrowUp aria-hidden="true" /></button>
            <button type="button" className={control} aria-label="Geser ke bawah" onClick={() => move(offset.x, offset.y + 45, scale)}><ArrowDown aria-hidden="true" /></button>
            <button type="button" className={control} aria-label="Geser ke kanan" onClick={() => move(offset.x + 45, offset.y, scale)}><ArrowRight aria-hidden="true" /></button>
          </div>
        )}
        {photos.length > 1 && (
          <div className="mx-auto flex max-w-full gap-2 overflow-x-auto py-1" aria-label="Thumbnail galeri">
            {photos.map((photo, position) => (
              <button key={photo.id} type="button" className={`h-12 w-12 shrink-0 overflow-hidden rounded border-2 ${position === index ? 'border-white' : 'border-transparent'}`}
                aria-label={`Buka foto ${position + 1}`} aria-pressed={position === index} onClick={() => pick(position)}>
                <SafeImage src={photo.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </StoreDialog>
  );
}
