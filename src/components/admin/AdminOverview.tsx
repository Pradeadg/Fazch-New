import React from 'react';
import {
  ArrowRight,
  BarChart2,
  MapPin,
  Package,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/format';
import type { AnalyticsPeriod, FunnelMetrics } from '../../types/fazch';
import { formatPeriodLabel } from './adminTypes';
import { SafeImage } from '../ui/Primitives';

interface AdminOverviewProps {
  period: AnalyticsPeriod;
  onChangePeriod: (period: AnalyticsPeriod) => void;
  funnel: FunnelMetrics;
  onNavigateOrders: () => void;
  onNavigateProducts: () => void;
}

export function AdminOverview({
  period,
  onChangePeriod,
  funnel,
  onNavigateOrders,
  onNavigateProducts,
}: AdminOverviewProps) {
  const maxTrendRev = Math.max(1, ...funnel.trend.map((t) => t.revenue));
  const maxTrendOrd = Math.max(1, ...funnel.trend.map((t) => t.orders));
  const maxFunnelCount = Math.max(1, funnel.funnelSteps[0]?.count ?? 1);

  return (
    <div className="space-y-6">
      {/* Editorial Monochrome Analytics Banner */}
      <div className="rounded-2xl bg-[#1F1F1F] text-[#FAFAFA] p-6 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/65">
            Analitik &amp; Funnel Performa (Tanpa PII)
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
            Ringkasan Toko FAZCH
          </h1>
          <p className="text-xs sm:text-sm text-white/75 mt-1">
            Periode aktif: {formatPeriodLabel(period)} · Pengukuran nyata konversi pengunjung ke pesanan terbayar.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-full bg-white/10 p-1 self-start sm:self-auto"
          role="group"
          aria-label="Pilih periode analitik"
        >
          {(['7d', '30d', '90d'] as AnalyticsPeriod[]).map((p) => {
            const active = period === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onChangePeriod(p)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                  active ? 'bg-white text-[#1F1F1F]' : 'text-white/75 hover:text-white'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Monochrome KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#707070]">Pendapatan Terbayar</p>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#1F1F1F] tabular-nums">
              {formatRupiah(funnel.totalRevenue)}
            </p>
            <p className="text-xs text-[#2E7D5B] font-medium tabular-nums">
              {funnel.paidOrders} pesanan settlement
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F5F5F5] border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F] shrink-0">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <button
          type="button"
          onClick={onNavigateOrders}
          className="text-left rounded-2xl border border-[#E1E1E1] bg-white p-5 flex items-start justify-between gap-3 hover:border-[#1F1F1F] transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#707070]">Total Pesanan</p>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#1F1F1F] tabular-nums">
              {funnel.totalOrders}
            </p>
            <p className="text-xs text-[#4B4B4B] tabular-nums">
              {funnel.pendingOrders} perlu ditindaklanjuti
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F5F5F5] border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F] shrink-0">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          </div>
        </button>

        <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#707070]">Conversion Rate</p>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#1F1F1F] tabular-nums">
              {funnel.conversionRatePct}%
            </p>
            <p className="text-xs text-[#707070] tabular-nums">
              Abandonment: {funnel.cartAbandonmentRatePct}%
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F5F5F5] border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F] shrink-0">
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#707070]">Rata-rata Order (AOV)</p>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#1F1F1F] tabular-nums">
              {formatRupiah(funnel.averageOrderValue)}
            </p>
            <p className="text-xs text-[#707070] tabular-nums">
              {funnel.lowStockVariantsCount} varian stok ≤ 3
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F5F5F5] border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F] shrink-0">
            <BarChart2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Conversion Funnel (R21) */}
      <div className="rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Conversion Funnel ({formatPeriodLabel(period)})
            </h2>
            <p className="text-xs text-[#707070]">
              Alur nyatanya: Lihat Produk → Keranjang → Mulai Checkout → Pembayaran Sukses
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F5] border border-[#E1E1E1] px-3 py-1 text-xs font-semibold text-[#1F1F1F] tabular-nums">
            End-to-end: {funnel.conversionRatePct}%
          </span>
        </div>

        <div className="space-y-3">
          {funnel.funnelSteps.map((step, idx) => {
            const widthPct =
              step.count > 0 ? Math.max(8, Math.round((step.count / maxFunnelCount) * 100)) : 4;
            const opacities = [1, 0.82, 0.65, 0.5];
            return (
              <div key={step.event} className="space-y-1.5">
                {idx > 0 && (
                  <div className="flex items-center gap-1.5 pl-32 text-[11px] text-[#707070] tabular-nums">
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    <span>{step.stepRatePct}% lanjut dari tahap sebelumnya</span>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <span className="w-28 sm:w-36 shrink-0 text-xs sm:text-sm font-medium text-[#403F3F]">
                    {step.label}
                  </span>
                  <div className="flex-1 bg-[#F5F5F5] rounded-xl h-9 overflow-hidden">
                    <div
                      className="h-full rounded-xl bg-[#1F1F1F] flex items-center justify-end px-3 transition-all duration-200"
                      style={{
                        width: `${widthPct}%`,
                        opacity: opacities[idx] ?? 0.6,
                      }}
                    >
                      <span className="text-xs font-semibold text-white tabular-nums">
                        {step.count}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Trend Chart + Top Products */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Revenue & Orders Trend */}
        <div className="xl:col-span-7 rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Tren Pesanan &amp; Pendapatan
              </h2>
              <p className="text-xs text-[#707070]">
                Distribusi transaksi per interval dalam {formatPeriodLabel(period).toLowerCase()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-7 sm:grid-cols-14 gap-2 items-end h-44 pt-4 border-b border-[#E1E1E1] pb-2">
            {funnel.trend.map((pt) => {
              const revHeight = pt.revenue > 0 ? Math.max(12, Math.round((pt.revenue / maxTrendRev) * 100)) : pt.orders > 0 ? Math.max(10, Math.round((pt.orders / maxTrendOrd) * 50)) : 4;
              return (
                <div
                  key={pt.date}
                  title={`${pt.label}: ${pt.orders} pesanan (${formatRupiah(pt.revenue)})`}
                  className="flex flex-col items-center justify-end h-full gap-1.5 group"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[22px] rounded-t-md transition-all duration-200 ${
                        pt.revenue > 0
                          ? 'bg-[#1F1F1F] group-hover:bg-black'
                          : pt.orders > 0
                            ? 'bg-[#8E8E8E]'
                            : 'bg-[#EEEEEE]'
                      }`}
                      style={{ height: `${revHeight}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-[#707070] truncate max-w-full tabular-nums">
                    {pt.label.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#707070]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#1F1F1F]" /> Pendapatan settlement
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#8E8E8E]" /> Pesanan pending
            </span>
          </div>
        </div>

        {/* Top Products */}
        <div className="xl:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Produk Terlaris
              </h2>
              <p className="text-xs text-[#707070]">Berdasarkan unit terjual &amp; pendapatan</p>
            </div>
            <button
              type="button"
              onClick={onNavigateProducts}
              className="text-xs font-semibold text-[#1F1F1F] hover:underline cursor-pointer"
            >
              Kelola Produk →
            </button>
          </div>

          <div className="space-y-3">
            {funnel.topProducts.length === 0 ? (
              <p className="text-xs text-[#707070] py-4">Belum ada data penjualan.</p>
            ) : (
              funnel.topProducts.map((tp) => (
                <div
                  key={tp.productId}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F5F5F5]"
                >
                  <SafeImage
                    src={tp.imageUrl}
                    alt={tp.name}
                    className="h-12 w-10 rounded-lg object-cover bg-white shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#1F1F1F] truncate">{tp.name}</p>
                    <p className="text-xs text-[#707070] tabular-nums">
                      {tp.unitsSold} pcs terjual
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1F1F1F] tabular-nums shrink-0">
                    {formatRupiah(tp.revenue)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Regional Distribution & Funnel Event Raw Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#1F1F1F]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Distribusi Wilayah Pengiriman
              </h2>
              <p className="text-xs text-[#707070]">Agregasi kota tujuan (tanpa data pribadi)</p>
            </div>
          </div>

          <div className="space-y-3">
            {funnel.regions.length === 0 ? (
              <p className="text-xs text-[#707070]">Belum ada pesanan di periode ini.</p>
            ) : (
              funnel.regions.map((r) => (
                <div key={r.region} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 text-sm font-medium text-[#1F1F1F] truncate">
                    {r.region}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-[#EEEEEE] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1F1F1F]"
                      style={{ width: `${Math.max(6, r.sharePct)}%` }}
                    />
                  </div>
                  <span className="w-16 text-right text-xs font-semibold text-[#1F1F1F] tabular-nums">
                    {r.orders} ord
                  </span>
                  <span className="w-10 text-right text-xs text-[#707070] tabular-nums">
                    {r.sharePct}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="xl:col-span-6 rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#1F1F1F]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Log Event Funnel (R21)
              </h2>
              <p className="text-xs text-[#707070]">Seluruh event yang tercatat selama periode</p>
            </div>
          </div>

          <div className="border border-[#E1E1E1] rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F5F5] border-b border-[#E1E1E1]">
                <tr>
                  <th className="py-2.5 px-3.5 text-xs font-semibold text-[#403F3F]">Event</th>
                  <th className="py-2.5 px-3.5 text-xs font-semibold text-[#403F3F] text-right">
                    Jumlah
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E1E1] tabular-nums">
                {Object.entries(funnel.counts).map(([event, count]) => (
                  <tr key={event}>
                    <td className="py-2 px-3.5 font-mono text-xs text-[#4B4B4B]">{event}</td>
                    <td className="py-2 px-3.5 text-right text-xs font-semibold text-[#1F1F1F]">
                      {count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
