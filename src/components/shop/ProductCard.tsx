import React from 'react';
import { createPortal } from 'react-dom';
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
          data-preview-src={displayImage?.url}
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

function placement(rect: DOMRect) {
  if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= window.innerHeight ||
      rect.right <= 0 || rect.left >= document.documentElement.clientWidth) return;
  const gap = 16;
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const rightSpace = vw - rect.right;
  const width = Math.min(420, Math.max(rect.left, rightSpace) - 2 * gap, (vh - 2 * gap) * 5 / 7);
  if (width <= 0) return;
  const height = width * 7 / 5;
  const onRight = rightSpace >= rect.left;
  const left = onRight ? rect.right + gap : rect.left - gap - width;
  const top = Math.max(gap, Math.min(vh - height - gap, rect.top + (rect.height - height) / 2));
  return {
    style: { width, height, left, top },
    contains({ clientX: x, clientY: y }: PointerEvent) {
      const overPhoto = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      const overPopup = x >= left && x <= left + width && y >= top && y <= top + height;
      const inGap = (onRight ? x >= rect.right && x <= left : x >= left + width && x <= rect.left)
        && y >= Math.min(rect.top, top) && y <= Math.max(rect.bottom, top + height);
      return overPhoto || overPopup || inGap;
    },
  };
}

export function CatalogPreview({ grid }: { grid: React.RefObject<HTMLDivElement | null> }) {
  const [preview, setPreview] = React.useState<{ src: string; style: React.CSSProperties; onError: () => void } | null>(null);

  React.useLayoutEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px) and (any-hover: hover) and (any-pointer: fine)');
    let anchor: HTMLElement | null = null;
    let blocked: HTMLElement | null = null;
    let point: PointerEvent | null = null;
    let area: ReturnType<typeof placement>;

    function photo(target: EventTarget | null) {
      const link = target instanceof Element && target.closest<HTMLElement>('a[data-preview-src]');
      return link && grid.current?.contains(link) ? link : null;
    }

    function clear() {
      if (anchor) setPreview(null);
      anchor = blocked = point = null;
      area = undefined;
    }

    function dismiss() {
      if (!anchor || !point) return;
      const underMouse = photo(document.elementFromPoint(point.clientX, point.clientY));
      clear();
      blocked = underMouse;
    }

    function reposition() {
      if (!anchor || !point) return;
      area = placement(anchor.getBoundingClientRect());
      const src = anchor.dataset.previewSrc;
      if (!desktop.matches || !grid.current?.contains(anchor) || !src || !area?.contains(point)) {
        clear();
        return;
      }
      const trigger = anchor;
      setPreview({ src, style: area.style, onError() {
        if (anchor !== trigger || trigger.dataset.previewSrc !== src) return;
        clear();
        blocked = trigger;
      } });
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || event.buttons || !desktop.matches) return;
      point = event;
      // A card behind the popup may already have received pointerenter.
      if (area?.contains(event)) return;
      const next = photo(event.target);
      if (blocked && blocked === next) return;
      clear();
      if (!next) return;
      anchor = next;
      point = event;
      reposition();
    }

    function key(event: KeyboardEvent) {
      if (event.key === 'Escape' || event.key === 'Tab' || event.key === 'Enter' || event.key === ' ') dismiss();
    }

    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    window.addEventListener('pointermove', move, options);
    window.addEventListener('pointerdown', dismiss, options);
    window.addEventListener('pointercancel', clear, options);
    document.documentElement.addEventListener('pointerleave', clear, { signal: controller.signal });
    window.addEventListener('keydown', key, options);
    window.addEventListener('blur', clear, options);
    window.addEventListener('resize', reposition, options);
    window.addEventListener('scroll', reposition, options);
    return () => controller.abort();
  }, [grid]);

  return preview && createPortal(
    <img key={preview.src} src={preview.src} alt="" aria-hidden="true" style={preview.style}
      className="pointer-events-none fixed z-40 rounded-2xl bg-[#F5F5F5] object-contain fazch-media-shadow"
      onError={preview.onError} />,
    document.body,
  );
}
