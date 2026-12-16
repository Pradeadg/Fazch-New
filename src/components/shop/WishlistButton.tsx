import React from 'react';
import { Heart } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types/fazch';

export function WishlistButton({ product, className, iconClassName = 'h-5 w-5' }: { product: Product; className: string; iconClassName?: string }) {
  const { isWishlisted, toggleWishlist } = useStore();
  const saved = isWishlisted(product.id);
  const reducedMotion = useReducedMotion();
  return (
    <motion.button type="button" whileTap={reducedMotion ? undefined : { scale: 0.9 }}
      transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }} onClick={() => toggleWishlist(product.id)} aria-pressed={saved}
      aria-label={saved ? `Hapus ${product.name} dari wishlist` : `Simpan ${product.name} ke wishlist`}
      data-wishlist-toggle className={className}>
      <Heart aria-hidden="true" className={`${iconClassName} stroke-[1.75] ${saved ? 'wishlist-heart-saved' : ''}`} />
    </motion.button>
  );
}
