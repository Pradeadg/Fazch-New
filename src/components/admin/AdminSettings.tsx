import React, { useEffect, useState } from 'react';
import { Edit3, Shield, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatDateIndo } from '../../utils/format';
import type { AdminUserSummary, FaqItem, SiteSettings } from '../../types/fazch';
import { IMAGE_PRESETS } from './adminTypes';
import { AdminMediaUploader } from './AdminMediaUploader';
import { Button, ConfirmDialog } from '../ui/Primitives';
import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

interface AdminSettingsProps {
  settings: SiteSettings;
  faqs: FaqItem[];
  users: AdminUserSummary[];
  adminToken: string;
  onDirtyChange?: (dirty: boolean) => void;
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
  onDirtyChange,
  onSaveSettings,
  onSaveFaq,
  onDeleteFaq,
  onUpdateUserRole,
}: AdminSettingsProps) {
  const { showToast } = useStore();
  const [subTab, setSubTab] = useState<'store' | 'editorial' | 'faq' | 'users'>('store');
  const [deleteFaqTarget, setDeleteFaqTarget] = useState<FaqItem | null>(null);
  const [deletingFaq, setDeletingFaq] = useState(false);

  // Announcement & Material Highlights state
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
  const [faqOrder, setFaqOrder] = useState(String(faqs.length + 1));
  const [faqActive, setFaqActive] = useState(true);
  const [savingFaq, setSavingFaq] = useState(false);

  const storeSnapshot = JSON.stringify({
    freeEnabled,
    freeThreshold,
    exchangeEnabled,
    exchangeDays,
    exchangeSummary,
    exchangeTerms,
    shippingMode,
    contactWhatsapp,
    contactEmail,
    contactAddress,
    contactHours,
    contactMapUrl,
  });
  const storeBaseline = JSON.stringify({
    freeEnabled: settings.freeShippingEnabled,
    freeThreshold: String(settings.freeShippingThreshold),
    exchangeEnabled: settings.exchangePolicyEnabled,
    exchangeDays: String(settings.exchangePolicyDays),
    exchangeSummary: settings.exchangePolicySummary,
    exchangeTerms: settings.exchangePolicyTerms,
    shippingMode: settings.shippingProviderMode ?? 'mock',
    contactWhatsapp: settings.contactWhatsapp,
    contactEmail: settings.contactEmail,
    contactAddress: settings.contactAddress,
    contactHours: settings.contactHours,
    contactMapUrl: settings.contactMapUrl || '',
  });
  const isStoreDirty = storeSnapshot !== storeBaseline;

  const editorialSnapshot = JSON.stringify({
    announcementText,
    matEyebrow,
    matTitle,
    matSubtitle,
    matBody,
    matImageUrl,
    matHighlightsText,
    matCtaLabel,
    matCtaUrl,
  });
  const editorialBaseline = JSON.stringify({
    announcementText: settings.announcementText || '',
    matEyebrow: settings.materialHighlight?.eyebrow || 'Material & Jahitan Studio FAZCH',
    matTitle: settings.materialHighlight?.title || 'Serat Alami Bernapas untuk Iklim Tropis',
    matSubtitle: settings.materialHighlight?.subtitle || '',
    matBody: settings.materialHighlight?.body || '',
    matImageUrl: settings.materialHighlight?.imageUrl || IMAGE_PRESETS[3].url,
    matHighlightsText: (settings.materialHighlight?.highlights || []).join('\n'),
    matCtaLabel: settings.materialHighlight?.ctaLabel || 'Pelajari Filosofi Bahan',
    matCtaUrl: settings.materialHighlight?.ctaUrl || '/tentang',
  });
  const isEditorialDirty = editorialSnapshot !== editorialBaseline;

  const faqSnapshot = JSON.stringify({
    editingFaqId,
    faqQ,
    faqA,
    faqOrder,
    faqActive,
  });
  const [faqBaseline, setFaqBaseline] = useState(faqSnapshot);
  const isFaqDirty = faqSnapshot !== faqBaseline;

  const isAnyDirty = isStoreDirty || isEditorialDirty || isFaqDirty;

  useEffect(() => {
    onDirtyChange?.(isAnyDirty);
  }, [isAnyDirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  const { confirmDiscard, DiscardDialog } = useUnsavedChangesGuard({ isDirty: isAnyDirty });

  const resetStoreFields = () => {
    setFreeEnabled(settings.freeShippingEnabled);
    setFreeThreshold(String(settings.freeShippingThreshold));
    setExchangeEnabled(settings.exchangePolicyEnabled);
    setExchangeDays(String(settings.exchangePolicyDays));
    setExchangeSummary(settings.exchangePolicySummary);
    setExchangeTerms(settings.exchangePolicyTerms);
    setShippingMode(settings.shippingProviderMode ?? 'mock');
    setContactWhatsapp(settings.contactWhatsapp);
    setContactEmail(settings.contactEmail);
    setContactAddress(settings.contactAddress);
    setContactHours(settings.contactHours);
    setContactMapUrl(settings.contactMapUrl || '');
  };

  const resetEditorialFields = () => {
    setAnnouncementText(settings.announcementText || '');
    setMatEyebrow(settings.materialHighlight?.eyebrow || 'Material & Jahitan Studio FAZCH');
    setMatTitle(settings.materialHighlight?.title || 'Serat Alami Bernapas untuk Iklim Tropis');
    setMatSubtitle(settings.materialHighlight?.subtitle || '');
    setMatBody(settings.materialHighlight?.body || '');
    setMatImageUrl(settings.materialHighlight?.imageUrl || IMAGE_PRESETS[3].url);
    setMatHighlightsText((settings.materialHighlight?.highlights || []).join('\n'));
    setMatCtaLabel(settings.materialHighlight?.ctaLabel || 'Pelajari Filosofi Bahan');
    setMatCtaUrl(settings.materialHighlight?.ctaUrl || '/tentang');
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const nextThreshold = Number(freeThreshold) || 0;
      const nextDays = Math.max(1, Number(exchangeDays) || 7);
      const ok = await onSaveSettings({
        freeShippingEnabled: freeEnabled,
        freeShippingThreshold: nextThreshold,
        exchangePolicyEnabled: exchangeEnabled,
        exchangePolicyDays: nextDays,
        exchangePolicySummary: exchangeSummary.trim(),
        exchangePolicyTerms: exchangeTerms.trim(),
        shippingProviderMode: shippingMode,
        contactWhatsapp: contactWhatsapp.trim(),
        contactEmail: contactEmail.trim(),
        contactAddress: contactAddress.trim(),
        contactHours: contactHours.trim(),
        contactMapUrl: contactMapUrl.trim(),
      });
      if (ok) {
        setFreeThreshold(String(nextThreshold));
        setExchangeDays(String(nextDays));
        setExchangeSummary(exchangeSummary.trim());
        setExchangeTerms(exchangeTerms.trim());
        setContactWhatsapp(contactWhatsapp.trim());
        setContactEmail(contactEmail.trim());
        setContactAddress(contactAddress.trim());
        setContactHours(contactHours.trim());
        setContactMapUrl(contactMapUrl.trim());
      }
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan pengaturan toko. Periksa koneksi lalu coba lagi.',
        'error'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const resetFaq = () => {
    const nextOrder = String(faqs.length + 1);
    setEditingFaqId(null);
    setFaqQ('');
    setFaqA('');
    setFaqOrder(nextOrder);
    setFaqActive(true);
    setFaqBaseline(
      JSON.stringify({
        editingFaqId: null,
        faqQ: '',
        faqA: '',
        faqOrder: nextOrder,
        faqActive: true,
      })
    );
  };

  const startEditFaq = (f: FaqItem) => {
    const nextOrder = String(f.sortOrder);
    setEditingFaqId(f.id);
    setFaqQ(f.question);
    setFaqA(f.answer);
    setFaqOrder(nextOrder);
    setFaqActive(f.isActive);
    setFaqBaseline(
      JSON.stringify({
        editingFaqId: f.id,
        faqQ: f.question,
        faqA: f.answer,
        faqOrder: nextOrder,
        faqActive: f.isActive,
      })
    );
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
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan tanya jawab. Periksa koneksi lalu coba lagi.',
        'error'
      );
    } finally {
      setSavingFaq(false);
    }
  };

  const handleSwitchSubTab = (nextTab: 'store' | 'editorial' | 'faq' | 'users') => {
    if (nextTab === subTab) return;
    const currentDirty =
      (subTab === 'store' && isStoreDirty) ||
      (subTab === 'editorial' && isEditorialDirty) ||
      (subTab === 'faq' && isFaqDirty);
    if (!currentDirty) {
      setSubTab(nextTab);
      return;
    }
    confirmDiscard(() => {
      if (subTab === 'store') resetStoreFields();
      else if (subTab === 'editorial') resetEditorialFields();
      else if (subTab === 'faq') resetFaq();
      setSubTab(nextTab);
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Pengaturan Toko</h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Atur promo gratis ongkir, kebijakan tukar ukuran, pengiriman, pengumuman, tanya jawab, dan tim admin.
        </p>
      </div>

      {/* Sub-tabs */}
      <div role="tablist" aria-label="Kategori pengaturan toko" className="flex flex-wrap gap-2">
        {[
          { id: 'store' as const, label: 'Toko & Ongkir' },
          { id: 'editorial' as const, label: 'Pengumuman & Bahan' },
          { id: 'faq' as const, label: `Tanya Jawab (${faqs.length})` },
          { id: 'users' as const, label: `Tim Admin (${users.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={subTab === t.id}
            onClick={() => handleSwitchSubTab(t.id)}
            className={`min-h-11 px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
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
              Ongkos Kirim &amp; Tukar Ukuran
            </h2>

            <div className="rounded-xl bg-[#F5F5F5] p-3.5 space-y-2.5">
              <label className="min-h-11 flex items-center gap-2.5 text-sm font-semibold text-[#1F1F1F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={freeEnabled}
                  onChange={(e) => setFreeEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#1F1F1F]"
                />
                <span>Aktifkan Gratis Ongkir</span>
              </label>
              <div>
                <label
                  htmlFor="set-free-threshold"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  Minimum Belanja Gratis Ongkir (Rp)
                </label>
                <input
                  id="set-free-threshold"
                  type="number"
                  min={0}
                  value={freeThreshold}
                  onChange={(e) => setFreeThreshold(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#F5F5F5] p-3.5 space-y-2.5">
              <label className="min-h-11 flex items-center gap-2.5 text-sm font-semibold text-[#1F1F1F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={exchangeEnabled}
                  onChange={(e) => setExchangeEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#1F1F1F]"
                />
                <span>Tampilkan Info Tukar Ukuran di Halaman Produk</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="set-exchange-days"
                    className="block text-xs font-medium text-[#403F3F] mb-1"
                  >
                    Batas Hari
                  </label>
                  <input
                    id="set-exchange-days"
                    type="number"
                    min={1}
                    max={30}
                    value={exchangeDays}
                    onChange={(e) => setExchangeDays(e.target.value)}
                    className="w-full min-h-11 h-11 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
                  />
                </div>
                <div className="col-span-2">
                  <label
                    htmlFor="set-exchange-summary"
                    className="block text-xs font-medium text-[#403F3F] mb-1"
                  >
                    Ringkasan di Halaman Produk
                  </label>
                  <input
                    id="set-exchange-summary"
                    value={exchangeSummary}
                    onChange={(e) => setExchangeSummary(e.target.value)}
                    className="w-full min-h-11 h-11 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="set-exchange-terms"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  Syarat Tukar Ukuran
                </label>
                <textarea
                  id="set-exchange-terms"
                  rows={2}
                  value={exchangeTerms}
                  onChange={(e) => setExchangeTerms(e.target.value)}
                  placeholder="Jelaskan syarat pengajuan tukar ukuran…"
                  className="w-full p-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="set-shipping-mode"
                className="block text-xs font-medium text-[#403F3F] mb-1"
              >
                Layanan Hitung Ongkos Kirim
              </label>
              <select
                id="set-shipping-mode"
                value={shippingMode}
                onChange={(e) => setShippingMode(e.target.value as typeof shippingMode)}
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
              >
                <option value="mock">Tarif Standar Bawaan Toko</option>
                <option value="biteship">Biteship (Tarif Kurir Otomatis)</option>
                <option value="rajaongkir">RajaOngkir (Tarif Kurir Otomatis)</option>
              </select>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Kontak &amp; Lokasi Toko
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="set-wa"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  WhatsApp Layanan Pelanggan (tanpa tanda +)
                </label>
                <input
                  id="set-wa"
                  required
                  value={contactWhatsapp}
                  onChange={(e) => setContactWhatsapp(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="set-email"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  Email Toko
                </label>
                <input
                  id="set-email"
                  required
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-hours" className="block text-xs font-medium text-[#403F3F] mb-1">
                Jam Operasional
              </label>
              <input
                id="set-hours"
                value={contactHours}
                onChange={(e) => setContactHours(e.target.value)}
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div>
              <label htmlFor="set-address" className="block text-xs font-medium text-[#403F3F] mb-1">
                Alamat Lengkap Studio
              </label>
              <textarea
                id="set-address"
                rows={2}
                value={contactAddress}
                onChange={(e) => setContactAddress(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div>
              <label htmlFor="set-map" className="block text-xs font-medium text-[#403F3F] mb-1">
                Tautan Google Maps
              </label>
              <input
                id="set-map"
                value={contactMapUrl}
                onChange={(e) => setContactMapUrl(e.target.value)}
                placeholder="https://maps.google.com/?q=…"
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F]"
              />
            </div>

            <Button type="submit" variant="primary" size="md" fullWidth loading={savingSettings}>
              Simpan Pengaturan Toko
            </Button>
          </div>
        </form>
      )}

      {/* 1B. Announcement & Material Highlights */}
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
              const nextHighlights =
                highlights.length > 0 ? highlights : ['Katun Linen pilihan yang sejuk'];
              const nextCtaUrl = matCtaUrl.trim().startsWith('/') ? matCtaUrl.trim() : '/tentang';
              const ok = await onSaveSettings({
                announcementText: announcementText.trim(),
                materialHighlight: {
                  eyebrow: matEyebrow.trim(),
                  title: matTitle.trim(),
                  subtitle: matSubtitle.trim(),
                  body: matBody.trim(),
                  imageUrl: matImageUrl.trim(),
                  highlights: nextHighlights,
                  ctaLabel: matCtaLabel.trim(),
                  ctaUrl: nextCtaUrl,
                },
              });
              if (ok) {
                setAnnouncementText(announcementText.trim());
                setMatEyebrow(matEyebrow.trim());
                setMatTitle(matTitle.trim());
                setMatSubtitle(matSubtitle.trim());
                setMatBody(matBody.trim());
                setMatImageUrl(matImageUrl.trim());
                setMatHighlightsText(nextHighlights.join('\n'));
                setMatCtaLabel(matCtaLabel.trim());
                setMatCtaUrl(nextCtaUrl);
              }
            } catch (err) {
              showToast(
                err instanceof Error
                  ? err.message
                  : 'Gagal menyimpan pengumuman & info bahan. Periksa koneksi lalu coba lagi.',
                'error'
              );
            } finally {
              setSavingEditorial(false);
            }
          }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Bilah Pengumuman Atas
              </h2>
              <p className="text-xs text-[#707070] mt-1">
                Teks tipis di bagian paling atas halaman toko. Kosongkan jika ingin menampilkan info gratis ongkir secara otomatis.
              </p>
            </div>
            <div>
              <label
                htmlFor="set-announcement"
                className="block text-xs font-medium text-[#403F3F] mb-1"
              >
                Teks Pengumuman Khusus (opsional)
              </label>
              <input
                id="set-announcement"
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="Kosongkan untuk info gratis ongkir otomatis…"
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div className="pt-3 border-t border-[#EEEEEE]">
              <AdminMediaUploader
                label="Foto Bahan & Jahitan"
                aspectRatio="4:3"
                allowAspectSwitch
                imageUrl={matImageUrl}
                onChangeImageUrl={setMatImageUrl}
                adminToken={adminToken}
                required
              />
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Sorotan Bahan &amp; Jahitan (Halaman Tentang Kami)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="mat-eyebrow"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  Label Atas
                </label>
                <input
                  id="mat-eyebrow"
                  required
                  value={matEyebrow}
                  onChange={(e) => setMatEyebrow(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
              <div>
                <label htmlFor="mat-title" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Judul Utama
                </label>
                <input
                  id="mat-title"
                  required
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="mat-subtitle"
                className="block text-xs font-medium text-[#403F3F] mb-1"
              >
                Subjudul
              </label>
              <textarea
                id="mat-subtitle"
                required
                rows={2}
                value={matSubtitle}
                onChange={(e) => setMatSubtitle(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div>
              <label htmlFor="mat-body" className="block text-xs font-medium text-[#403F3F] mb-1">
                Paragraf Penjelasan
              </label>
              <textarea
                id="mat-body"
                required
                rows={3}
                value={matBody}
                onChange={(e) => setMatBody(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="mat-highlights"
                className="block text-xs font-medium text-[#403F3F] mb-1"
              >
                Poin Keunggulan (satu poin per baris, maks. 5)
              </label>
              <textarea
                id="mat-highlights"
                required
                rows={3}
                value={matHighlightsText}
                onChange={(e) => setMatHighlightsText(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="mat-cta-label"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  Teks Tombol
                </label>
                <input
                  id="mat-cta-label"
                  required
                  value={matCtaLabel}
                  onChange={(e) => setMatCtaLabel(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="mat-cta-url"
                  className="block text-xs font-medium text-[#403F3F] mb-1"
                >
                  Halaman Tujuan Tombol
                </label>
                <input
                  id="mat-cta-url"
                  required
                  value={matCtaUrl}
                  onChange={(e) => setMatCtaUrl(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm"
                />
              </div>
            </div>

            <Button type="submit" variant="primary" size="md" fullWidth loading={savingEditorial}>
              Simpan Pengumuman &amp; Info Bahan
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
                {editingFaqId ? 'Ubah Tanya Jawab' : 'Tambah Tanya Jawab'}
              </h2>
              {editingFaqId && (
                <Button type="button" variant="ghost" size="sm" onClick={() => confirmDiscard(resetFaq)}>
                  Batal
                </Button>
              )}
            </div>
            <div>
              <label htmlFor="faq-question" className="block text-xs font-medium text-[#403F3F] mb-1">
                Pertanyaan *
              </label>
              <input
                id="faq-question"
                required
                value={faqQ}
                onChange={(e) => setFaqQ(e.target.value)}
                placeholder="Contoh: Apakah bisa tukar ukuran jika kebesaran?…"
                className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>
            <div>
              <label htmlFor="faq-answer" className="block text-xs font-medium text-[#403F3F] mb-1">
                Jawaban Lengkap *
              </label>
              <textarea
                id="faq-answer"
                required
                rows={3}
                value={faqA}
                onChange={(e) => setFaqA(e.target.value)}
                placeholder="Tulis jawaban yang jelas dan membantu pembeli…"
                className="w-full p-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label htmlFor="faq-order" className="block text-xs font-medium text-[#403F3F] mb-1">
                  Urutan Tampil
                </label>
                <input
                  id="faq-order"
                  type="number"
                  min={0}
                  value={faqOrder}
                  onChange={(e) => setFaqOrder(e.target.value)}
                  className="w-full min-h-11 h-11 px-3 rounded-lg bg-[#EEEEEE] text-sm tabular-nums"
                />
              </div>
              <label className="min-h-11 flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={faqActive}
                  onChange={(e) => setFaqActive(e.target.checked)}
                  className="h-4 w-4 accent-[#1F1F1F]"
                />
                <span>Tampilkan</span>
              </label>
            </div>
            <Button type="submit" variant="primary" size="sm" fullWidth loading={savingFaq}>
              {editingFaqId ? 'Simpan Perubahan' : 'Tambah Tanya Jawab'}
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
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F5F5F5] text-[#707070]">
                        Disembunyikan
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4B4B4B] mt-1 leading-relaxed">{f.answer}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => confirmDiscard(() => startEditFaq(f))}
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteFaqTarget(f)}
                    aria-label={`Hapus pertanyaan ${f.question}`}
                    className="h-11 w-11 min-h-11 min-w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Team & Admin Access Management */}
      {subTab === 'users' && (
        <div className="rounded-2xl border border-[#E1E1E1] bg-white overflow-hidden">
          <div className="p-5 border-b border-[#E1E1E1] flex items-center gap-2.5">
            <Shield className="h-4 w-4 text-[#1F1F1F]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F1F1F]">
                Kelola Tim &amp; Peran Akun
              </h2>
              <p className="text-xs text-[#707070]">
                Akun yang mendaftar di toko tampil di sini dan dapat diberi atau dicabut akses pengelola toko.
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
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Peran</th>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F] text-right">
                    Ubah Akses
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E1E1]">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-[#707070]">
                      Belum ada akun terdaftar (pembeli tanpa akun tetap tercatat di menu Pelanggan).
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
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            u.role === 'admin'
                              ? 'bg-[#1F1F1F] text-[#FAFAFA] border-[#1F1F1F]'
                              : 'bg-[#F5F5F5] text-[#4B4B4B] border-[#E1E1E1]'
                          }`}
                        >
                          {u.role === 'admin' ? 'Admin' : 'Pelanggan'}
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
                          {u.role === 'admin' ? 'Jadikan Pelanggan' : 'Jadikan Admin'}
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
        title="Hapus Pertanyaan?"
        description={`Pertanyaan "${deleteFaqTarget?.question || ''}" akan dihapus dari halaman Tentang Kami.`}
        confirmLabel="Ya, Hapus"
        loading={deletingFaq}
        onConfirm={async () => {
          if (!deleteFaqTarget) return;
          setDeletingFaq(true);
          try {
            await onDeleteFaq(deleteFaqTarget.id);
          } catch (err) {
            showToast(
              err instanceof Error
                ? err.message
                : 'Gagal menghapus pertanyaan. Periksa koneksi lalu coba lagi.',
              'error'
            );
          } finally {
            setDeletingFaq(false);
            setDeleteFaqTarget(null);
          }
        }}
      />
      {DiscardDialog}
    </div>
  );
}
