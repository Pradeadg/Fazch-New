import React, { useLayoutEffect, useRef } from 'react';
import { Heart } from 'lucide-react';
import { useRouter } from '../../context/RouterContext';
import type { Product } from '../../types/fazch';
import { EmptyState } from '../ui/Primitives';
import { ProductCard } from './ProductCard';

export function WishlistCards({ products, className }: { products: Product[]; className: string }) {
  const { navigate } = useRouter();
  const list = useRef<HTMLDivElement>(null);
  const removing = useRef<{ productId: string; index: number } | null>(null);

  useLayoutEffect(() => {
    const previous = removing.current;
    if (!previous || products.some((product) => product.id === previous.productId)) return;
    removing.current = null;
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>('button[data-wishlist-toggle]');
    const next = buttons?.[Math.min(previous.index, buttons.length - 1)] ?? list.current?.querySelector('button');
    next?.focus();
  }, [products]);

  return (
    <div ref={list}>
      {products.length === 0 ? (
        <EmptyState icon={<Heart className="h-9 w-9 stroke-[1.5]" aria-hidden="true" />}
          title="Wishlist Masih Kosong" description="Ketuk ikon hati pada produk yang kamu sukai agar mudah ditemukan kembali nanti."
          actionLabel="Jelajahi Koleksi" onAction={() => navigate('/katalog')} />
      ) : (
        <div className={className}>
          {products.map((product, index) => (
            <div key={product.id} className="flex flex-col [&>article]:grow" onClickCapture={(event) => {
              const toggle = (event.target as Element).closest('button[data-wishlist-toggle]');
              if (toggle) removing.current = { productId: product.id, index };
            }}>
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
