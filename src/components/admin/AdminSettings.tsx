import React, { useState } from 'react';
import { useFormDirtySnapshot, useUnsavedChangesGuard } from './useUnsavedChangesGuard';
import { Edit3, Shield, Trash2 } from 'lucide-react';
import { formatDateIndo, isValidContactMapUrl } from '../../utils/format';
import type { AdminUserSummary, FaqItem, SiteSettings } from '../../types/fazch';
import { IMAGE_PRESETS } from './adminTypes';
import { AdminMediaUploader } from './AdminMediaUploader';
import { AdminOwnerTransfer } from './AdminOwnerTransfer';
import { Button, ConfirmDialog } from '../ui/Primitives';

interface AdminSettingsProps {
  settings: SiteSettings;
  faqs: FaqItem[];
  users: AdminUserSummary[];
  onSaveSettings: (patch: Partial<SiteSettings>) => Promise<boolean>;
  onSaveFaq: (
    payload: { question: string; answer: string; sortOrder: number; isActive: boolean },
    existingId?: string
  ) => Promise<boolean>;
  onDeleteFaq: (id: string) => Promise<void>;
}

export function AdminSettings({
  settings,
  faqs,
  users,
  onSaveSettings,
  onSaveFaq,
  onDeleteFaq,
}: AdminSettingsProps) {
  const [subTab, setSubTab] = useState<'store' | 'editorial' | 'faq' | 'users'>(() =>
    window.location.hash === '#akses-pemilik' ? 'users' : 'store'
  );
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
  const [mapUrlError, setMapUrlError] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // FAQ state
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqOrder, setFaqOrder] = useState(String(faqs.length + 1));
  const [faqActive, setFaqActive] = useState(true);
  const [savingFaq, setSavingFaq] = useState(false);

  // Unsaved-changes guards (R22.10, EC-10): each settings form tracks its own baseline
  const [storeVersion, setStoreVersion] = useState(0);
  const isStoreDirty = useFormDirtySnapshot(
    {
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
    },
    storeVersion
  );
  const { confirmDiscard: confirmDiscardStore, DiscardDialog: StoreDiscardDialog } =
    useUnsavedChangesGuard({ isDirty: subTab === 'store' && isStoreDirty });

  const [editorialVersion, setEditorialVersion] = useState(0);
  const isEditorialDirty = useFormDirtySnapshot(
    {
      announcementText,
      matEyebrow,
      matTitle,
      matSubtitle,
      matBody,
      matImageUrl,
      matHighlightsText,
      matCtaLabel,
      matCtaUrl,
    },
    editorialVersion
  );
  const { confirmDiscard: confirmDiscardEditorial, DiscardDialog: EditorialDiscardDialog } =
    useUnsavedChangesGuard({ isDirty: subTab === 'editorial' && isEditorialDirty });

  const [faqVersion, setFaqVersion] = useState(0);
  const isFaqDirty = useFormDirtySnapshot({ faqQ, faqA, faqOrder, faqActive }, faqVersion);
  const { confirmDiscard: confirmDiscardFaq, DiscardDialog: FaqDiscardDialog } =
    useUnsavedChangesGuard({
      isDirty: subTab === 'faq' && isFaqDirty,
      confirmBody: 'Tanya jawab ini belum disimpan. Buang perubahan?',
    });

  const resetStoreFromSettings = () => {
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
    setMapUrlError('');
    setStoreVersion((v) => v + 1);
  };

  const resetEditorialFromSettings = () => {
    setAnnouncementText(settings.announcementText || '');
    setMatEyebrow(settings.materialHighlight?.eyebrow || 'Material & Jahitan Studio FAZCH');
    setMatTitle(settings.materialHighlight?.title || 'Serat Alami Bernapas untuk Iklim Tropis');
    setMatSubtitle(settings.materialHighlight?.subtitle || '');
    setMatBody(settings.materialHighlight?.body || '');
    setMatImageUrl(settings.materialHighlight?.imageUrl || IMAGE_PRESETS[3].url);
    setMatHighlightsText((settings.materialHighlight?.highlights || []).join('\n'));
    setMatCtaLabel(settings.materialHighlight?.ctaLabel || 'Pelajari Filosofi Bahan');
    setMatCtaUrl(settings.materialHighlight?.ctaUrl || '/tentang');
    setEditorialVersion((v) => v + 1);
  };

  const focusSubTab = (id: 'store' | 'editorial' | 'faq' | 'users', deferred: boolean) => {
    const focusTarget = () => document.getElementById(`settings-subtab-${id}`)?.focus();
    if (deferred) {
      window.setTimeout(focusTarget, 0);
    } else {
      focusTarget();
    }
  };

  const handleSelectSubTab = (
    next: 'store' | 'editorial' | 'faq' | 'users',
    moveFocus = false
  ) => {
    if (next === subTab) return;
    const applySwitch = (deferred: boolean, resetFn?: () => void) => {
      resetFn?.();
      setSubTab(next);
      if (moveFocus) focusSubTab(next, deferred);
    };
    if (subTab === 'store') {
      confirmDiscardStore(() => applySwitch(isStoreDirty, resetStoreFromSettings));
      return;
    }
    if (subTab === 'editorial') {
      confirmDiscardEditorial(() => applySwitch(isEditorialDirty, resetEditorialFromSettings));
      return;
    }
    if (subTab === 'faq') {
      confirmDiscardFaq(() => applySwitch(isFaqDirty, resetFaq));
      return;
    }
    applySwitch(false);
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidContactMapUrl(contactMapUrl)) {
      setMapUrlError('Tautan Google Maps harus memakai https:// dari domain Google Maps yang valid.');
      return;
    }
    setMapUrlError('');
    setSavingSettings(true);
    try {
      const ok = await onSaveSettings({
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
      if (ok) setStoreVersion((v) => v + 1);
    } finally {
      setSavingSettings(false);
    }
  };

  const resetFaq = () => {
    setFaqVersion((v) => v + 1);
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

  const subTabs = [
    { id: 'store' as const, label: 'Toko & Ongkir' },
    { id: 'editorial' as const, label: 'Pengumuman & Bahan' },
    { id: 'faq' as const, label: `Tanya Jawab (${faqs.length})` },
    { id: 'users' as const, label: 'Akses Pemilik' },
  ];

  return (
    <div className="space-y-5">
      {StoreDiscardDialog}
      {EditorialDiscardDialog}
      {FaqDiscardDialog}
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Pengaturan Toko</h1>
        <p className="text-xs sm:text-sm text-[#707070]">
          Atur promo ongkir, kebijakan tukar ukuran, pengumuman, tanya jawab, dan akses pemilik.
        </p>
      </div>

      {/* Mobile Dropdown (< lg) */}
      <div className="lg:hidden">
        <label htmlFor="settings-subnav-mobile" className="block text-xs font-medium text-[#403F3F] mb-1.5">
          Bagian pengaturan
        </label>
        <select
          id="settings-subnav-mobile"
          value={subTab}
          onChange={(e) => handleSelectSubTab(e.target.value as typeof subTab)}
          className="w-full min-h-11 px-3.5 rounded-xl border border-[#E1E1E1] bg-white text-sm font-semibold text-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]"
        >
          {subTabs.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Right Subnav (>= lg) */}
        <aside
          aria-label="Navigasi pengaturan"
          className="hidden lg:block lg:col-span-3 lg:order-2 lg:sticky lg:top-24 rounded-2xl border border-[#E1E1E1] bg-white p-2"
        >
          <div role="tablist" aria-orientation="vertical" aria-label="Bagian pengaturan" className="space-y-1">
            {subTabs.map((t, index) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  id={`settings-subtab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => handleSelectSubTab(t.id)}
                  onKeyDown={(e) => {
                    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
                    e.preventDefault();
                    const nextIndex =
                      e.key === 'Home'
                        ? 0
                        : e.key === 'End'
                          ? subTabs.length - 1
                          : e.key === 'ArrowDown'
                            ? (index + 1) % subTabs.length
                            : (index - 1 + subTabs.length) % subTabs.length;
                    handleSelectSubTab(subTabs[nextIndex].id, true);
                  }}
                  className={`w-full min-h-11 flex items-center rounded-xl px-3.5 text-left text-xs font-semibold transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#1F1F1F] focus-visible:outline-none ${
                    active
                      ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                      : 'text-[#4B4B4B] hover:bg-[#F5F5F5] hover:text-[#1F1F1F]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Content on Left */}
        <div className="lg:col-span-9 lg:order-1 min-w-0">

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
              <label className="flex items-center gap-2.5 text-sm font-semibold text-[#1F1F1F] cursor-pointer">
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
                    className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-sm tabular-nums"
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
                    className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1E1E1] text-xs"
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
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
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
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm tabular-nums"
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
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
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
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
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
                onChange={(e) => {
                  setContactMapUrl(e.target.value);
                  if (mapUrlError) setMapUrlError('');
                }}
                aria-invalid={Boolean(mapUrlError)}
                aria-describedby={mapUrlError ? 'set-map-err' : undefined}
                placeholder="https://maps.google.com/?q=…"
                className={`w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-xs text-[#1F1F1F] ${
                  mapUrlError ? 'border border-[#C62828]' : ''
                }`}
              />
              {mapUrlError && (
                <p id="set-map-err" role="alert" className="mt-1 text-xs font-medium text-[#C62828]">
                  {mapUrlError}
                </p>
              )}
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
              const ok = await onSaveSettings({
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
              if (ok) setEditorialVersion((v) => v + 1);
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
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
              />
            </div>

            <div className="pt-3 border-t border-[#EEEEEE]">
              <AdminMediaUploader
                label="Foto Bahan & Jahitan"
                aspectRatio="4:3"
                allowAspectSwitch
                imageUrl={matImageUrl}
                onChangeImageUrl={setMatImageUrl}
                required
              />
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#E1E1E1] bg-white p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Sorotan Bahan &amp; Jahitan (Halaman Tentang Kami)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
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
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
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
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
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
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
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
                  className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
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
              {(editingFaqId || isFaqDirty) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => confirmDiscardFaq(resetFaq)}
                >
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
                className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm"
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
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[#F5F5F5] text-[#707070]">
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
                    onClick={() =>
                      confirmDiscardFaq(() => {
                        setFaqVersion((v) => v + 1);
                        setEditingFaqId(f.id);
                        setFaqQ(f.question);
                        setFaqA(f.answer);
                        setFaqOrder(String(f.sortOrder));
                        setFaqActive(f.isActive);
                      })
                    }
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteFaqTarget(f)}
                    aria-label={`Hapus pertanyaan ${f.question}`}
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

      {/* 3. Team & Admin Access Management */}
      {subTab === 'users' && (
        <div className="rounded-2xl border border-[#E1E1E1] bg-white overflow-hidden">
          <div className="p-5 border-b border-[#E1E1E1] flex items-center gap-2.5">
            <Shield className="h-4 w-4 text-[#1F1F1F]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F1F1F]">
                Akses Pemilik Toko
              </h2>
            </div>
          </div>

          <AdminOwnerTransfer />
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F5F5] border-b border-[#E1E1E1]">
                <tr>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Nama</th>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Email &amp; WA</th>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Terdaftar</th>
                  <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Peran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E1E1]">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-sm text-[#707070]">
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
                          {u.role === 'admin' ? 'Pemilik Toko' : 'Pelanggan'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </div>
      </div>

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
          } finally {
            setDeletingFaq(false);
            setDeleteFaqTarget(null);
          }
        }}
      />
    </div>
  );
}
