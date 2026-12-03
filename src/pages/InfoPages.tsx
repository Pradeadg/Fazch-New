import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  Mail,
  MapPin,
  Phone,
  Search,
  Shirt,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { TrustBand } from '../components/layout/TrustBand';
import { Accordion, Button, ConfirmDialog, SafeImage } from '../components/ui/Primitives';

const ABOUT_HERO_IMG = '/assets/images/hero_fazch_editorial_1795944070562.jpg';
const ABOUT_FAQ_IMG = '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg';

export function AboutPage() {
  const { faqs, settings } = useStore();
  const material = settings.materialHighlight;

  const reasons = [
    {
      icon: Sparkles,
      title: 'Desain Eksklusif & Modern',
      body: 'Model baju muslim dibuat modern namun tetap sederhana, cocok dipakai untuk ibadah, acara formal, maupun kegiatan sehari-hari.',
    },
    {
      icon: Shirt,
      title: 'Bahan Premium, Nyaman Dipakai',
      body: 'Terbuat dari kain serat alami berkualitas yang lembut, adem, dan tidak mudah kusut. Nyaman dipakai seharian untuk dewasa maupun anak.',
    },
    {
      icon: Users,
      title: 'Koleksi untuk Pria & Anak',
      body: 'FAZCH menyediakan pilihan busana muslim pria dan anak yang selaras agar momen kebersamaan keluarga semakin harmonis dan kompak.',
    },
    {
      icon: Award,
      title: 'Kualitas Jahitan Studio',
      body: 'Investasi terbaik untuk penampilan rapi dan syar’i dengan kontrol kualitas jahitan studio tanpa biaya tersembunyi.',
    },
  ];

  return (
    <div>
      {/* 1. Asymmetric Editorial Hero */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 pt-12 pb-16 md:pt-20 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-6 space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] lg:leading-[58px] tracking-[-0.02em] font-semibold text-[#1F1F1F] text-balance">
              Pilihan Tepat Baju Muslim Pria &amp; Anak
            </h1>
            <p className="text-base sm:text-[17px] text-[#4B4B4B] leading-[1.7] max-w-[52ch] text-pretty">
              Di era sekarang, tampil rapi dan tetap syar’i bukan lagi hal yang sulit. FAZCH hadir untuk memberikan solusi busana muslim pria dan anak dengan desain monokrom modern, sejuk dipakai, serta tetap menjaga nilai kesopanan.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/katalog"
                className="group min-h-[48px] px-8 rounded-full bg-[#1F1F1F] text-[#FAFAFA] hover:bg-black active:scale-[0.98] text-xs font-semibold tracking-[0.04em] inline-flex items-center gap-2.5 transition-[background-color,transform] duration-150"
              >
                <span>Belanja Sekarang</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <a
                href="#faq"
                className="min-h-[48px] px-7 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold text-[#1F1F1F] hover:bg-[#F5F5F5] active:scale-[0.98] inline-flex items-center transition-[background-color,transform] duration-150"
              >
                Tanya Jawab
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/5] sm:aspect-[5/4] lg:aspect-[11/10] rounded-2xl overflow-hidden bg-[#F5F5F5]">
              <SafeImage
                src={ABOUT_HERO_IMG}
                alt="Koleksi Busana Muslim FAZCH"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Architectural Hairline Band: Alasan Memakai FAZCH (zero repetitive bordered boxes) */}
      <section aria-labelledby="heading-alasan" className="bg-[#F5F5F5] border-y border-[#E1E1E1]">
        <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4">
              <h2
                id="heading-alasan"
                className="font-display text-3xl sm:text-4xl lg:text-[40px] lg:leading-[46px] tracking-[-0.02em] font-semibold text-[#1F1F1F] text-balance"
              >
                Alasan Kenapa Kamu Harus Pakai Fazch
              </h2>
              <p className="text-sm sm:text-base text-[#4B4B4B] leading-relaxed max-w-[38ch] text-pretty">
                Setiap potongan dirancang dengan standar studio agar nyaman dikenakan dari waktu shalat hingga acara keluarga.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E1E1E1] border-y border-[#E1E1E1]">
              {reasons.map((r) => {
                const Icon = r.icon;
                return (
                  <div key={r.title} className="py-7 sm:py-8 flex items-start gap-5">
                    <Icon
                      className="h-5 w-5 text-[#1F1F1F] stroke-[1.6] shrink-0 mt-1"
                      aria-hidden="true"
                    />
                    <div className="space-y-2">
                      <h3 className="font-display text-xl font-semibold text-[#1F1F1F]">
                        {r.title}
                      </h3>
                      <p className="text-sm sm:text-[15px] text-[#4B4B4B] leading-relaxed max-w-[58ch] text-pretty">
                        {r.body}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Material & Craftsmanship Split */}
      {material && (
        <section aria-labelledby="heading-material" className="bg-white border-b border-[#E1E1E1]">
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 md:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
              <div className="lg:col-span-6">
                <div className="aspect-[4/5] sm:aspect-[4/3] rounded-2xl overflow-hidden bg-[#F5F5F5]">
                  <SafeImage
                    src={material.imageUrl}
                    alt={material.title}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
              <div className="lg:col-span-6 space-y-6">
                <div className="space-y-3">
                  <h2
                    id="heading-material"
                    className="font-display text-3xl sm:text-4xl lg:text-[42px] lg:leading-[48px] tracking-[-0.02em] font-semibold text-[#1F1F1F] text-balance"
                  >
                    {material.title}
                  </h2>
                  <p className="text-base sm:text-lg text-[#1F1F1F] font-medium leading-relaxed text-pretty">
                    {material.subtitle}
                  </p>
                </div>
                <p className="text-sm sm:text-[15px] text-[#4B4B4B] leading-[1.7] max-w-[56ch] text-pretty">
                  {material.body}
                </p>

                {material.highlights.length > 0 && (
                  <ul className="divide-y divide-[#EEEEEE] border-y border-[#EEEEEE]">
                    {material.highlights.map((item) => (
                      <li key={item} className="py-3.5 flex items-start gap-3.5 text-sm text-[#1F1F1F]">
                        <Check className="h-4 w-4 text-[#1F1F1F] shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="pt-2">
                  <Link
                    to={material.ctaUrl}
                    className="group inline-flex items-center gap-2.5 min-h-[48px] px-7 rounded-full border-[1.5px] border-[#1F1F1F] bg-white text-xs font-semibold text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] active:scale-[0.98] transition-[color,background-color,transform] duration-150"
                  >
                    <span>{material.ctaLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. Editorial FAQ Split: Left Portrait + Right Animated FAQ Accordion (R17.3) */}
      <section
        id="faq"
        aria-labelledby="heading-faq"
        className="scroll-mt-28 max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 md:py-24"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="aspect-[4/5] sm:aspect-[4/3] lg:aspect-[4/5] rounded-2xl overflow-hidden bg-[#F5F5F5]">
              <SafeImage
                src={ABOUT_FAQ_IMG}
                alt="Tanya Jawab Seputar Busana Muslim FAZCH"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <p className="text-sm text-[#707070] leading-relaxed">
              Masih ada pertanyaan soal bahan atau ukuran?{' '}
              <Link to="/kontak" className="font-semibold text-[#1F1F1F] underline underline-offset-4 hover:opacity-75">
                Hubungi tim kami
              </Link>
              .
            </p>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <h2
                id="heading-faq"
                className="font-display text-3xl sm:text-4xl tracking-[-0.02em] font-semibold text-[#1F1F1F]"
              >
                Pertanyaan yang Sering Diajukan
              </h2>
              <p className="text-sm text-[#707070]">
                Informasi seputar kain, panduan ukuran, pengiriman, dan kebijakan tukar.
              </p>
            </div>

            <Accordion
              defaultOpenIndex={0}
              items={faqs.map((f) => ({
                id: f.id,
                title: f.question,
                content: <p>{f.answer}</p>,
              }))}
            />
          </div>
        </div>
      </section>

      <TrustBand />
    </div>
  );
}

export function ContactPage() {
  const { settings } = useStore();

  return (
    <div>
      {/* Figma Split Contact Layout: Left Info + Pill Button, Right Map */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 items-center">
          <div className="md:col-span-6 space-y-6">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1F1F] leading-tight text-balance">
                Hubungi Kami Kapan Saja, Kami Siap Membantu
              </h1>
            </div>

            <ul className="space-y-4 text-sm text-[#4B4B4B]">
              <li className="flex items-start gap-3">
                <Phone className="h-4 w-4 text-[#1F1F1F] mt-0.5 shrink-0" aria-hidden="true" />
                <a
                  href={`https://wa.me/${settings.contactWhatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#1F1F1F] hover:underline tabular-nums"
                >
                  +{settings.contactWhatsapp}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-[#1F1F1F] mt-0.5 shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="hover:text-[#1F1F1F] hover:underline"
                >
                  {settings.contactEmail}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-[#1F1F1F] mt-0.5 shrink-0" aria-hidden="true" />
                <span className="leading-relaxed">{settings.contactAddress}</span>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-[#1F1F1F] mt-0.5 shrink-0" aria-hidden="true" />
                <span>{settings.contactHours}</span>
              </li>
            </ul>

            <div className="pt-1">
              <a
                href={`https://wa.me/${settings.contactWhatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="group min-h-[46px] px-7 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold tracking-[0.02em] text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] active:scale-[0.98] inline-flex items-center gap-2 transition-[color,background-color,transform] duration-150"
              >
                <span>Hubungi Sekarang</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="md:col-span-6">
            <div className="rounded-2xl border border-[#E1E1E1] overflow-hidden bg-[#F5F5F5]">
              <svg
                viewBox="0 0 480 300"
                preserveAspectRatio="xMidYMid slice"
                className="w-full h-64 sm:h-72 bg-[#F7F9FB] block"
                role="img"
                aria-label="Peta lokasi Studio FAZCH Bandung Wetan"
              >
                <rect width="480" height="300" fill="#F7F9FB" />
                <path
                  d="M0 50 H480 M0 115 H480 M0 190 H480 M0 250 H480 M85 0 V300 M180 0 V300 M265 0 V300 M370 0 V300"
                  stroke="#E5E9EF"
                  strokeWidth="2"
                />
                <path d="M0 145 L480 130" stroke="#D5DCE4" strokeWidth="8" />
                <path d="M240 0 L252 300" stroke="#D5DCE4" strokeWidth="7" />
                <circle cx="246" cy="138" r="26" fill="#1F1F1F" fillOpacity="0.1" />
                <circle cx="246" cy="138" r="9" fill="#1F1F1F" />
                <circle cx="246" cy="138" r="3.5" fill="#FFFFFF" />
                <rect x="262" y="114" width="168" height="44" rx="10" fill="#FFFFFF" stroke="#E1E1E1" />
                <text x="274" y="133" fill="#1F1F1F" fontSize="12" fontWeight="600" fontFamily="sans-serif">
                  FAZCH Studio Bandung
                </text>
                <text x="274" y="148" fill="#707070" fontSize="10" fontFamily="sans-serif">
                  Jl. Cisangkuy No. 48 · 40114
                </text>
              </svg>
              <div className="px-5 py-3.5 bg-white border-t border-[#E1E1E1] flex items-center justify-between gap-3">
                <span className="text-xs text-[#707070]">Bandung Wetan, Kota Bandung</span>
                <a
                  href={
                    settings.contactMapUrl ||
                    `https://maps.google.com/?q=${encodeURIComponent(settings.contactAddress || 'Bandung')}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-[#1F1F1F] underline hover:opacity-80"
                >
                  Buka Google Maps →
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <TrustBand />
    </div>
  );
}

export function PrivacyPage() {
  const { clearSavedDeviceData } = useStore();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-10 md:py-14 space-y-6">
      <h1 className="font-display text-3xl md:text-[40px] md:leading-[48px] font-semibold text-[#1F1F1F]">
        Kebijakan Privasi
      </h1>
      <p className="text-sm text-[#707070]">Terakhir diperbarui: November 2026</p>

      <div className="space-y-5 text-[15px] text-[#4B4B4B] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
            1. Penggunaan Nomor WhatsApp &amp; Alamat
          </h2>
          <p>
            Nama penerima, nomor WhatsApp, dan alamat pengiriman yang Anda masukkan saat checkout digunakan semata-mata untuk memproses pesanan, verifikasi pelacakan pesanan, serta pengiriman informasi nomor resi. Kami tidak mengirimkan pesan promosi ke nomor WhatsApp Anda tanpa persetujuan terpisah.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
            2. Penyimpanan Data Lokal di Perangkat (localStorage)
          </h2>
          <p>
            Untuk kenyamanan belanja tanpa wajib membuat akun, FAZCH menyimpan keranjang belanja, wishlist, daftar produk terakhir dilihat, serta draf alamat Anda di penyimpanan lokal browser (<code>fazch:v1:*</code>). Kami tidak pernah menyimpan data pembayaran (nomor kartu, PIN, atau kredensial bank) di perangkat Anda.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
            3. Analitik Tanpa Data Pribadi
          </h2>
          <p>
            Data analitik toko hanya mencatat peristiwa navigasi dan pembelian secara agregat tanpa menyertakan nama, nomor WhatsApp, email, ataupun alamat Anda.
          </p>
        </section>

        <div className="pt-4 border-t border-[#E1E1E1]">
          <Button variant="secondary" size="sm" onClick={() => setConfirmClearOpen(true)}>
            Hapus Semua Data Tersimpan di Perangkat Ini
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Hapus Data Tersimpan?"
        description="Keranjang, wishlist, dan draf alamat pengiriman di perangkat ini akan dihapus permanen."
        confirmLabel="Ya, Hapus Semua"
        onConfirm={() => {
          clearSavedDeviceData();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}

export function NotFoundPage() {
  const { navigate } = useRouter();
  const [query, setQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/katalog?q=${encodeURIComponent(q)}` : '/katalog');
  };

  return (
    <div>
      <div className="max-w-xl mx-auto px-4 py-16 md:py-24 text-center space-y-6">
        <p className="font-display text-6xl sm:text-[96px] lg:text-[116px] leading-none font-semibold text-[#1F1F1F] tracking-tight tabular-nums">
          404
        </p>
        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1F1F]">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-sm text-[#707070]">
            Pencarian atau halaman yang Anda tuju tidak bisa ditemukan saat ini.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2 max-w-md mx-auto pt-2">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-[#707070] absolute left-4 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              name="q"
              type="search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari koko, kurta, atau baju anak…"
              aria-label="Cari produk dari halaman 404"
              className="w-full h-11 pl-11 pr-4 rounded-full bg-white border border-[#E1E1E1] text-sm text-[#1F1F1F] focus:border-[#1F1F1F]"
            />
          </div>
          <Button type="submit" variant="primary" size="sm">
            Cari
          </Button>
        </form>

        <div className="pt-1">
          <Link
            to="/"
            className="min-h-[44px] px-7 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] inline-flex items-center justify-center transition-colors"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>

      <TrustBand />
    </div>
  );
}
