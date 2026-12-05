import React from 'react';
import { Heart, ShoppingCart } from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { formatRupiah, getProductAvailableStock } from '../../utils/format';
import type { Product } from '../../types/fazch';
import { SafeImage } from '../ui/Primitives';

export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const { navigate } = useRouter();
  const { isWishlisted, toggleWishlist, addToCart, openVariantPicker } = useStore();

  const wishlisted = isWishlisted(product.id);
  const totalStock = getProductAvailableStock(product);
  const soldOut = totalStock <= 0;
  const availableVariants = product.variants.filter((v) => v.stock - v.reserved > 0);
  const displayImage = product.images[0];

  const handleQuickAction = (intent: 'cart' | 'checkout', e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (soldOut) return;

    if (product.variants.length > 1) {
      openVariantPicker(product, intent);
      return;
    }

    const single = availableVariants[0];
    if (!single) return;
    const added = addToCart(single.id, 1, { openCart: intent === 'cart' });
    if (added && intent === 'checkout') {
      navigate('/checkout');
    }
  };

  return (
    <article className="group flex flex-col">
      {/* Studio Portrait Media Frame (clean Athora 5:7 ratio, <= 200ms zoom) */}
      <div className="relative aspect-[5/7] w-full rounded-2xl overflow-hidden bg-[#F5F5F5] mb-4 transition-shadow duration-200 ease-out group-hover:fazch-media-shadow">
        <Link to={`/produk/${product.slug}`} className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F1F1F]">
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
            onClick={(e) => handleQuickAction('cart', e)}
            aria-label={`Tambah ${product.name} ke keranjang`}
            className="h-11 w-11 rounded-full bg-white/95 backdrop-blur-sm shadow-sm flex items-center justify-center text-[#1F1F1F] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer"
          >
            <ShoppingCart className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            aria-label={wishlisted ? `Hapus ${product.name} dari wishlist` : `Simpan ${product.name} ke wishlist`}
            aria-pressed={wishlisted}
            className="h-11 w-11 rounded-full bg-white/95 backdrop-blur-sm shadow-sm flex items-center justify-center text-[#1F1F1F] hover:bg-white transition-colors duration-150 cursor-pointer"
          >
            <motion.span
              key={wishlisted ? 'saved' : 'unsaved'}
              initial={false}
              animate={wishlisted ? { scale: [1, 1.24, 1] } : { scale: 1 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center justify-center"
            >
              <Heart
                className={`h-[18px] w-[18px] stroke-[1.75] transition-colors duration-150 ${
                  wishlisted ? 'fill-[#1F1F1F] text-[#1F1F1F]' : ''
                }`}
                aria-hidden="true"
              />
            </motion.span>
          </motion.button>
        </div>

        {/* Sold Out Overlay (R3.7) */}
        {soldOut && (
          <div className="absolute inset-x-3 bottom-3 bg-white/95 rounded-full py-2.5 text-center text-xs font-semibold text-[#403F3F]">
            Habis
          </div>
        )}

        {/* Hover Black Quick Checkout Popup (R3.3) */}
        {!soldOut && (
          <div className="hidden md:block absolute inset-x-3.5 bottom-3.5 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-[opacity,transform] duration-150 ease-out">
            <button
              type="button"
              onClick={(e) => handleQuickAction('checkout', e)}
              className="w-full min-h-[44px] rounded-full bg-[#1F1F1F] text-[#FAFAFA] shadow-md text-xs font-semibold hover:bg-black active:scale-[0.98] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              Checkout
            </button>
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
      </div>
    </article>
  );
}
