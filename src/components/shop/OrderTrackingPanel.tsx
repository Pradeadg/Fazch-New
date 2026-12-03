import React, { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Copy, Package, Search, Truck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatDateIndo, formatRupiah } from '../../utils/format';
import { trackOrderSchema } from '../../utils/schemas';
import type { Order, OrderStatus } from '../../types/fazch';
import { Button } from '../ui/Primitives';

const STAGES: Array<{ key: string; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'confirm', label: 'Menunggu Konfirmasi', icon: Clock },
  { key: 'processing', label: 'Pesanan Diproses', icon: Package },
  { key: 'shipped', label: 'Sedang Dikirim', icon: Truck },
  { key: 'delivered', label: 'Sampai Tujuan', icon: Check },
];

function getActiveStageIndex(status: OrderStatus): number {
  switch (status) {
    case 'pending_payment':
    case 'paid':
      return 0;
    case 'processing':
      return 1;
    case 'shipped':
      return 2;
    case 'delivered':
    case 'completed':
      return 3;
    default:
      return -1;
  }
}

function splitDateTimeWib(iso: string): { datePart: string; timePart: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { datePart: iso, timePart: '' };
  const datePart = d
    .toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase();
  const timePart =
    'Pukul ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) +
    ' WIB';
  return { datePart, timePart };
}

export function OrderTrackingPanel({
  initialOrderNo = '',
  initialPhone = '',
  embedded = false,
}: {
  initialOrderNo?: string;
  initialPhone?: string;
  embedded?: boolean;
}) {
  const { settings, showToast } = useStore();

  const [orderNo, setOrderNo] = useState(initialOrderNo);
  const [phone, setPhone] = useState(initialPhone);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const performTrack = useCallback(async (no: string, wa: string) => {
    setError(null);
    setFieldErrors({});
    const parsed = trackOrderSchema.safeParse({ orderNo: no, phone: wa });
    if (!parsed.success) {
      const f: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] || 'orderNo');
        if (!f[k]) f[k] = issue.message;
      }
      setFieldErrors(f);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setError(data.message || 'Pesanan tidak ditemukan.');
        return;
      }
      setOrder(data.order);
    } catch {
      setError('Gagal menghubungi server. Periksa koneksi Anda dan coba lagi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialOrderNo) setOrderNo(initialOrderNo);
    if (initialPhone) setPhone(initialPhone);
    if (initialOrderNo && initialPhone) {
      void performTrack(initialOrderNo, initialPhone);
    }
  }, [initialOrderNo, initialPhone, performTrack]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performTrack(orderNo, phone);
  };

  const handleCopyResi = async (resi: string) => {
    try {
      await navigator.clipboard.writeText(resi);
      showToast('Nomor resi berhasil disalin.', 'success');
    } catch {
      showToast(`Nomor resi: ${resi}`, 'info');
    }
  };

  const activeStage = order ? getActiveStageIndex(order.status) : -1;

  return (
    <div className={embedded ? 'space-y-8' : 'space-y-10'}>
      <div className="space-y-1.5">
        <h1
          className={
            embedded
              ? 'font-display text-2xl font-semibold text-[#1F1F1F]'
              : 'font-display text-3xl md:text-[38px] md:leading-[44px] font-semibold text-[#1F1F1F]'
          }
        >
          Lacak Pesanan
        </h1>
        <p className={embedded ? 'text-xs text-[#707070]' : 'text-sm text-[#707070]'}>
          Lacak paket pesanan yang sudah Anda buat menggunakan nomor pesanan dan nomor WhatsApp — tanpa perlu login.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="p-6 rounded-2xl bg-[#F5F5F5] space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="track-order-no" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
              Nomor Pesanan
            </label>
            <input
              id="track-order-no"
              name="orderNo"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={orderNo}
              onChange={(e) => {
                setOrderNo(e.target.value);
                if (fieldErrors.orderNo) setFieldErrors((prev) => ({ ...prev, orderNo: '' }));
              }}
              placeholder="Contoh: FZC-20261128-001…"
              aria-invalid={Boolean(fieldErrors.orderNo)}
              aria-describedby={fieldErrors.orderNo ? 'track-order-no-err' : undefined}
              className={`w-full h-11 px-4 rounded-full bg-white border text-sm text-[#1F1F1F] focus:border-[#1F1F1F] ${
                fieldErrors.orderNo ? 'border-[#C62828]' : 'border-[#E1E1E1]'
              }`}
            />
            {fieldErrors.orderNo && (
              <p id="track-order-no-err" role="alert" className="mt-1 text-xs text-[#C62828]">
                {fieldErrors.orderNo}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="track-phone" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
              Nomor WhatsApp
            </label>
            <input
              id="track-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              spellCheck={false}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' }));
              }}
              placeholder="Contoh: 081234567890…"
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? 'track-phone-err' : undefined}
              className={`w-full h-11 px-4 rounded-full bg-white border text-sm text-[#1F1F1F] focus:border-[#1F1F1F] tabular-nums ${
                fieldErrors.phone ? 'border-[#C62828]' : 'border-[#E1E1E1]'
              }`}
            />
            {fieldErrors.phone && (
              <p id="track-phone-err" role="alert" className="mt-1 text-xs text-[#C62828]">
                {fieldErrors.phone}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#707070]">
            Contoh pesanan demo:{' '}
            <button
              type="button"
              onClick={() => {
                setOrderNo('FZC-20261128-001');
                setPhone('081234567890');
                setFieldErrors({});
              }}
              className="min-h-[44px] px-1 underline text-[#1F1F1F] font-medium cursor-pointer inline-flex items-center"
            >
              FZC-20261128-001 · 081234567890
            </button>
          </p>
          <Button type="submit" variant="primary" size="sm" loading={loading}>
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Lacak Sekarang</span>
          </Button>
        </div>

        {error && (
          <div role="alert" className="p-4 rounded-xl bg-[#FDECEC] text-sm text-[#C62828] flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <a
              href={`https://wa.me/${settings.contactWhatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] inline-flex items-center text-xs font-semibold underline text-[#1F1F1F]"
            >
              Hubungi CS WhatsApp
            </a>
          </div>
        )}
      </form>

      {order && (
        <div className="space-y-8" aria-live="polite">
          <div className="p-6 md:p-8 rounded-2xl border border-[#E1E1E1] bg-white space-y-8">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#EEEEEE]">
              <div>
                <p className="text-xs text-[#707070]">Nomor Pesanan</p>
                <h2 className="font-display text-2xl font-semibold text-[#1F1F1F] tabular-nums">
                  {order.orderNo}
                </h2>
                <p className="text-xs text-[#707070] mt-1">
                  Dipesan pada {formatDateIndo(order.createdAt, true)} WIB · Total{' '}
                  <strong className="text-[#1F1F1F] tabular-nums">{formatRupiah(order.total)}</strong>
                </p>
              </div>
              <div className="text-left sm:text-right space-y-1">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F1F1F]">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {order.courier} {order.service}
                  </span>
                </div>
                {order.trackingNo ? (
                  <div className="flex items-center sm:justify-end gap-2">
                    <span className="font-mono text-xs text-[#4B4B4B]">{order.trackingNo}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyResi(order.trackingNo!)}
                      aria-label="Salin nomor resi"
                      className="h-11 w-11 rounded-full hover:bg-[#F5F5F5] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Copy className="h-4 w-4 text-[#1F1F1F]" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#707070]">Nomor resi tersedia setelah paket diserahkan ke kurir</p>
                )}
              </div>
            </div>

            {activeStage >= 0 ? (
              <ol className="grid grid-cols-2 sm:grid-cols-4 gap-4 relative">
                {STAGES.map((stage, idx) => {
                  const done = idx <= activeStage;
                  const Icon = stage.icon;
                  return (
                    <li key={stage.key} className="relative flex flex-col items-center text-center">
                      {idx < STAGES.length - 1 && (
                        <span
                          aria-hidden="true"
                          className={`hidden sm:block absolute top-5 left-[calc(50%+24px)] right-[calc(-50%+24px)] border-t-2 border-dashed ${
                            idx < activeStage ? 'border-[#1F1F1F]' : 'border-[#E1E1E1]'
                          }`}
                        />
                      )}
                      <span
                        className={`relative z-10 h-11 w-11 rounded-full flex items-center justify-center transition-colors ${
                          done
                            ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                            : 'bg-[#EEEEEE] text-[#8E8E8E]'
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <p
                        className={`mt-2.5 text-xs sm:text-sm font-medium ${
                          done ? 'text-[#1F1F1F] font-semibold' : 'text-[#8E8E8E]'
                        }`}
                      >
                        {stage.label}
                      </p>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="p-4 rounded-xl bg-[#FDECEC] text-sm text-[#C62828] font-medium">
                Status pesanan saat ini: {order.status.toUpperCase()}
              </div>
            )}

            <div className="pt-4 border-t border-[#EEEEEE]">
              <h3 className="font-display text-lg font-semibold text-[#1F1F1F]">Riwayat Pengiriman</h3>
              <p className="text-xs text-[#707070] mb-6">Pantau perjalanan paket pesanan kamu</p>

              <ol className="space-y-0">
                {[...order.events].reverse().map((ev, i) => {
                  const { datePart, timePart } = splitDateTimeWib(ev.createdAt);
                  const isLatest = i === 0;
                  return (
                    <li key={ev.id} className="grid grid-cols-[88px_24px_1fr] sm:grid-cols-[140px_36px_1fr] items-start gap-2">
                      <div className="text-right pr-1.5 sm:pr-2 pb-6">
                        <p className={`text-[11px] sm:text-xs font-semibold tabular-nums ${isLatest ? 'text-[#1F1F1F]' : 'text-[#707070]'}`}>
                          {datePart}
                        </p>
                        <p className="text-[11px] text-[#707070] tabular-nums">{timePart}</p>
                      </div>

                      <div className="flex flex-col items-center self-stretch">
                        <span
                          className={`h-3 w-3 rounded-full mt-1 shrink-0 ${
                            isLatest ? 'bg-[#1F1F1F] ring-4 ring-[#1F1F1F]/10' : 'bg-[#CACACA]'
                          }`}
                        />
                        {i < order.events.length - 1 && (
                          <span className="w-px flex-1 bg-[#E1E1E1] my-1" />
                        )}
                      </div>

                      <div className="pb-6 pl-1 min-w-0">
                        <p className={`text-sm font-semibold ${isLatest ? 'text-[#1F1F1F]' : 'text-[#4B4B4B]'}`}>
                          {ev.title}
                        </p>
                        <p className="text-xs text-[#707070] mt-0.5 leading-relaxed">{ev.note}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {settings.exchangePolicyEnabled &&
              (order.status === 'delivered' || order.status === 'completed') && (
                <div className="pt-4 border-t border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm text-[#1F1F1F]">
                    <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Ukuran kurang pas? Anda dapat mengajukan tukar ukuran dalam {settings.exchangePolicyDays} hari.</span>
                  </div>
                  <a
                    href={`https://wa.me/${settings.contactWhatsapp}?text=${encodeURIComponent(
                      `Halo FAZCH, saya ingin mengajukan tukar ukuran untuk pesanan ${order.orderNo}.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[44px] px-4 rounded-full border border-[#1F1F1F] text-xs font-semibold text-[#1F1F1F] inline-flex items-center hover:bg-[#F5F5F5]"
                  >
                    Ajukan Tukar Ukuran
                  </a>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
