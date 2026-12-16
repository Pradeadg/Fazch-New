import React, { useEffect, useRef, useState } from 'react';
import { Link } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import type { Product, ValidatedCartItem } from '../../types/fazch';
import { formatRupiah, getProductAvailableStock } from '../../utils/format';
import { Button, SafeImage } from '../ui/Primitives';
import { StoreDialog } from './StoreDialog';

export function QuickView({ product, trigger, onClose }: {
  product: Product; trigger: HTMLElement; onClose: () => void;
}) {
  const { cart, addToCart, refreshBootstrap } = useStore();
  const single = product.variants.length === 1 ? product.variants[0] : undefined;
  const [color, setColor] = useState(single?.colorName ?? '');
  const [size, setSize] = useState(single?.size ?? '');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const busy = useRef(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const colors = [...new Set(product.variants.map((variant) => variant.colorName))];
  const forColor = product.variants.filter((variant) => variant.colorName === color);
  const selected = forColor.find((variant) => variant.size === size);
  const stock = selected ? Math.max(0, selected.stock - selected.reserved) : getProductAvailableStock(product);
  const image = product.images.find((entry) => color && entry.alt.toLowerCase().includes(color.toLowerCase()))
    ?? product.images[colors.indexOf(color)] ?? product.images[0];

  const resetFeedback = () => { setError(''); setMessage(''); };
  const add = async () => {
    if (busy.current) return;
    resetFeedback();
    if (!selected) {
      setError(color ? 'Pilih ukuran dulu.' : 'Pilih warna dan ukuran dulu.');
      return;
    }
    busy.current = true;
    setPending(true);
    const controller = new AbortController();
    request.current = controller;
    const qty = (cart.find((item) => item.variantId === selected.id)?.qty ?? 0) + 1;
    try {
      if (qty > 20) {
        setError('Maksimal 20 item per varian. Sesuaikan jumlah di keranjang.');
        return;
      }
      const response = await fetch('/api/cart/validate', {
        signal: controller.signal, method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [{ variantId: selected.id, qty }] }),
      });
      if (!response.ok) throw new Error('Validation failed');
      const { items } = await response.json() as { items: ValidatedCartItem[] };
      if (controller.signal.aborted) return;
      const current = items.find((item) => item.variantId === selected.id);
      if (!current || current.issue || current.qty < qty || current.availableStock !== stock
        || !addToCart(selected.id, 1, { silent: true, availableStock: current.availableStock })) {
        setError('Stok berubah. Pilih varian lain atau sesuaikan jumlah di keranjang.');
        void refreshBootstrap();
        return;
      }
      setMessage('Ditambahkan ke keranjang.');
    } catch {
      if (!controller.signal.aborted) setError('Stok belum bisa diperiksa. Coba lagi.');
    } finally {
      busy.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  };

  return (
    <StoreDialog title="Lihat cepat" mode="sheet" trigger={trigger} onClose={onClose}>
      <div className="flex items-center gap-4">
        <SafeImage src={image?.url} alt={image?.alt || product.name} fallbackTitle={product.name}
          className="h-28 w-20 shrink-0 rounded-xl bg-[#F5F5F5] object-cover" />
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold">{product.name}</h3>
          <p className="text-base font-semibold">{formatRupiah(selected?.price ?? product.basePrice)}</p>
          <p className="mt-1 text-sm text-[#4B4B4B]">{stock > 0 ? `Sisa ${stock}` : 'Habis'}</p>
        </div>
      </div>
      <fieldset disabled={pending} className="space-y-3">
        <legend className="sr-only">Varian produk</legend>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Warna
          <select value={color} onChange={(event) => {
            setColor(event.target.value); setSize(''); resetFeedback();
          }} className="min-h-11 rounded-lg border border-[#858585] px-3">
            <option value="">Pilih warna</option>
            {colors.map((entry) => {
              const sold = !product.variants.some((variant) => variant.colorName === entry && variant.stock > variant.reserved);
              return <option key={entry} value={entry} disabled={sold}>{entry}{sold ? ' · Habis' : ''}</option>;
            })}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Ukuran
          <select value={size} onChange={(event) => { setSize(event.target.value); resetFeedback(); }}
            className="min-h-11 rounded-lg border border-[#858585] px-3" disabled={!color}>
            <option value="">Pilih ukuran</option>
            {forColor.map((variant) => (
              <option key={variant.id} value={variant.size} disabled={variant.stock <= variant.reserved}>
                {variant.size}{variant.stock <= variant.reserved ? ' · Habis' : ''}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <p role="alert" className="text-sm text-[#C62828]">{error}</p>
      <p role="status" className="text-sm font-medium">{message}</p>
      <div className="flex flex-col gap-2">
        <Button disabled={getProductAvailableStock(product) <= 0} loading={pending} onClick={() => void add()}>
          Tambah ke keranjang
        </Button>
        <Link to={`/produk/${product.slug}`} onClick={onClose}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#858585] px-4 text-center text-sm font-semibold">
          Lihat detail lengkap
        </Link>
      </div>
    </StoreDialog>
  );
}
