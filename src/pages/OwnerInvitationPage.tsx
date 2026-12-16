import { useEffect, useState, type FormEvent } from 'react';
import { Button, PasswordInput } from '../components/ui/Primitives';
import { Link } from '../context/RouterContext';
import { AuthCard, authPost } from './SignInPage';

type Purpose = 'setup' | 'transfer' | 'recovery';
const TITLES = { setup: 'Aktivasi Pemilik Toko', transfer: 'Persiapan serah terima', recovery: 'Pemulihan faktor Pemilik Toko' };
const COMPLETE = {
  setup: 'Akun Pemilik Toko aktif. Masuk dengan kata sandi dan faktor yang baru didaftarkan.',
  transfer: 'Faktor sudah terdaftar. Pemilik saat ini perlu mengonfirmasi serah terima. Setelah dikonfirmasi, masuk seperti biasa.',
  recovery: 'Faktor pengganti sudah terdaftar. Masuk kembali untuk membuka Dashboard.',
};
const INPUT = 'mt-1 block min-h-11 w-full rounded-xl border border-[#D9D9D9] px-3';

export function OwnerInvitationPage({ purpose }: { purpose: Purpose }) {
  const [invitation, setInvitation] = useState(() => window.location.hash.slice(1));
  const [info, setInfo] = useState<{ store: string; email: string; existing: boolean }>();
  const [preparation, setPreparation] = useState('');
  const [secret, setSecret] = useState('');
  const [complete, setComplete] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endpoint = 'owner/' + purpose;

  useEffect(() => {
    const update = () => {
      const token = window.location.hash.slice(1);
      if (token) setInvitation(token);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname);
    setChecking(true);
    setInfo(undefined);
    setPreparation('');
    setSecret('');
    setComplete(false);
    setError('');
    let cancelled = false;
    authPost(endpoint + '/inspect', { token: invitation })
      .then(({ store, email, existing }) => { if (!cancelled) setInfo({ store, email, existing }); })
      .catch((err: Error) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [endpoint, invitation]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await action(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Permintaan belum berhasil. Coba lagi.'); }
    finally { setBusy(false); }
  }

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!info) return;
    const password = String(new FormData(event.currentTarget).get('password'));
    void run(async () => {
      const data = await authPost(endpoint + '/prepare', { token: invitation, email: info.email, password });
      setPreparation(data.preparation);
    });
  }

  function finish() {
    setSecret('');
    setPreparation('');
    setComplete(true);
  }

  return (
    <AuthCard title={TITLES[purpose]}>
      {checking && <p role="status">Memeriksa undangan…</p>}
      {complete ? (
        <>
          <p role="status">{COMPLETE[purpose]}</p>
          {purpose !== 'transfer' && <p className="text-sm">Jika memakai aplikasi autentikator, tunggu kode berikutnya sebelum masuk.</p>}
          <Link className="inline-flex min-h-11 items-center font-semibold underline" to="/masuk">Kembali ke Masuk</Link>
        </>
      ) : info && (
        <>
          <p className="break-words"><strong>{info.store}</strong><br />{info.email}</p>
          {!preparation ? (
            <form className="space-y-4" onSubmit={prepare}>
              <label htmlFor="owner-password" className="block text-sm font-medium">
                {info.existing ? 'Kata sandi akun yang sudah terdaftar' : 'Buat kata sandi'}
              </label>
              <PasswordInput id="owner-password" name="password" required maxLength={72} minLength={info.existing ? 1 : 8}
                autoComplete={info.existing ? 'current-password' : 'new-password'} inputClassName={INPUT + ' pr-12'} />
              <Button type="submit" fullWidth disabled={busy}>Lanjutkan ke faktor</Button>
              {info.existing && <p className="text-sm"><Link className="font-semibold underline" to="/masuk?mode=reset">Atur ulang kata sandi</Link>, lalu buka kembali tautan undangan ini.</p>}
            </form>
          ) : (
            <div className="space-y-3">
              <h2 className="font-semibold">Daftarkan faktor keamanan</h2>
              <p className="text-sm">Gunakan passkey pada perangkat atau kode dari aplikasi autentikator.</p>
              <Button fullWidth disabled={busy} onClick={() => void run(async () => {
                const { startRegistration } = await import('@simplewebauthn/browser');
                const optionsJSON = await authPost(endpoint + '/passkey/options', { token: preparation });
                const credential = await startRegistration({ optionsJSON: optionsJSON as Parameters<typeof startRegistration>[0]['optionsJSON'] });
                await authPost(endpoint + '/passkey/verify', { token: preparation, credential });
                finish();
              })}>Daftarkan passkey</Button>
              {!secret ? (
                <Button fullWidth variant="secondary" disabled={busy} onClick={() => void run(async () => {
                  const data = await authPost(endpoint + '/totp/options', { token: preparation });
                  setSecret(data.secret);
                })}>Daftarkan aplikasi autentikator</Button>
              ) : (
                <form className="space-y-3" onSubmit={(event) => {
                  event.preventDefault();
                  const code = String(new FormData(event.currentTarget).get('code'));
                  void run(async () => {
                    await authPost(endpoint + '/totp/verify', { token: preparation, code });
                    finish();
                  });
                }}>
                  <p className="break-all text-sm">Tambahkan akun dengan kunci ini di aplikasi autentikator. Simpan kunci secara pribadi. <strong>{secret}</strong></p>
                  <label className="block text-sm font-medium">Kode autentikator
                    <input name="code" required pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" className={INPUT} />
                  </label>
                  <Button type="submit" fullWidth disabled={busy}>Verifikasi kode</Button>
                </form>
              )}
            </div>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-[#A42626]">{error}</p>}
      {!checking && !info && <Link className="inline-flex min-h-11 items-center font-semibold underline" to="/masuk">Kembali ke Masuk</Link>}
    </AuthCard>
  );
}
