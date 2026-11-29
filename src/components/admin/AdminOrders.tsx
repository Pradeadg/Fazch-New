import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Printer,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { formatDateIndo, formatRupiah } from '../../utils/format';
import type { Order, OrderStatus } from '../../types/fazch';
import { Button, SafeImage } from '../ui/Primitives';

interface AdminOrdersProps {
  orders: Order[];
  selectedOrderId: string | null;
  onSelectOrder: (orderId: string | null) => void;
  onUpdateOrder: (
    orderId: string,
    payload: { status: OrderStatus; trackingNo: string | null; note?: string }
  ) => Promise<boolean>;
}

type OrderFilterTab = 'all' | 'pending' | 'process' | 'shipped' | 'done' | 'expired';

const STATUS_BADGES: Record<OrderStatus, { label: string; cls: string }> = {
  pending_payment: { label: 'Menunggu Bayar', cls: 'bg-[#FFF7E6] text-[#B26A00] border-[#F3D8A8]' },
  paid: { label: 'Dibayar', cls: 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]' },
  processing: { label: 'Dikemas', cls: 'bg-[#F5F5F5] text-[#1F1F1F] border-[#E1E1E1]' },
  shipped: { label: 'Dikirim', cls: 'bg-[#1F1F1F] text-[#FAFAFA] border-[#1F1F1F]' },
  delivered: { label: 'Sampai', cls: 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]' },
  completed: { label: 'Selesai', cls: 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]' },
  expired: { label: 'Expired', cls: 'bg-[#FDECEC] text-[#C62828] border-[#F3BFC0]' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-[#FDECEC] text-[#C62828] border-[#F3BFC0]' },
  failed: { label: 'Gagal', cls: 'bg-[#FDECEC] text-[#C62828] border-[#F3BFC0]' },
};

function toWaInternational(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export function AdminOrders({
  orders,
  selectedOrderId,
  onSelectOrder,
  onUpdateOrder,
}: AdminOrdersProps) {
  const [filterTab, setFilterTab] = useState<OrderFilterTab>('all');
  const [query, setQuery] = useState('');
  const [statusDraft, setStatusDraft] = useState<OrderStatus>('processing');
  const [resiDraft, setResiDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [printMode, setPrintMode] = useState<'invoice' | 'packing' | null>(null);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const openOrderDrawer = (ord: Order) => {
    setStatusDraft(ord.status);
    setResiDraft(ord.trackingNo || '');
    setNoteDraft('');
    setPrintMode(null);
    onSelectOrder(ord.id);
  };

  const tabCounts = useMemo(() => {
    return {
      all: orders.length,
      pending: orders.filter((o) => o.status === 'pending_payment').length,
      process: orders.filter((o) => o.status === 'paid' || o.status === 'processing').length,
      shipped: orders.filter((o) => o.status === 'shipped').length,
      done: orders.filter((o) => o.status === 'delivered' || o.status === 'completed').length,
      expired: orders.filter(
        (o) => o.status === 'expired' || o.status === 'cancelled' || o.status === 'failed'
      ).length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    let list = orders;
    if (filterTab === 'pending') list = list.filter((o) => o.status === 'pending_payment');
    else if (filterTab === 'process')
      list = list.filter((o) => o.status === 'paid' || o.status === 'processing');
    else if (filterTab === 'shipped') list = list.filter((o) => o.status === 'shipped');
    else if (filterTab === 'done')
      list = list.filter((o) => o.status === 'delivered' || o.status === 'completed');
    else if (filterTab === 'expired')
      list = list.filter(
        (o) => o.status === 'expired' || o.status === 'cancelled' || o.status === 'failed'
      );

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.orderNo.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.includes(q) ||
          (o.trackingNo || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [orders, filterTab, query]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    try {
      const ok = await onUpdateOrder(selectedOrder.id, {
        status: statusDraft,
        trackingNo: resiDraft.trim() || null,
        note: noteDraft.trim() || undefined,
      });
      if (ok) {
        setNoteDraft('');
      }
    } finally {
      setSaving(false);
    }
  };

  const buildWhatsappHref = (ord: Order) => {
    const waNumber = toWaInternational(ord.customerPhone);
    const statusLabel = STATUS_BADGES[ord.status]?.label || ord.status;
    const resiInfo = ord.trackingNo ? ` Nomor resi ${ord.courier}: ${ord.trackingNo}.` : '';
    const msg = `Assalamu'alaikum ${ord.customerName}, ini update pesanan FAZCH ${ord.orderNo} (Total ${formatRupiah(
      ord.total
    )}). Status saat ini: ${statusLabel}.${resiInfo} Terima kasih telah berbelanja di FAZCH.`;
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`;
  };

  const triggerPrint = (mode: 'invoice' | 'packing') => {
    setPrintMode(mode);
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  const filterTabs: Array<{ id: OrderFilterTab; label: string; count: number }> = [
    { id: 'all', label: 'Semua', count: tabCounts.all },
    { id: 'pending', label: 'Pending', count: tabCounts.pending },
    { id: 'process', label: 'Perlu Diproses', count: tabCounts.process },
    { id: 'shipped', label: 'Dikirim', count: tabCounts.shipped },
    { id: 'done', label: 'Selesai', count: tabCounts.done },
    { id: 'expired', label: 'Expired / Batal', count: tabCounts.expired },
  ];

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">Manajemen Pesanan</h1>
          <p className="text-xs sm:text-sm text-[#707070]">
            Perbarui status &amp; nomor resi (otomatis mencatat Track History), cetak invoice/slip, atau hubungi via WhatsApp.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="h-4 w-4 text-[#707070] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari no. order, nama, WA, resi..."
            className="w-full h-10 pl-10 pr-3.5 rounded-full border border-[#E1E1E1] bg-white text-sm text-[#1F1F1F]"
          />
        </div>
      </div>

      {/* Quick Filter Tabs */}
      <div className="no-print flex flex-wrap gap-2">
        {filterTabs.map((t) => {
          const active = filterTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterTab(t.id)}
              className={`inline-flex items-center gap-2 min-h-[38px] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                  : 'bg-white border border-[#E1E1E1] text-[#4B4B4B] hover:border-[#1F1F1F] hover:text-[#1F1F1F]'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-[#F5F5F5] text-[#403F3F]'
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders Table */}
      <div className="no-print rounded-2xl border border-[#E1E1E1] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F5F5F5] border-b border-[#E1E1E1]">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">No. Pesanan</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Pelanggan</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Item &amp; Kurir</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Total</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F]">Status</th>
                <th className="py-3 px-4 text-xs font-semibold text-[#403F3F] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E1E1]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[#707070]">
                    Tidak ada pesanan pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const badge = STATUS_BADGES[ord.status] ?? {
                    label: ord.status,
                    cls: 'bg-[#F5F5F5] text-[#1F1F1F] border-[#E1E1E1]',
                  };
                  return (
                    <tr
                      key={ord.id}
                      className="hover:bg-[#FAFAFA] transition-colors cursor-pointer"
                      onClick={() => openOrderDrawer(ord)}
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#1F1F1F] tabular-nums">{ord.orderNo}</p>
                        <p className="text-[11px] text-[#707070]">{formatDateIndo(ord.createdAt)}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#1F1F1F]">{ord.customerName}</p>
                        <p className="text-xs text-[#707070] tabular-nums">{ord.customerPhone}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs text-[#1F1F1F]">
                          {ord.items.reduce((s, i) => s + i.qty, 0)} pcs · {ord.courier} {ord.service}
                        </p>
                        <p className="text-[11px] text-[#707070] tabular-nums">
                          {ord.trackingNo ? `Resi: ${ord.trackingNo}` : ord.shippingAddress.city}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#1F1F1F] tabular-nums">
                        {formatRupiah(ord.total)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button variant="secondary" size="sm" onClick={() => openOrderDrawer(ord)}>
                          Detail
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Drawer + Printable Invoice/Packing Slip */}
      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Pesanan ${selectedOrder.orderNo}`}
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onSelectOrder(null);
          }}
        >
          <div className="w-full max-w-2xl h-full bg-white border-l border-[#E1E1E1] flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="no-print flex items-center justify-between px-6 py-4 border-b border-[#E1E1E1]">
              <div>
                <p className="text-xs font-medium text-[#707070]">Detail Pesanan</p>
                <h2 className="font-display text-xl font-semibold text-[#1F1F1F] tabular-nums">
                  {selectedOrder.orderNo}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectOrder(null)}
                aria-label="Tutup detail pesanan"
                className="h-10 w-10 rounded-full inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Printable Invoice / Packing Slip View (visible in print or toggle preview) */}
            {printMode && (
              <div className="print-only-slip p-6 bg-white border-b border-[#E1E1E1] space-y-5">
                <div className="flex items-start justify-between border-b border-[#1F1F1F] pb-4">
                  <div>
                    <p className="font-display text-2xl font-bold tracking-[0.22em] text-[#1F1F1F]">
                      FAZCH
                    </p>
                    <p className="text-xs text-[#4B4B4B] mt-1">
                      {printMode === 'invoice' ? 'FAKTUR PEMBELIAN (INVOICE)' : 'SLIP PENGEMASAN (PACKING SLIP)'}
                    </p>
                  </div>
                  <div className="text-right text-xs text-[#4B4B4B] tabular-nums">
                    <p className="font-semibold text-[#1F1F1F]">{selectedOrder.orderNo}</p>
                    <p>{formatDateIndo(selectedOrder.createdAt)}</p>
                    <p>Kurir: {selectedOrder.courier} {selectedOrder.service}</p>
                    {selectedOrder.trackingNo && <p>Resi: {selectedOrder.trackingNo}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#1F1F1F] uppercase tracking-wider mb-1">Penerima</p>
                    <p className="font-medium text-[#1F1F1F]">{selectedOrder.customerName}</p>
                    <p className="text-[#4B4B4B] tabular-nums">{selectedOrder.customerPhone}</p>
                    <p className="text-[#4B4B4B] mt-1 leading-relaxed">
                      {selectedOrder.shippingAddress.streetAddress}, {selectedOrder.shippingAddress.areaLabel}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#1F1F1F] uppercase tracking-wider mb-1">Pengirim</p>
                    <p className="font-medium text-[#1F1F1F]">FAZCH Studio Bandung</p>
                    <p className="text-[#4B4B4B]">Jl. Cisangkuy No. 48, Bandung Wetan, 40114</p>
                  </div>
                </div>

                <table className="w-full text-xs border-y border-[#E1E1E1]">
                  <thead>
                    <tr className="border-b border-[#E1E1E1] text-[#403F3F]">
                      <th className="py-2 text-left">Produk</th>
                      <th className="py-2 text-left">Varian</th>
                      <th className="py-2 text-right">Qty</th>
                      {printMode === 'invoice' && <th className="py-2 text-right">Subtotal</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEEEEE]">
                    {selectedOrder.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2 font-medium text-[#1F1F1F]">{item.nameSnapshot}</td>
                        <td className="py-2 text-[#4B4B4B]">{item.colorName} · {item.size}</td>
                        <td className="py-2 text-right tabular-nums">{item.qty}</td>
                        {printMode === 'invoice' && (
                          <td className="py-2 text-right font-medium tabular-nums">
                            {formatRupiah(item.priceSnapshot * item.qty)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>

                {printMode === 'invoice' && (
                  <div className="flex justify-end">
                    <div className="w-56 space-y-1 text-xs tabular-nums">
                      <div className="flex justify-between text-[#4B4B4B]">
                        <span>Subtotal</span>
                        <span>{formatRupiah(selectedOrder.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#4B4B4B]">
                        <span>Ongkir</span>
                        <span>
                          {selectedOrder.freeShippingApplied
                            ? 'GRATIS'
                            : formatRupiah(selectedOrder.shippingCost)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-[#1F1F1F] pt-1.5 text-sm font-bold text-[#1F1F1F]">
                        <span>Total</span>
                        <span>{formatRupiah(selectedOrder.total)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="no-print flex items-center justify-end gap-2 pt-2">
                  <Button variant="ghost" size="sm" onClick={() => setPrintMode(null)}>
                    Tutup Pratinjau Cetak
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Cetak Sekarang
                  </Button>
                </div>
              </div>
            )}

            {/* Interactive Drawer Body */}
            <div className="no-print flex-1 overflow-y-auto p-6 space-y-6">
              {/* Action Quick Bar: WA + Print Invoice / Packing Slip */}
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={buildWhatsappHref(selectedOrder)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buka WhatsApp Pelanggan</span>
                  <ExternalLink className="h-3 w-3 opacity-75" aria-hidden="true" />
                </a>
                <Button variant="secondary" size="sm" onClick={() => triggerPrint('invoice')}>
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  Cetak Invoice
                </Button>
                <Button variant="secondary" size="sm" onClick={() => triggerPrint('packing')}>
                  <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  Packing Slip
                </Button>
              </div>

              {/* Customer & Shipping Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-[#E1E1E1] p-4 bg-[#FAFAFA]">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#707070]">
                    Pelanggan
                  </p>
                  <p className="text-sm font-semibold text-[#1F1F1F]">{selectedOrder.customerName}</p>
                  <p className="text-xs text-[#4B4B4B] tabular-nums">{selectedOrder.customerPhone}</p>
                  <p className="text-xs text-[#707070]">
                    Metode: {selectedOrder.paymentMethod.toUpperCase()} ({selectedOrder.paymentStatus})
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#707070]">
                    Pengiriman
                  </p>
                  <p className="text-sm font-semibold text-[#1F1F1F]">
                    {selectedOrder.courier} {selectedOrder.service}
                  </p>
                  <p className="text-xs text-[#4B4B4B] leading-relaxed">
                    {selectedOrder.shippingAddress.streetAddress}, {selectedOrder.shippingAddress.areaLabel}
                  </p>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                  Item Pesanan ({selectedOrder.items.length})
                </h3>
                <div className="divide-y divide-[#E1E1E1] rounded-2xl border border-[#E1E1E1]">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="p-3.5 flex items-center gap-3">
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.nameSnapshot}
                        className="h-14 w-11 rounded-lg object-cover bg-[#F5F5F5] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#1F1F1F] truncate">
                          {item.nameSnapshot}
                        </p>
                        <p className="text-xs text-[#707070]">
                          {item.colorName} · Size {item.size} · {item.qty}×
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                        {formatRupiah(item.priceSnapshot * item.qty)}
                      </p>
                    </div>
                  ))}
                  {(selectedOrder.bundleDiscount ?? 0) > 0 && (
                    <div className="p-3.5 bg-[#FAFAFA] flex items-center justify-between text-xs font-medium text-[#2E7D5B]">
                      <span>
                        Diskon Paket (
                        {selectedOrder.appliedBundles?.map((b) => b.title).join(', ') || 'Bundle'})
                      </span>
                      <span className="tabular-nums">
                        -{formatRupiah(selectedOrder.bundleDiscount ?? 0)}
                      </span>
                    </div>
                  )}
                  <div className="p-3.5 bg-[#F5F5F5] flex items-center justify-between text-sm font-semibold text-[#1F1F1F]">
                    <span>Total Pembayaran</span>
                    <span className="tabular-nums">{formatRupiah(selectedOrder.total)}</span>
                  </div>
                </div>
              </div>

              {/* Update Status & Tracking Form */}
              <form
                onSubmit={handleSave}
                className="rounded-2xl border border-[#E1E1E1] p-4 space-y-3 bg-white"
              >
                <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                  Perbarui Status &amp; Nomor Resi
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Status Pesanan
                    </label>
                    <select
                      value={statusDraft}
                      onChange={(e) => setStatusDraft(e.target.value as OrderStatus)}
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    >
                      <option value="pending_payment">Menunggu Pembayaran</option>
                      <option value="paid">Dibayar (Perlu Diproses)</option>
                      <option value="processing">Sedang Dikemas</option>
                      <option value="shipped">Dikirim</option>
                      <option value="delivered">Sampai Tujuan</option>
                      <option value="completed">Selesai</option>
                      <option value="cancelled">Dibatalkan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#403F3F] mb-1">
                      Nomor Resi ({selectedOrder.courier})
                    </label>
                    <input
                      type="text"
                      value={resiDraft}
                      onChange={(e) => setResiDraft(e.target.value)}
                      placeholder="Contoh: JNE04261129001"
                      className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#403F3F] mb-1">
                    Catatan Track History (opsional)
                  </label>
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Kosongkan untuk catatan otomatis sistem"
                    className="w-full h-10 px-3 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F]"
                  />
                </div>
                <Button type="submit" variant="primary" size="sm" loading={saving}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Simpan Status &amp; Tulis Track History
                </Button>
              </form>

              {/* Track History Timeline */}
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-semibold text-[#1F1F1F]">
                  Track History ({selectedOrder.events.length})
                </h3>
                <div className="space-y-2.5 border-l-2 border-[#E1E1E1] pl-4 ml-2">
                  {selectedOrder.events
                    .slice()
                    .reverse()
                    .map((evt) => (
                      <div key={evt.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#1F1F1F]" />
                        <p className="text-xs font-semibold text-[#1F1F1F]">{evt.title}</p>
                        <p className="text-xs text-[#4B4B4B] mt-0.5">{evt.note}</p>
                        <p className="text-[11px] text-[#707070] mt-0.5 tabular-nums">
                          {formatDateIndo(evt.createdAt)}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
