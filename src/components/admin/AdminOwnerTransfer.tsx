import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button, ConfirmDialog } from '../ui/Primitives';

type PendingTransfer = { email: string; ready: boolean; expiresAt: number };
const ENDPOINT = '/api/admin/owner-transfer';

export function AdminOwnerTransfer() {
  const [pending, setPending] = useState<PendingTransfer | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [reauth, setReauth] = useState(false);
  const [message, setMessage] = useState('');

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(ENDPOINT, { signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      if (!signal?.aborted) {
        setPending(data.pending);
        setLoaded(true);
      }
    } catch {
      if (!signal?.aborted) setError('Status serah terima belum dapat dimuat. Coba muat ulang halaman.');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  async function submit(action: '' | '/cancel' | '/complete') {
    setBusy(true);
    setError('');
    setReauth(false);
    setMessage('');
    try {
      const response = await fetch(ENDPOINT + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: action ? pending?.email : email }),
      });
      const data = await response.json();
      if (!response.ok) {
        setReauth(data.code === 'REAUTH_REQUIRED');
        throw new Error(data.message);
      }
      if (data.destination) {
        window.location.replace(data.destination);
        return;
      }
      setEmail('');
      setMessage(action ? 'Undangan dibatalkan.' : 'Undangan dikirim ke email calon pemilik.');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Serah terima belum dapat diproses. Coba lagi.');
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit('');
  }

  return (
    <section className="space-y-3 border-b border-[#E1E1E1] p-5" aria-labelledby="owner-transfer-title">
      <h3 id="owner-transfer-title" className="font-semibold">Serah terima kepemilikan</h3>
      <p className="text-sm">Calon pemilik memverifikasi email dan mendaftarkan faktor sebelum kamu mengalihkan akses.</p>
      {!loaded ? <p role="status">{error ? 'Status belum tersedia.' : 'Memuat status…'}</p> : pending ? (
        <div className="space-y-3">
          <p className="break-words text-sm"><strong>{pending.email}</strong> · {pending.ready ? 'Siap dikonfirmasi' : 'Menunggu calon pemilik'}</p>
          <div className="flex flex-wrap gap-2">
            {pending.ready
              ? <Button disabled={busy} onClick={() => setConfirm(true)}>Konfirmasi serah terima</Button>
              : <Button variant="secondary" disabled={busy} onClick={() => void refresh()}>Perbarui status</Button>}
            <Button variant="secondary" disabled={busy} onClick={() => void submit('/cancel')}>Batalkan undangan</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={send} className="space-y-3">
          <label className="block text-sm font-medium">Email calon pemilik
            <input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)}
              className="mt-1 block min-h-11 w-full max-w-md rounded-xl border border-[#D9D9D9] px-3" />
          </label>
          <Button type="submit" disabled={busy}>Kirim undangan</Button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-[#A42626]">{error}</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
      {reauth && <a className="inline-flex min-h-11 items-center font-semibold underline" href="/masuk?mode=reauth&lanjut=serah-terima">Verifikasi ulang</a>}
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Alihkan kepemilikan?"
        description={`Dashboard akan menjadi milik ${pending?.email}. Semua sesi Dashboard kamu akan berakhir.`}
        confirmLabel="Alihkan kepemilikan" loading={busy} onConfirm={() => submit('/complete')} />
    </section>
  );
}
