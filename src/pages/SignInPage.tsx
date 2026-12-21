import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { FazchLogo } from '../components/layout/TrustBand';
import { Button, PasswordInput } from '../components/ui/Primitives';
import { storefrontDestination } from '../utils/authNavigation';
import { loginSchema, registerSchema } from '../utils/schemas';

const RETURN_KEY = 'fazch:sign-in-return';
const INPUT = 'w-full h-11 px-3.5 rounded-xl bg-white border text-sm text-[#1F1F1F] placeholder:text-[#707070] transition-colors';
const inputStyle = (error?: string) => `${INPUT} ${error ? 'border-[#C62828] focus:border-[#C62828]' : 'border-[#D9D9D9] focus:border-[#1F1F1F]'}`;
const PASSWORD_INPUT = inputStyle() + ' pr-12';
const ACTION = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-4';
const AUTH_TABS = [{ id: 'login', label: 'Masuk' }, { id: 'register', label: 'Buat Akun' }] as const;

export function clearSignInReturn(): void {
  try {
    localStorage.removeItem(RETURN_KEY);
  } catch {
    /* Browser storage may be disabled. */
  }
}

function returnState(next: string | null, wishlist: string | null): { destination: string; wishlistProductId?: string } {
  const cleanWishlist = typeof wishlist === 'string' && wishlist.trim().length > 0 && wishlist.trim().length <= 160
    ? wishlist.trim()
    : undefined;
  try {
    if (next !== null) {
      const path = storefrontDestination(next);
      localStorage.setItem(RETURN_KEY, JSON.stringify({
        path,
        ...(cleanWishlist ? { wishlistProductId: cleanWishlist } : {}),
        expiresAt: Date.now() + 30 * 60_000,
      }));
      return { destination: path, wishlistProductId: cleanWishlist };
    }
    const stored = JSON.parse(localStorage.getItem(RETURN_KEY) || 'null');
    if (stored?.expiresAt > Date.now()) {
      return {
        destination: storefrontDestination(stored.path),
        wishlistProductId: cleanWishlist ?? (typeof stored.wishlistProductId === 'string' ? stored.wishlistProductId : undefined),
      };
    }
    return { destination: '/akun', wishlistProductId: cleanWishlist };
  } catch {
    return { destination: storefrontDestination(next), wishlistProductId: cleanWishlist };
  }
}

function returnDestination(next: string | null): string {
  return returnState(next, null).destination;
}

export async function authPost(endpoint: string, body: object = {}): Promise<Record<string, any>> {
  const response = await fetch(`/api/auth/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Permintaan belum berhasil. Coba lagi.');
  return data;
}

export function AuthCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  const { settings } = useStore();
  return (
    <section className="mx-auto w-full max-w-[440px] space-y-6 px-5 py-12 sm:px-6 md:py-16">
      <div className="space-y-3">
        <FazchLogo name={settings.storeName} className="text-lg" />
        <div className="space-y-1">
          <h1 className="font-display text-[28px] leading-[34px] font-semibold tracking-tight text-[#1F1F1F] sm:text-[32px] sm:leading-[38px]">{title}</h1>
          {description && <p className="text-sm text-[#707070]">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function SignInField({ label, error, id, children }: {
  label: string; error?: string; id: string;
  children: (accessibility: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#403F3F]">{label}</label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? id + '-error' : undefined })}
      {error && <p id={id + '-error'} role="alert" className="mt-1.5 text-xs font-medium text-[#C62828]">{error}</p>}
    </div>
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
    const destination = data.destination || '/admin?tab=overview';
    const transfer = reauth && destination === '/admin?tab=settings'
      && new URLSearchParams(window.location.search).get('lanjut') === 'serah-terima';
    window.location.assign(transfer ? destination + '#akses-pemilik' : destination);
  }

  return (
    <AuthCard title={enrolled ? 'Faktor berhasil didaftarkan' : 'Verifikasi akses admin'}>
      {enrolled ? (
        <>
          <p className="text-sm text-[#4B4B4B] leading-relaxed">Masuk kembali dan gunakan faktor yang sudah didaftarkan. Jika memakai aplikasi autentikator, tunggu kode berikutnya.</p>
          <button className={ACTION} type="button" onClick={onRestart}>Kembali ke Masuk</button>
        </>
      ) : (
        <>
          {reauth && <label className="block text-xs font-medium text-[#403F3F]">Kata sandi
            <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5" inputClassName={PASSWORD_INPUT} />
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
          {enrollment && !canEnroll && <p className="text-sm text-[#4B4B4B]">Verifikasi ulang akses admin sebelum menambah faktor.</p>}
          {enrollment && !canEnroll && <button type="button" className={ACTION} onClick={() => navigate('/masuk?mode=reauth')}>Verifikasi ulang</button>}
          {setup && <p className="break-all rounded-xl bg-[#F5F5F5] p-3.5 text-sm text-[#4B4B4B]">Tambahkan akun di aplikasi autentikator dengan kunci <strong className="text-[#1F1F1F]">{setup.secret}</strong>.</p>}
          {(showTotp || setup) && (
            <form className="space-y-3" onSubmit={(event) => {
              event.preventDefault();
              void run(async () => finish(await authPost('factor/totp/verify', { code, enroll: Boolean(setup), password })));
            }}>
              <label className="block text-xs font-medium text-[#403F3F]">Kode autentikator
                <input className={`mt-1.5 block tabular-nums ${inputStyle()}`} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={code} onChange={(event) => setCode(event.target.value)} required />
              </label>
              <Button type="submit" fullWidth disabled={busy || (reauth && !password)}>Verifikasi kode</Button>
            </form>
          )}
          <details className="text-sm text-[#4B4B4B]">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[#1F1F1F] underline underline-offset-4">Butuh bantuan akses?</summary>
            <p className="leading-relaxed">Jika semua perangkat faktor hilang, hubungi operator pemasangan untuk pemeriksaan identitas dan pemulihan akses pemilik.</p>
          </details>
          <button className={ACTION} type="button" onClick={onRestart}>Kembali ke Masuk</button>
        </>
      )}
      {error && <p role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#FDECEC] px-4 py-3 text-xs font-medium text-[#C62828]">{error}</p>}
    </AuthCard>
  );
}

export function SignInPage() {
  const { searchParams, navigate } = useRouter();
  const [challenge, setChallenge] = useState('');
  const { customerOtp, loginUser, registerUser, verificationRequired, sessionReady } = useStore();
  const next = searchParams.get('next');
  const wishlistParam = searchParams.get('wishlist');
  const [returnTarget, setReturnTarget] = useState(() => returnState(next, wishlistParam));
  const destination = returnTarget.destination;
  const pendingWishlistId = returnTarget.wishlistProductId;
  const [selectedMode, setMode] = useState(searchParams.get('mode') || 'login');
  const mode = !verificationRequired && ['reset', 'verify', 'resend'].includes(selectedMode) ? 'login' : selectedMode;
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [factor, setFactor] = useState(NO_FACTORS);
  const expired = searchParams.get('admin') === 'expired';
  const queryMode = searchParams.get('mode');

  useEffect(() => { setReturnTarget(returnState(next, wishlistParam)); }, [next, wishlistParam]);
  useEffect(() => { setMode(queryMode || 'login'); setMessage(''); setError(''); }, [queryMode]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/factor', { signal: controller.signal }).then((response) => response.json()).then((data) => {
      setFactor(data);
      if (data.pending) setMode('factor');
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  function changeMode(value: string) {
    setError('');
    setMessage('');
    setFieldErrors({});
    if (value === 'reset' || queryMode === 'reset') {
      const params = new URLSearchParams(searchParams);
      if (value === 'reset') params.set('mode', value);
      else params.delete('mode');
      navigate('/masuk' + (params.size ? '?' + params : ''));
    }
    setMode(value);
  }

  function clearFieldError(event: React.FormEvent<HTMLFormElement>) {
    const { name } = event.target as HTMLInputElement;
    if (!fieldErrors[name]) return;
    setFieldErrors(({ [name]: _cleared, ...rest }) => rest);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    setFieldErrors({});
    try {
      if (mode === 'reset' || mode === 'resend' || mode === 'verify') {
        const result = await authPost(`${mode === 'reset' ? 'reset' : 'verify'}/request`, { email });
        setMessage(result.message);
      } else {
        const values = { email, password: String(form.get('password') || '') };
        if (mode === 'register') {
          const parsed = (customerOtp ? registerSchema.omit({ phone: true }) : registerSchema).safeParse({ ...values, fullName: form.get('fullName'), phone: form.get('phone') });
          if (!parsed.success) {
            setFieldErrors(Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])));
            return;
          }
          const result = await registerUser({ ...parsed.data, destination, pendingWishlistProductId: pendingWishlistId });
          if (!result.ok) throw new Error(result.error);
          if (result.destination) {
            clearSignInReturn();
            navigate(result.destination, { replace: true });
          } else changeMode('verify');
          return;
        }
        const parsed = loginSchema.safeParse(values);
        if (!parsed.success) {
          setFieldErrors(Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])));
          return;
        }
        const result = await loginUser({
          ...parsed.data,
          remember: form.has('remember'),
          destination,
          pendingWishlistProductId: pendingWishlistId,
        });
        if (!result.ok) throw new Error(result.error);
        if (result.status === 'customer') {
          clearSignInReturn();
          navigate(result.destination || '/akun', { replace: true });
        } else if (result.status === 'otp' && result.challenge) {
          setChallenge(result.challenge);
          changeMode('otp');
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

  if (mode === 'register' && verificationRequired === null) return (
    <AuthCard title="Buat Akun">
      {sessionReady ? <p role="alert">Pendaftaran belum tersedia. Muat ulang halaman untuk mencoba lagi.</p>
        : <p role="status">Memeriksa layanan akun?</p>}
      <button type="button" className={ACTION} onClick={() => changeMode('login')}>Kembali ke Masuk</button>
    </AuthCard>
  );

  if (mode === 'otp' && challenge) return (
    <AuthCard title="Periksa email kamu" description="Masukkan kode 6 digit dari email. Kode berlaku maksimal 5 menit.">
      <form className="space-y-4" onSubmit={async event => {
        event.preventDefault();
        const code = String(new FormData(event.currentTarget).get('code'));
        setBusy(true);
        setMessage('');
        const result = await loginUser({ challenge, code });
        setBusy(false);
        if (result.status !== 'customer') return setError(result.error || 'Coba masuk lagi.');
        clearSignInReturn();
        navigate(result.destination || '/akun', { replace: true });
      }}>
        <label className="block">Kode masuk
          <input key={challenge} className={inputStyle(error)} name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
        </label>
        {error && <p role="alert" className="text-[#C62828]">{error}</p>}
        {message && <p role="status">{message}</p>}
        <Button type="submit" variant="primary" fullWidth loading={busy}>Verifikasi kode</Button>
        <div className="flex justify-between gap-3 text-sm">
          <button type="button" className={ACTION} disabled={busy} onClick={async () => {
            setBusy(true);
            setError('');
            setMessage('');
            try {
              const data = await authPost('customer-otp/resend', { challenge });
              setChallenge(data.challenge);
              setMessage('Kode baru dikirim. Gunakan kode terbaru.');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Coba lagi.');
            } finally { setBusy(false); }
          }}>Kirim ulang kode</button>
          <button type="button" className={ACTION} disabled={busy} onClick={() => changeMode('login')}>Kembali ke Masuk</button>
        </div>
      </form>
    </AuthCard>
  );

  if (mode === 'factor' || mode === 'reauth' || mode === 'faktor') return (
    <AdminFactor key={mode} status={factor} reauth={mode === 'reauth'} enrollment={mode === 'faktor'} onRestart={() => {
      setFactor(NO_FACTORS);
      changeMode('login');
      navigate('/masuk', { replace: true });
    }} />
  );

  const showPassword = mode === 'login' || mode === 'register';
  const titles: Record<string, string> = { login: 'Masuk', register: 'Buat Akun', reset: 'Atur ulang kata sandi', verify: 'Verifikasi email kamu', resend: 'Kirim ulang verifikasi email' };
  const descriptions: Record<string, string> = {
    login: pendingWishlistId
      ? 'Masuk untuk menyimpan produk pilihanmu ke wishlist dan kembali ke halaman sebelumnya.'
      : 'Akses riwayat pesanan, alamat, dan wishlist kamu.',
    register: pendingWishlistId
      ? 'Buat akun agar produk pilihanmu tersimpan di wishlist dan sinkron antar-perangkat.'
      : 'Simpan wishlist, alamat, dan riwayat pesanan di satu akun.',
    reset: 'Masukkan email akun kamu. Tautan reset hanya bisa dipakai sekali dan berlaku 30 menit.',
    verify: 'Buka tautan di email untuk mengaktifkan akun. Tautan berlaku 24 jam.',
  };
  const actions: Record<string, string> = { login: 'Masuk', register: 'Buat Akun', reset: 'Kirim tautan reset', verify: 'Kirim ulang tautan', resend: 'Kirim ulang tautan' };
  return (
    <AuthCard title={titles[mode] || titles.login} description={descriptions[mode]}>
      {showPassword && (
        <div role="tablist" aria-label="Mode autentikasi" className="grid grid-cols-2 border-b border-[#E1E1E1]">
          {AUTH_TABS.map(({ id, label }) => {
            const active = mode === id;
            return (
              <button key={id} id={`auth-${id}`} type="button" role="tab" aria-selected={active}
                aria-controls="auth-form-panel" tabIndex={active ? 0 : -1} disabled={busy} onClick={() => changeMode(id)}
                onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const nextTab = event.key === 'Home' ? 'login' : event.key === 'End' ? 'register' : id === 'login' ? 'register' : 'login';
                  changeMode(nextTab);
                  document.getElementById(`auth-${nextTab}`)?.focus();
                }}
                className={`relative min-h-11 pb-2.5 text-sm font-semibold transition-colors cursor-pointer ${active ? 'text-[#1F1F1F]' : 'text-[#707070] hover:text-[#1F1F1F]'}`}>
                {label}
                {active && <motion.span layoutId="auth-mode-indicator" transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1F1F1F]" />}
              </button>
            );
          })}
        </div>
      )}
      <div id="auth-form-panel" role={showPassword ? 'tabpanel' : undefined} aria-labelledby={showPassword ? `auth-${mode}` : undefined}>
        <form className="space-y-4" onSubmit={submit} onInput={clearFieldError} noValidate={showPassword}>
          {mode === 'login' && expired && <p role="status" className="rounded-xl bg-[#F5F5F5] p-3 text-sm">Sesi admin berakhir. Masuk lagi untuk melanjutkan.</p>}
          <AnimatePresence initial={false}>
            {mode === 'register' && (
              <motion.div key="register-fields" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16, ease: 'easeOut' }}
                className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <SignInField id="acc-name" label="Nama Lengkap" error={fieldErrors.fullName}>
                  {(a11y) => <input {...a11y} className={inputStyle(fieldErrors.fullName)} name="fullName" autoComplete="name" placeholder="Ahmad Fauzi…" required />}
                </SignInField>
                {!customerOtp && <SignInField id="acc-phone" label="Nomor WhatsApp" error={fieldErrors.phone}>
                  {(a11y) => <input {...a11y} className={`${inputStyle(fieldErrors.phone)} tabular-nums`} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="081234567890" spellCheck={false} required />}
                </SignInField>}
              </motion.div>
            )}
          </AnimatePresence>
          <SignInField id="acc-email" label="Email" error={fieldErrors.email}>
            {(a11y) => <input {...a11y} className={inputStyle(fieldErrors.email)} name="email" type="email" autoComplete="email" placeholder="nama@email.com" spellCheck={false} required value={email} onChange={(event) => setEmail(event.target.value)} />}
          </SignInField>
          {showPassword && (
            <SignInField id="acc-password" label="Kata sandi" error={fieldErrors.password}>
              {(a11y) => <PasswordInput {...a11y} name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={mode === 'login' ? 'Kata sandi kamu…' : 'Min. 8 karakter…'}
                required inputClassName={`${inputStyle(fieldErrors.password)} pr-12`} />}
            </SignInField>
          )}
          {mode === 'login' && verificationRequired && (
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <label className="flex min-h-11 items-center gap-2.5 text-sm">
                <input type="checkbox" name="remember" className="size-4 accent-[#1F1F1F]" />Tetap masuk di perangkat ini
              </label>
              <button type="button" className={`${ACTION} text-xs text-[#403F3F] hover:text-[#1F1F1F]`} disabled={busy} onClick={() => changeMode('reset')}>Lupa kata sandi?</button>
            </div>
          )}
          {error && <p role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#FDECEC] px-4 py-3 text-xs font-medium text-[#C62828]">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-[#F5F5F5] px-4 py-3 text-sm text-[#1F1F1F]">{message}</p>}
          <div className="pt-1"><Button type="submit" variant="primary" size="lg" fullWidth loading={busy}>{actions[mode] || actions.login}</Button></div>
        </form>
      </div>
      {(!showPassword || destination === '/checkout') && (
        <div className="flex flex-wrap gap-x-5 text-sm">
          {!showPassword && <button type="button" className={ACTION} disabled={busy} onClick={() => changeMode('login')}>Kembali ke Masuk</button>}
          {destination === '/checkout' && <Link to="/checkout" className={ACTION}>Lanjut sebagai tamu</Link>}
        </div>
      )}
      {showPassword && (
        <p className="text-xs text-[#707070]">
          Dengan melanjutkan, kamu menyetujui{' '}
          <Link to="/privasi" className="text-[#1F1F1F] underline underline-offset-2 hover:opacity-75">Kebijakan Privasi</Link>.
        </p>
      )}
    </AuthCard>
  );
}

export function EmailLinkPage({ purpose }: { purpose: 'reset' | 'verify' }) {
  const { customerOtp, verificationRequired, sessionReady } = useStore();
  const [link, setLink] = useState(() => ({ token: window.location.hash.slice(1) }));
  const { token } = link;
  const [status, setStatus] = useState<'loading' | 'unavailable' | 'invalid' | 'conflict' | 'ready' | 'done'>('loading');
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
    if (verificationRequired === false) return;
    if (verificationRequired === null) {
      if (sessionReady) {
        setStatus('unavailable');
        return;
      }
      const timer = window.setTimeout(() => setStatus('unavailable'), 15_000);
      return () => window.clearTimeout(timer);
    }

    setStatus('loading');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);
    let relevant = true;
    fetch('/api/auth/' + purpose + '/inspect', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(link), signal: controller.signal,
    }).then(async response => {
      const { status } = response;
      if (relevant && purpose === 'verify' && customerOtp && (status === 204 || status === 200)) {
        const redemption = status === 204 ? await fetch('/api/auth/verify/redeem', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(link), signal: controller.signal,
        }) : response;
        const result = await redemption.json();
        if (!relevant) return;
        if (redemption.status === 409) {
          setError(result.message);
          setStatus('conflict');
          return;
        }
        if (!redemption.ok) return setStatus(redemption.status === 400 ? 'invalid' : 'unavailable');
        if (result.onboarding || result.currentAccount) {
          clearSignInReturn();
          window.location.replace('/akun');
        } else setStatus('done');
        return;
      }
      if (relevant) setStatus(status === 204 ? 'ready' : status === 400 ? 'invalid' : 'unavailable');
    }).catch(() => {
      if (relevant) setStatus('unavailable');
    }).finally(() => window.clearTimeout(timer));
    return () => {
      relevant = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [purpose, link, verificationRequired, sessionReady, customerOtp]);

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
      {verificationRequired !== false && status === 'loading' && <p role="status" className="text-sm text-[#707070]">Memeriksa tautan…</p>}
      {verificationRequired !== false && status === 'unavailable' && <p role="alert">Tautan belum bisa diperiksa. Coba buka kembali tautan dari email nanti.</p>}
      {status === 'conflict' && <><p role="alert">{error}</p><Link className={ACTION} to="/akun">Buka akun aktif</Link></>}
      {verificationRequired === false && <p role="status">Tautan ini tidak tersedia.</p>}
      {verificationRequired && status === 'invalid' && <><p role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#FDECEC] px-4 py-3 text-xs font-medium text-[#C62828]">Tautan ini tidak valid atau sudah kedaluwarsa.</p><Link className={ACTION} to={`/masuk?mode=${purpose === 'reset' ? 'reset' : 'resend'}`}>Minta tautan baru</Link></>}
      {status === 'done' && <p role="status" className="rounded-xl bg-[#F5F5F5] px-4 py-3 text-sm text-[#1F1F1F]">{purpose === 'reset' ? 'Kata sandi berhasil diperbarui. Silakan masuk kembali.' : 'Email berhasil diverifikasi.'}</p>}
      {status === 'ready' && <form className="space-y-4" onSubmit={redeem}>
        {purpose === 'reset' && <>
          <label className="block text-xs font-medium text-[#403F3F]">Kata sandi baru<PasswordInput name="password" autoComplete="new-password" minLength={8} maxLength={72} required className="mt-1.5" inputClassName={PASSWORD_INPUT} /></label>
          <label className="block text-xs font-medium text-[#403F3F]">Ulangi kata sandi baru<PasswordInput name="repeat" autoComplete="new-password" minLength={8} maxLength={72} required className="mt-1.5" inputClassName={PASSWORD_INPUT} /></label>
        </>}
        {error && <p role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#FDECEC] px-4 py-3 text-xs font-medium text-[#C62828]">{error}</p>}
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
