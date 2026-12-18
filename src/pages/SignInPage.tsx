import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../context/RouterContext';
import { FazchLogo } from '../components/layout/TrustBand';
import { Button, PasswordInput } from '../components/ui/Primitives';
import { loginSchema } from '../utils/schemas';

const INPUT = 'w-full h-11 px-3.5 rounded-xl bg-white border text-sm text-[#1F1F1F] placeholder:text-[#707070] transition-colors';
const inputStyle = (error?: string) => `${INPUT} ${error ? 'border-[#C62828] focus:border-[#C62828]' : 'border-[#D9D9D9] focus:border-[#1F1F1F]'}`;
const PASSWORD_INPUT = inputStyle() + ' pr-12';
const ACTION = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-4';
export async function authPost(endpoint: string, body: object = {}): Promise<Record<string, any>> {
  const response = await fetch(`/api/admin-auth/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Permintaan belum berhasil. Coba lagi.');
  return data;
}

export function AuthCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-[440px] space-y-6 px-5 py-12 sm:px-6 md:py-16">
      <div className="space-y-3">
        <FazchLogo className="text-lg" />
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
  const [mode, setMode] = useState(searchParams.get('mode') || 'login');
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [factor, setFactor] = useState(NO_FACTORS);
  const expired = searchParams.get('admin') === 'expired';
  const queryMode = searchParams.get('mode');

  useEffect(() => { if (queryMode) setMode(queryMode); }, [queryMode]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin-auth/factor', { signal: controller.signal }).then((response) => response.json()).then((data) => {
      setFactor(data);
      if (data.pending) setMode('factor');
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  function changeMode(value: string) {
    setError('');
    setMessage('');
    setFieldErrors({});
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
      if (mode === 'reset') {
        const result = await authPost('reset/request', { email });
        setMessage(result.message);
      } else {
        const values = { email, password: String(form.get('password') || '') };
        const parsed = loginSchema.safeParse(values);
        if (!parsed.success) {
          setFieldErrors(Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])));
          return;
        }
        await authPost('login', parsed.data);
        const response = await fetch('/api/admin-auth/factor', { cache: 'no-store' });
        if (!response.ok) throw new Error('Verifikasi akses admin sedang tidak tersedia.');
        setFactor(await response.json());
        changeMode('factor');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Koneksi bermasalah. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'factor' || mode === 'reauth' || mode === 'faktor') return (
    <AdminFactor key={mode} status={factor} reauth={mode === 'reauth'} enrollment={mode === 'faktor'} onRestart={() => {
      setFactor(NO_FACTORS);
      changeMode('login');
      navigate('/masuk', { replace: true });
    }} />
  );

  const showPassword = mode !== 'reset';
  return (
    <AuthCard title={showPassword ? 'Masuk' : 'Atur ulang kata sandi'}>
        <form className="space-y-4" onSubmit={submit} onInput={clearFieldError} noValidate={showPassword}>
          {mode === 'login' && expired && <p role="status" className="rounded-xl bg-[#F5F5F5] p-3 text-sm">Sesi admin berakhir. Masuk lagi untuk melanjutkan.</p>}
          <SignInField id="acc-email" label="Email" error={fieldErrors.email}>
            {(a11y) => <input {...a11y} className={inputStyle(fieldErrors.email)} name="email" type="email" autoComplete="email" placeholder="nama@email.com" spellCheck={false} required value={email} onChange={(event) => setEmail(event.target.value)} />}
          </SignInField>
          {showPassword && (
            <SignInField id="acc-password" label="Kata sandi" error={fieldErrors.password}>
              {(a11y) => <PasswordInput {...a11y} name="password" autoComplete="current-password"
                placeholder="Kata sandi kamu…"
                required inputClassName={`${inputStyle(fieldErrors.password)} pr-12`} />}
            </SignInField>
          )}
          {mode === 'login' && (
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <button type="button" className={`${ACTION} text-xs text-[#403F3F] hover:text-[#1F1F1F]`} disabled={busy} onClick={() => changeMode('reset')}>Lupa kata sandi?</button>
            </div>
          )}
          {error && <p role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#FDECEC] px-4 py-3 text-xs font-medium text-[#C62828]">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-[#F5F5F5] px-4 py-3 text-sm text-[#1F1F1F]">{message}</p>}
          <div className="pt-1"><Button type="submit" variant="primary" size="lg" fullWidth loading={busy}>{showPassword ? 'Masuk' : 'Kirim tautan reset'}</Button></div>
        </form>
      {!showPassword && <button type="button" className={ACTION} disabled={busy} onClick={() => changeMode('login')}>Kembali ke Masuk</button>}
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
      {status === 'loading' && <p role="status" className="text-sm text-[#707070]">Memeriksa tautan…</p>}
      {status === 'invalid' && <><p role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#FDECEC] px-4 py-3 text-xs font-medium text-[#C62828]">Tautan ini tidak valid atau sudah kedaluwarsa.</p><Link className={ACTION} to={`/masuk?mode=${purpose === 'reset' ? 'reset' : 'resend'}`}>Minta tautan baru</Link></>}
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
    </AuthCard>
  );
}
