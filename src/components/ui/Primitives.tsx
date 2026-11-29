import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Film, Loader2, Pause, Play, RefreshCw, Shirt, WifiOff, X } from 'lucide-react';
import type { ToastMessage } from '../../context/StoreContext';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-150 ease-out whitespace-nowrap cursor-pointer disabled:cursor-not-allowed';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#1F1F1F] text-[#FAFAFA] hover:bg-black active:scale-[0.99] disabled:bg-[#EEEEEE] disabled:text-[#CACACA]',
    secondary:
      'bg-white text-[#1F1F1F] border-[1.5px] border-[#1F1F1F] hover:bg-[#F5F5F5] active:scale-[0.99] disabled:border-[#E1E1E1] disabled:text-[#CACACA] disabled:bg-[#FAFAFA]',
    ghost:
      'bg-transparent text-[#1F1F1F] hover:bg-[#F5F5F5] disabled:text-[#CACACA]',
    danger:
      'bg-[#C62828] text-white hover:bg-[#A61E1E] disabled:bg-[#EEEEEE] disabled:text-[#CACACA]',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-[44px] px-4 py-2 text-xs uppercase tracking-[0.08em] font-semibold',
    md: 'min-h-[44px] px-6 py-2.5 text-[15px]',
    lg: 'min-h-[48px] px-7 py-3 text-sm uppercase tracking-[0.1em] font-semibold',
  };

  return (
    <button
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${
        fullWidth ? 'w-full min-w-0' : 'shrink-0'
      } ${className}`}
      {...rest}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
          <span>Memproses…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  style,
  loading = 'lazy',
  fetchPriority,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  style?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#EFEFF0] text-[#707070] p-4 text-center ${className}`}
      >
        <Shirt className="h-8 w-8 mb-2 stroke-[1.5]" aria-hidden="true" />
        <span className="text-xs font-medium leading-tight max-w-[160px]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      style={style}
      referrerPolicy="no-referrer"
      loading={loading}
      fetchPriority={fetchPriority}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export interface VideoBannerMediaProps {
  imageUrl: string;
  videoUrl?: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  videoClassName?: string;
  style?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  active?: boolean;
  showControls?: boolean;
  controlPositionClass?: string;
  showVideoBadge?: boolean;
  badgePositionClass?: string;
}

export function VideoBannerMedia({
  imageUrl,
  videoUrl,
  alt,
  className = '',
  imageClassName,
  videoClassName,
  style,
  loading = 'lazy',
  fetchPriority,
  active = true,
  showControls = true,
  controlPositionClass = 'bottom-3 right-3 z-20',
  showVideoBadge = false,
  badgePositionClass = 'top-3 left-3 z-20',
}: VideoBannerMediaProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [userIntentPlaying, setUserIntentPlaying] = useState<boolean | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  const cleanVideoUrl = videoUrl?.trim() || '';

  useEffect(() => {
    setVideoFailed(false);
    setVideoReady(false);
    setUserIntentPlaying(null);
  }, [cleanVideoUrl]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(mq.matches);
    handleChange();
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const shouldPlay =
    Boolean(cleanVideoUrl) &&
    !videoFailed &&
    active &&
    (userIntentPlaying !== null ? userIntentPlaying : !prefersReducedMotion);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !cleanVideoUrl || videoFailed) return;
    if (shouldPlay) {
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Browser autoplay policy blocked playback; user can toggle via Play/Pause button
        });
      }
    } else {
      el.pause();
    }
  }, [shouldPlay, cleanVideoUrl, videoFailed]);

  const mediaClasses = imageClassName || className || 'h-full w-full object-cover';
  const vidClasses = videoClassName || imageClassName || className || 'h-full w-full object-cover';

  return (
    <div className={`relative h-full w-full overflow-hidden ${className}`}>
      <SafeImage
        src={imageUrl}
        alt={alt}
        loading={loading}
        fetchPriority={fetchPriority}
        style={style}
        className={mediaClasses}
      />

      {cleanVideoUrl && !videoFailed && (
        <>
          <video
            ref={videoRef}
            src={cleanVideoUrl}
            poster={imageUrl}
            muted
            loop
            playsInline
            preload="metadata"
            autoPlay={!prefersReducedMotion && active}
            aria-label={alt}
            onLoadedData={() => setVideoReady(true)}
            onError={() => setVideoFailed(true)}
            style={style}
            className={`absolute inset-0 transition-opacity duration-200 ease-out pointer-events-none ${vidClasses} ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {showVideoBadge && (
            <span
              className={`pointer-events-none absolute ${badgePositionClass} inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm border border-white/20 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#FAFAFA]`}
            >
              <Film className="h-3 w-3" aria-hidden="true" />
              <span>Video</span>
            </span>
          )}

          {showControls && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setUserIntentPlaying(!shouldPlay);
              }}
              aria-pressed={shouldPlay}
              aria-label={shouldPlay ? `Jeda video ${alt}` : `Putar video ${alt}`}
              className={`absolute ${controlPositionClass} h-11 w-11 min-h-[44px] min-w-[44px] rounded-full border border-white/35 bg-black/55 backdrop-blur-sm text-[#FAFAFA] hover:bg-black/80 hover:border-white/70 inline-flex items-center justify-center transition-colors duration-150 cursor-pointer`}
            >
              {shouldPlay ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4 translate-x-[1px]" aria-hidden="true" />
              )}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-[#EFEFF0] border border-[#E1E1E1]/60 rounded-2xl ${className}`}
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  icon,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 border border-[#E1E1E1] rounded-2xl bg-[#FAFAFA]">
      {icon && <div className="mb-4 text-[#403F3F]">{icon}</div>}
      <h3 className="font-display text-xl font-semibold text-[#1F1F1F] mb-2">{title}</h3>
      <p className="text-sm text-[#707070] max-w-md mb-6 leading-relaxed">{description}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {actionLabel && onAction && (
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
        {secondaryLabel && onSecondary && (
          <Button variant="secondary" onClick={onSecondary}>
            {secondaryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

export function Accordion({
  items,
  defaultOpenIndex = 0,
}: {
  items: Array<{ id: string; title: string; content: React.ReactNode }>;
  defaultOpenIndex?: number | null;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);

  return (
    <div className="divide-y divide-[#E1E1E1] border-y border-[#E1E1E1]">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="w-full min-h-[56px] py-4 px-2 flex items-center justify-between gap-4 text-left text-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
            >
              <span className="font-medium text-base text-[#1F1F1F]">{item.title}</span>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-[#403F3F] transition-transform duration-150 ${
                  isOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            {isOpen && (
              <div className="px-2 pb-5 pt-1 text-[15px] leading-relaxed text-[#4B4B4B]">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto bg-white rounded-2xl fazch-popover border border-[#E1E1E1]`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-[#E1E1E1]">
          <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Tutup ${title}`}
            className="h-11 w-11 -mr-2 inline-flex items-center justify-center rounded-full text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function OfflineBanner({
  offline,
  onRetry,
}: {
  offline: boolean;
  onRetry: () => void;
}) {
  if (!offline) return null;
  return (
    <div
      role="status"
      aria-live="assertive"
      className="bg-[#1F1F1F] text-[#FAFAFA] px-4 py-3 text-sm"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Koneksi terputus. Draf keranjang dan formulir Anda tetap aman tersimpan di perangkat ini.
          </span>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#1F1F1F] text-xs font-semibold hover:bg-[#EEEEEE] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Coba Lagi
        </button>
      </div>
    </div>
  );
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {toasts.map((t) => {
        const bg =
          t.tone === 'error'
            ? 'bg-[#C62828] text-white'
            : t.tone === 'success'
              ? 'bg-[#1F1F1F] text-[#FAFAFA]'
              : 'bg-[#403F3F] text-[#FAFAFA]';
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-medium fazch-popover ${bg}`}
          >
            <span>{t.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-full hover:bg-white/15 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
