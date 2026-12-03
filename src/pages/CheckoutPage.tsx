import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { checkoutFormSchema } from '../utils/schemas';
import { formatRupiah } from '../utils/format';
import { track } from '../utils/analytics';
import type { PaymentMethodId, ValidatedCartItem } from '../types/fazch';
import { AreaSearchInput } from '../components/shop/AreaSearchInput';
import { Button, ConfirmDialog, EmptyState, SafeImage } from '../components/ui/Primitives';

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethodId;
  label: string;
  desc: string;
  primary?: boolean;
}> = [
  { id: 'qris', label: 'QRIS (Semua Bank & E-Wallet)', desc: 'Scan instan via mobile banking atau e-wallet', primary: true },
  { id: 'va_bca', label: 'BCA Virtual Account', desc: 'Verifikasi otomatis tanpa unggah struk', primary: true },
  { id: 'ewallet_gopay', label: 'GoPay', desc: 'Bayar langsung dari aplikasi Gojek', primary: true },
  { id: 'ewallet_dana', label: 'DANA', desc: 'Konfirmasi cepat dari dompet digital DANA', primary: true },
  { id: 'va_mandiri', label: 'Mandiri Virtual Account', desc: 'Livin’ by Mandiri atau ATM' },
  { id: 'va_bri', label: 'BRI Virtual Account (BRIVA)', desc: 'BRImo atau ATM BRI' },
  { id: 'va_bni', label: 'BNI Virtual Account', desc: 'wondr / BNI Mobile Banking' },
  { id: 'ewallet_shopeepay', label: 'ShopeePay', desc: 'Saldo ShopeePay instan' },
];

export function CheckoutPage() {
  const { navigate } = useRouter();
  const {
    cart,
    resolvedCart,
    checkoutDraft,
    updateCheckoutDraft,
    selectedArea,
    availableRates,
    outOfStandardCoverage,
    ratesLoading,
    selectedRate,
    orderTotals,
    appliedBundles,
    selectShippingArea,
    selectShippingRateId,
    setCartOpen,
    removeFromCart,
    updateCartQty,
    clearSavedDeviceData,
    userProfile,
    setActiveOrder,
    showToast,
  } = useStore();

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [stockIssues, setStockIssues] = useState<ValidatedCartItem[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showAllPayments, setShowAllPayments] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // R10.12: Prefill from logged-in profile if form is still empty
  useEffect(() => {
    if (!userProfile) return;
    const defaultAddr = userProfile.addresses.find((a) => a.isDefault) ?? userProfile.addresses[0];
    const patch: Partial<typeof checkoutDraft> = {};
    if (!checkoutDraft.name && userProfile.fullName) patch.name = userProfile.fullName;
    if (!checkoutDraft.phone && userProfile.phone) patch.phone = userProfile.phone;
    if (!checkoutDraft.streetAddress && defaultAddr) {
      patch.streetAddress = defaultAddr.streetAddress;
      if (!checkoutDraft.areaCode) {
        void selectShippingArea({
          code: defaultAddr.areaCode,
          label: defaultAddr.areaLabel,
          subdistrict: defaultAddr.district,
          district: defaultAddr.district,
          city: defaultAddr.city,
          province: '',
          postalCode: defaultAddr.postalCode,
          zone: 'jabodetabek',
        });
      }
    }
    if (Object.keys(patch).length > 0) {
      updateCheckoutDraft(patch);
    }
  }, [userProfile]);

  // EC-7: Validate server-side stock on checkout mount
  useEffect(() => {
    if (cart.length === 0) return;
    let active = true;
    fetch('/api/cart/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart,
        areaCode: checkoutDraft.areaCode || undefined,
        shippingRateId: checkoutDraft.shippingRateId || undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const problematic = (data.items || []).filter((i: ValidatedCartItem) => i.issue);
        setStockIssues(problematic);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cart, checkoutDraft.areaCode, checkoutDraft.shippingRateId]);

  if (resolvedCart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          title="Keranjang Belanja Kosong"
          description="Tambahkan produk pilihan Anda terlebih dahulu sebelum melanjutkan ke halaman checkout."
          actionLabel="Jelajahi Katalog"
          onAction={() => navigate('/katalog')}
        />
      </div>
    );
  }

  const totalQty = resolvedCart.reduce((s, i) => s + i.qty, 0);
  const visiblePayments = showAllPayments
    ? PAYMENT_OPTIONS
    : PAYMENT_OPTIONS.filter((o) => o.primary || o.id === checkoutDraft.paymentMethod);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const payload = {
      ...checkoutDraft,
      shippingRateId: selectedRate?.id || checkoutDraft.shippingRateId,
    };

    const parsed = checkoutFormSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);

      // EC-5: Auto-scroll to first invalid input while preserving all entered data
      const firstKey = Object.keys(nextErrors)[0];
      const fieldIdMap: Record<string, string> = {
        name: 'checkout-name',
        phone: 'checkout-phone',
        areaCode: 'checkout-area-search',
        areaLabel: 'checkout-area-search',
        streetAddress: 'checkout-address',
        shippingRateId: 'checkout-shipping-section',
      };
      const targetEl = document.getElementById(fieldIdMap[firstKey] || 'checkout-name');
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetEl?.focus();
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart,
          checkout: parsed.data,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'STOCK_CHANGED' && Array.isArray(data.items)) {
          setStockIssues(data.items.filter((i: ValidatedCartItem) => i.issue));
        }
        if (data.fields) setErrors(data.fields);
        setServerError(data.message || 'Gagal membuat pesanan. Periksa kembali isian Anda.');
        return;
      }

      setActiveOrder(data.order);
      track('payment_initiated', {
        method: data.order.paymentMethod,
        total: data.order.total,
      });
      showToast('Pesanan dibuat. Lanjutkan pembayaran sebelum batas waktu berakhir.', 'success');
      navigate(`/pembayaran/${data.order.orderNo}?phone=${encodeURIComponent(data.order.customerPhone)}`);
    } catch {
      setServerError('Koneksi bermasalah saat membuat pesanan. Draf Anda aman, silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 lg:px-12 py-8 md:py-12">
      {/* Subtle Top Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#EEEEEE] mb-8">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B4B4B] hover:text-[#1F1F1F] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Keranjang</span>
        </button>

        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs font-medium text-[#707070] hover:text-[#C62828] underline cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hapus data tersimpan di perangkat ini</span>
        </button>
      </div>

      {/* EC-7 Stock Change Notice */}
      {stockIssues.length > 0 && (
        <div
          role="alert"
          className="mb-8 p-4 rounded-2xl border border-[#B26A00] bg-[#FFF8EB] space-y-2"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#B26A00]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Perubahan Stok pada Keranjang Anda</span>
          </div>
          <ul className="space-y-2 text-sm text-[#1F1F1F]">
            {stockIssues.map((item) => (
              <li key={item.variantId} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>
                    {item.name} ({item.size})
                  </strong>
                  : {item.issueMessage}
                </span>
                <div className="flex items-center gap-2">
                  {item.issue === 'qty_adjusted' && item.availableStock > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        updateCartQty(item.variantId, item.availableStock);
                        setStockIssues((prev) => prev.filter((x) => x.variantId !== item.variantId));
                      }}
                      className="px-3 py-1 rounded-full bg-[#1F1F1F] text-white text-xs font-medium cursor-pointer"
                    >
                      Sesuaikan ({item.availableStock})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      removeFromCart(item.variantId);
                      setStockIssues((prev) => prev.filter((x) => x.variantId !== item.variantId));
                    }}
                    className="px-3 py-1 rounded-full border border-[#1F1F1F] text-xs font-medium cursor-pointer"
                  >
                    Hapus Item
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 2-Column Checkout: Mobile puts Detail Informasi before Ringkasan Pesanan */}
      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Ringkasan Pesanan (order-2 on mobile, order-1 left sticky on desktop) */}
        <aside className="order-2 lg:order-1 lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Ringkasan Pesanan</h1>

          <ul className="space-y-4">
            {resolvedCart.map((item) => (
              <li key={item.variantId} className="flex items-center gap-3.5">
                <SafeImage
                  src={item.product.images[0]?.url}
                  alt={item.product.name}
                  width={112}
                  height={128}
                  className="h-16 w-14 rounded-xl object-cover object-top bg-[#EAEAEA] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#1F1F1F] truncate">{item.product.name}</p>
                  <p className="text-xs text-[#707070] mb-1.5">
                    {item.variant.colorName}, {item.variant.size}
                  </p>
                  <div className="inline-flex items-center border border-[#E1E1E1] rounded-full bg-white">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.variantId, item.qty - 1)}
                      aria-label={`Kurangi jumlah ${item.product.name}`}
                      className="h-11 w-11 inline-flex items-center justify-center text-[#1F1F1F] hover:bg-[#F5F5F5] rounded-l-full cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="w-8 text-center text-xs font-semibold tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      disabled={item.qty >= item.availableStock}
                      onClick={() => updateCartQty(item.variantId, item.qty + 1)}
                      aria-label={`Tambah jumlah ${item.product.name}`}
                      className="h-11 w-11 inline-flex items-center justify-center text-[#1F1F1F] hover:bg-[#F5F5F5] disabled:text-[#CACACA] rounded-r-full cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums shrink-0">
                  {formatRupiah(item.lineTotal)}
                </span>
              </li>
            ))}
          </ul>

          {/* Clean Bordered Totals Box matching Figma */}
          <div className="p-5 rounded-2xl border border-[#E1E1E1] bg-white space-y-3 text-sm">
            <div className="flex items-center justify-between text-[#4B4B4B]">
              <span>Jumlah</span>
              <span className="font-semibold text-[#1F1F1F] tabular-nums">{totalQty} Pcs</span>
            </div>
            <div className="flex items-center justify-between text-[#4B4B4B]">
              <span>Subtotal</span>
              <span className="font-medium text-[#1F1F1F] tabular-nums">
                {formatRupiah(orderTotals.subtotal)}
              </span>
            </div>
            {orderTotals.bundleDiscount > 0 && (
              <div className="flex items-center justify-between text-[#2E7D5B]">
                <span className="truncate pr-2">
                  Diskon Paket ({appliedBundles.map((b) => b.title).join(', ')})
                </span>
                <span className="font-semibold tabular-nums shrink-0">
                  -{formatRupiah(orderTotals.bundleDiscount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-[#4B4B4B]">
              <span>Pengiriman</span>
              {selectedRate ? (
                orderTotals.freeShippingApplied ? (
                  <span className="font-semibold text-[#2E7D5B]">GRATIS</span>
                ) : (
                  <span className="font-medium text-[#1F1F1F] tabular-nums">
                    {formatRupiah(orderTotals.effectiveShippingCost)}
                  </span>
                )
              ) : (
                <span className="text-xs text-[#707070]">Pilih tujuan</span>
              )}
            </div>
            <div className="pt-3 border-t border-[#EEEEEE] flex items-center justify-between text-base font-bold text-[#1F1F1F]">
              <span>Total</span>
              <span className="tabular-nums">{formatRupiah(orderTotals.total)}</span>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-[#707070]">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#403F3F]" aria-hidden="true" />
            <span>
              Total sudah final tanpa biaya admin tambahan di tahap pembayaran. Lihat{' '}
              <Link to="/privasi" className="underline text-[#1F1F1F]">
                Kebijakan Privasi
              </Link>
              .
            </span>
          </div>
        </aside>

        {/* Form Column: Detail Informasi, Metode Pengiriman, Metode Pembayaran, Order Sekarang */}
        <div className="order-1 lg:order-2 lg:col-span-7 space-y-8">
          {/* 1. Detail Informasi (<= 4 main inputs: Name, WA, 1-field Area, Street Address — R10.3) */}
          <section aria-labelledby="sec-info" className="space-y-4">
            <div>
              <h2 id="sec-info" className="font-display text-2xl font-semibold text-[#1F1F1F]">
                Detail Informasi
              </h2>
              <p className="text-xs text-[#707070] mt-1">
                Checkout langsung sebagai tamu tanpa wajib membuat akun.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="checkout-name" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                  Nama
                </label>
                <input
                  id="checkout-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  spellCheck={false}
                  value={checkoutDraft.name}
                  onChange={(e) => {
                    updateCheckoutDraft({ name: e.target.value });
                    if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'checkout-name-err' : undefined}
                  placeholder="Contoh: Ahmad Fauzi…"
                  className={`w-full h-11 px-4 rounded-full bg-white text-sm text-[#1F1F1F] border transition-colors ${
                    errors.name
                      ? 'border-[#C62828]'
                      : 'border-[#E1E1E1] focus:border-[#1F1F1F]'
                  }`}
                />
                {errors.name && (
                  <p id="checkout-name-err" role="alert" className="mt-1.5 text-xs text-[#C62828]">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-phone" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                  Nomor WhatsApp
                </label>
                <input
                  id="checkout-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  spellCheck={false}
                  value={checkoutDraft.phone}
                  onChange={(e) => {
                    updateCheckoutDraft({ phone: e.target.value });
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                  }}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'checkout-phone-err checkout-phone-hint' : 'checkout-phone-hint'}
                  placeholder="081234567890"
                  className={`w-full h-11 px-4 rounded-full bg-white text-sm text-[#1F1F1F] border transition-colors tabular-nums ${
                    errors.phone
                      ? 'border-[#C62828]'
                      : 'border-[#E1E1E1] focus:border-[#1F1F1F]'
                  }`}
                />
                <p id="checkout-phone-hint" className="mt-1 text-[11px] text-[#707070]">
                  Hanya untuk update pesanan &amp; resi. Tanpa pesan promosi.
                </p>
                {errors.phone && (
                  <p id="checkout-phone-err" role="alert" className="mt-1 text-xs text-[#C62828]">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>

            {/* Single-field Area Search (R10.3–R10.4) */}
            <AreaSearchInput
              id="checkout-area-search"
              label="Kelurahan / Kecamatan / Kota / Kode Pos"
              selectedLabel={checkoutDraft.areaLabel || selectedArea?.label || ''}
              error={errors.areaCode || errors.areaLabel}
              onSelect={(area) => {
                setErrors((prev) => ({ ...prev, areaCode: '', areaLabel: '' }));
                void selectShippingArea(area);
              }}
            />

            {/* Auto-filled Kota & Kecamatan preview matching Figma paired pills */}
            {selectedArea && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="px-4 py-2.5 rounded-full bg-[#F5F5F5] border border-[#EEEEEE] text-xs text-[#4B4B4B]">
                  <span className="text-[#707070]">Kota:</span>{' '}
                  <strong className="text-[#1F1F1F] font-medium">{selectedArea.city}</strong>
                </div>
                <div className="px-4 py-2.5 rounded-full bg-[#F5F5F5] border border-[#EEEEEE] text-xs text-[#4B4B4B]">
                  <span className="text-[#707070]">Kecamatan:</span>{' '}
                  <strong className="text-[#1F1F1F] font-medium">
                    {selectedArea.district} ({selectedArea.postalCode})
                  </strong>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="checkout-address" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                Alamat Lengkap
              </label>
              <textarea
                id="checkout-address"
                name="streetAddress"
                rows={3}
                autoComplete="street-address"
                value={checkoutDraft.streetAddress}
                onChange={(e) => {
                  updateCheckoutDraft({ streetAddress: e.target.value });
                  if (errors.streetAddress) setErrors((prev) => ({ ...prev, streetAddress: '' }));
                }}
                aria-invalid={Boolean(errors.streetAddress)}
                aria-describedby={errors.streetAddress ? 'checkout-address-err' : undefined}
                placeholder="Nama jalan, nomor rumah, RT/RW, blok, atau patokan rumah…"
                className={`w-full p-4 rounded-2xl bg-white text-sm text-[#1F1F1F] border transition-colors ${
                  errors.streetAddress
                    ? 'border-[#C62828]'
                    : 'border-[#E1E1E1] focus:border-[#1F1F1F]'
                }`}
              />
              {errors.streetAddress && (
                <p id="checkout-address-err" role="alert" className="mt-1.5 text-xs text-[#C62828]">
                  {errors.streetAddress}
                </p>
              )}
            </div>

            {/* R11.6 Remember Me */}
            <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={checkoutDraft.remember}
                onChange={(e) => updateCheckoutDraft({ remember: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-[#1F1F1F] rounded"
              />
              <span className="text-xs sm:text-sm text-[#4B4B4B]">
                Ingat data saya di perangkat ini agar checkout berikutnya lebih cepat.
              </span>
            </label>
          </section>

          {/* 2. Pilih Metode Pengiriman (R10.5 & EC-8) */}
          <section id="checkout-shipping-section" aria-labelledby="sec-ship" className="space-y-3 pt-4 border-t border-[#EEEEEE]">
            <h2 id="sec-ship" className="font-display text-lg font-semibold text-[#1F1F1F]">
              Pilih Metode Pengiriman
            </h2>

            {!selectedArea ? (
              <div className="p-4 rounded-2xl bg-[#F5F5F5] text-xs sm:text-sm text-[#707070] flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Pilih kelurahan/kecamatan tujuan di atas untuk melihat tarif dan perkiraan tanggal sampai.</span>
              </div>
            ) : ratesLoading ? (
              <p className="text-sm text-[#707070]">Memuat layanan kurir yang tersedia…</p>
            ) : (
              <>
                {outOfStandardCoverage && (
                  <div className="p-3.5 rounded-xl bg-[#FFF8EB] border border-[#B26A00] text-xs text-[#1F1F1F]">
                    Area ini di luar jangkauan layanan ekspres standar. Layanan reguler alternatif tersedia di bawah agar pesanan tetap dapat dikirim.
                  </div>
                )}
                <div className="space-y-2.5" role="radiogroup" aria-label="Pilih metode pengiriman">
                  {availableRates.map((rate) => {
                    const active = selectedRate?.id === rate.id;
                    const isFree = orderTotals.freeShippingApplied;
                    return (
                      <label
                        key={rate.id}
                        className={`flex items-center justify-between gap-4 px-4 py-3.5 rounded-2xl border cursor-pointer transition-colors ${
                          active
                            ? 'border-[#1F1F1F] bg-[#F5F5F5]'
                            : 'border-[#E1E1E1] bg-white hover:border-[#707070]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="shippingRate"
                            value={rate.id}
                            checked={active}
                            onChange={() => selectShippingRateId(rate.id)}
                            className="mt-1 h-4 w-4 accent-[#1F1F1F]"
                          />
                          <div>
                            <p className="text-sm font-semibold text-[#1F1F1F]">
                              {rate.courier} {rate.service}{' '}
                              <span className="font-normal text-[#4B4B4B]">
                                ({isFree ? 'GRATIS' : formatRupiah(rate.cost)})
                              </span>
                            </p>
                            <p className="text-xs text-[#707070] mt-0.5">
                              {rate.estimatedArrivalLabel} · {rate.description}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {isFree ? (
                            <span className="text-xs font-semibold text-[#2E7D5B]">GRATIS</span>
                          ) : (
                            <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                              {formatRupiah(rate.cost)}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </>
            )}
            {errors.shippingRateId && (
              <p role="alert" className="text-xs text-[#C62828]">
                {errors.shippingRateId}
              </p>
            )}
          </section>

          {/* 3. Metode Pembayaran — Figma grouped white bordered card with "Lebih Banyak" toggle (R12.2) */}
          <section aria-labelledby="sec-pay" className="space-y-3 pt-4 border-t border-[#EEEEEE]">
            <div className="flex items-center justify-between gap-2">
              <h2 id="sec-pay" className="font-display text-lg font-semibold text-[#1F1F1F]">
                Metode Pembayaran
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-[#707070]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Midtrans Otomatis</span>
              </span>
            </div>

            <div
              className="rounded-2xl border border-[#E1E1E1] bg-white divide-y divide-[#EEEEEE] overflow-hidden"
              role="radiogroup"
              aria-label="Pilih metode pembayaran"
            >
              {visiblePayments.map((opt) => {
                const active = checkoutDraft.paymentMethod === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer transition-colors ${
                      active ? 'bg-[#F5F5F5]' : 'hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1F1F1F]">{opt.label}</p>
                      <p className="text-xs text-[#707070]">{opt.desc}</p>
                    </div>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={opt.id}
                      checked={active}
                      onChange={() => updateCheckoutDraft({ paymentMethod: opt.id })}
                      className="h-4 w-4 accent-[#1F1F1F] shrink-0"
                    />
                  </label>
                );
              })}

              <button
                type="button"
                onClick={() => setShowAllPayments((v) => !v)}
                className="w-full py-3 px-4 text-xs font-semibold text-[#4B4B4B] hover:text-[#1F1F1F] hover:bg-[#FAFAFA] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{showAllPayments ? 'Tampilkan Lebih Sedikit' : 'Lebih Banyak'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${showAllPayments ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F5F5F5] text-xs text-[#4B4B4B] leading-relaxed">
              <strong className="text-[#1F1F1F]">Alur Pembayaran Otomatis:</strong> Setelah menekan{' '}
              <em>Pesan Sekarang</em>, Anda menerima kode QRIS / nomor Virtual Account / tautan e-wallet yang berlaku 15 menit. Pembayaran terverifikasi otomatis tanpa perlu unggah bukti transfer.
            </div>
          </section>

          {serverError && (
            <div role="alert" className="p-3.5 rounded-xl bg-[#FDECEC] text-xs text-[#C62828] font-medium">
              {serverError}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
            Pesan Sekarang
          </Button>
        </div>
      </form>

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
