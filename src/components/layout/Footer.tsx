import React, { useState } from 'react';
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { newsletterSchema } from '../../utils/schemas';
import { FazchLogo } from './TrustBand';

const COPYRIGHT_YEAR = new Date().getFullYear();

export function Footer({ largeMobileTargets = false }: { largeMobileTargets?: boolean }) {
  const { settings, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = newsletterSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Email tidak valid.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: parsed.data.email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Gagal mendaftar newsletter.');
        return;
      }
      setSubscribed(true);
      setEmail('');
      showToast(data.message, 'success');
    } catch {
      setError('Koneksi bermasalah. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className={`bg-white border-t border-[#E1E1E1] text-[#1F1F1F] ${
      largeMobileTargets
        ? 'max-md:[&_a]:inline-flex max-md:[&_a]:min-h-11 max-md:[&_a]:min-w-11 max-md:[&_a]:items-center max-md:[&_a.hit-44]:after:hidden'
        : ''
    }`}>
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 pt-14 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-[#E1E1E1]">
          {/* Col 1: Brand & Contact info matching Figma left column */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="inline-block max-w-full">
              <FazchLogo name={settings.storeName} className="max-w-full text-2xl [overflow-wrap:anywhere]" />
            </Link>
            <ul className="text-sm text-[#4B4B4B]">
              <li className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 text-[#1F1F1F] mt-0.5 shrink-0" aria-hidden="true" />
                <a
                  href={`https://wa.me/${settings.contactWhatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#1F1F1F] tabular-nums"
                >
                  +{settings.contactWhatsapp}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-[#1F1F1F] mt-0.5 shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="hover:text-[#1F1F1F] break-all"
                >
                  {settings.contactEmail}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#1F1F1F] mt-0.5 shrink-0" aria-hidden="true" />
                <span className="leading-relaxed">
                  {settings.contactAddress || 'Bandung, Jawa Barat'}
                </span>
              </li>
            </ul>
          </div>

          {/* Col 2: Produk */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#1F1F1F]">Produk</h3>
            <ul className="text-sm text-[#4B4B4B]">
              <li>
                <Link to="/katalog?kategori=muslim-pria" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  Busana Muslim Pria
                </Link>
              </li>
              <li>
                <Link to="/katalog?kategori=muslim-anak" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  Busana Muslim Anak
                </Link>
              </li>
              <li>
                <Link to="/katalog" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  Semua Koleksi
                </Link>
              </li>
              <li>
                <Link to="/blog" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  Blog &amp; Panduan
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Pelayanan */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#1F1F1F]">Pelayanan</h3>
            <ul className="text-sm text-[#4B4B4B]">
              <li>
                <Link to="/kontak" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  Kontak Kami
                </Link>
              </li>
              <li>
                <Link to="/tentang" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  Tentang Kami
                </Link>
              </li>
              <li>
                <Link to="/lacak" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  Lacak Pesanan
                </Link>
              </li>
              <li>
                <Link to="/tentang#faq" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  FAQ
                </Link>
              </li>
              <li>
                <Link to="/privasi" className="inline-flex min-h-11 items-center rounded-md hover:text-[#1F1F1F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]">
                  Kebijakan Privasi
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Jangan Ketinggalan Newsletter (Figma underline input style) */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#1F1F1F]">
              Jangan Ketinggalan
            </h3>
            <p className="text-xs text-[#707070] leading-relaxed">
              Dapatkan informasi promo dan rilis koleksi terbaru lebih cepat.
            </p>
            <form onSubmit={handleSubscribe} noValidate className="pt-1">
              <label htmlFor="footer-newsletter-email" className="sr-only">
                Email kamu untuk berlangganan info koleksi terbaru
              </label>
              <div className="flex items-center border-b border-[#1F1F1F] pb-1.5 gap-2">
                <input
                  id="footer-newsletter-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Email Kamu…"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'footer-newsletter-err' : undefined}
                  className="flex-1 min-w-0 h-11 bg-transparent py-1.5 text-sm text-[#1F1F1F] placeholder:text-[#707070] rounded-md focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F] focus-visible:ring-offset-2"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  aria-label="Daftar newsletter"
                  className="min-h-[44px] px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-medium inline-flex items-center gap-1 hover:bg-black disabled:bg-[#CACACA] cursor-pointer shrink-0"
                >
                  <span>{subscribed ? 'Terdaftar' : 'Daftar'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {error && (
                <p id="footer-newsletter-err" role="alert" className="mt-1.5 text-xs text-[#C62828]">
                  {error}
                </p>
              )}
            </form>

            {/* Minimalist monochrome social badges */}
            <div className="pt-2 flex items-center gap-2.5">
              <a
                href={`https://wa.me/${settings.contactWhatsapp}`}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp FAZCH"
                className="h-11 w-11 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold inline-flex items-center justify-center hover:bg-black transition-colors"
              >
                WA
              </a>
              <a
                href={`mailto:${settings.contactEmail}`}
                aria-label="Email FAZCH"
                className="h-11 w-11 rounded-full bg-[#1F1F1F] text-[#FAFAFA] inline-flex items-center justify-center hover:bg-black transition-colors"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Centered copyright row */}
        <div className="relative pt-6 flex flex-col md:grid md:grid-cols-[1fr_2fr_1fr] items-center justify-center gap-3 text-xs text-[#707070]">
          <p className="text-center font-medium text-[#4B4B4B] [overflow-wrap:anywhere] md:col-start-2">
            © {COPYRIGHT_YEAR} {settings.storeName || 'FAZCH'} All Rights Reserved.
          </p>
          <div className="flex items-center gap-4 md:justify-self-end">
            <Link
              to="/admin"
              className="relative hit-44 inline-flex items-center rounded-md hover:text-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]"
            >
              Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
