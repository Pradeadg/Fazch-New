import React from 'react';
import { ShoppingCart } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { formatRupiah, getProductAvailableStock } from '../../utils/format';
import type { Product } from '../../types/fazch';
import { WishlistButton } from './WishlistButton';
import { SafeImage } from '../ui/Primitives';

export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const { addToCart, openVariantPicker, openQuickView } = useStore();
  const totalStock = getProductAvailableStock(product);
  const soldOut = totalStock <= 0;
  const availableVariants = product.variants.filter((v) => v.stock - v.reserved > 0);
  const displayImage = product.images[0];

  const handleCart = () => {
    if (product.variants.length > 1) {
      openVariantPicker(product, 'cart');
      return;
    }
    const single = availableVariants[0];
    if (single) addToCart(single.id, 1, { openCart: true });
  };

  return (
    <article className="group flex flex-col">
      {/* Studio Portrait Media Frame (clean Athora 5:7 ratio, <= 200ms zoom) */}
      <div className="relative aspect-[5/7] w-full rounded-2xl overflow-hidden bg-[#F5F5F5] mb-4 transition-shadow duration-200 ease-out group-hover:fazch-media-shadow">
        <Link
          to={`/produk/${product.slug}`} className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F1F1F]">
          <SafeImage
            src={displayImage?.url}
            alt={displayImage?.alt || product.name}
            fallbackTitle={product.name}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            className={`h-full w-full object-cover object-top transition-transform duration-200 ease-out ${
              soldOut ? 'opacity-55 grayscale' : 'group-hover:scale-[1.03]'
            }`}
          />
        </Link>

        {/* Top-Right Circular Action Icons (touch-accessible >= 44x44px — R3.3, R3.8) */}
        <div className="absolute top-3 right-3 flex flex-col gap-2 z-10">
          <motion.button
            type="button"
            disabled={soldOut}
            whileTap={soldOut ? undefined : { scale: 0.92 }}
            transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
            onClick={handleCart}
            aria-label={`Tambah ${product.name} ke keranjang`}
            className="h-11 w-11 rounded-full bg-white/95 backdrop-blur-sm shadow-sm flex items-center justify-center text-[#1F1F1F] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer"
          >
            <ShoppingCart className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
          </motion.button>

          <WishlistButton product={product} iconClassName="h-[18px] w-[18px]" className="h-11 w-11 rounded-full bg-white/95 backdrop-blur-sm shadow-sm flex items-center justify-center text-[#1F1F1F] hover:bg-white transition-colors duration-150 cursor-pointer" />
        </div>

        {/* Sold Out Overlay (R3.7) */}
        {soldOut && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 bg-white/95 rounded-full py-2.5 text-center text-xs font-semibold text-[#403F3F]">
            Habis
          </div>
        )}

      </div>

      {/* Centered Editorial Metadata */}
      <div className="flex flex-col items-center text-center flex-1 px-1.5 space-y-1">
        <span className="text-xs text-[#707070] truncate max-w-full">
          {product.collectionLabel}
        </span>

        <Link
          to={`/produk/${product.slug}`}
          className="font-display text-base sm:text-[17px] font-semibold text-[#1F1F1F] leading-snug hover:underline line-clamp-2"
        >
          {product.name}
        </Link>

        <div className="flex items-baseline justify-center gap-2 pt-0.5">
          <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
            {formatRupiah(product.basePrice)}
          </span>
          {product.comparePrice && product.comparePrice > product.basePrice && (
            <span className="text-xs text-[#707070] line-through tabular-nums">
              {formatRupiah(product.comparePrice)}
            </span>
          )}
        </div>
        <button type="button" onClick={(event) => openQuickView(product.id, event.currentTarget)}
          aria-label={`Lihat cepat ${product.name}`}
          className="mt-1 min-h-11 px-3 text-xs font-semibold text-[#403F3F] underline underline-offset-4 hover:text-[#1F1F1F] focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-[#1F1F1F] cursor-pointer">
          Lihat cepat
        </button>
      </div>
    </article>
  );
}
