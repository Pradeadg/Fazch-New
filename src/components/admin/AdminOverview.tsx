import React from 'react';
import {
  Activity,
  BarChart2,
  MapPin,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatRupiah } from '../../utils/format';
import { formatAnalyticsEventLabel } from '../../utils/adminHelpers';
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

function formatCompactRupiah(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(val);
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  dataKey?: string;
  payload?: {
    label?: string;
    orders?: number;
    paidOrders?: number;
    revenue?: number;
    count?: number;
    stepRatePct?: number;
  };
}

function TrendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <div className="rounded-xl border border-[#E1E1E1] bg-white px-3.5 py-2.5 text-xs fazch-popover space-y-1">
      <p className="font-display font-semibold text-[#1F1F1F]">{point.label}</p>
      <p className="text-[#4B4B4B] tabular-nums">
        Pendapatan: <strong className="text-[#1F1F1F]">{formatRupiah(point.revenue ?? 0)}</strong>
      </p>
      <p className="text-[#707070] tabular-nums">
        Pesanan: <strong className="text-[#1F1F1F]">{point.orders ?? 0}</strong> ({point.paidOrders ?? 0} lunas)
      </p>
    </div>
  );
}

function FunnelTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const step = payload[0]?.payload;
  if (!step) return null;
  return (
    <div className="rounded-xl border border-[#E1E1E1] bg-white px-3.5 py-2.5 text-xs fazch-popover space-y-1">
      <p className="font-display font-semibold text-[#1F1F1F]">{step.label}</p>
      <p className="text-[#4B4B4B] tabular-nums">
        Total kunjungan: <strong className="text-[#1F1F1F]">{step.count ?? 0}</strong>
      </p>
      {typeof step.stepRatePct === 'number' && (
        <p className="text-[#707070] tabular-nums">Lanjut dari tahap sebelumnya: {step.stepRatePct}%</p>
      )}
    </div>
  );
}

const FUNNEL_SHADES = ['#1F1F1F', '#403F3F', '#707070', '#8E8E8E'];

const PERIOD_OPTIONS: Array<{ id: AnalyticsPeriod; label: string }> = [
  { id: '7d', label: '7 Hari' },
  { id: '30d', label: '30 Hari' },
  { id: '90d', label: '90 Hari' },
];

export function AdminOverview({
  period,
  onChangePeriod,
  funnel,
  onNavigateOrders,
  onNavigateProducts,
}: AdminOverviewProps) {
  const funnelChartData = funnel.funnelSteps.map((s) => ({
    ...s,
    label: formatAnalyticsEventLabel(s.event),
    shortLabel: formatAnalyticsEventLabel(s.event),
  }));

  const trendChartData = funnel.trend.map((pt) => ({
    ...pt,
    shortLabel: pt.label.split(' ')[0],
  }));

  return (
    <div className="space-y-6">
      {/* Crisp Operational Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1F1F]">
            Ringkasan Toko
          </h1>
          <p className="text-xs sm:text-sm text-[#707070] mt-0.5">
            Pantau penjualan, pesanan masuk, dan perilaku belanja selama {formatPeriodLabel(period).toLowerCase()}.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-full border border-[#E1E1E1] bg-white p-1 self-start sm:self-auto"
          role="tablist"
          aria-label="Pilih rentang waktu"
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangePeriod(opt.id)}
                className={`min-h-11 min-w-11 px-4 py-2 rounded-full text-xs font-semibold transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer ${
                  active ? 'bg-[#1F1F1F] text-[#FAFAFA]' : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Operational KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#707070]">Total Pendapatan</p>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#1F1F1F] tabular-nums">
              {formatRupiah(funnel.totalRevenue)}
            </p>
            <p className="text-xs text-[#2E7D5B] font-medium tabular-nums">
              {funnel.paidOrders} pesanan lunas
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F5F5F5] flex items-center justify-center text-[#1F1F1F] shrink-0">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <button
          type="button"
          onClick={onNavigateOrders}
          className="text-left rounded-2xl border border-[#E1E1E1] bg-white p-5 flex items-start justify-between gap-3 hover:border-[#1F1F1F] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#707070]">Pesanan Masuk</p>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#1F1F1F] tabular-nums">
              {funnel.totalOrders}
            </p>
            <p className="text-xs text-[#4B4B4B] tabular-nums">
              {funnel.pendingOrders} perlu segera diproses
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F5F5F5] flex items-center justify-center text-[#1F1F1F] shrink-0">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          </div>
        </button>

        <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#707070]">Tingkat Konversi</p>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#1F1F1F] tabular-nums">
              {funnel.conversionRatePct}%
            </p>
            <p className="text-xs text-[#707070] tabular-nums">
              Keranjang ditinggalkan: {funnel.cartAbandonmentRatePct}%
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F5F5F5] flex items-center justify-center text-[#1F1F1F] shrink-0">
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E1E1E1] bg-white p-5 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#707070]">Rata-Rata Belanja</p>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#1F1F1F] tabular-nums">
              {formatRupiah(funnel.averageOrderValue)}
            </p>
            <p className="text-xs text-[#707070] tabular-nums">
              {funnel.lowStockVariantsCount} varian stok menipis
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#F5F5F5] flex items-center justify-center text-[#1F1F1F] shrink-0">
            <BarChart2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Interactive Recharts Conversion Funnel */}
      <div className="rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
              Alur Belanja Pembeli ({formatPeriodLabel(period)})
            </h2>
            <p className="text-xs text-[#707070]">
              Perjalanan pengunjung dari melihat produk hingga menyelesaikan pembayaran.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3 py-1 text-xs font-semibold text-[#1F1F1F] tabular-nums">
            Konversi akhir: {funnel.conversionRatePct}%
          </span>
        </div>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={funnelChartData}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 12, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 12, fill: '#707070' }}
                axisLine={{ stroke: '#E1E1E1' }}
                tickLine={false}
                allowDecimals={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={155}
                tick={{ fontSize: 12, fill: '#403F3F', fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<FunnelTooltip />} cursor={{ fill: '#F5F5F5' }} />
              <Bar dataKey="count" radius={[0, 8, 8, 0]} maxBarSize={28}>
                {funnelChartData.map((entry, idx) => (
                  <Cell key={entry.event} fill={FUNNEL_SHADES[idx] ?? '#8E8E8E'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {funnelChartData.map((step) => (
            <div key={step.event} className="rounded-xl bg-[#F5F5F5] px-3.5 py-2.5">
              <p className="text-xs text-[#707070] truncate">{step.label}</p>
              <div className="flex items-baseline justify-between mt-0.5 tabular-nums">
                <span className="text-sm font-semibold text-[#1F1F1F]">{step.count}</span>
                <span className="text-xs font-medium text-[#4B4B4B]">{step.stepRatePct}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Recharts Trend Chart + Top Products */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Tren Pesanan &amp; Pendapatan
              </h2>
              <p className="text-xs text-[#707070]">
                Perkembangan transaksi dalam {formatPeriodLabel(period).toLowerCase()}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#707070]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1F1F1F]" /> Pendapatan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#8E8E8E]" /> Jumlah Pesanan
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={trendChartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 12, fill: '#707070' }}
                  axisLine={{ stroke: '#E1E1E1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="rev"
                  tickFormatter={formatCompactRupiah}
                  tick={{ fontSize: 12, fill: '#707070' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <YAxis
                  yAxisId="ord"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#8E8E8E' }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip content={<TrendTooltip />} cursor={{ fill: '#F5F5F5' }} />
                <Bar
                  yAxisId="rev"
                  dataKey="revenue"
                  fill="#1F1F1F"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Line
                  yAxisId="ord"
                  type="monotone"
                  dataKey="orders"
                  stroke="#707070"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#1F1F1F', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: '#1F1F1F' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Products */}
        <div className="xl:col-span-5 rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Produk Terlaris
              </h2>
              <p className="text-xs text-[#707070]">Berdasarkan jumlah terjual dan nilai pesanan</p>
            </div>
            <button
              type="button"
              onClick={onNavigateProducts}
              className="min-h-11 inline-flex items-center text-xs font-semibold text-[#1F1F1F] hover:underline focus-visible:ring-2 focus-visible:ring-[#1F1F1F] rounded px-3 cursor-pointer"
            >
              Kelola Produk
            </button>
          </div>

          <div className="space-y-3">
            {funnel.topProducts.length === 0 ? (
              <p className="text-xs text-[#707070] py-4">Belum ada data penjualan pada periode ini.</p>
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

      {/* Regional Distribution & Human-Readable Activity Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 rounded-2xl border border-[#E1E1E1] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#1F1F1F]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Kota Tujuan Pengiriman
              </h2>
              <p className="text-xs text-[#707070]">Sebaran kota penerima selama periode aktif</p>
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
                  <span className="w-20 text-right text-xs font-semibold text-[#1F1F1F] tabular-nums">
                    {r.orders} pesanan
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
            <Activity className="h-4 w-4 text-[#1F1F1F]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Ringkasan Aktivitas Pengunjung
              </h2>
              <p className="text-xs text-[#707070]">Tindakan pengunjung di toko selama periode aktif</p>
            </div>
          </div>

          <div className="border border-[#E1E1E1] rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F5F5] border-b border-[#E1E1E1]">
                <tr>
                  <th className="py-2.5 px-3.5 text-xs font-semibold text-[#403F3F]">Aktivitas</th>
                  <th className="py-2.5 px-3.5 text-xs font-semibold text-[#403F3F] text-right">
                    Jumlah
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E1E1] tabular-nums">
                {Object.entries(funnel.counts).map(([event, count]) => (
                  <tr key={event}>
                    <td className="py-2 px-3.5 text-xs font-medium text-[#4B4B4B]">
                      {formatAnalyticsEventLabel(event)}
                    </td>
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
