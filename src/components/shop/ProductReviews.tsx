import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Star, ThumbsUp } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { customerFetch } from '../../utils/customerFetch';
import type { Product, Review, ReviewPhoto, ReviewTopic } from '../../types/fazch';
import { formatDateIndo } from '../../utils/format';
import { REVIEW_PHOTO_BYTES, REVIEW_PHOTO_LIMIT, REVIEW_SORTS, REVIEW_TOPICS, reviewSummary, type ReviewSort } from '../../utils/reviews';
import { Button, SafeImage } from '../ui/Primitives';
import { PhotoGallery } from './PhotoGallery';
import { StoreDialog } from './StoreDialog';

interface ReviewPage {
  writeMode: 'legacy' | 'local' | 'closed';
  reviews: Review[];
  summary: ReturnType<typeof reviewSummary>;
  gallery: Array<ReviewPhoto & { reviewId: string; authorName?: string }>;
  total: number;
  page: number;
}

const inputClass = 'min-h-11 rounded-xl border border-[#D9D9D9] bg-white px-3 text-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F]/25';
const stars = [5, 4, 3, 2, 1];
const filledStar = 'fill-[var(--rating-star)] text-[var(--rating-star)]';

function useIsDesktopReviews(): boolean {
  const [desktop, setDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return desktop;
}

function ReviewStars({ rating, size }: { rating: number; size: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5" role="img" aria-label={`Rating ${String(rating).replace('.', ',')} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} className={`${size} ${value <= Math.round(rating) ? filledStar : 'text-[#E1E1E1]'}`} aria-hidden="true" />
      ))}
    </span>
  );
}

async function readPhoto(file: File): Promise<{ data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve({ data: String(reader.result).split(',')[1] });
    reader.readAsDataURL(file);
  });
}

function ReviewForm({ base, mode, onSubmit }: { base: string; mode: ReviewPage['writeMode']; onSubmit: () => void }) {
  const legacy = mode === 'legacy';
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ name: string; token: string } | null>(null);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState('');
  const [busy, setBusy] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const firstRating = useRef<HTMLInputElement>(null);
  const writeButton = useRef<HTMLButtonElement>(null);

  const reserve = async () => {
    setPreview(null);
    try {
      const response = await fetch(`${base}/preview`, { method: 'POST' });
      if (!response.ok) throw new Error('Reservation failed');
      setPreview(await response.json());
    } catch {
      setError('Nama yang tampil belum bisa dimuat. Coba lagi.');
    }
  };

  useEffect(() => {
    if (open) firstRating.current?.focus();
    else if (receipt) writeButton.current?.focus({ preventScroll: true });
  }, [open, receipt]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="heading-ulasan" className="font-display text-2xl font-semibold text-[#1F1F1F]">Ulasan Pembeli</h2>
          {receipt && <p role="status" className="mt-1 text-sm text-[#403F3F]">{receipt}</p>}
        </div>
        {!open && mode !== 'closed' && (
          <button
            ref={writeButton}
            type="button"
            className="inline-flex min-h-11 items-center rounded-full border border-[#1F1F1F] px-5 text-sm font-semibold text-[#1F1F1F] hover:bg-[#F5F5F5] cursor-pointer"
            onClick={() => { setOpen(true); setReceipt(''); setError(''); if (!legacy) void reserve(); }}
          >
            Tulis ulasan
          </button>
        )}
      </div>

      {open && (
        <form className="min-w-0 max-w-3xl space-y-5 rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 sm:p-7" onSubmit={async (event) => {
          event.preventDefault();
          if (busy || (!legacy && !preview)) return;
          setError('');
          if (!rating) {
            setError('Pilih satu nilai bintang.');
            firstRating.current?.focus();
            return;
          }
          if ((legacy || body.trim().length) && body.trim().length < 5) {
            setError(legacy ? 'Tulis minimal 5 karakter.' : 'Tulis minimal 5 karakter atau kosongkan teks ulasan.');
            return;
          }
          setBusy(true);
          try {
            const payload = legacy
              ? { rating, body }
              : { preview: preview?.token, rating, body, photos: await Promise.all(photos.map(readPhoto)) };
            const response = await customerFetch(base, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            const result = await response.json();
            if (!response.ok) {
              setError(result.message || 'Ulasan belum terkirim. Coba lagi.');
              if (result.code === 'REVIEW_PREVIEW_EXPIRED') await reserve();
              return;
            }
            setReceipt(result.photoPending ? 'Ulasan berhasil dikirim. Foto kamu sedang ditinjau.' : 'Ulasan berhasil dikirim.');
            setRating(0); setBody(''); setPhotos([]); setOpen(false);
            onSubmit();
          } catch {
            setError('Ulasan belum terkirim. Periksa koneksi atau ganti foto, lalu coba lagi.');
          } finally {
            setBusy(false);
          }
        }}>
          <h3 className="font-display text-lg font-semibold text-[#1F1F1F]">Tulis ulasan</h3>
          {legacy ? <p className="text-sm">Nama di halaman ulasan disamarkan.</p> : <div>
            <p className="text-sm font-semibold">Nama yang tampil</p>
            <p className="text-sm" aria-live="polite">{preview?.name ?? 'Menunggu pratinjau nama'}</p>
            {!preview && <button className="min-h-11 text-sm underline" type="button" onClick={() => { setError(''); void reserve(); }}>Muat nama yang tampil</button>}
          </div>}
          <fieldset disabled={busy}>
            <legend className="text-sm font-semibold">Bintang</legend>
            <div className="flex flex-wrap">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg focus-within:ring-2 focus-within:ring-[#1F1F1F]">
                  <input ref={value === 1 ? firstRating : undefined} type="radio" name="review-rating"
                    className="sr-only" aria-label={`${value} bintang`} checked={rating === value} onChange={() => setRating(value)} />
                  <Star aria-hidden="true" className={`h-6 w-6 ${value <= rating ? filledStar : 'text-[#707070]'}`} />
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Tulis pengalaman kamu{legacy ? '' : ' (opsional)'}
            <textarea disabled={busy} value={body} onChange={(event) => setBody(event.target.value)}
              rows={4} maxLength={1000} className={`${inputClass} py-2 font-normal`} />
          </label>
          {!legacy && <div>
            <label htmlFor="review-photos" className="block text-sm font-semibold">Tambah foto (opsional)</label>
            <p id="review-photo-limits" className="text-sm text-[#4B4B4B]">Maksimal 3 foto JPEG, PNG, atau WebP. Maksimal 5 MB per foto.</p>
            <input ref={photoInput} disabled={busy} id="review-photos" type="file" multiple
              className="min-h-11 max-w-full py-2 text-sm text-[#4B4B4B] file:mr-3 file:min-h-10 file:rounded-full file:border file:border-[#E1E1E1] file:bg-white file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-[#1F1F1F] hover:file:bg-[#F5F5F5] file:cursor-pointer" aria-describedby="review-photo-limits" accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = '';
                if (!files.length) return;
                if (files.length + photos.length > REVIEW_PHOTO_LIMIT || files.some((file) => file.size > REVIEW_PHOTO_BYTES || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
                  setError('Pilih hingga 3 foto JPEG, PNG, atau WebP dengan ukuran maksimal 5 MB per foto.');
                  return;
                }
                setPhotos([...photos, ...files]); setError('');
              }} />
            {photos.map((photo, index) => (
              <div key={`${photo.name}-${index}`} className="flex flex-wrap items-center gap-x-3 text-sm">
                <span className="break-all">{photo.name}</span>
                <button type="button" disabled={busy} className="min-h-11 underline" aria-label={`Hapus foto ${photo.name}`}
                  onClick={() => { setPhotos(photos.filter((_, position) => position !== index)); setError(''); photoInput.current?.focus(); }}>Hapus</button>
              </div>
            ))}
          </div>}
          <p role="alert" className={error ? 'text-sm font-medium text-[#C62828]' : 'sr-only'}>{error}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" loading={busy} disabled={!legacy && !preview}>Kirim ulasan</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => {
              setOpen(false);
              requestAnimationFrame(() => writeButton.current?.focus({ preventScroll: true }));
            }}>Batal</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ProductReviews({ product }: { product: Product }) {
  const base = `/api/products/${encodeURIComponent(product.id)}/reviews`;
  const { userProfile, refreshBootstrap } = useStore();
  const isDesktop = useIsDesktopReviews();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<ReviewSort>('helpful');
  const [withPhotos, setWithPhotos] = useState(false);
  const [selectedStars, setSelectedStars] = useState<number[]>([]);
  const [topics, setTopics] = useState<ReviewTopic[]>([]);
  const [data, setData] = useState<ReviewPage | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [voting, setVoting] = useState<string[]>([]);
  const [target, setTarget] = useState('');
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryTrigger, setGalleryTrigger] = useState<HTMLElement | null>(null);
  const [mobileFilterTrigger, setMobileFilterTrigger] = useState<HTMLElement | null>(null);
  const queued = useRef(new Set<string>());
  const reload = useCallback(() => setRevision((current) => current + 1), []);

  useEffect(() => {
    if (isDesktop) setMobileFilterTrigger(null);
  }, [isDesktop]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ sort, page: String(page) });
    if (withPhotos) params.set('photos', '1');
    if (selectedStars.length) params.set('stars', selectedStars.join(','));
    if (topics.length) params.set('topics', topics.join(','));
    if (target) params.set('locate', target);
    void customerFetch(`${base}?${params}`, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Review request failed');
      const payload = await response.json() as ReviewPage;
      if (controller.signal.aborted) return;
      setError('');
      setData(payload);
    }).catch(() => { if (!controller.signal.aborted) setError('Ulasan belum bisa dimuat.'); });
    return () => controller.abort();
  }, [base, page, sort, withPhotos, selectedStars, topics, revision, target, userProfile?.id]);

  useEffect(() => {
    if (!target || !data?.reviews.some((review) => review.id === target)) return;
    const review = document.getElementById(`ulasan-${target}`);
    review?.focus({ preventScroll: true });
    review?.scrollIntoView({ block: 'center' });
  }, [data, target]);

  useEffect(() => {
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [reload]);

  const firstPage = () => { setPage(1); setTarget(''); };
  const reset = () => { setWithPhotos(false); setSelectedStars([]); setTopics([]); firstPage(); };
  const activeFilterCount = (withPhotos ? 1 : 0) + selectedStars.length + topics.length;

  const vote = async (review: Review) => {
    if (queued.current.has(review.id)) return;
    queued.current.add(review.id);
    setVoting([...queued.current]);
    try {
      const response = await fetch(`${base}/${encodeURIComponent(review.id)}/helpful`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ selected: !review.helped }),
      });
      if (!response.ok) throw new Error('Vote failed');
      const result = await response.json() as Pick<Review, 'helpful' | 'helped'>;
      setData((current) => current && ({ ...current, reviews: current.reviews.map((entry) => entry.id === review.id ? { ...entry, ...result } : entry) }));
      reload();
    } catch {
      setError('Suara belum tersimpan. Coba lagi.');
    } finally {
      queued.current.delete(review.id);
      setVoting([...queued.current]);
    }
  };
  const summary = data?.summary ?? reviewSummary(product.reviews);
  const gallery = data?.gallery ?? [];

  const renderFilterControls = () => (
    <div className="space-y-5">
      <div className="flex flex-col gap-1.5 text-sm">
        <label htmlFor="review-media-filter" className="font-semibold text-[#1F1F1F]">Media</label>
        <select id="review-media-filter" value={withPhotos ? 'photos' : 'all'} className={inputClass}
          onChange={(event) => { setWithPhotos(event.target.value === 'photos'); firstPage(); }}>
          <option value="all">Semua ulasan</option>
          <option value="photos">Dengan foto</option>
        </select>
      </div>
      <fieldset className="space-y-1">
        <legend className="text-sm font-semibold text-[#1F1F1F]">Filter bintang</legend>
        <div className="flex flex-col">
          {stars.map((star) => (
            <label key={star} className="inline-flex min-h-11 items-center gap-2.5 text-sm text-[#403F3F] cursor-pointer">
              <input type="checkbox" className="size-4 accent-[#1F1F1F] cursor-pointer" checked={selectedStars.includes(star)} onChange={(event) => {
                setSelectedStars(event.target.checked ? [...selectedStars, star] : selectedStars.filter((item) => item !== star)); firstPage();
              }} />
              <span className="inline-flex items-center gap-1 tabular-nums">
                {star} bintang
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-1">
        <legend className="text-sm font-semibold text-[#1F1F1F]">Filter topik</legend>
        <div className="flex flex-col">
          {REVIEW_TOPICS.map((topic) => (
            <label key={topic} className="inline-flex min-h-11 items-center gap-2.5 text-sm text-[#403F3F] cursor-pointer">
              <input type="checkbox" className="size-4 accent-[#1F1F1F] cursor-pointer" checked={topics.includes(topic)} onChange={(event) => {
                setTopics(event.target.checked ? [...topics, topic] : topics.filter((item) => item !== topic)); firstPage();
              }} />
              <span>{topic}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="pt-2 border-t border-[#E1E1E1]">
        <button type="button" className="min-h-11 text-sm font-semibold text-[#1F1F1F] underline underline-offset-4 cursor-pointer" onClick={reset}>
          Reset filter
        </button>
      </div>
    </div>
  );

  return (
    <section id="ulasan" aria-labelledby="heading-ulasan" className="mt-16 space-y-8 border-t border-[#EEEEEE] pt-12 scroll-mt-28">
      <ReviewForm base={base} mode={data?.writeMode ?? 'closed'} onSubmit={() => { reload(); void refreshBootstrap(); }} />

      {/* Ringkasan di atas (Tokopedia-style placement dengan estetika monokrom FAZCH) */}
      {summary.count > 0 ? (
        <div className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
            <div className="min-w-0 space-y-2 md:col-span-5">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-4xl font-semibold text-[#1F1F1F] tabular-nums">
                  {summary.avg.toFixed(1).replace('.', ',')}
                </span>
                <span className="text-sm text-[#707070] tabular-nums">/ 5</span>
                <ReviewStars rating={summary.avg} size="h-4 w-4" />
              </div>
              <p className="text-xs text-[#4B4B4B] tabular-nums">
                {summary.avg.toFixed(1).replace('.', ',')} dari 5 · {summary.count} ulasan
              </p>
              <div className="space-y-0.5 pt-1 text-sm text-[#4B4B4B]">
                <p>Persentase ulasan berbintang 4–5: <strong className="text-[#1F1F1F]">{summary.percentage}%</strong></p>
                <p>Kategori kepuasan: <strong className="text-[#1F1F1F]">{summary.category}</strong></p>
              </div>
            </div>

            <ul className="space-y-2 md:col-span-7" aria-label="Distribusi bintang">
              {stars.map((rating) => {
                const count = summary.distribution[rating];
                const percentage = Math.round(count * 100 / summary.count);
                return (
                  <li key={rating} className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="flex w-8 items-center gap-1 font-medium text-[#1F1F1F]">
                      {rating}<Star className={`size-3 ${filledStar}`} aria-hidden="true" />
                      <span className="sr-only">bintang · {count} ulasan</span>
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEEEEE]" aria-hidden="true">
                      <span className="block h-full rounded-full bg-[var(--rating-star)]" style={{ width: `${percentage}%` }} />
                    </span>
                    <span className="w-9 text-right font-medium text-[#4B4B4B]">{percentage}%</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#707070]">Belum ada ulasan</p>
      )}

      {/* Desktop: Area filter kiri terpisah dari daftar kanan; Mobile: satu pemicu Filter agar lega */}
      {summary.count > 0 && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          {isDesktop && (
            <aside aria-label="Filter ulasan" className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-5 lg:col-span-4 lg:sticky lg:top-28">
              <div className="mb-4 flex items-center justify-between border-b border-[#E1E1E1] pb-3">
                <h3 className="font-display text-base font-semibold text-[#1F1F1F]">Filter Ulasan</h3>
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-[#1F1F1F] px-2 py-0.5 text-xs font-semibold text-[#FAFAFA] tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </div>
              {renderFilterControls()}
            </aside>
          )}

          <div className="min-w-0 space-y-5 lg:col-span-8">
            {gallery.length > 0 && (
              <section aria-labelledby="buyer-photos" className="space-y-3">
                <h3 id="buyer-photos" className="font-display text-lg font-semibold">Foto pembeli</h3>
                <ul className="flex max-w-full gap-3 overflow-x-auto pb-1">
                  {gallery.map((photo, index) => (
                    <li key={photo.id} className="w-24 shrink-0">
                      <button type="button" className="block h-24 w-24 overflow-hidden rounded-lg border border-[#E1E1E1] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F1F1F] cursor-zoom-in"
                        aria-label={`Buka foto pembeli ${index + 1}`} onClick={(event) => {
                          setGalleryIndex(index); setGalleryTrigger(event.currentTarget);
                        }}>
                        <SafeImage src={photo.url} alt={`Foto ulasan ${photo.authorName}`} className="h-full w-full object-cover" />
                      </button>
                      <a href={`#ulasan-${photo.reviewId}`} className="inline-flex min-h-11 items-center text-xs underline"
                        onClick={(event) => { event.preventDefault(); reset(); setTarget(photo.reviewId); }}>Lihat ulasan</a>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
              <div className="flex flex-wrap items-center gap-2.5">
                {!isDesktop && (
                  <button
                    type="button"
                    onClick={(event) => setMobileFilterTrigger(event.currentTarget)}
                    aria-haspopup="dialog"
                    aria-expanded={Boolean(mobileFilterTrigger)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#E1E1E1] bg-white px-4 text-sm font-semibold text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer"
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                  </button>
                )}
                <p role="status" className="text-sm font-medium text-[#403F3F]">{data ? `${data.total} hasil` : 'Memuat ulasan…'}</p>
                {!isDesktop && activeFilterCount > 0 && data?.total !== 0 && (
                  <button type="button" className="min-h-11 px-2 text-xs font-semibold underline underline-offset-4 cursor-pointer" onClick={reset}>
                    Reset filter
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-sm">
                <label htmlFor="review-sort" className="text-[#4B4B4B]">Urutkan</label>
                <select id="review-sort" value={sort} className={inputClass} onChange={(event) => { setSort(event.target.value as ReviewSort); firstPage(); }}>
                  {Object.entries(REVIEW_SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </div>
            </div>

            {data?.total === 0 && (
              <div className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-6 text-center space-y-3">
                <p className="text-sm text-[#4B4B4B]">Tidak ada ulasan yang cocok.</p>
                {!isDesktop && (
                  <button type="button" className="inline-flex min-h-11 items-center rounded-full border border-[#1F1F1F] px-5 text-xs font-semibold text-[#1F1F1F] hover:bg-white cursor-pointer" onClick={reset}>
                    Reset filter
                  </button>
                )}
              </div>
            )}

            <div className="divide-y divide-[#EEEEEE]">
              {data?.reviews.map((review) => (
                <article key={review.id} id={`ulasan-${review.id}`} tabIndex={-1} className="min-w-0 space-y-2.5 py-5">
                  <div className="flex items-start gap-3">
                    <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#1F1F1F] text-xs font-semibold text-[#FAFAFA]">
                      {(review.authorName || 'Fazch').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-3 gap-y-1">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2">
                          <p className="text-sm font-semibold [overflow-wrap:anywhere]">{review.authorName}</p>
                          {review.verified && <span className="text-xs font-medium text-[#2E7D5B]">Pembelian terverifikasi</span>}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ReviewStars rating={review.rating} size="size-3" />
                          {review.variantLabel && <span className="text-xs text-[#707070] [overflow-wrap:anywhere]">· {review.variantLabel}</span>}
                        </div>
                      </div>
                      <time className="shrink-0 text-xs text-[#707070] tabular-nums" dateTime={review.createdAt}>{formatDateIndo(review.createdAt)}</time>
                    </div>
                  </div>
                  <div className="min-w-0 space-y-2 pl-12">
                    {!!review.topics?.length && <p className="text-xs font-medium text-[#403F3F]">{review.topics.join(' · ')}</p>}
                    {review.body && <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#4B4B4B] [overflow-wrap:anywhere]">{review.body}</p>}
                    {!!review.photos?.length && (
                      <div className="flex flex-wrap gap-2">
                        {review.photos.map((photo, index) => (
                          <button type="button" key={photo.id} className="h-16 w-16 overflow-hidden rounded-lg border border-[#E1E1E1] cursor-zoom-in"
                            aria-label={`Buka foto ${index + 1} dari ulasan ${review.authorName}`} onClick={(event) => {
                              setGalleryIndex(gallery.findIndex((entry) => entry.id === photo.id)); setGalleryTrigger(event.currentTarget);
                            }}>
                            <SafeImage src={photo.url} alt="" className="h-full w-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                    {data?.writeMode === 'local' && <button type="button" aria-pressed={review.helped ?? false} aria-disabled={voting.includes(review.id)}
                      onClick={() => void vote(review)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E1E1] px-3.5 text-xs font-medium text-[#403F3F] hover:border-[#1F1F1F] hover:bg-[#F5F5F5] aria-pressed:border-[#1F1F1F] aria-pressed:bg-[#1F1F1F] aria-pressed:text-[#FAFAFA] transition-colors cursor-pointer">
                      <ThumbsUp className="size-3.5" aria-hidden="true" />Membantu ({review.helpful ?? 0})
                    </button>}
                  </div>
                </article>
              ))}
            </div>

            {data && data.total > 6 && (
              <nav aria-label="Halaman ulasan" className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" disabled={data.page <= 1} onClick={() => { setTarget(''); setPage(data.page - 1); }}>Sebelumnya</Button>
                <span className="text-sm">Halaman {data.page}</span>
                <Button variant="secondary" disabled={data.page * 6 >= data.total} onClick={() => { setTarget(''); setPage(data.page + 1); }}>Berikutnya</Button>
              </nav>
            )}
          </div>
        </div>
      )}

      {error && <div role="alert" className="text-sm text-[#C62828]">{error} <button type="button" className="min-h-11 underline" onClick={reload}>Muat ulang</button></div>}

      {!isDesktop && mobileFilterTrigger && (
        <StoreDialog title="Filter ulasan" mode="sheet" trigger={mobileFilterTrigger} onClose={() => setMobileFilterTrigger(null)}>
          {renderFilterControls()}
          <Button variant="primary" fullWidth onClick={() => setMobileFilterTrigger(null)}>
            Lihat {data ? `${data.total} ulasan` : 'ulasan'}
          </Button>
        </StoreDialog>
      )}

      {galleryTrigger && gallery.length > 0 && (
        <PhotoGallery photos={gallery.map((photo) => ({ ...photo, alt: `Foto ulasan ${photo.authorName}` }))}
          index={Math.min(Math.max(0, galleryIndex), gallery.length - 1)} setIndex={setGalleryIndex}
          trigger={galleryTrigger} onClose={() => setGalleryTrigger(null)} />
      )}
    </section>
  );
}
