import React from 'react';
import { Heart } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types/fazch';

export function WishlistButton({ product, className }: { product: Product; className: string }) {
  const { isWishlisted, toggleWishlist } = useStore();
  const saved = isWishlisted(product.id);
  return (
    <button type="button" onClick={() => toggleWishlist(product.id)} aria-pressed={saved}
      aria-label={saved ? `Hapus ${product.name} dari wishlist` : `Simpan ${product.name} ke wishlist`}
      data-wishlist-toggle className={className}>
      <Heart aria-hidden="true" className={`h-5 w-5 stroke-[1.75] ${saved ? 'wishlist-heart-saved' : ''}`} />
    </button>
  );
}
