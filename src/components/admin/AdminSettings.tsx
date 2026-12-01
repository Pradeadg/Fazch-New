import React, { useState } from 'react';
import { Edit3, Shield, Trash2, Upload } from 'lucide-react';
import { formatDateIndo } from '../../utils/format';
import type { AdminUserSummary, FaqItem, SiteSettings } from '../../types/fazch';
import { IMAGE_PRESETS, uploadAdminMedia } from './adminTypes';
import { Button, ConfirmDialog, SafeImage } from '../ui/Primitives';

interface AdminSettingsProps {
  settings: SiteSettings;
  faqs: FaqItem[];
  users: AdminUserSummary[];
  adminToken: string;
  onSaveSettings: (patch: Partial<SiteSettings>) => Promise<boolean>;
  onSaveFaq: (
    payload: { question: string; answer: string; sortOrder: number; isActive: boolean },
    existingId?: string
  ) => Promise<boolean>;
  onDeleteFaq: (id: string) => Promise<void>;
  onUpdateUserRole: (userId: string, role: 'user' | 'admin') => Promise<void>;
}

export function AdminSettings({
  settings,
  faqs,
  users,
  adminToken,
  onSaveSettings,
  onSaveFaq,
  onDeleteFaq,
  onUpdateUserRole,
}: AdminSettingsProps) {
  const [subTab, setSubTab] = useState<'store' | 'editorial' | 'faq' | 'users'>('store');
  const [deleteFaqTarget, setDeleteFaqTarget] = useState<FaqItem | null>(null);
  const [deletingFaq, setDeletingFaq] = useState(false);

  // Announcement & Material Craftsmanship state
  const [announcementText, setAnnouncementText] = useState(settings.announcementText || '');
  const [matEyebrow, setMatEyebrow] = useState(
    settings.materialHighlight?.eyebrow || 'Material & Jahitan Studio FAZCH'
  );
  const [matTitle, setMatTitle] = useState(
    settings.materialHighlight?.title || 'Serat Alami Bernapas untuk Iklim Tropis'
  );
  const [matSubtitle, setMatSubtitle] = useState(settings.materialHighlight?.subtitle || '');
  const [matBody, setMatBody] = useState(settings.materialHighlight?.body || '');
  const [matImageUrl, setMatImageUrl] = useState(
    settings.materialHighlight?.imageUrl || IMAGE_PRESETS[3].url
  );
  const [matHighlightsText, setMatHighlightsText] = useState(
    (settings.materialHighlight?.highlights || []).join('\n')
  );
  const [matCtaLabel, setMatCtaLabel] = useState(
    settings.materialHighlight?.ctaLabel || 'Pelajari Filosofi Bahan'
  );
  const [matCtaUrl, setMatCtaUrl] = useState(settings.materialHighlight?.ctaUrl || '/tentang');
  const [uploadingMat, setUploadingMat] = useState(false);
  const [savingEditorial, setSavingEditorial] = useState(false);

  // Store Settings state
  const [freeEnabled, setFreeEnabled] = useState(settings.freeShippingEnabled);
  const [freeThreshold, setFreeThreshold] = useState(String(settings.freeShippingThreshold));
  const [exchangeEnabled, setExchangeEnabled] = useState(settings.exchangePolicyEnabled);
  const [exchangeDays, setExchangeDays] = useState(String(settings.exchangePolicyDays));
  const [exchangeSummary, setExchangeSummary] = useState(settings.exchangePolicySummary);
  const [exchangeTerms, setExchangeTerms] = useState(settings.exchangePolicyTerms);
  const [shippingMode, setShippingMode] = useState<'mock' | 'biteship' | 'rajaongkir'>(
    settings.shippingProviderMode ?? 'mock'
  );
  const [contactWhatsapp, setContactWhatsapp] = useState(settings.contactWhatsapp);
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [contactAddress, setContactAddress] = useState(settings.contactAddress);
  const [contactHours, setContactHours] = useState(settings.contactHours);
  const [contactMapUrl, setContactMapUrl] = useState(settings.contactMapUrl || '');
  const [savingSettings, setSavingSettings] = useState(false);

  // FAQ state
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqOrder, setFaqOrder] = useState('1');
  const [faqActive, setFaqActive] = useState(true);
  const [savingFaq, setSavingFaq] = useState(false);

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings({
        freeShippingEnabled: freeEnabled,
        freeShippingThreshold: Number(freeThreshold) || 0,
        exchangePolicyEnabled: exchangeEnabled,
        exchangePolicyDays: Math.max(1, Number(exchangeDays) || 7),
        exchangePolicySummary: exchangeSummary.trim(),
        exchangePolicyTerms: exchangeTerms.trim(),
        shippingProviderMode: shippingMode,
        contactWhatsapp: contactWhatsapp.trim(),
        contactEmail: contactEmail.trim(),
        contactAddress: contactAddress.trim(),
        contactHours: contactHours.trim(),
        contactMapUrl: contactMapUrl.trim(),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const resetFaq = () => {
    setEditingFaqId(null);
    setFaqQ('');
    setFaqA('');
    setFaqOrder(String(faqs.length + 1));
    setFaqActive(true);
  };

  const handleFaqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFaq(true);
    try {
      const ok = await onSaveFaq(
        {
          question: faqQ.trim(),
          answer: faqA.trim(),
          sortOrder: Number(faqOrder) || 1,
          isActive: faqActive,
        },
        editingFaqId ?? undefined
      );
      if (ok) resetFaq();
    } finally {
      setSavingFaq(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
          Pengaturan Toko, FAQ &amp; Users
        </h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Konfigurasi keputusan default D1–D3 (free ongkir, kebijakan tukar ukuran, adapter kurir), FAQ, dan peran admin.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'store' as const, label: 'Toko & Pengiriman (D1–D3)' },
          { id: 'editorial' as const, label: 'Announcement & Material' },
          { id: 'faq' as const, label: `FAQ (${faqs.length})` },
          { id: 'users' as const, label: `Users & Role (${users.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[38px] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              subTab === t.id
                ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                : 'bg-white border border-[#E1E1E1] text-[#4B4B4B] hover:border-[#1F1F1F]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Store Settings */}
      {subTab === 'store' && (
        <form
          onSubmit={handleSaveStore}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-6 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Ongkir, Tukar Ukuran &amp; Adapter Kurir
            </h2>

            <div className="rounded-xl bg-[#F5F5F5] p-3.5 space-y-2.5">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-[#1F1F1F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={freeEnabled}
                  onChange={(e) => setFreeEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#1F1F1F]"
                />
                <span>Aktifkan Progress &amp; Ambang Free Ongkir (D1)</span>
              </label>
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">
                  Ambang Free Ongkir (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={freeThreshold}
                  onChange={(e) => setFreeThreshold(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#F5F5F5] p-3.5 space-y-2.5">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-[#1F1F1F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={exchangeEnabled}
                  onChange={(e) => setExchangeEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#1F1F1F]"
                />
                <span>Tampilkan Badge Kebijakan Tukar Ukuran di PDP (D2)</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-[#403F3F] mb-1">Hari</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={exchangeDays}
                    onChange={(e) => setExchangeDays(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#403F3F] mb-1">
                    Label Ringkas PDP
                  </label>
                  <input
                    value={exchangeSummary}
                    onChange={(e) => setExchangeSummary(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={exchangeTerms}
                onChange={(e) => setExchangeTerms(e.target.value)}
                placeholder="Syarat klaim tukar ukuran..."
                className="w-full p-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">
                Adapter Penyedia Ongkir Default (D3)
              </label>
              <select
                value={shippingMode}
                onChange={(e) => setShippingMode(e.target.value as typeof shippingMode)}
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
              >
                <option value="mock">Mock IndonesiaShippingProvider (Staging / Default)</option>
                <option value="biteship">Biteship Adapter (Siap Integrasi Kunci API)</option>
                <option value="rajaongkir">RajaOngkir Adapter (Siap Integrasi Kunci API)</option>
              </select>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Kontak, Alamat &amp; Peta Toko
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">
                  WhatsApp CS (tanpa +)
                </label>
                <input
                  required
                  value={contactWhatsapp}
                  onChange={(e) => setContactWhatsapp(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">
                  Email Toko
                </label>
                <input
                  required
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">
                Jam Operasional
              </label>
              <input
                value={contactHours}
                onChange={(e) => setContactHours(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">
                Alamat Lengkap Studio
              </label>
              <textarea
                rows={2}
                value={contactAddress}
                onChange={(e) => setContactAddress(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">
                Tautan Google Maps
              </label>
              <input
                value={contactMapUrl}
                onChange={(e) => setContactMapUrl(e.target.value)}
                placeholder="https://maps.google.com/?q=..."
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-xs font-mono"
              />
            </div>

            <Button type="submit" variant="primary" size="md" fullWidth loading={savingSettings}>
              Simpan Pengaturan Toko
            </Button>
          </div>
        </form>
      )}

      {/* 1B. Announcement Bar & Material Craftsmanship */}
      {subTab === 'editorial' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingEditorial(true);
            try {
              const highlights = matHighlightsText
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean)
                .slice(0, 5);
              await onSaveSettings({
                announcementText: announcementText.trim(),
                materialHighlight: {
                  eyebrow: matEyebrow.trim(),
                  title: matTitle.trim(),
                  subtitle: matSubtitle.trim(),
                  body: matBody.trim(),
                  imageUrl: matImageUrl.trim(),
                  highlights: highlights.length > 0 ? highlights : ['Katun Linen pilihan yang sejuk'],
                  ctaLabel: matCtaLabel.trim(),
                  ctaUrl: matCtaUrl.trim().startsWith('/') ? matCtaUrl.trim() : '/tentang',
                },
              });
            } finally {
              setSavingEditorial(false);
            }
          }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Announcement Bar (Top Chrome)
              </h2>
              <p className="text-xs text-[#707070] mt-1">
                Bar pengumuman tipis #1F1F1F di atas Header. Kosongkan untuk menampilkan teks otomatis dari ambang free ongkir (D1).
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">
                Teks Pengumuman Kustom (opsional)
              </label>
              <input
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="Kosongkan untuk otomatis dari ambang free ongkir D1"
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div className="pt-3 border-t border-[#EEEEEE] space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#403F3F]">Foto Seksi Material</label>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] underline cursor-pointer">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingMat ? 'Mengunggah…' : 'Upload File'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setUploadingMat(true);
                      try {
                        const { url } = await uploadAdminMedia(file, adminToken);
                        setMatImageUrl(url);
                      } finally {
                        setUploadingMat(false);
                      }
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F5F5F5] border border-[#E1E1E1]">
                <SafeImage
                  src={matImageUrl}
                  alt={matTitle}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <select
                value={IMAGE_PRESETS.some((p) => p.url === matImageUrl) ? matImageUrl : ''}
                onChange={(e) => {
                  if (e.target.value) setMatImageUrl(e.target.value);
                }}
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-xs"
              >
                <option value="">Pilih preset studio atau masukkan URL…</option>
                {IMAGE_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                required
                value={matImageUrl}
                onChange={(e) => setMatImageUrl(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#EEEEEE] text-xs font-mono"
              />
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Blok Value &amp; Material Craftsmanship (Home Blok 4)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">Eyebrow</label>
                <input
                  required
                  value={matEyebrow}
                  onChange={(e) => setMatEyebrow(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">Judul Utama</label>
                <input
                  required
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">Subjudul</label>
              <textarea
                required
                rows={2}
                value={matSubtitle}
                onChange={(e) => setMatSubtitle(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">Paragraf Penjelasan</label>
              <textarea
                required
                rows={3}
                value={matBody}
                onChange={(e) => setMatBody(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#403F3F] mb-1">
                Poin Keunggulan (satu poin per baris, maks. 5)
              </label>
              <textarea
                required
                rows={3}
                value={matHighlightsText}
                onChange={(e) => setMatHighlightsText(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">Label CTA</label>
                <input
                  required
                  value={matCtaLabel}
                  onChange={(e) => setMatCtaLabel(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">URL Tujuan CTA</label>
                <input
                  required
                  value={matCtaUrl}
                  onChange={(e) => setMatCtaUrl(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm font-mono"
                />
              </div>
            </div>

            <Button type="submit" variant="primary" size="md" fullWidth loading={savingEditorial}>
              Simpan Konten Announcement &amp; Material
            </Button>
          </div>
        </form>
      )}

      {/* 2. FAQ CRUD */}
      {subTab === 'faq' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleFaqSubmit}
            className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                {editingFaqId ? 'Edit FAQ' : 'Tambah FAQ Baru'}
              </h2>
              {editingFaqId && (
                <Button type="button" variant="ghost" size="sm" onClick={resetFaq}>
                  Batal
                </Button>
              )}
            </div>
            <input
              required
              value={faqQ}
              onChange={(e) => setFaqQ(e.target.value)}
              placeholder="Pertanyaan FAQ"
              className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
            />
            <textarea
              required
              rows={3}
              value={faqA}
              onChange={(e) => setFaqA(e.target.value)}
              placeholder="Jawaban lengkap FAQ"
              className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
            />
            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-medium text-[#403F3F] mb-1">Urutan</label>
                <input
                  type="number"
                  min={0}
                  value={faqOrder}
                  onChange={(e) => setFaqOrder(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm tabular-nums"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={faqActive}
                  onChange={(e) => setFaqActive(e.target.checked)}
                  className="h-4 w-4 accent-[#1F1F1F]"
                />
                <span>Aktif</span>
              </label>
            </div>
            <Button type="submit" variant="primary" size="sm" fullWidth loading={savingFaq}>
              {editingFaqId ? 'Simpan Perubahan FAQ' : 'Tambah FAQ'}
            </Button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {faqs.map((f) => (
              <div
                key={f.id}
                className="rounded-2xl border border-[#E1E1E1] bg-white p-4 flex items-start justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-[#1F1F1F]">{f.question}</p>
                    {!f.isActive && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F5F5F5] text-[#707070]">
                        Nonaktif
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4B4B4B] mt-1 leading-relaxed">{f.answer}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingFaqId(f.id);
                      setFaqQ(f.question);
                      setFaqA(f.answer);
                      setFaqOrder(String(f.sortOrder));
                      setFaqActive(f.isActive);
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteFaqTarget(f)}
                    aria-label={`Hapus FAQ ${f.question}`}
                    className="h-11 w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Users & Role Management */}
      {subTab === 'users' && (
        <div className="rounded-2xl border border-[#E1E1E1] bg-white overflow-hidden">
          <div className="p-5 border-b border-[#E1E1E1] flex items-center gap-2.5">
            <Shield className="h-4 w-4 text-[#1F1F1F]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F1F1F]">
                Kelola Peran Pengguna (`profiles.role`)
              </h2>
              <p className="text-xs text-[#707070]">
                Pengguna yang mendaftar di storefront muncul di sini dan dapat diberi atau dicabut akses role admin.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F5F5] border-b border-[#E1E1E1]">
                <tr>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Nama</th>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Email &amp; WA</th>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Terdaftar</th>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Role</th>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F] text-right">
                    Ubah Role
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E1E1]">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-[#707070]">
                      Belum ada pengguna terdaftar (pesanan tamu tetap tercatat di menu Pelanggan).
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-medium text-[#1F1F1F]">{u.fullName}</td>
                      <td className="py-3 px-4 text-xs text-[#4B4B4B]">
                        <p>{u.email}</p>
                        <p className="text-[#707070] tabular-nums">{u.phone}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#707070]">
                        {formatDateIndo(u.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            u.role === 'admin'
                              ? 'bg-[#1F1F1F] text-[#FAFAFA] border-[#1F1F1F]'
                              : 'bg-[#F5F5F5] text-[#4B4B4B] border-[#E1E1E1]'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            void onUpdateUserRole(u.id, u.role === 'admin' ? 'user' : 'admin')
                          }
                        >
                          {u.role === 'admin' ? 'Jadikan User' : 'Jadikan Admin'}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteFaqTarget)}
        onClose={() => setDeleteFaqTarget(null)}
        title="Hapus FAQ?"
        description={`Pertanyaan "${deleteFaqTarget?.question || ''}" akan dihapus dari halaman Tentang Kami.`}
        confirmLabel="Ya, Hapus FAQ"
        loading={deletingFaq}
        onConfirm={async () => {
          if (!deleteFaqTarget) return;
          setDeletingFaq(true);
          try {
            await onDeleteFaq(deleteFaqTarget.id);
          } finally {
            setDeletingFaq(false);
            setDeleteFaqTarget(null);
          }
        }}
      />
    </div>
  );
}
