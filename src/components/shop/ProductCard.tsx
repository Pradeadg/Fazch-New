import React, { useMemo, useState } from 'react';
import { Heart, ShoppingCart } from 'lucide-react';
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
  const uniqueColors = useMemo(
    () =>
      Array.from(new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()).map(
        ([name, hex]) => ({ name, hex })
      ),
    [product.variants]
  );

  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const activeColorName = selectedColor ?? uniqueColors[0]?.name ?? '';

  // Preview image matching the selected color if an alt matches, else primary studio image
  const displayImage = useMemo(() => {
    if (!selectedColor) return product.images[0];
    const needle = selectedColor.toLowerCase();
    const matched = product.images.find((img) => img.alt.toLowerCase().includes(needle));
    if (matched) return matched;
    const colorIdx = uniqueColors.findIndex((c) => c.name === selectedColor);
    if (colorIdx > 0 && product.images[colorIdx]) return product.images[colorIdx];
    return product.images[0];
  }, [product.images, selectedColor, uniqueColors]);

  const handleQuickAction = (intent: 'cart' | 'checkout', e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (soldOut) return;

    // R3.5: If product has multiple variants, open variant picker pre-selected to active swatch color
    if (product.variants.length > 1) {
      openVariantPicker(product, intent, activeColorName || undefined);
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
      {/* Studio Portrait Media Frame (taller editorial 5:7 ratio, <= 200ms zoom) */}
      <div className="relative aspect-[5/7] w-full rounded-2xl overflow-hidden bg-[#F5F5F5] border border-[#E1E1E1] mb-4 transition-all duration-200 ease-out group-hover:border-[#CACACA] group-hover:fazch-media-shadow">
        <Link to={`/produk/${product.slug}`} className="block h-full w-full">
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
          <button
            type="button"
            disabled={soldOut}
            onClick={(e) => handleQuickAction('cart', e)}
            aria-label={`Tambah ${product.name} ke keranjang`}
            className="h-11 w-11 rounded-full bg-white/95 backdrop-blur-sm shadow-sm border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F] hover:bg-white hover:border-[#1F1F1F] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer"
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
            className="h-11 w-11 rounded-full bg-white/95 backdrop-blur-sm shadow-sm border border-[#E1E1E1] flex items-center justify-center text-[#1F1F1F] hover:bg-white hover:border-[#1F1F1F] transition-colors duration-150 cursor-pointer"
          >
            <Heart
              className={`h-[18px] w-[18px] stroke-[1.75] ${wishlisted ? 'fill-[#1F1F1F] text-[#1F1F1F]' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Sold Out Overlay (R3.7) */}
        {soldOut && (
          <div className="absolute inset-x-3 bottom-3 bg-white/95 border border-[#E1E1E1] rounded-full py-2.5 text-center text-xs font-semibold uppercase tracking-[0.08em] text-[#403F3F]">
            Habis
          </div>
        )}

        {/* Hover Black Quick Checkout Popup (R3.3) */}
        {!soldOut && (
          <div className="hidden md:block absolute inset-x-3.5 bottom-3.5 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150 ease-out">
            <button
              type="button"
              onClick={(e) => handleQuickAction('checkout', e)}
              className="w-full min-h-[44px] rounded-full bg-[#1F1F1F] text-[#FAFAFA] shadow-md text-xs font-semibold tracking-[0.12em] uppercase hover:bg-black transition-colors duration-150 cursor-pointer"
            >
              Checkout
            </button>
          </div>
        )}
      </div>

      {/* Centered Editorial Metadata with crisp typography scale contrast */}
      <div className="flex flex-col items-center text-center flex-1 px-1.5 space-y-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#707070] truncate max-w-full">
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

        {uniqueColors.length > 0 && (
          <div className="pt-1.5 flex flex-col items-center gap-1">
            <div
              className="flex items-center justify-center gap-2"
              role="group"
              aria-label={`Pilih warna ${product.name}`}
            >
              {uniqueColors.slice(0, 4).map((c) => {
                const isSelected = activeColorName === c.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    title={c.name}
                    aria-label={`Pilih warna ${c.name}`}
                    aria-pressed={isSelected}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedColor(c.name);
                    }}
                    className={`h-6 w-6 rounded-full inline-flex items-center justify-center transition-transform duration-150 cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[#1F1F1F] ring-offset-1 scale-105'
                        : 'hover:scale-105'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/20"
                      style={{ backgroundColor: c.hex }}
                    />
                  </button>
                );
              })}
            </div>
            {selectedColor && (
              <span className="text-[11px] text-[#707070] leading-none pt-0.5">{selectedColor}</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
