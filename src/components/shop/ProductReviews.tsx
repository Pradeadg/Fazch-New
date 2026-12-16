import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product, Review, ReviewPhoto, ReviewTopic } from '../../types/fazch';
import { formatDateIndo } from '../../utils/format';
import { REVIEW_PHOTO_BYTES, REVIEW_PHOTO_LIMIT, REVIEW_SORTS, REVIEW_TOPICS, reviewSummary, type ReviewSort } from '../../utils/reviews';
import { Button, SafeImage } from '../ui/Primitives';
import { PhotoGallery } from './PhotoGallery';

interface ReviewPage {
  reviews: Review[];
  summary: ReturnType<typeof reviewSummary>;
  gallery: Array<ReviewPhoto & { reviewId: string; authorName?: string }>;
  total: number;
  page: number;
}

const inputClass = 'min-h-11 rounded-lg border border-[#858585] px-3';
const stars = [5, 4, 3, 2, 1];

async function readPhoto(file: File): Promise<{ data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve({ data: String(reader.result).split(',')[1] });
    reader.readAsDataURL(file);
  });
}

function ReviewForm({ base, onSubmit }: { base: string; onSubmit: () => void }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ name: string; token: string } | null>(null);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [topics, setTopics] = useState<ReviewTopic[]>([]);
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
    <div className="space-y-3">
      {!open && <button ref={writeButton} type="button" className={`${inputClass} text-sm font-semibold`} onClick={() => { setOpen(true); setReceipt(''); setError(''); void reserve(); }}>Tulis ulasan</button>}
      <p role="status" className="text-sm">{receipt}</p>
      {open && (
        <form className="space-y-4 rounded-2xl border border-[#E1E1E1] p-4 sm:p-6" onSubmit={async (event) => {
          event.preventDefault();
          if (busy || !preview) return;
          setError('');
          if (!rating) {
            setError('Pilih satu nilai bintang.');
            firstRating.current?.focus();
            return;
          }
          if (body.trim().length && body.trim().length < 5) {
            setError('Tulis minimal 5 karakter atau kosongkan teks ulasan.');
            return;
          }
          setBusy(true);
          try {
            const response = await fetch(base, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ preview: preview.token, rating, body, topics, photos: await Promise.all(photos.map(readPhoto)) }),
            });
            const result = await response.json();
            if (!response.ok) {
              setError(result.message || 'Ulasan belum terkirim. Coba lagi.');
              if (result.code === 'REVIEW_PREVIEW_EXPIRED') await reserve();
              return;
            }
            setReceipt(result.photoPending ? 'Ulasan berhasil dikirim. Foto kamu sedang ditinjau.' : 'Ulasan berhasil dikirim.');
            setRating(0); setBody(''); setTopics([]); setPhotos([]); setOpen(false);
            onSubmit();
          } catch {
            setError('Ulasan belum terkirim. Periksa koneksi atau ganti foto, lalu coba lagi.');
          } finally {
            setBusy(false);
          }
        }}>
          <div>
            <p className="text-sm font-semibold">Nama yang tampil</p>
            <p className="text-sm" aria-live="polite">{preview?.name ?? 'Menunggu pratinjau nama'}</p>
            {!preview && <button className="min-h-11 text-sm underline" type="button" onClick={() => { setError(''); void reserve(); }}>Muat nama yang tampil</button>}
          </div>
          <fieldset disabled={busy}>
            <legend className="text-sm font-semibold">Bintang</legend>
            <div className="flex flex-wrap">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded focus-within:outline">
                  <input ref={value === 1 ? firstRating : undefined} type="radio" name="review-rating"
                    className="sr-only" aria-label={`${value} bintang`} checked={rating === value} onChange={() => setRating(value)} />
                  <Star aria-hidden="true" className={`h-6 w-6 ${value <= rating ? 'fill-[#9A6900] text-[#9A6900]' : 'text-[#707070]'}`} />
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={busy}>
            <legend className="text-sm font-semibold">Topik (opsional)</legend>
            <div className="flex flex-wrap gap-x-4">
              {REVIEW_TOPICS.map((topic) => (
                <label key={topic} className="inline-flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" checked={topics.includes(topic)} onChange={(event) => {
                    setTopics(event.target.checked ? [...topics, topic] : topics.filter((item) => item !== topic));
                  }} />{topic}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Tulis pengalaman kamu (opsional)
            <textarea disabled={busy} value={body} onChange={(event) => setBody(event.target.value)}
              rows={4} maxLength={1000} className={`${inputClass} py-2 font-normal`} />
          </label>
          <div>
            <label htmlFor="review-photos" className="block text-sm font-semibold">Tambah foto (opsional)</label>
            <p id="review-photo-limits" className="text-sm text-[#4B4B4B]">Maksimal 3 foto JPEG, PNG, atau WebP. Maksimal 5 MB per foto.</p>
            <input ref={photoInput} disabled={busy} id="review-photos" type="file" multiple
              className="min-h-11 max-w-full py-2 text-sm" aria-describedby="review-photo-limits" accept="image/jpeg,image/png,image/webp"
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
          </div>
          <p role="alert" className="text-sm text-[#C62828]">{error}</p>
          <Button type="submit" loading={busy} disabled={!preview}>Kirim ulasan</Button>
        </form>
      )}
    </div>
  );
}

export function ProductReviews({ product }: { product: Product }) {
  const base = `/api/products/${encodeURIComponent(product.id)}/reviews`;
  const { userProfile, refreshBootstrap } = useStore();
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
  const queued = useRef(new Set<string>());
  const reload = useCallback(() => setRevision((current) => current + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ sort, page: String(page) });
    if (withPhotos) params.set('photos', '1');
    if (selectedStars.length) params.set('stars', selectedStars.join(','));
    if (topics.length) params.set('topics', topics.join(','));
    if (target) params.set('locate', target);
    void fetch(`${base}?${params}`, { signal: controller.signal }).then(async (response) => {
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

  return (
    <section id="ulasan" aria-labelledby="heading-ulasan" className="mt-16 space-y-5 border-t border-[#EEE] pt-10 scroll-mt-28">
      <h2 id="heading-ulasan" className="font-display text-2xl font-semibold">Ulasan Pembeli</h2>
      {summary.count > 0 ? (
        <div className="space-y-1 text-sm">
          <p className="flex items-center gap-2 font-semibold"><Star className="h-4 w-4 fill-[#9A6900] text-[#9A6900]" aria-hidden="true" />
            {summary.avg.toFixed(1).replace('.', ',')} dari 5 · {summary.count} ulasan</p>
          <p>Persentase ulasan berbintang 4–5: <strong>{summary.percentage}%</strong></p>
          <p>Kategori kepuasan: <strong>{summary.category}</strong></p>
          <ul className="flex flex-wrap gap-x-4 text-[#4B4B4B]" aria-label="Distribusi bintang">
            {stars.map((rating) => (
              <li key={rating}>{rating} bintang · {data?.summary.distribution[rating] ?? product.reviews.filter((review) => review.rating === rating).length}</li>
            ))}
          </ul>
        </div>
      ) : <p>Belum ada ulasan</p>}
      <ReviewForm base={base} onSubmit={() => { reload(); void refreshBootstrap(); }} />
      {gallery.length > 0 && (
        <section aria-labelledby="buyer-photos" className="space-y-3">
          <h3 id="buyer-photos" className="font-display text-xl font-semibold">Foto pembeli</h3>
          <ul className="flex max-w-full gap-3 overflow-x-auto pb-1">
            {gallery.map((photo, index) => (
              <li key={photo.id} className="w-24 shrink-0">
                <button type="button" className="block h-24 w-24 overflow-hidden rounded-lg"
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
      {summary.count > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1 text-sm">
              <label htmlFor="review-media-filter">Media</label>
              <select id="review-media-filter" value={withPhotos ? 'photos' : 'all'} className={inputClass}
                onChange={(event) => { setWithPhotos(event.target.value === 'photos'); firstPage(); }}>
                <option value="all">Semua ulasan</option><option value="photos">Dengan foto</option>
              </select>
            </div>
            <div className="flex flex-col gap-1 text-sm">
              <label htmlFor="review-sort">Urutkan</label>
              <select id="review-sort" value={sort} className={inputClass} onChange={(event) => { setSort(event.target.value as ReviewSort); firstPage(); }}>
                {Object.entries(REVIEW_SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <button type="button" className={`${inputClass} text-sm underline`} onClick={reset}>Reset filter</button>
          </div>
          <fieldset>
            <legend className="text-sm font-semibold">Filter bintang</legend>
            <div className="flex flex-wrap gap-x-4">
              {stars.map((star) => (
                <label key={star} className="inline-flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" checked={selectedStars.includes(star)} onChange={(event) => {
                    setSelectedStars(event.target.checked ? [...selectedStars, star] : selectedStars.filter((item) => item !== star)); firstPage();
                  }} />{star} bintang
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold">Filter topik</legend>
            <div className="flex flex-wrap gap-x-4">
              {REVIEW_TOPICS.map((topic) => (
                <label key={topic} className="inline-flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" checked={topics.includes(topic)} onChange={(event) => {
                    setTopics(event.target.checked ? [...topics, topic] : topics.filter((item) => item !== topic)); firstPage();
                  }} />{topic}
                </label>
              ))}
            </div>
          </fieldset>
          <p role="status" className="text-sm font-medium">{data ? `${data.total} hasil` : 'Memuat ulasan…'}</p>
          {data?.total === 0 && <p>Tidak ada ulasan yang cocok.</p>}
          <div className="space-y-3">
            {data?.reviews.map((review) => (
              <article key={review.id} id={`ulasan-${review.id}`} tabIndex={-1} className="space-y-2 rounded-2xl border border-[#E1E1E1] p-4">
                <div className="flex flex-wrap items-center gap-x-2">
                  <strong>{review.authorName}</strong>
                  {review.verified && <span className="rounded-full bg-[#EDF4EC] px-2 py-1 text-xs font-medium text-[#284C2E]">Pembelian terverifikasi</span>}
                </div>
                <p className="text-sm text-[#4B4B4B]">{review.rating} dari 5 bintang · {formatDateIndo(review.createdAt)}{review.variantLabel && ` · ${review.variantLabel}`}</p>
                {!!review.topics?.length && <p className="text-sm font-medium">{review.topics.join(' · ')}</p>}
                {review.body && <p className="whitespace-pre-wrap break-words text-sm">{review.body}</p>}
                {!!review.photos?.length && (
                  <div className="flex flex-wrap gap-2">
                    {review.photos.map((photo, index) => (
                      <button type="button" key={photo.id} className="h-16 w-16 overflow-hidden rounded"
                        aria-label={`Buka foto ${index + 1} dari ulasan ${review.authorName}`} onClick={(event) => {
                          setGalleryIndex(gallery.findIndex((entry) => entry.id === photo.id)); setGalleryTrigger(event.currentTarget);
                        }}>
                        <SafeImage src={photo.url} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" aria-pressed={review.helped ?? false} aria-disabled={voting.includes(review.id)}
                  onClick={() => void vote(review)} className={`${inputClass} text-sm`}>Membantu ({review.helpful ?? 0})</button>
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
      )}
      {error && <div role="alert" className="text-sm text-[#C62828]">{error} <button type="button" className="min-h-11 underline" onClick={reload}>Muat ulang</button></div>}
      {galleryTrigger && gallery.length > 0 && (
        <PhotoGallery photos={gallery.map((photo) => ({ ...photo, alt: `Foto ulasan ${photo.authorName}` }))}
          index={Math.min(Math.max(0, galleryIndex), gallery.length - 1)} setIndex={setGalleryIndex}
          trigger={galleryTrigger} onClose={() => setGalleryTrigger(null)} />
      )}
    </section>
  );
}
