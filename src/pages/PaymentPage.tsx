import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { formatDateIndo, formatRupiah } from '../utils/format';
import { track } from '../utils/analytics';
import type { Order, PaymentMethodId } from '../types/fazch';
import { Button, PasswordInput } from '../components/ui/Primitives';

const METHOD_LABELS: Record<PaymentMethodId, string> = {
  qris: 'QRIS (Semua Bank & E-Wallet)',
  va_bca: 'BCA Virtual Account',
  va_mandiri: 'Mandiri Virtual Account',
  va_bri: 'BRI Virtual Account',
  va_bni: 'BNI Virtual Account',
  ewallet_gopay: 'GoPay',
  ewallet_shopeepay: 'ShopeePay',
  ewallet_dana: 'DANA',
};

function QrisGraphic({ code }: { code: string }) {
  // Deterministic monochrome QR matrix graphic for QRIS display
  const cells = 21;
  const seed = code.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rects: React.ReactNode[] = [];
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inFinder =
        (r < 7 && c < 7) || (r < 7 && c >= cells - 7) || (r >= cells - 7 && c < 7);
      let filled = false;
      if (inFinder) {
        const lr = r >= cells - 7 ? r - (cells - 7) : r;
        const lc = c >= cells - 7 ? c - (cells - 7) : c;
        filled =
          lr === 0 ||
          lr === 6 ||
          lc === 0 ||
          lc === 6 ||
          (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        filled = ((r * 31 + c * 17 + seed) % 7) < 3;
      }
      if (filled) {
        rects.push(<rect key={`${r}-${c}`} x={c * 8 + 8} y={r * 8 + 8} width={8} height={8} fill="#1F1F1F" />);
      }
    }
  }
  return (
    <svg
      viewBox={`0 0 ${cells * 8 + 16} ${cells * 8 + 16}`}
      className="w-52 h-52 mx-auto bg-white border border-[#E1E1E1] rounded-xl p-2"
      role="img"
      aria-label={`Kode QRIS untuk pesanan ${code}`}
    >
      <rect width="100%" height="100%" fill="#FFFFFF" />
      {rects}
    </svg>
  );
}

export function PaymentPage({ orderNo }: { orderNo: string }) {
  const { searchParams, navigate } = useRouter();
  const {
    activeOrder,
    setActiveOrder,
    onOrderPaidCleanup,
    refreshBootstrap,
    settings,
    userProfile,
    registerUser,
    showToast,
  } = useStore();

  const phoneQuery = searchParams.get('phone') || activeOrder?.customerPhone || '';
  const [order, setOrder] = useState<Order | null>(
    activeOrder && activeOrder.orderNo === orderNo ? activeOrder : null
  );
  const [loading, setLoading] = useState(!order);
  const [actionLoading, setActionLoading] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [switchMethod, setSwitchMethod] = useState<PaymentMethodId>('va_bca');

  // Optional 1-click Save Account state after guest purchase (R14.6)
  const [saveEmail, setSaveEmail] = useState('');
  const [savePassword, setSavePassword] = useState('');
  const [saveDone, setSaveDone] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  const fetchOrderStatus = useCallback(async () => {
    if (!phoneQuery) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderNo)}/status?phone=${encodeURIComponent(phoneQuery)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as { order: Order };
      setOrder(data.order);
      setActiveOrder(data.order);
    } finally {
      setLoading(false);
    }
  }, [orderNo, phoneQuery, setActiveOrder]);

  useEffect(() => {
    void fetchOrderStatus();
  }, [fetchOrderStatus]);

  // Realtime polling while pending_payment (R12.4)
  useEffect(() => {
    if (!order || order.status !== 'pending_payment') return;
    const pollId = window.setInterval(() => {
      void fetchOrderStatus();
    }, 5000);
    return () => window.clearInterval(pollId);
  }, [order, fetchOrderStatus]);

  // Live countdown timer
  useEffect(() => {
    if (!order || order.status !== 'pending_payment') {
      setRemainingSeconds(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.floor((new Date(order.expiresAt).getTime() - Date.now()) / 1000));
      setRemainingSeconds(diff);
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [order]);

  // Cleanup cart when paid
  useEffect(() => {
    if (order?.paymentStatus === 'settlement') {
      onOrderPaidCleanup();
      void refreshBootstrap();
    }
  }, [order?.paymentStatus]);

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} berhasil disalin.`, 'success');
    } catch {
      showToast(`${label}: ${text}`, 'info');
    }
  };

  const runSandboxAction = async (
    action: 'settle' | 'expire' | 'fail' | 'recreate',
    method?: PaymentMethodId
  ) => {
    if (!order) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/payments/${encodeURIComponent(order.orderNo)}/sandbox-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: order.customerPhone,
          action,
          paymentMethod: method,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Gagal memperbarui status pembayaran.', 'error');
        return;
      }
      setOrder(data.order);
      setActiveOrder(data.order);
      if (action === 'settle') {
        track('payment_success', { method: data.order.paymentMethod, total: data.order.total });
        showToast('Pembayaran terverifikasi otomatis!', 'success');
      } else if (action === 'expire') {
        track('payment_expired', { method: data.order.paymentMethod });
      } else if (action === 'recreate') {
        showToast('Kode pembayaran baru siap digunakan.', 'success');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSaveErr(null);
    const result = await registerUser({
      fullName: order.customerName,
      email: saveEmail,
      phone: order.customerPhone,
      password: savePassword,
    });
    if (!result.ok) {
      setSaveErr(result.error || 'Gagal menyimpan akun.');
      return;
    }
    setSaveDone(true);
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center text-sm text-[#707070]">
        Memuat status pembayaran pesanan {orderNo}…
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
          Data Pembayaran Tidak Ditemukan
        </h1>
        <p className="text-sm text-[#707070]">
          Buka halaman Lacak Pesanan untuk melihat status pesanan Anda dengan nomor pesanan dan WhatsApp.
        </p>
        <Link
          to="/lacak"
          className="min-h-[44px] px-6 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-sm font-medium inline-flex items-center justify-center hover:bg-black transition-colors"
        >
          Buka Lacak Pesanan
        </Link>
      </div>
    );
  }

  const mm = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const ss = String(remainingSeconds % 60).padStart(2, '0');

  // --- SUCCESS SCREEN (R12.4, R12.9, R14.6) ---
  if (order.paymentStatus === 'settlement') {
    return (
      <div className="max-w-3xl mx-auto px-4 md:px-8 py-10 md:py-14 space-y-8" aria-live="polite">
        <div className="p-8 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1] text-center space-y-3">
          <CheckCircle2 className="h-12 w-12 text-[#2E7D5B] mx-auto" aria-hidden="true" />
          <p className="text-xs font-semibold text-[#2E7D5B]">Pembayaran Terverifikasi</p>
          <h1 className="font-display text-3xl font-semibold text-[#1F1F1F]">
            Terima Kasih, {order.customerName}
          </h1>
          <p className="text-sm text-[#4B4B4B] max-w-md mx-auto">
            Pesanan Anda sedang dipersiapkan oleh tim Bandung dan akan dikirim dalam 24 jam kerja.
          </p>
          <div className="pt-2 inline-flex items-center gap-2 bg-white px-4 py-2 rounded-full border border-[#E1E1E1]">
            <span className="text-xs text-[#707070]">Nomor Pesanan:</span>
            <strong className="text-sm font-semibold text-[#1F1F1F] tabular-nums">{order.orderNo}</strong>
            <button
              type="button"
              onClick={() => void handleCopy(order.orderNo, 'Nomor pesanan')}
              aria-label="Salin nomor pesanan"
              className="h-11 w-11 -mr-2 rounded-full inline-flex items-center justify-center hover:bg-[#F5F5F5] cursor-pointer"
            >
              <Copy className="h-4 w-4 text-[#403F3F]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Summary */}
        <div className="p-6 rounded-2xl border border-[#E1E1E1] space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">Ringkasan Pesanan</h2>
          <ul className="divide-y divide-[#E1E1E1] text-sm">
            {order.items.map((item) => (
              <li key={item.variantId} className="py-2.5 flex justify-between gap-4">
                <span>
                  {item.nameSnapshot} ({item.colorName}, {item.size}) ×{item.qty}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(item.priceSnapshot * item.qty)}
                </span>
              </li>
            ))}
          </ul>
          <div className="pt-3 border-t border-[#E1E1E1] text-sm space-y-1.5">
            <div className="flex justify-between text-[#4B4B4B]">
              <span>Pengiriman ({order.courier} {order.service})</span>
              <span>{order.freeShippingApplied ? 'GRATIS' : formatRupiah(order.shippingCost)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#1F1F1F]">
              <span>Total Dibayar</span>
              <span className="tabular-nums">{formatRupiah(order.total)}</span>
            </div>
          </div>
          <p className="text-xs text-[#707070]">
            Dikirim ke: {order.shippingAddress.streetAddress}, {order.shippingAddress.areaLabel} · {order.estimatedArrival}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="primary"
            onClick={() =>
              navigate(
                `/lacak?orderNo=${encodeURIComponent(order.orderNo)}&phone=${encodeURIComponent(order.customerPhone)}`
              )
            }
          >
            Lacak Pesanan Ini
          </Button>
          <a
            href={`https://wa.me/${settings.contactWhatsapp}?text=${encodeURIComponent(
              `Halo FAZCH, saya ingin menanyakan pesanan ${order.orderNo}.`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] px-6 rounded-full border-[1.5px] border-[#1F1F1F] inline-flex items-center justify-center text-sm font-medium text-[#1F1F1F] hover:bg-[#F5F5F5]"
          >
            Hubungi CS WhatsApp
          </a>
          <Link
            to="/katalog"
            className="min-h-[44px] px-6 rounded-full text-[#1F1F1F] hover:bg-[#F5F5F5] inline-flex items-center justify-center text-sm font-medium transition-colors"
          >
            Lanjut Belanja
          </Link>
        </div>

        {/* Optional Non-Blocking Save Account Offer (R14.6) */}
        {!userProfile && !saveDone && (
          <div className="p-6 rounded-2xl bg-[#F7F9FB] border border-[#E1E1E1] space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                Simpan Riwayat Pesanan (Opsional)
              </h3>
              <p className="text-xs text-[#707070] mt-1">
                Buat kata sandi satu kali untuk mengakses seluruh riwayat pesanan dan alamat dari perangkat mana pun. Anda boleh melewati langkah ini.
              </p>
            </div>
            <form onSubmit={handleQuickSaveAccount} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label htmlFor="quick-save-email" className="block text-xs font-medium text-[#4B4B4B] mb-1">
                  Email
                </label>
                <input
                  id="quick-save-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  required
                  value={saveEmail}
                  onChange={(e) => setSaveEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                />
              </div>
              <div>
                <label htmlFor="quick-save-password" className="block text-xs font-medium text-[#4B4B4B] mb-1">
                  Kata Sandi
                </label>
                <PasswordInput
                  id="quick-save-password"
                  name="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={savePassword}
                  onChange={(e) => setSavePassword(e.target.value)}
                  placeholder="Minimal 8 karakter…"
                  toggleLabel="kata sandi simpan akun"
                  inputClassName="w-full h-11 pl-3.5 pr-12 rounded-lg bg-white border border-[#E1E1E1] text-sm"
                />
              </div>
              <Button type="submit" variant="primary" size="sm">
                Simpan Akun
              </Button>
            </form>
            {saveErr && <p role="alert" className="text-xs text-[#C62828]">{saveErr}</p>}
          </div>
        )}
      </div>
    );
  }

  // --- EXPIRED / FAILED SCREEN (EC-3, R12.5, R12.7) ---
  if (order.status === 'expired' || order.status === 'failed') {
    return (
      <div className="max-w-2xl mx-auto px-4 md:px-8 py-10 md:py-14 space-y-6" aria-live="polite">
        <div className="p-6 rounded-2xl border border-[#C62828] bg-[#FDECEC] space-y-2">
          <div className="flex items-center gap-2 text-[#C62828] font-semibold">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
            <h1>
              {order.status === 'expired'
                ? 'Batas Waktu Pembayaran Telah Habis'
                : 'Pembayaran Tidak Dapat Diproses'}
            </h1>
          </div>
          <p className="text-sm text-[#1F1F1F]">
            {order.status === 'expired'
              ? 'Reservasi stok sementara untuk pesanan ini telah dilepas. Data pengiriman Anda tetap utuh — buat kode bayar baru dalam satu ketukan.'
              : 'Transaksi ditolak oleh penyedia pembayaran atau saldo tidak mencukupi. Anda dapat mencoba ulang atau mengganti metode pembayaran tanpa mengisi ulang alamat.'}
          </p>
        </div>

        <div className="p-6 rounded-2xl border border-[#E1E1E1] space-y-4">
          <div className="flex justify-between text-sm">
            <span className="text-[#707070]">Nomor Pesanan</span>
            <span className="font-semibold tabular-nums">{order.orderNo}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#707070]">Total Pembayaran</span>
            <span className="font-semibold tabular-nums">{formatRupiah(order.total)}</span>
          </div>

          <div className="pt-2 space-y-3">
            <Button
              variant="primary"
              fullWidth
              loading={actionLoading}
              onClick={() => void runSandboxAction('recreate', order.paymentMethod)}
            >
              Buat Kode Bayar Baru ({METHOD_LABELS[order.paymentMethod]})
            </Button>

            <div className="pt-3 border-t border-[#E1E1E1] space-y-2.5">
              <label htmlFor="switch-pay-method" className="block text-xs font-medium text-[#4B4B4B]">
                Atau ganti metode pembayaran:
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  id="switch-pay-method"
                  name="paymentMethod"
                  value={switchMethod}
                  onChange={(e) => setSwitchMethod(e.target.value as PaymentMethodId)}
                  className="flex-1 h-11 px-3.5 rounded-full bg-[#EEEEEE] text-sm font-medium text-[#1F1F1F]"
                >
                  {Object.entries(METHOD_LABELS).map(([k, v]) => (
                    <option key={k} value={k} className="bg-white text-[#1F1F1F]">
                      {v}
                    </option>
                  ))}
                </select>
                <Button
                  variant="secondary"
                  loading={actionLoading}
                  onClick={() => void runSandboxAction('recreate', switchMethod)}
                >
                  Ganti Metode
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- PENDING PAYMENT SCREEN (R12.1–R12.4) ---
  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-10 md:py-14 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E1E1E1]">
        <div>
          <p className="text-xs text-[#707070]">Nomor Pesanan · {order.orderNo}</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1F1F] mt-0.5">
            Selesaikan Pembayaran
          </h1>
        </div>
        <div
          aria-live="polite"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F5F5F5] border border-[#E1E1E1] text-sm font-semibold text-[#1F1F1F] tabular-nums"
        >
          <Clock className="h-4 w-4 text-[#B26A00]" aria-hidden="true" />
          <span>Sisa waktu {mm}:{ss}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-7 p-6 rounded-2xl border border-[#E1E1E1] bg-white space-y-5">
          <div>
            <p className="text-xs text-[#707070]">Metode Dipilih</p>
            <p className="font-display text-lg font-semibold text-[#1F1F1F]">
              {METHOD_LABELS[order.paymentMethod]}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F5F5] flex items-center justify-between">
            <div>
              <p className="text-xs text-[#707070]">Total Tagihan</p>
              <p className="font-display text-2xl font-bold text-[#1F1F1F] tabular-nums">
                {formatRupiah(order.total)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(String(order.total), 'Nominal tagihan')}
              className="min-h-[44px] px-4 rounded-full bg-white border border-[#E1E1E1] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#EEEEEE] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Salin Nominal</span>
            </button>
          </div>

          {order.paymentMethod === 'qris' ? (
            <div className="text-center space-y-3 py-2">
              <QrisGraphic code={order.paymentCode} />
              <p className="text-xs text-[#4B4B4B]">
                Pindai QRIS di atas melalui aplikasi m-banking, GoPay, OVO, DANA, atau ShopeePay Anda.
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-[#E1E1E1] space-y-2">
              <p className="text-xs text-[#707070]">Nomor Virtual Account / Kode Pembayaran</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-lg font-bold tracking-wider text-[#1F1F1F] tabular-nums">
                  {order.paymentCode}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy(order.paymentCode, 'Kode pembayaran')}
                  className="min-h-[44px] px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-black cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin Kode</span>
                </button>
              </div>
              <p className="text-xs text-[#707070]">
                Berlaku hingga {formatDateIndo(order.expiresAt, true)} WIB. Status akan berpindah otomatis begitu pembayaran diterima.
              </p>
            </div>
          )}

          {/* Sandbox Confirmation Controls for Midtrans Testing */}
          <div className="pt-4 border-t border-[#E1E1E1] space-y-3">
            <p className="text-xs font-medium text-[#403F3F]">
              Mode Sandbox Pembayaran (Simulasi Webhook Midtrans):
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                loading={actionLoading}
                onClick={() => void runSandboxAction('settle')}
              >
                Konfirmasi Pembayaran Berhasil
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={actionLoading}
                onClick={() => void runSandboxAction('expire')}
              >
                Simulasi Kedaluwarsa
              </Button>
              <Button
                variant="ghost"
                size="sm"
                loading={actionLoading}
                onClick={() => void runSandboxAction('fail')}
              >
                Simulasi Gagal
              </Button>
            </div>
          </div>
        </div>

        {/* Side Info */}
        <aside className="md:col-span-5 p-5 rounded-2xl bg-[#F5F5F5] border border-[#E1E1E1] space-y-4 text-sm">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#1F1F1F]" aria-hidden="true" />
            <p className="text-xs text-[#4B4B4B] leading-relaxed">
              Stok barang Anda telah diamankan sementara selama batas waktu pembayaran berlangsung.
            </p>
          </div>
          <div className="border-t border-[#E1E1E1] pt-3 space-y-1.5">
            <p className="text-xs font-semibold text-[#1F1F1F]">Alamat Tujuan</p>
            <p className="text-xs text-[#4B4B4B]">
              {order.customerName} ({order.customerPhone})
            </p>
            <p className="text-xs text-[#4B4B4B]">
              {order.shippingAddress.streetAddress}, {order.shippingAddress.areaLabel}
            </p>
            <p className="text-xs text-[#707070]">
              {order.courier} {order.service} · {order.estimatedArrival}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchOrderStatus()}
            className="w-full min-h-[44px] rounded-full border border-[#E1E1E1] bg-white text-xs font-medium text-[#1F1F1F] inline-flex items-center justify-center gap-1.5 hover:bg-[#EEEEEE] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Periksa Status Pembayaran</span>
          </button>
          <p className="text-[11px] text-[#707070]">
            Butuh ganti metode sebelum bayar?{' '}
            <button
              type="button"
              onClick={() =>
                void runSandboxAction('recreate', order.paymentMethod === 'qris' ? 'va_bca' : 'qris')
              }
              className="underline text-[#1F1F1F] cursor-pointer"
            >
              Beralih ke {order.paymentMethod === 'qris' ? 'Virtual Account BCA' : 'QRIS'}
            </button>
          </p>
        </aside>
      </div>
    </div>
  );
}
