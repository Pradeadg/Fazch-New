import React from 'react';
import { Heart, ShoppingCart } from 'lucide-react';
import { Link, useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { formatRupiah, getProductAvailableStock } from '../../utils/format';
import type { Product } from '../../types/fazch';
import { SafeImage } from '../ui/Primitives';

export function ProductCard({ product }: { product: Product }) {
  const { navigate } = useRouter();
  const { isWishlisted, toggleWishlist, addToCart, openVariantPicker } = useStore();

  const wishlisted = isWishlisted(product.id);
  const totalStock = getProductAvailableStock(product);
  const soldOut = totalStock <= 0;

  const availableVariants = product.variants.filter((v) => v.stock - v.reserved > 0);
  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.colorHex, v.colorName])).entries()
  );

  const handleQuickAction = (intent: 'cart' | 'checkout', e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (soldOut) return;

    // R3.5: If product has multiple variants, open variant picker first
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
      {/* Studio Portrait Media Frame matching Figma lookbook cards */}
      <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#EAEAEA] mb-3.5 transition-shadow duration-200 group-hover:fazch-media-shadow">
        <Link to={`/produk/${product.slug}`} className="block h-full w-full">
          <SafeImage
            src={product.images[0]?.url}
            alt={product.images[0]?.alt || product.name}
            fallbackTitle={product.name}
            className={`h-full w-full object-cover object-top transition-transform duration-200 ${
              soldOut ? 'opacity-55 grayscale' : 'group-hover:scale-[1.03]'
            }`}
          />
        </Link>

        {/* Top-Right Circular Action Icons (touch-accessible >= 44x44px — R3.3, R3.7) */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5 z-10">
          <button
            type="button"
            disabled={soldOut}
            onClick={(e) => handleQuickAction('cart', e)}
            aria-label={`Tambah ${product.name} ke keranjang`}
            className="h-11 w-11 rounded-full bg-white/95 shadow-sm border border-[#E1E1E1]/80 flex items-center justify-center text-[#1F1F1F] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ShoppingCart className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            aria-label={wishlisted ? `Hapus ${product.name} dari wishlist` : `Simpan ${product.name} ke wishlist`}
            aria-pressed={wishlisted}
            className="h-11 w-11 rounded-full bg-white/95 shadow-sm border border-[#E1E1E1]/80 flex items-center justify-center text-[#1F1F1F] hover:bg-white transition-colors cursor-pointer"
          >
            <Heart
              className={`h-[18px] w-[18px] stroke-[1.75] ${wishlisted ? 'fill-[#1F1F1F] text-[#1F1F1F]' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Sold Out Overlay (R3.6) */}
        {soldOut && (
          <div className="absolute inset-x-3 bottom-3 bg-white/95 border border-[#E1E1E1] rounded-full py-2 text-center text-xs font-semibold text-[#403F3F]">
            Habis
          </div>
        )}

        {/* Hover Black Quick Checkout Popup (R3.2) */}
        {!soldOut && (
          <div className="hidden md:block absolute inset-x-3 bottom-3 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150">
            <button
              type="button"
              onClick={(e) => handleQuickAction('checkout', e)}
              className="w-full min-h-[44px] rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold tracking-wider uppercase hover:bg-black cursor-pointer"
            >
              Checkout
            </button>
          </div>
        )}
      </div>

      {/* Centered Editorial Metadata matching Figma ProductCard */}
      <div className="flex flex-col items-center text-center flex-1 px-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#707070] truncate max-w-full mb-1">
          {product.collectionLabel}
        </span>

        <Link
          to={`/produk/${product.slug}`}
          className="font-display text-[15px] sm:text-base font-semibold text-[#1F1F1F] leading-snug hover:underline line-clamp-2 mb-1"
        >
          {product.name}
        </Link>

        <div className="flex items-baseline justify-center gap-2">
          <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
            {formatRupiah(product.basePrice)}
          </span>
          {product.comparePrice && product.comparePrice > product.basePrice && (
            <span className="text-xs text-[#707070] line-through tabular-nums">
              {formatRupiah(product.comparePrice)}
            </span>
          )}
        </div>

        {uniqueColors.length > 0 && (
          <div
            className="mt-2 flex items-center justify-center gap-1.5"
            aria-label="Pilihan warna tersedia"
          >
            {uniqueColors.slice(0, 4).map(([hex, name]) => (
              <span
                key={hex}
                title={name}
                className="h-2.5 w-2.5 rounded-full border border-black/15"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
