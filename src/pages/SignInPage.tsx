import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { Button, PasswordInput } from '../components/ui/Primitives';
import { storefrontDestination } from '../utils/authNavigation';

const RETURN_KEY = 'fazch:sign-in-return';
const INPUT = 'mt-1 block min-h-11 w-full rounded-xl border border-[#D9D9D9] px-3 text-sm focus-visible:ring-2 focus-visible:ring-[#1F1F1F]';
const PASSWORD_INPUT = INPUT + ' pr-12';
const ACTION = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-4';

function returnDestination(next: string | null): string {
  try {
    if (next !== null) {
      const path = storefrontDestination(next);
      localStorage.setItem(RETURN_KEY, JSON.stringify({ path, expiresAt: Date.now() + 30 * 60_000 }));
      return path;
    }
    const stored = JSON.parse(localStorage.getItem(RETURN_KEY) || 'null');
    return stored?.expiresAt > Date.now() ? storefrontDestination(stored.path) : '/akun';
  } catch {
    return storefrontDestination(next);
  }
}

export async function authPost(endpoint: string, body: object = {}): Promise<Record<string, any>> {
  const response = await fetch(`/api/auth/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Permintaan belum berhasil. Coba lagi.');
  return data;
}

function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
      <h1 className="mb-6 font-display text-3xl font-semibold">{title}</h1>
      <div className="space-y-4 rounded-2xl border border-[#E1E1E1] bg-white p-5 sm:p-7">{children}</div>
    </section>
  );
}

type FactorStatus = { pending: boolean; passkey: boolean; totp: boolean; enrollment: boolean };
const NO_FACTORS: FactorStatus = { pending: false, passkey: false, totp: false, enrollment: false };

function AdminFactor({ status, reauth, enrollment, onRestart }: {
  status: FactorStatus;
  reauth: boolean;
  enrollment: boolean;
  onRestart: () => void;
}) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [enrolled, setEnrolled] = useState(false);
  const [showTotp, setShowTotp] = useState(false);
  const { navigate } = useRouter();
  const canEnroll = enrollment && status.enrollment;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verifikasi belum berhasil. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  function finish(data: Record<string, any>) {
    if (data.enrolled) {
      setEnrolled(true);
      setSetup(null);
      window.history.replaceState(null, '', '/masuk');
      return;
    }
    window.location.assign(data.destination || '/admin?tab=overview');
  }

  return (
    <AuthCard title={enrolled ? 'Faktor berhasil didaftarkan' : 'Verifikasi akses admin'}>
      {enrolled ? (
        <>
          <p>Masuk kembali dan gunakan faktor yang sudah didaftarkan. Jika memakai aplikasi autentikator, tunggu kode berikutnya.</p>
          <button className={ACTION} type="button" onClick={onRestart}>Kembali ke Masuk</button>
        </>
      ) : (
        <>
          {reauth && <label className="block text-sm font-medium">Kata sandi
            <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} inputClassName={PASSWORD_INPUT} />
          </label>}
          {((status.passkey && !enrollment) || canEnroll) && (
            <Button fullWidth disabled={busy || (reauth && !password)} onClick={() => void run(async () => {
              const library = await import('@simplewebauthn/browser');
              let credential: Awaited<ReturnType<typeof library.startRegistration>> | Awaited<ReturnType<typeof library.startAuthentication>>;
              if (canEnroll) {
                const optionsJSON = await authPost('factor/passkey/options', { enroll: true });
                credential = await library.startRegistration({ optionsJSON: optionsJSON as Parameters<typeof library.startRegistration>[0]['optionsJSON'] });
              } else {
                const optionsJSON = await authPost('factor/passkey/options', { password });
                credential = await library.startAuthentication({ optionsJSON: optionsJSON as Parameters<typeof library.startAuthentication>[0]['optionsJSON'] });
              }
              finish(await authPost('factor/passkey/verify', { credential }));
            })}>{canEnroll ? 'Daftarkan passkey' : 'Gunakan passkey'}</Button>
          )}
          {canEnroll && !setup && (
            <Button fullWidth variant="secondary" disabled={busy} onClick={() => void run(async () => {
              const data = await authPost('factor/totp/options');
              setSetup({ secret: data.secret, uri: data.uri });
            })}>Daftarkan aplikasi autentikator</Button>
          )}
          {!enrollment && status.totp && !showTotp && (
            <Button fullWidth variant="secondary" disabled={busy} onClick={() => setShowTotp(true)}>Gunakan aplikasi autentikator</Button>
          )}
          {enrollment && !canEnroll && <p>Verifikasi ulang akses admin sebelum menambah faktor.</p>}
          {enrollment && !canEnroll && <button type="button" className={ACTION} onClick={() => navigate('/masuk?mode=reauth')}>Verifikasi ulang</button>}
          {setup && <p className="break-all text-sm">Tambahkan akun FAZCH di aplikasi autentikator dengan kunci <strong>{setup.secret}</strong>.</p>}
          {(showTotp || setup) && (
            <form className="space-y-3" onSubmit={(event) => {
              event.preventDefault();
              void run(async () => finish(await authPost('factor/totp/verify', { code, enroll: Boolean(setup), password })));
            }}>
              <label className="block text-sm font-medium">Kode autentikator
                <input className={INPUT} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={code} onChange={(event) => setCode(event.target.value)} required />
              </label>
              <Button type="submit" fullWidth disabled={busy || (reauth && !password)}>Verifikasi kode</Button>
            </form>
          )}
          <details className="text-sm">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold underline">Butuh bantuan akses?</summary>
            <p>Hubungi pemilik toko untuk pemeriksaan identitas dan persetujuan pemulihan akses.</p>
          </details>
          <button className={ACTION} type="button" onClick={onRestart}>Kembali ke Masuk</button>
        </>
      )}
      {error && <p role="alert" className="text-sm text-[#A42626]">{error}</p>}
    </AuthCard>
  );
}

export function SignInPage() {
  const { searchParams, navigate } = useRouter();
  const { loginUser, registerUser } = useStore();
  const next = searchParams.get('next');
  const [destination, setDestination] = useState(() => returnDestination(next));
  const [mode, setMode] = useState(searchParams.get('mode') || 'login');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [factor, setFactor] = useState(NO_FACTORS);
  const [enrollmentToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('daftar') || undefined);
  const expired = searchParams.get('admin') === 'expired';
  const queryMode = searchParams.get('mode');

  useEffect(() => { setDestination(returnDestination(next)); }, [next]);
  useEffect(() => { if (queryMode) setMode(queryMode); }, [queryMode]);
  useEffect(() => {
    if (enrollmentToken) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    const controller = new AbortController();
    fetch('/api/auth/factor', { signal: controller.signal }).then((response) => response.json()).then((data) => {
      setFactor(data);
      if (data.pending) setMode('factor');
    }).catch(() => {});
    return () => controller.abort();
  }, [enrollmentToken]);

  function changeMode(value: string) {
    setError('');
    setMessage('');
    setMode(value);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      if (mode === 'reset' || mode === 'resend' || mode === 'verify') {
        const result = await authPost(`${mode === 'reset' ? 'reset' : 'verify'}/request`, { email });
        setMessage(result.message);
      } else if (mode === 'register') {
        const result = await registerUser({ email, password: String(form.get('password')), fullName: String(form.get('name')), phone: String(form.get('phone')) });
        if (!result.ok) throw new Error(result.error);
        changeMode('verify');
      } else {
        const result = await loginUser({ email, password: String(form.get('password')), remember: form.has('remember'), destination, enrollment: enrollmentToken });
        if (!result.ok) throw new Error(result.error);
        if (result.status === 'customer') {
          try { localStorage.removeItem(RETURN_KEY); } catch { /* Browser storage may be disabled. */ }
          navigate(result.destination || '/akun', { replace: true });
        } else if (result.status === 'factor') {
          const response = await fetch('/api/auth/factor');
          setFactor(await response.json());
          changeMode('factor');
        } else changeMode('verify');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Koneksi bermasalah. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'factor' || mode === 'reauth' || mode === 'faktor') return (
    <AdminFactor key={mode} status={factor} reauth={mode === 'reauth'} enrollment={mode === 'faktor' || (factor.pending && factor.enrollment)} onRestart={() => {
      setFactor(NO_FACTORS);
      changeMode('login');
      navigate('/masuk', { replace: true });
    }} />
  );

  const showPassword = mode === 'login' || mode === 'register';
  const titles: Record<string, string> = { login: 'Masuk', register: 'Buat akun', reset: 'Atur ulang kata sandi', verify: 'Verifikasi email kamu', resend: 'Kirim ulang verifikasi email' };
  const actions: Record<string, string> = { login: 'Masuk', register: 'Buat akun', reset: 'Kirim tautan reset', verify: 'Kirim ulang tautan', resend: 'Kirim ulang tautan' };
  return (
    <AuthCard title={titles[mode] || titles.login}>
      {mode === 'login' && expired && <p role="status">Sesi admin berakhir. Masuk lagi untuk melanjutkan.</p>}
      {mode === 'reset' && <p>Masukkan email yang kamu gunakan untuk akun FAZCH.</p>}
      {mode === 'verify' && <p>Buka tautan di email untuk mengaktifkan akun. Tautan berlaku 24 jam.</p>}
      <form className="space-y-4" onSubmit={submit} key={mode}>
        {mode === 'register' && <label className="block text-sm font-medium">Nama lengkap<input className={INPUT} name="name" autoComplete="name" required /></label>}
        <label className="block text-sm font-medium">Email<input className={INPUT} name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        {mode === 'register' && <label className="block text-sm font-medium">Nomor WhatsApp<input className={INPUT} name="phone" type="tel" autoComplete="tel" required /></label>}
        {showPassword && <label className="block text-sm font-medium">Kata sandi
          <PasswordInput name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'register' ? 8 : 1} maxLength={72} required inputClassName={PASSWORD_INPUT} />
        </label>}
        {mode === 'login' && <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="remember" className="size-4 accent-[#1F1F1F]" />Tetap masuk di perangkat ini</label>}
        {error && <p role="alert" className="text-sm text-[#A42626]">{error}</p>}
        {message && <p role="status" className="text-sm">{message}</p>}
        <Button type="submit" fullWidth loading={busy}>{actions[mode] || actions.login}</Button>
      </form>
      <div className="flex flex-wrap gap-x-5 text-sm">
        {mode === 'login' ? <>
          <button type="button" className={ACTION} onClick={() => changeMode('reset')}>Lupa kata sandi?</button>
          <button type="button" className={ACTION} onClick={() => changeMode('register')}>Buat akun</button>
        </> : <button type="button" className={ACTION} onClick={() => changeMode('login')}>Kembali ke Masuk</button>}
        {destination === '/checkout' && <Link to="/checkout" className={ACTION}>Lanjut sebagai tamu</Link>}
      </div>
    </AuthCard>
  );
}

export function EmailLinkPage({ purpose }: { purpose: 'reset' | 'verify' }) {
  const [link, setLink] = useState(() => ({ token: window.location.hash.slice(1) }));
  const { token } = link;
  const [status, setStatus] = useState<'loading' | 'invalid' | 'ready' | 'done'>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const reopen = () => {
      const token = window.location.hash.slice(1);
      if (token) {
        setStatus('loading');
        setError('');
        setLink({ token });
      }
    };
    window.addEventListener('hashchange', reopen);
    return () => window.removeEventListener('hashchange', reopen);
  }, []);

  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname);
    let relevant = true;
    authPost(`${purpose}/inspect`, link).then(() => { if (relevant) setStatus('ready'); })
      .catch(() => { if (relevant) setStatus('invalid'); });
    return () => { relevant = false; };
  }, [purpose, link]);

  async function redeem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = form.get('password');
    if (purpose === 'reset' && password !== form.get('repeat')) return setError('Konfirmasi kata sandi tidak cocok.');
    setBusy(true);
    setError('');
    try {
      await authPost(`${purpose}/redeem`, { token, password });
      setStatus('done');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Permintaan belum berhasil. Coba lagi.';
      if (message.includes('kedaluwarsa')) setStatus('invalid');
      else setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title={purpose === 'reset' ? 'Buat kata sandi baru' : 'Verifikasi email'}>
      {status === 'loading' && <p role="status">Memeriksa tautan…</p>}
      {status === 'invalid' && <><p role="alert">Tautan ini tidak valid atau sudah kedaluwarsa.</p><Link className={ACTION} to={`/masuk?mode=${purpose === 'reset' ? 'reset' : 'resend'}`}>Minta tautan baru</Link></>}
      {status === 'done' && <p role="status">{purpose === 'reset' ? 'Kata sandi berhasil diperbarui. Silakan masuk kembali.' : 'Email berhasil diverifikasi.'}</p>}
      {status === 'ready' && <form className="space-y-4" onSubmit={redeem}>
        {purpose === 'reset' && <>
          <label className="block text-sm font-medium">Kata sandi baru<PasswordInput name="password" autoComplete="new-password" minLength={8} maxLength={72} required inputClassName={PASSWORD_INPUT} /></label>
          <label className="block text-sm font-medium">Ulangi kata sandi baru<PasswordInput name="repeat" autoComplete="new-password" minLength={8} maxLength={72} required inputClassName={PASSWORD_INPUT} /></label>
        </>}
        {error && <p role="alert" className="text-sm text-[#A42626]">{error}</p>}
        <Button type="submit" fullWidth loading={busy}>{purpose === 'reset' ? 'Simpan kata sandi' : 'Verifikasi email'}</Button>
      </form>}
      <Link className={ACTION} to="/masuk">Kembali ke Masuk</Link>
      {destinationIsCheckout() && <Link className={`${ACTION} ml-4`} to="/checkout">Lanjut sebagai tamu</Link>}
    </AuthCard>
  );
}

function destinationIsCheckout(): boolean {
  return returnDestination(null) === '/checkout';
}
