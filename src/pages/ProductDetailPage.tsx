import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Heart, Minus, Plus, Ruler, ShieldCheck, Star } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { reviewCreateSchema } from '../utils/schemas';
import {
  formatDateIndo,
  formatRupiah,
  getProductAverageRating,
  selectRecommendations,
} from '../utils/format';
import { track } from '../utils/analytics';
import { ProductCard } from '../components/shop/ProductCard';
import { SizeGuideModal } from '../components/shop/SizeGuideModal';
import { TrustBand } from '../components/layout/TrustBand';
import { Accordion, Button, Modal, SafeImage, Skeleton } from '../components/ui/Primitives';

function MobilePurchaseBar({
  price,
  size,
  unavailable,
  onCart,
  onBuy,
}: {
  price: number;
  size: string;
  unavailable: boolean;
  onCart: () => void;
  onBuy: () => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const root = document.documentElement;
    const updateHeight = () => root.style.setProperty('--pdp-action-height', `${bar.offsetHeight}px`);
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(bar, { box: 'border-box' });

    const revealFocus = (event: FocusEvent) => {
      const target = event.target;
      if (
        bar.offsetHeight && target instanceof HTMLElement && target.matches(':focus-visible') &&
        target.closest('main, footer') && !target.closest('[role="dialog"]') &&
        !bar.contains(target) && target.getBoundingClientRect().bottom + 4 > bar.getBoundingClientRect().top
      ) {
        target.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
    };
    document.addEventListener('focusin', revealFocus);

    return () => {
      observer.disconnect();
      document.removeEventListener('focusin', revealFocus);
      root.style.removeProperty('--pdp-action-height');
    };
  }, []);

  return (
    <div
      ref={barRef}
      role="group"
      aria-label="Aksi pembelian"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 border-t border-[#E1E1E1] bg-white/95 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] backdrop-blur md:hidden"
    >
      <div className="[overflow-wrap:anywhere]">
        <p className="text-xs text-[#707070]">
          {size ? `Ukuran ${size}` : 'Pilih ukuran'}
        </p>
        <p className="text-sm font-semibold text-[#1F1F1F] tabular-nums sm:text-base">
          {formatRupiah(price)}
        </p>
      </div>
      <Button variant="secondary" size="sm" disabled={unavailable} onClick={onCart}>
        Keranjang
      </Button>
      <Button variant="primary" size="sm" disabled={unavailable} onClick={onBuy}>
        Beli
      </Button>
    </div>
  );
}

export function ProductDetailPage({ slug }: { slug: string }) {
  const { navigate } = useRouter();
  const {
    loading,
    categories,
    products,
    sizeCharts,
    settings,
    resolvedCart,
    addToCart,
    isWishlisted,
    toggleWishlist,
    recordProductView,
    userProfile,
    submitProductReview,
  } = useStore();

  const product = useMemo(() => products.find((p) => p.slug === slug) ?? null, [products, slug]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [exchangeModalOpen, setExchangeModalOpen] = useState(false);
  const [visibleReviewsCount, setVisibleReviewsCount] = useState(3);
  const [reviewAuthor, setReviewAuthor] = useState(userProfile?.fullName || '');
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [reviewBody, setReviewBody] = useState('');
  const [reviewErrors, setReviewErrors] = useState<Record<string, string>>({});
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    if (userProfile?.fullName && !reviewAuthor) {
      setReviewAuthor(userProfile.fullName);
    }
  }, [userProfile?.fullName]);

  const colors = useMemo(() => {
    if (!product) return [];
    return Array.from(new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()).map(
      ([colorName, colorHex]) => ({ colorName, colorHex })
    );
  }, [product]);

  const findImageIndexForColor = (colorName: string): number => {
    if (!product || product.images.length === 0 || !colorName) return 0;
    const needle = colorName.toLowerCase();
    const byAlt = product.images.findIndex((img) => img.alt.toLowerCase().includes(needle));
    if (byAlt !== -1) return byAlt;
    const words = needle.split(/\s+/).filter((w) => w.length >= 4);
    if (words.length > 0) {
      const byWord = product.images.findIndex((img) =>
        words.some((w) => img.alt.toLowerCase().includes(w))
      );
      if (byWord !== -1) return byWord;
    }
    const colorIdx = colors.findIndex((c) => c.colorName === colorName);
    if (colorIdx >= 0 && colorIdx < product.images.length) return colorIdx;
    return 0;
  };

  // 18.15 (R22.14): does the selected colour have its own photo, or is the gallery showing a shared one?
  const selectedColorHasOwnPhoto = useMemo(() => {
    if (!product || !selectedColor) return true;
    const needle = selectedColor.toLowerCase();
    const words = needle.split(/\s+/).filter((w) => w.length >= 4);
    return product.images.some((img) => {
      const alt = img.alt.toLowerCase();
      return alt.includes(needle) || words.some((w) => alt.includes(w));
    });
  }, [product, selectedColor]);

  // Record view to recent history & analytics (R5.2, R21)
  useEffect(() => {
    if (!product) return;
    recordProductView(product.id);
    track('view_item', { productId: product.id, category: product.categorySlug });
    const firstAvail = product.variants.find((v) => v.stock - v.reserved > 0) ?? product.variants[0];
    const initialColor = firstAvail?.colorName ?? '';
    setSelectedColor(initialColor);
    setActiveImageIdx(0);
    setSelectedSize(product.variants.length === 1 ? firstAvail?.size ?? '' : '');
    setQty(1);
    setSelectionError(null);
  }, [product, recordProductView]);

  const variantsForColor = useMemo(() => {
    if (!product) return [];
    return product.variants.filter((v) => v.colorName === selectedColor);
  }, [product, selectedColor]);

  const selectedVariant = useMemo(() => {
    return variantsForColor.find((v) => v.size === selectedSize) ?? null;
  }, [variantsForColor, selectedSize]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return selectRecommendations({
      products,
      recentIds: [],
      cartProductIds: resolvedCart.map((c) => c.product.id),
      excludeProductId: product.id,
      preferredCategorySlug: product.categorySlug,
      max: 3,
    });
  }, [product, products, resolvedCart]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <Skeleton className="aspect-[3/4] w-full" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4 rounded-md" />
          <Skeleton className="h-10 w-1/3 rounded-md" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-[#1F1F1F]">Produk Tidak Ditemukan</h1>
        <p className="text-sm text-[#707070]">
          Produk yang kamu cari mungkin sudah tidak tersedia atau alamat tautannya berubah.
        </p>
        <Button variant="primary" onClick={() => navigate('/katalog')}>
          Kembali ke Katalog
        </Button>
      </div>
    );
  }

  const sizeChart = sizeCharts.find((sc) => sc.categorySlug === product.categorySlug);
  const categoryName =
    categories.find((c) => c.slug === product.categorySlug)?.name ??
    (product.categorySlug === 'muslim-anak' ? 'Muslim Anak' : 'Muslim Pria');
  const { avg, count } = getProductAverageRating(product);
  const wishlisted = isWishlisted(product.id);
  const activePrice = selectedVariant?.price ?? product.basePrice;
  const availableStock = selectedVariant
    ? Math.max(0, selectedVariant.stock - selectedVariant.reserved)
    : product.variants.reduce((sum, v) => sum + Math.max(0, v.stock - v.reserved), 0);

  const validateAndGetVariant = () => {
    if (!selectedColor) {
      setSelectionError('Silakan pilih warna terlebih dahulu.');
      return null;
    }
    if (!selectedSize || !selectedVariant) {
      setSelectionError('Silakan pilih ukuran sebelum melanjutkan.');
      return null;
    }
    if (selectedVariant.stock - selectedVariant.reserved <= 0) {
      setSelectionError('Stok ukuran ini sedang habis. Pilih ukuran lain.');
      return null;
    }
    setSelectionError(null);
    return selectedVariant;
  };

  const handleBuyNow = () => {
    const variant = validateAndGetVariant();
    if (!variant) return;
    const ok = addToCart(variant.id, qty, { openCart: false, silent: true });
    if (ok) {
      track('begin_checkout', { productId: product.id, qty });
      navigate('/checkout');
    }
  };

  const handleAddToCart = () => {
    const variant = validateAndGetVariant();
    if (!variant) return;
    addToCart(variant.id, qty, { openCart: true });
  };

  // Star distribution for verified reviews (R8.10)
  const starDistribution = [5, 4, 3, 2, 1].map((stars) => {
    const matched = product.reviews.filter((r) => r.rating === stars).length;
    const pct = count > 0 ? Math.round((matched / count) * 100) : 0;
    return { stars, matched, pct };
  });

  return (
    <div>
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-6 md:py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-[#707070] mb-6 flex items-center gap-2">
          <Link
            to="/"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center rounded-md hover:text-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]"
          >
            Beranda
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            to={`/katalog?kategori=${product.categorySlug}`}
            className="inline-flex min-h-11 min-w-11 max-w-[45%] items-center rounded-md [overflow-wrap:anywhere] hover:text-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]"
          >
            {categoryName}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#1F1F1F] truncate">{product.name}</span>
        </nav>

        {/* Contiguous PDP 2-Column Layout matching Figma */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Studio Portrait Gallery + Dots + Thumbnails */}
          <div className="min-w-0 lg:col-span-6 lg:sticky lg:top-24 space-y-3.5">
            <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#EAEAEA]">
              <SafeImage
                src={product.images[activeImageIdx]?.url || product.images[0]?.url}
                alt={product.images[activeImageIdx]?.alt || product.name}
                className="h-full w-full object-cover object-top"
              />
            </div>

            {/* Minimalist dot indicators (>= 44px hit targets) */}
            {product.images.length > 1 && (
              <>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {product.images.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={`Foto ${idx + 1}`}
                      className="min-h-11 min-w-11 inline-flex items-center justify-center cursor-pointer"
                    >
                      <span
                        className={`h-2 rounded-full transition-[width,background-color] ${
                          idx === activeImageIdx ? 'w-5 bg-[#1F1F1F]' : 'w-2 bg-[#CACACA]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 overflow-x-auto pb-1">
                  {product.images.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={`Lihat foto ${idx + 1} dari ${product.name}`}
                      className={`h-20 w-16 rounded-lg overflow-hidden bg-[#EAEAEA] border-2 shrink-0 cursor-pointer transition-colors focus-visible:-outline-offset-4 ${
                        idx === activeImageIdx ? 'border-[#1F1F1F]' : 'border-transparent hover:border-[#CACACA]'
                      }`}
                    >
                      <SafeImage src={img.url} alt={img.alt} className="h-full w-full object-cover object-top" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right: Contiguous Purchase Module matching Figma (R8) */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <h1 className="font-display text-3xl sm:text-[36px] sm:leading-[42px] font-semibold text-[#1F1F1F]">
                {product.name}
              </h1>
              <p className="text-sm text-[#707070] mt-1">
                {categoryName} · {product.collectionLabel}
              </p>

              {/* Verified Rating (hidden if 0 reviews — D7) */}
              {count > 0 && (
                <div className="mt-2.5 flex items-center gap-2 text-sm">
                  <div className="flex items-center gap-0.5" role="img" aria-label={`Rating ${String(avg).replace('.', ',')} dari 5`}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i <= Math.round(avg)
                            ? 'fill-[#DDC018] text-[#DDC018]'
                            : 'text-[#E1E1E1]'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="font-semibold text-[#1F1F1F] tabular-nums">{avg}</span>
                  <span className="text-[#707070]">({count} ulasan)</span>
                </div>
              )}

              {/* Price (h1 scale 40/48 — design.md §2.2) */}
              <div className="mt-4 flex items-baseline gap-3">
                <p className="font-display text-3xl sm:text-[40px] sm:leading-[46px] font-bold text-[#1F1F1F] tabular-nums">
                  {formatRupiah(activePrice)}
                </p>
                {product.comparePrice && product.comparePrice > activePrice && (
                  <p className="text-base text-[#707070] line-through tabular-nums">
                    {formatRupiah(product.comparePrice)}
                  </p>
                )}
              </div>

              {/* Concise description directly under price matching Figma */}
              <p className="mt-4 text-sm sm:text-[15px] text-[#4B4B4B] leading-relaxed">
                {product.description}
              </p>

              {product.modelNote && (
                <p className="mt-2 text-xs text-[#707070]">{product.modelNote}</p>
              )}
            </div>

            {/* Pilihan Warna — crisp circular swatches matching Figma */}
            <div>
              <p className="text-xs font-medium text-[#707070] mb-2.5">
                Pilihan Warna: <span className="font-semibold text-[#1F1F1F]">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {colors.map((c) => {
                  const active = c.colorName === selectedColor;
                  return (
                    <button
                      key={c.colorName}
                      type="button"
                      title={c.colorName}
                      aria-label={`Pilih warna ${c.colorName}`}
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedColor(c.colorName);
                        setActiveImageIdx(findImageIndexForColor(c.colorName));
                        const matching = product.variants.filter(
                          (v) => v.colorName === c.colorName && v.stock - v.reserved > 0
                        );
                        setSelectedSize(matching.length === 1 ? matching[0].size : '');
                        setSelectionError(null);
                      }}
                      className={`h-11 w-11 rounded-full cursor-pointer transition-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F1F1F] ${
                        active
                          ? 'ring-2 ring-[#1F1F1F] ring-offset-2 scale-105'
                          : 'ring-1 ring-black/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.colorHex }}
                    />
                  );
                })}
              </div>
            </div>

            {selectedColor && !selectedColorHasOwnPhoto && (
              <p className="mt-2.5 text-xs text-[#707070]" role="status">
                Foto khusus warna {selectedColor} belum tersedia. Foto yang tampil memperlihatkan model yang sama
                dengan warna lain.
              </p>
            )}

            {/* Pilihan Ukuran + Panduan Ukuran (R8.4, R8.5, R8.7) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#707070]">Pilihan Ukuran</span>
                  {selectedVariant &&
                    selectedVariant.stock - selectedVariant.reserved > 0 &&
                    selectedVariant.stock - selectedVariant.reserved <= 3 && (
                      <span className="text-xs font-semibold text-[#B26A00]">
                        Sisa {selectedVariant.stock - selectedVariant.reserved}
                      </span>
                    )}
                </div>
                {sizeChart && (
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-md text-xs font-semibold text-[#1F1F1F] underline hover:text-[#403F3F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]"
                  >
                    <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Panduan Ukuran</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5">
                {variantsForColor.map((v) => {
                  const avail = v.stock - v.reserved;
                  const out = avail <= 0;
                  const active = v.size === selectedSize;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={out}
                      onClick={() => {
                        setSelectedSize(v.size);
                        setQty(1);
                        setSelectionError(null);
                      }}
                      aria-pressed={active}
                      className={`min-w-[60px] min-h-[44px] px-4 rounded-full border text-xs font-semibold transition-colors ${
                        out
                          ? 'border-[#E1E1E1] bg-[#F5F5F5] text-[#CACACA] line-through cursor-not-allowed'
                          : active
                            ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#FAFAFA] cursor-pointer'
                            : selectionError && !selectedSize
                              ? 'border-[#C62828] bg-white text-[#1F1F1F] cursor-pointer'
                              : 'border-[#1F1F1F]/60 bg-white text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer'
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>

              {selectionError && (
                <p role="alert" className="mt-2 text-sm text-[#C62828] font-medium">
                  {selectionError}
                </p>
              )}

              {/* Conditional Exchange Policy Badge (R8.6, D2) */}
              {settings.exchangePolicyEnabled && (
                <div className="mt-4 flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F5F5F5]">
                  <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#1F1F1F]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#403F3F]" aria-hidden="true" />
                    <span className="font-medium">{settings.exchangePolicySummary}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExchangeModalOpen(true)}
                    className="min-h-[44px] px-2 text-xs font-semibold text-[#1F1F1F] underline whitespace-nowrap cursor-pointer"
                  >
                    Syarat Klaim
                  </button>
                </div>
              )}
            </div>

            {/* Qty + Dominant Primary CTA "Beli Langsung" & Secondary Outline "Tambah ke Keranjang" (R8.2) */}
            <div className="space-y-3.5 pt-1">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-[#707070]">Jumlah</span>
                <div className="inline-flex items-center border border-[#E1E1E1] rounded-full bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Kurangi jumlah"
                    className="h-11 w-11 inline-flex items-center justify-center text-[#1F1F1F] hover:bg-[#F5F5F5] rounded-l-full cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-9 text-center text-sm font-semibold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    disabled={qty >= Math.max(1, availableStock)}
                    onClick={() => setQty((q) => Math.min(Math.max(1, availableStock), q + 1))}
                    aria-label="Tambah jumlah"
                    className="h-11 w-11 inline-flex items-center justify-center text-[#1F1F1F] hover:bg-[#F5F5F5] disabled:text-[#CACACA] rounded-r-full cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1.2fr_1fr_auto] gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={availableStock <= 0}
                  onClick={handleBuyNow}
                >
                  {availableStock <= 0 ? 'Stok Habis' : 'Beli Langsung'}
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  disabled={availableStock <= 0}
                  onClick={handleAddToCart}
                >
                  Tambah ke Keranjang
                </Button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={wishlisted ? 'Hapus dari wishlist' : 'Simpan ke wishlist'}
                  aria-pressed={wishlisted}
                  className="min-h-[48px] min-w-[48px] px-4 rounded-full border-[1.5px] border-[#E1E1E1] inline-flex items-center justify-center text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer shrink-0"
                >
                  <Heart
                    className={`h-5 w-5 ${wishlisted ? 'fill-[#1F1F1F]' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {/* Material & Care Accordion (design.md §4.3) */}
            <div className="pt-2">
              <Accordion
                defaultOpenIndex={0}
                items={[
                  {
                    id: 'material',
                    title: 'Spesifikasi Bahan',
                    content: <p>{product.material}</p>,
                  },
                  {
                    id: 'care',
                    title: 'Panduan Perawatan',
                    content: <p>{product.care}</p>,
                  },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Produk Terkait (R5.4 & R8.10) */}
        {relatedProducts.length > 0 && (
          <section aria-labelledby="heading-terkait" className="mt-16 pt-12 border-t border-[#EEEEEE]">
            <h2
              id="heading-terkait"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1F1F] mb-8"
            >
              Terlaris Di Sini
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8 md:gap-x-7">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Ulasan & Komentar Pembeli (daftar tampil saat count > 0 per D7; form live review selalu tersedia) */}
        <section
          id="ulasan"
          aria-labelledby="heading-ulasan"
          className="mt-16 pt-12 border-t border-[#EEEEEE] scroll-mt-28 space-y-10"
        >
          {count > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              {/* Left: Rating Breakdown with #DDC018 bars */}
              <div className="lg:col-span-4 space-y-4">
                <h2
                  id="heading-ulasan"
                  className="font-display text-2xl font-semibold text-[#1F1F1F]"
                >
                  Ulasan Pembeli
                </h2>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5" role="img" aria-label={`Rating ${String(avg).replace('.', ',')} dari 5`}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i <= Math.round(avg)
                            ? 'fill-[#DDC018] text-[#DDC018]'
                            : 'text-[#E1E1E1]'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="text-xs text-[#707070] underline">
                    Berdasarkan {count} ulasan
                  </span>
                </div>

                <div className="space-y-2.5 pt-2">
                  {starDistribution.map((row) => (
                    <div key={row.stars} className="flex items-center gap-3 text-xs">
                      <span className="w-8 flex items-center gap-1 text-[#1F1F1F] font-medium tabular-nums">
                        {row.stars}
                        <Star className="h-3 w-3 fill-[#DDC018] text-[#DDC018]" aria-hidden="true" />
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-[#EEEEEE] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#DDC018]"
                          style={{ width: `${row.pct}%` }}
                        />
                      </div>
                      <span className="w-9 text-right text-[#4B4B4B] font-medium tabular-nums">
                        {row.pct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Clean Reviewer Feed */}
              <div className="lg:col-span-8 divide-y divide-[#EEEEEE] min-w-0">
                {product.reviews.slice(0, visibleReviewsCount).map((rev) => {
                  const displayAuthor = rev.authorName || 'Pembeli FAZCH';
                  const initials = displayAuthor
                    .split(' ')
                    .filter(Boolean)
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();
                  return (
                    <article key={rev.id} className="py-5 first:pt-0 space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-3 min-w-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold flex items-center justify-center shrink-0">
                            {initials || 'FZ'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-[#1F1F1F] break-words [overflow-wrap:anywhere]">{displayAuthor}</p>
                              {rev.verified && (
                                <span className="text-xs font-medium text-[#2E7D5B]">
                                  Pembeli Terverifikasi
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <div className="flex items-center gap-0.5" role="img" aria-label={`Rating ${rev.rating} dari 5 bintang`}>
                                {[1, 2, 3, 4, 5].map((i) => (
                                  <Star
                                    key={i}
                                    className={`h-3 w-3 ${
                                      i <= rev.rating ? 'fill-[#DDC018] text-[#DDC018]' : 'text-[#E1E1E1]'
                                    }`}
                                    aria-hidden="true"
                                  />
                                ))}
                              </div>
                              {rev.variantLabel && (
                                <span className="text-xs text-[#707070] break-words [overflow-wrap:anywhere]">· {rev.variantLabel}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <time className="text-xs text-[#707070] tabular-nums shrink-0" dateTime={rev.createdAt}>
                          {formatDateIndo(rev.createdAt)}
                        </time>
                      </div>
                      <p className="text-sm text-[#4B4B4B] leading-relaxed pl-12 break-words [overflow-wrap:anywhere] min-w-0">{rev.body}</p>
                    </article>
                  );
                })}

                {product.reviews.length > visibleReviewsCount && (
                  <div className="pt-5">
                    <button
                      type="button"
                      onClick={() => setVisibleReviewsCount((c) => c + 5)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F1F1F] hover:underline cursor-pointer"
                    >
                      <span>Lihat Lebih Banyak</span>
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Live Review / Comment Form (always available for guests & authenticated users) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-2">
              {count === 0 && (
                <h2 id="heading-ulasan" className="font-display text-2xl font-semibold text-[#1F1F1F]">
                  Ulasan &amp; Komentar
                </h2>
              )}
              <h3 className="font-display text-lg font-semibold text-[#1F1F1F]">
                Tulis Ulasan kamu
              </h3>
              <p className="text-sm text-[#707070] leading-relaxed">
                {count === 0
                  ? 'Belum ada ulasan untuk produk ini. Bagikan kesan atau pertanyaan kamu mengenai bahan dan ukuran.'
                  : 'Sudah mencoba produk ini atau ingin bertanya soal potongan dan bahan? Tulis komentar di sini.'}
              </p>
            </div>

            <form
              noValidate
              onSubmit={async (e) => {
                e.preventDefault();
                setReviewErrors({});

                const cleanName = reviewAuthor.trim();
                const parsed = reviewCreateSchema.safeParse({
                  authorName: cleanName,
                  rating: reviewRating,
                  body: reviewBody,
                  variantLabel: [selectedColor, selectedSize].filter(Boolean).join(', '),
                });

                const fieldErrors: Record<string, string> = {};
                if (cleanName.length < 2) {
                  fieldErrors.authorName = 'Nama minimal 2 karakter';
                }
                if (!parsed.success) {
                  for (const issue of parsed.error.issues) {
                    const key = String(issue.path[0] || 'form');
                    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
                  }
                }
                if (Object.keys(fieldErrors).length > 0) {
                  setReviewErrors(fieldErrors);
                  return;
                }

                setReviewSubmitting(true);
                const result = await submitProductReview(product.id, {
                  authorName: cleanName,
                  rating: reviewRating,
                  body: reviewBody.trim(),
                  variantLabel: [selectedColor, selectedSize].filter(Boolean).join(', '),
                });
                setReviewSubmitting(false);

                if (!result.ok) {
                  setReviewErrors(result.fields || { form: result.error || 'Gagal mengirim ulasan.' });
                  return;
                }

                setReviewBody('');
                setReviewRating(5);
                if (!userProfile?.fullName) setReviewAuthor('');
                setVisibleReviewsCount((c) => Math.max(c, 3));
              }}
              className="lg:col-span-8 p-6 sm:p-7 rounded-2xl bg-[#FAFAFA] space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label htmlFor="review-author" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                    Nama
                  </label>
                  <input
                    id="review-author"
                    name="authorName"
                    type="text"
                    autoComplete="name"
                    value={reviewAuthor}
                    onChange={(e) => {
                      setReviewAuthor(e.target.value);
                      if (reviewErrors.authorName) {
                        setReviewErrors((prev) => ({ ...prev, authorName: '' }));
                      }
                    }}
                    aria-invalid={Boolean(reviewErrors.authorName)}
                    aria-describedby={reviewErrors.authorName ? 'review-author-err' : undefined}
                    placeholder="Contoh: Ahmad Fauzi…"
                    className={`w-full h-11 px-4 rounded-xl bg-white text-sm text-[#1F1F1F] placeholder:text-[#707070] border transition-colors ${
                      reviewErrors.authorName
                        ? 'border-[#C62828]'
                        : 'border-[#D9D9D9] focus:border-[#1F1F1F]'
                    }`}
                  />
                  {reviewErrors.authorName && (
                    <p id="review-author-err" role="alert" className="mt-1.5 text-xs text-[#C62828]">
                      {reviewErrors.authorName}
                    </p>
                  )}
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                    Rating ({reviewRating}/5)
                  </span>
                  <div className="flex items-center gap-1" role="radiogroup" aria-label="Pilih rating 1 sampai 5 bintang">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const activeStar = (hoverRating ?? reviewRating) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          role="radio"
                          aria-checked={reviewRating === star}
                          aria-label={`${star} bintang`}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(null)}
                          onClick={() => {
                            setReviewRating(star);
                            if (reviewErrors.rating) {
                              setReviewErrors((prev) => ({ ...prev, rating: '' }));
                            }
                          }}
                          className="h-11 w-11 min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                        >
                          <Star
                            className={`h-5 w-5 transition-colors ${
                              activeStar ? 'fill-[#DDC018] text-[#DDC018]' : 'text-[#CACACA]'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                  {reviewErrors.rating && (
                    <p role="alert" className="mt-1 text-xs text-[#C62828]">
                      {reviewErrors.rating}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="review-body" className="block text-xs font-medium text-[#4B4B4B] mb-1.5">
                  Komentar
                </label>
                <textarea
                  id="review-body"
                  name="body"
                  rows={3}
                  value={reviewBody}
                  onChange={(e) => {
                    setReviewBody(e.target.value);
                    if (reviewErrors.body) {
                      setReviewErrors((prev) => ({ ...prev, body: '' }));
                    }
                  }}
                  aria-invalid={Boolean(reviewErrors.body)}
                  aria-describedby={reviewErrors.body ? 'review-body-err' : undefined}
                  placeholder="Tulis pengalaman bahan, jahitan, ukuran, atau pertanyaan kamu…"
                  className={`w-full px-4 py-3 rounded-xl bg-white text-sm text-[#1F1F1F] placeholder:text-[#707070] border transition-colors ${
                    reviewErrors.body
                      ? 'border-[#C62828]'
                      : 'border-[#D9D9D9] focus:border-[#1F1F1F]'
                  }`}
                />
                {reviewErrors.body && (
                  <p id="review-body-err" role="alert" className="mt-1.5 text-xs text-[#C62828]">
                    {reviewErrors.body}
                  </p>
                )}
              </div>

              {reviewErrors.form && (
                <p role="alert" className="text-xs text-[#C62828] font-medium">
                  {reviewErrors.form}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#707070]">
                  Ulasan akan tampil langsung di halaman produk ini.
                </p>
                <Button type="submit" variant="primary" size="md" loading={reviewSubmitting}>
                  Kirim Ulasan
                </Button>
              </div>
            </form>
          </div>
        </section>
      </div>

      <div className="mt-14">
        <TrustBand />
      </div>

      <MobilePurchaseBar
        price={activePrice}
        size={selectedSize}
        unavailable={availableStock <= 0}
        onCart={handleAddToCart}
        onBuy={handleBuyNow}
      />

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        sizeChart={sizeChart}
        isKids={product.categorySlug === 'muslim-anak'}
      />

      <Modal
        open={exchangeModalOpen}
        onClose={() => setExchangeModalOpen(false)}
        title={settings.exchangePolicySummary}
      >
        <p className="text-sm text-[#4B4B4B] leading-relaxed">{settings.exchangePolicyTerms}</p>
      </Modal>
    </div>
  );
}
