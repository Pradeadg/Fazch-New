import React, { useMemo, useRef, useState } from 'react';
import { MessageCircle, Search, Users, X } from 'lucide-react';
import { formatDateIndo, formatRupiah } from '../../utils/format';
import { formatOrderStatusLabel } from '../../utils/adminHelpers';
import type { AdminCustomerSummary } from '../../types/fazch';
import { Button, useFocusTrap } from '../ui/Primitives';

interface AdminCustomersProps {
  customers: AdminCustomerSummary[];
  onInspectOrder: (orderId: string) => void;
}

export function AdminCustomers({ customers, onInspectOrder }: AdminCustomersProps) {
  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState<'all' | 'guest' | 'registered'>('all');
  const [selected, setSelected] = useState<AdminCustomerSummary | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useFocusTrap(Boolean(selected), drawerRef, () => setSelected(null));

  const filtered = useMemo(() => {
    let list = customers;
    if (segment === 'guest') list = list.filter((c) => c.isGuest);
    if (segment === 'registered') list = list.filter((c) => !c.isGuest);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          (c.email || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [customers, segment, query]);

  const toWa = (phone: string) => {
    const d = phone.replace(/\D/g, '');
    return d.startsWith('0') ? `62${d.slice(1)}` : d;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Pelanggan</h1>
          <p className="text-xs sm:text-sm text-[#707070]">
            Daftar pembeli tamu dan pelanggan terdaftar beserta total belanja dan riwayat pesanan.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="admin-customers-search" className="sr-only">
            Cari pelanggan
          </label>
          <Search
            className="h-4 w-4 text-[#707070] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="admin-customers-search"
            name="customerQuery"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, nomor WA, atau email…"
            className="w-full min-h-11 h-11 pl-10 pr-3.5 rounded-full border border-[#E1E1E1] bg-white text-sm text-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]"
          />
        </div>
      </div>

      {/* Segment Filters */}
      <div role="tablist" aria-label="Filter tipe pelanggan" className="flex flex-wrap gap-2">
        {[
          { id: 'all' as const, label: `Semua (${customers.length})` },
          { id: 'guest' as const, label: `Pembeli Tamu (${customers.filter((c) => c.isGuest).length})` },
          {
            id: 'registered' as const,
            label: `Akun Terdaftar (${customers.filter((c) => !c.isGuest).length})`,
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={segment === t.id}
            onClick={() => setSegment(t.id)}
            className={`min-h-11 px-4 rounded-full text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer ${
              segment === t.id
                ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                : 'bg-white border border-[#E1E1E1] text-[#4B4B4B] hover:border-[#1F1F1F]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E1E1E1] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F5F5F5] border-b border-[#E1E1E1]">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Pelanggan</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Tipe</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Kontak</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F] text-right">
                  Pesanan
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F] text-right">
                  Total Belanja
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Order Terakhir</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E1E1]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#707070]">
                    <Users className="h-8 w-8 mx-auto mb-2 text-[#CACACA]" aria-hidden="true" />
                    Belum ada data pelanggan untuk filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((cust) => (
                  <tr key={cust.key} className="hover:bg-[#FAFAFA]">
                    <td className="py-3.5 px-4 font-semibold text-[#1F1F1F]">{cust.name}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          cust.isGuest
                            ? 'bg-[#F5F5F5] text-[#4B4B4B] border-[#E1E1E1]'
                            : 'bg-[#1F1F1F] text-[#FAFAFA] border-[#1F1F1F]'
                        }`}
                      >
                        {cust.isGuest ? 'Pembeli Tamu' : 'Terdaftar'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#4B4B4B]">
                      <p className="tabular-nums">{cust.phone}</p>
                      {cust.email && <p className="text-[#707070]">{cust.email}</p>}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-xs">
                      <span className="font-semibold text-[#1F1F1F]">{cust.orderCount}</span>{' '}
                      <span className="text-[#707070]">({cust.paidOrderCount} lunas)</span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-[#1F1F1F] tabular-nums">
                      {formatRupiah(cust.totalSpend)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#707070]">
                      <p className="font-medium text-[#1F1F1F] tabular-nums">{cust.lastOrderNo}</p>
                      <p>{formatDateIndo(cust.lastOrderAt)}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button variant="secondary" size="sm" onClick={() => setSelected(cust)}>
                        Riwayat
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail Drawer */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Riwayat Pelanggan ${selected.name}`}
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div
            ref={drawerRef}
            tabIndex={-1}
            className="w-full max-w-lg h-full bg-white border-l border-[#E1E1E1] flex flex-col focus:outline-none"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E1E1E1]">
              <div>
                <p className="text-xs text-[#707070]">Profil Pelanggan</p>
                <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">
                  {selected.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup profil pelanggan"
                className="h-11 w-11 rounded-full inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F5F5F5] p-3.5">
                  <p className="text-xs text-[#707070]">Total Belanja</p>
                  <p className="font-display text-xl font-bold text-[#1F1F1F] tabular-nums mt-0.5">
                    {formatRupiah(selected.totalSpend)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F5F5F5] p-3.5">
                  <p className="text-xs text-[#707070]">Total Pesanan</p>
                  <p className="font-display text-xl font-bold text-[#1F1F1F] tabular-nums mt-0.5">
                    {selected.orderCount} ({selected.paidOrderCount} lunas)
                  </p>
                </div>
              </div>

              {selected.phone !== '-' && (
                <a
                  href={`https://wa.me/${toWa(selected.phone)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 min-h-11 px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hubungi WhatsApp ({selected.phone})</span>
                </a>
              )}

              <div className="space-y-2.5">
                <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                  Riwayat Pesanan ({selected.orders.length})
                </h3>
                {selected.orders.length === 0 ? (
                  <p className="text-xs text-[#707070]">Pelanggan terdaftar ini belum memiliki pesanan.</p>
                ) : (
                  <div className="space-y-2">
                    {selected.orders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setSelected(null);
                          onInspectOrder(o.id);
                        }}
                        className="w-full text-left p-3.5 rounded-xl border border-[#E1E1E1] hover:border-[#1F1F1F] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                            {o.orderNo}
                          </p>
                          <p className="text-xs text-[#707070]">{formatDateIndo(o.createdAt)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                            {formatRupiah(o.total)}
                          </p>
                          <p className="text-xs text-[#707070]">
                            {formatOrderStatusLabel(o.status)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
