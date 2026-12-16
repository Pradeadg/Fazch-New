import React, { useEffect, useState } from 'react';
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
import { resolveContactMapEmbed } from '../utils/format';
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

      {/* 4. Editorial FAQ Split: Distinct #F5F5F5 surface separating cleanly from white Material section */}
      <section
        id="faq"
        aria-labelledby="heading-faq"
        className="scroll-mt-28 bg-[#F5F5F5] border-b border-[#E1E1E1]"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div className="aspect-[4/5] sm:aspect-[4/3] lg:aspect-[4/5] rounded-2xl overflow-hidden bg-white">
                <SafeImage
                  src={ABOUT_FAQ_IMG}
                  alt="Tanya Jawab Seputar Busana Muslim FAZCH"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <p className="text-sm text-[#4B4B4B] leading-relaxed">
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
                <p className="text-sm text-[#4B4B4B]">
                  Klik topik di bawah untuk melihat detail kain, panduan ukuran, pengiriman, dan kebijakan tukar.
                </p>
              </div>

              <Accordion
                variant="cards"
                defaultOpenIndex={0}
                items={faqs.map((f) => ({
                  id: f.id,
                  title: f.question,
                  content: <p>{f.answer}</p>,
                }))}
              />
            </div>
          </div>
        </div>
      </section>

      <TrustBand />
    </div>
  );
}

const CONTACT_TOPICS = [
  'Konsultasi Ukuran & Bahan',
  'Status & Pelacakan Pesanan',
  'Pesanan Seragam / Keluarga',
  'Pertanyaan Lainnya',
];

export function ContactPage() {
  const { settings, showToast, offline } = useStore();
  const [senderName, setSenderName] = useState('');
  const [topic, setTopic] = useState(CONTACT_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [formErrors, setFormErrors] = useState<{ name?: string; message?: string }>({});
  const [lastWaUrl, setLastWaUrl] = useState<string | null>(null);
  const [mapLoadFailed, setMapLoadFailed] = useState(false);

  const mapInfo = resolveContactMapEmbed(settings.contactMapUrl, settings.contactAddress);

  useEffect(() => {
    setMapLoadFailed(false);
  }, [mapInfo.embedUrl]);

  const handleQuickWhatsappSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = senderName.trim();
    const cleanMessage = message.trim();
    const nextErr: { name?: string; message?: string } = {};
    if (cleanName.length < 2) nextErr.name = 'Masukkan nama kamu (minimal 2 karakter).';
    if (cleanMessage.length < 5) nextErr.message = 'Tulis pesan minimal 5 karakter.';
    if (nextErr.name || nextErr.message) {
      setFormErrors(nextErr);
      return;
    }

    setFormErrors({});
    const text = `Halo FAZCH, saya ${cleanName}.\nTopik: ${topic}\n\n${cleanMessage}`;
    const url = `https://wa.me/${settings.contactWhatsapp}?text=${encodeURIComponent(text)}`;
    setLastWaUrl(url);
    showToast('Membuka WhatsApp dengan pesan kamu…', 'success');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div>
      <section className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-12 md:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left: Labeled Studio Contact Grid + Location Card */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-3">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] lg:leading-[50px] tracking-[-0.02em] font-semibold text-[#1F1F1F] text-balance">
                Hubungi Studio FAZCH
              </h1>
              <p className="text-sm sm:text-[15px] text-[#4B4B4B] leading-relaxed max-w-[44ch] text-pretty">
                Konsultasi ukuran ayah dan anak, ketersediaan stok, atau bantuan pesanan langsung bersama tim kami di Bandung.
              </p>
            </div>

            <dl className="divide-y divide-[#EEEEEE] border-y border-[#EEEEEE] text-sm">
              <div className="py-4 flex items-start gap-3.5">
                <Phone className="h-4 w-4 text-[#1F1F1F] mt-1 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <dt className="text-xs font-medium text-[#707070]">WhatsApp Resmi</dt>
                  <dd className="mt-0.5">
                    <a
                      href={`https://wa.me/${settings.contactWhatsapp}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#1F1F1F] hover:underline tabular-nums"
                    >
                      +{settings.contactWhatsapp}
                    </a>
                  </dd>
                </div>
              </div>

              <div className="py-4 flex items-start gap-3.5">
                <Mail className="h-4 w-4 text-[#1F1F1F] mt-1 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <dt className="text-xs font-medium text-[#707070]">Email Layanan</dt>
                  <dd className="mt-0.5">
                    <a
                      href={`mailto:${settings.contactEmail}`}
                      className="font-medium text-[#1F1F1F] hover:underline break-all"
                    >
                      {settings.contactEmail}
                    </a>
                  </dd>
                </div>
              </div>

              <div className="py-4 flex items-start gap-3.5">
                <Clock className="h-4 w-4 text-[#1F1F1F] mt-1 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <dt className="text-xs font-medium text-[#707070]">Jam Operasional</dt>
                  <dd className="mt-0.5 font-medium text-[#1F1F1F]">{settings.contactHours}</dd>
                </div>
              </div>

              <div className="py-4 flex items-start gap-3.5">
                <MapPin className="h-4 w-4 text-[#1F1F1F] mt-1 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <dt className="text-xs font-medium text-[#707070]">Studio &amp; Pengiriman</dt>
                  <dd className="mt-0.5 text-[#1F1F1F] leading-relaxed">{settings.contactAddress}</dd>
                </div>
              </div>
            </dl>

            <div className="rounded-2xl border border-[#E1E1E1] bg-[#F5F5F5] overflow-hidden">
              {mapInfo.embedUrl && !offline && !mapLoadFailed ? (
                <div className="relative aspect-[16/10] w-full bg-[#EFEFF0] border-b border-[#E1E1E1]">
                  <iframe
                    src={mapInfo.embedUrl}
                    title={`Peta lokasi ${settings.storeName || 'FAZCH'} Studio`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    onError={() => setMapLoadFailed(true)}
                    className="h-full w-full border-0"
                  />
                </div>
              ) : (
                <div className="border-b border-[#E1E1E1] bg-[#FAFAFA] px-5 py-5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#1F1F1F]">
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {offline ? 'Peta tidak tersedia saat offline' : 'Pratinjau peta belum tersedia'}
                    </span>
                  </div>
                  <p className="text-xs text-[#4B4B4B] leading-relaxed [overflow-wrap:anywhere]">
                    {settings.contactAddress || 'Alamat studio belum dikonfigurasi.'}
                  </p>
                </div>
              )}

              <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-semibold text-[#1F1F1F] truncate">
                    {settings.storeName ? `${settings.storeName} Studio` : 'FAZCH Studio'}
                  </p>
                  <p className="text-xs text-[#707070] mt-0.5 leading-relaxed [overflow-wrap:anywhere]">
                    {settings.contactAddress || 'Alamat studio belum dikonfigurasi'}
                  </p>
                </div>
                {mapInfo.openUrl && (
                  <a
                    href={mapInfo.openUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[44px] px-5 rounded-full bg-white border border-[#E1E1E1] hover:border-[#1F1F1F] text-xs font-semibold text-[#1F1F1F] inline-flex items-center gap-2 transition-colors shrink-0"
                  >
                    <span>Buka Google Maps</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right: Quick WhatsApp Message Form */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl bg-[#FAFAFA] p-6 sm:p-8 lg:p-10 space-y-6">
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-semibold text-[#1F1F1F]">
                  Kirim Pesan Cepat ke WhatsApp
                </h2>
                <p className="text-sm text-[#707070]">
                  Isi pertanyaan singkat di bawah, lalu lanjutkan obrolan langsung di WhatsApp tim kami.
                </p>
              </div>

              <form onSubmit={handleQuickWhatsappSubmit} noValidate className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                      Nama Lengkap
                    </label>
                    <input
                      id="contact-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={senderName}
                      onChange={(e) => {
                        setSenderName(e.target.value);
                        if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      aria-invalid={Boolean(formErrors.name)}
                      aria-describedby={formErrors.name ? 'contact-name-err' : undefined}
                      placeholder="Contoh: Ahmad Fauzi…"
                      className={`w-full h-11 px-4 rounded-xl bg-white text-sm text-[#1F1F1F] placeholder:text-[#707070] border transition-colors ${
                        formErrors.name
                          ? 'border-[#C62828]'
                          : 'border-[#D9D9D9] focus:border-[#1F1F1F]'
                      }`}
                    />
                    {formErrors.name && (
                      <p id="contact-name-err" role="alert" className="mt-1.5 text-xs text-[#C62828]">
                        {formErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-topic" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                      Topik Pertanyaan
                    </label>
                    <select
                      id="contact-topic"
                      name="topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-white border border-[#D9D9D9] focus:border-[#1F1F1F] text-sm text-[#1F1F1F]"
                    >
                      {CONTACT_TOPICS.map((t) => (
                        <option key={t} value={t} className="bg-white text-[#1F1F1F]">
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                    Pesan kamu
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={4}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (formErrors.message) setFormErrors((prev) => ({ ...prev, message: undefined }));
                    }}
                    aria-invalid={Boolean(formErrors.message)}
                    aria-describedby={formErrors.message ? 'contact-message-err' : undefined}
                    placeholder="Tuliskan nama produk, ukuran yang ditanyakan, atau nomor pesanan…"
                    className={`w-full px-4 py-3 rounded-xl bg-white text-sm text-[#1F1F1F] placeholder:text-[#707070] border transition-colors ${
                      formErrors.message
                        ? 'border-[#C62828]'
                        : 'border-[#D9D9D9] focus:border-[#1F1F1F]'
                    }`}
                  />
                  {formErrors.message && (
                    <p id="contact-message-err" role="alert" className="mt-1.5 text-xs text-[#C62828]">
                      {formErrors.message}
                    </p>
                  )}
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-4">
                  <Button type="submit" variant="primary" size="lg">
                    Kirim via WhatsApp
                  </Button>
                  {lastWaUrl && (
                    <a
                      href={lastWaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[44px] inline-flex items-center text-xs font-semibold text-[#1F1F1F] underline underline-offset-4"
                    >
                      Buka Tautan WhatsApp Secara Manual
                    </a>
                  )}
                </div>
              </form>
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
            Nama penerima, nomor WhatsApp, dan alamat pengiriman yang kamu masukkan saat checkout digunakan semata-mata untuk memproses pesanan, verifikasi pelacakan pesanan, serta pengiriman informasi nomor resi. Kami tidak mengirimkan pesan promosi ke nomor WhatsApp kamu tanpa persetujuan terpisah.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
            2. Penyimpanan Data Lokal di Perangkat &amp; Wishlist Akun
          </h2>
          <p>
            Untuk kenyamanan belanja tanpa wajib membuat akun, FAZCH menyimpan keranjang belanja, daftar produk terakhir dilihat, serta draf alamat kamu di penyimpanan lokal browser (<code>fazch:v1:*</code>). Daftar wishlist baru disimpan pada akun setelah kamu Masuk; apabila perangkat masih menyimpan data wishlist lokal lama, sistem menggabungkannya secara aman saat kamu masuk atau menghapusnya saat kamu membersihkan data perangkat. Kami tidak pernah menyimpan data pembayaran (nomor kartu, PIN, atau kredensial bank) di perangkat kamu.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
            3. Analitik Tanpa Data Pribadi
          </h2>
          <p>
            Data analitik toko hanya mencatat peristiwa navigasi dan pembelian secara agregat tanpa menyertakan nama, nomor WhatsApp, email, ataupun alamat kamu.
          </p>
        </section>

        <div className="pt-4 border-t border-[#E1E1E1]">
          <Button
            variant="secondary"
            size="sm"
            className="max-w-full"
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              setConfirmClearOpen(true);
            }}
          >
            <span className="whitespace-normal text-center">Hapus Semua Data Tersimpan di Perangkat Ini</span>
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
            Pencarian atau halaman yang kamu tuju tidak bisa ditemukan saat ini.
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
