import React, { useCallback, useEffect, useState } from 'react';
import { Button, SafeImage } from '../ui/Primitives';

type ModerationPhoto = {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  productName: string;
  authorName: string;
  url?: string;
};
const labels = { pending: 'Menunggu tinjauan', approved: 'Disetujui', rejected: 'Ditolak atau ditarik' };

export function AdminReviewPhotos() {
  const [photos, setPhotos] = useState<ModerationPhoto[] | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const check = (response: Response) => {
    if (response.status === 403) window.location.reload();
    if (!response.ok) throw new Error('Moderation request failed');
  };

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/review-photos');
      check(response);
      setPhotos((await response.json()).photos);
      setError('');
    } catch {
      setError('Antrean foto belum dapat dimuat.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const moderate = async (photo: ModerationPhoto, decision: 'approved' | 'rejected') => {
    if (busy) return;
    setBusy(photo.id); setStatus(''); setError('');
    try {
      const response = await fetch(`/api/admin/review-photos/${photo.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: decision }),
      });
      check(response);
      setStatus(decision === 'approved' ? 'Foto disetujui.' : 'Publikasi foto dihentikan.');
      await load();
      document.getElementById(`moderasi-${photo.id}`)?.focus({ preventScroll: true });
    } catch {
      setError('Keputusan belum tersimpan. Coba lagi.');
    } finally {
      setBusy('');
    }
  };

  return (
    <section aria-labelledby="review-moderation" className="space-y-4">
      <h1 id="review-moderation" className="font-display text-2xl font-semibold">Moderasi foto ulasan</h1>
      <p role="status" className="text-sm">{status || (photos ? `${photos.filter((photo) => photo.status === 'pending').length} foto menunggu tinjauan` : 'Memuat antrean…')}</p>
      <Button variant="secondary" onClick={() => void load()}>Perbarui antrean</Button>
      {error && <p role="alert" className="text-sm text-[#C62828]">{error}</p>}
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {photos?.map((photo) => (
          <li key={photo.id} id={`moderasi-${photo.id}`} tabIndex={-1} className="space-y-3 rounded-xl border bg-white p-4">
            {photo.url && <SafeImage src={photo.url} alt={`Foto ulasan ${photo.productName}`} className="h-48 w-full rounded-lg bg-[#F5F5F5] object-contain" />}
            <h2 className="font-semibold">{photo.productName}</h2>
            <p className="text-sm">{photo.authorName} · {labels[photo.status]}</p>
            {photo.status !== 'rejected' && (
              <div className="flex flex-wrap gap-2">
                {photo.status === 'pending' && <Button disabled={Boolean(busy)} onClick={() => void moderate(photo, 'approved')}>Setujui foto</Button>}
                <Button variant="secondary" disabled={Boolean(busy)} onClick={() => void moderate(photo, 'rejected')}>
                  {photo.status === 'pending' ? 'Tolak foto' : 'Tarik foto'}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
