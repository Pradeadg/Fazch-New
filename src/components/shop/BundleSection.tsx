import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Ruler, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { computeBundlePricingSummary, formatRupiah } from '../../utils/format';
import type { Bundle, Product, ProductVariant, SizeChart } from '../../types/fazch';
import { Button, Modal, SafeImage } from '../ui/Primitives';
import { SizeGuideModal } from './SizeGuideModal';

function pickInitialVariant(product: Product): ProductVariant | undefined {
  return product.variants.find((v) => v.stock - v.reserved > 0) ?? product.variants[0];
}

export function BundleSection() {
  const { navigate } = useRouter();
  const { bundles, products, sizeCharts, addMultipleToCart, showToast } = useStore();

  const activeBundles = useMemo(
    () =>
      bundles.filter((b) => {
        if (!b.isActive || b.items.length === 0) return false;
        return b.items.every((bi) => products.some((p) => p.id === bi.productId));
      }),
    [bundles, products]
  );

  const [selectedBundleId, setSelectedBundleId] = useState<string>('');
  const [configOpen, setConfigOpen] = useState(false);
  const [guideTarget, setGuideTarget] = useState<{ chart: SizeChart; isKids: boolean } | null>(null);

  const activeBundle: Bundle | undefined = useMemo(() => {
    if (activeBundles.length === 0) return undefined;
    return activeBundles.find((b) => b.id === selectedBundleId) ?? activeBundles[0];
  }, [activeBundles, selectedBundleId]);

  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!activeBundle) return;
    const next: Record<string, string> = {};
    for (const bi of activeBundle.items) {
      const prod = products.find((p) => p.id === bi.productId);
      if (prod) {
        const initial = pickInitialVariant(prod);
        if (initial) next[prod.id] = initial.id;
      }
    }
    setSelectedVariants(next);
  }, [activeBundle, products]);

  if (!activeBundle) return null;

  const bundleItemsResolved = activeBundle.items
    .map((bi) => {
      const product = products.find((p) => p.id === bi.productId);
      if (!product) return null;
      const chosenVariant =
        product.variants.find((v) => v.id === selectedVariants[product.id]) ??
        pickInitialVariant(product);
      return { qty: bi.qty, product, chosenVariant };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const pricing = computeBundlePricingSummary(activeBundle, products);

  const allInStock = bundleItemsResolved.every(
    (entry) =>
      entry.chosenVariant && entry.chosenVariant.stock - entry.chosenVariant.reserved >= entry.qty
  );

  const handleAddBundle = (checkoutAfter: boolean) => {
    const entries = bundleItemsResolved
      .map((entry) =>
        entry.chosenVariant ? { variantId: entry.chosenVariant.id, qty: entry.qty } : null
      )
      .filter((e): e is { variantId: string; qty: number } => e !== null);

    if (entries.length !== bundleItemsResolved.length || !allInStock) {
      showToast('Pilih varian yang tersedia untuk semua item paket.', 'error');
      return;
    }

    const ok = addMultipleToCart(entries, {
      openCart: !checkoutAfter,
      label: activeBundle.title,
    });
    if (ok) {
      setConfigOpen(false);
      if (checkoutAfter) navigate('/checkout');
    }
  };

  return (
    <section
      id="paket-hemat"
      aria-labelledby="heading-bundle"
      className="scroll-mt-28 bg-white"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 lg:py-24">
        {/* Centered Editorial Title */}
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-10">
          <h2
            id="heading-bundle"
            className="font-display text-3xl md:text-[38px] md:leading-[44px] font-semibold text-[#1F1F1F]"
          >
            Rakit Paket Hemat Anda
          </h2>
          <p className="text-sm sm:text-base text-[#707070] leading-relaxed">
            Padukan busana muslim pria dan anak dalam satu set serasi — hemat lebih besar dengan potongan otomatis di keranjang.
          </p>

          {activeBundles.length > 1 && (
            <div
              className="pt-3 flex items-center justify-start sm:justify-center gap-2 flex-nowrap overflow-x-auto snap-x snap-mandatory pb-1 -mx-4 px-4 sm:mx-0 sm:px-0"
              role="tablist"
              aria-label="Pilih paket bundle"
            >
              {activeBundles.map((b) => {
                const selected = b.id === activeBundle.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedBundleId(b.id)}
                    className={`relative shrink-0 snap-start whitespace-nowrap min-h-[44px] px-5 rounded-full text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                      selected
                        ? 'text-[#FAFAFA]'
                        : 'bg-[#F5F5F5] text-[#4B4B4B] hover:text-[#1F1F1F]'
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="bundle-tab-pill"
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 rounded-full bg-[#1F1F1F]"
                      />
                    )}
                    <span className="relative z-10">{b.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Full-Width Editorial Showcase Banner */}
        <div className="relative rounded-2xl overflow-hidden bg-[#1F1F1F] min-h-[380px] lg:min-h-[440px] flex items-end">
          <SafeImage
            src={activeBundle.imageUrl}
            alt={activeBundle.title}
            className="absolute inset-0 h-full w-full object-cover object-[center_22%]"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-black/20 pointer-events-none" />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent pointer-events-none"
          />

          <div className="relative z-10 w-full p-7 sm:p-10 lg:p-14 flex flex-col lg:flex-row lg:items-end justify-between gap-8 text-[#FAFAFA]">
            <div className="max-w-xl space-y-3">
              {pricing.savings > 0 && (
                <p className="text-xs font-semibold text-white/90 tabular-nums">
                  Hemat {pricing.discountPct}% ({formatRupiah(pricing.savings)})
                </p>
              )}
              <h3 className="font-display text-3xl sm:text-4xl lg:text-[42px] lg:leading-[48px] font-semibold text-white text-balance">
                {activeBundle.title}
              </h3>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                {activeBundle.description || activeBundle.subtitle}
              </p>

              {/* Clean Product Summary Line */}
              <p className="text-xs text-white/75 pt-1">
                Isi paket:{' '}
                {bundleItemsResolved
                  .map((entry) => `${entry.product.name}${entry.qty > 1 ? ` ×${entry.qty}` : ''}`)
                  .join(' + ')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-4 shrink-0">
              <div className="lg:text-right">
                {pricing.savings > 0 && (
                  <p className="text-xs text-white/70 line-through tabular-nums">
                    Normal {formatRupiah(pricing.normalTotal)}
                  </p>
                )}
                <p className="font-display text-3xl sm:text-[34px] font-bold text-white tabular-nums">
                  {formatRupiah(pricing.finalPrice)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.1, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => setConfigOpen(true)}
                  className="min-h-[48px] px-7 rounded-full bg-[#FAFAFA] text-[#1F1F1F] hover:bg-white text-xs font-semibold inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Pilih Warna &amp; Ukuran</span>
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bundle Variant Configurator Modal */}
      <Modal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        title={activeBundle.title}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EEEEEE]">
            <p className="text-sm text-[#4B4B4B]">{activeBundle.subtitle}</p>
            {pricing.savings > 0 && (
              <span className="text-xs font-semibold text-[#2E7D5B] tabular-nums">
                Hemat {formatRupiah(pricing.savings)} ({pricing.discountPct}%)
              </span>
            )}
          </div>

          <div className="divide-y divide-[#EEEEEE]">
            {bundleItemsResolved.map(({ qty, product, chosenVariant }) => {
              const colors = Array.from(
                new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()
              ).map(([colorName, colorHex]) => ({ colorName, colorHex }));
              const activeColor = chosenVariant?.colorName ?? colors[0]?.colorName ?? '';
              const variantsForColor = product.variants.filter((v) => v.colorName === activeColor);
              const itemSizeChart = sizeCharts.find((sc) => sc.categorySlug === product.categorySlug);

              return (
                <div key={product.id} className="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row gap-4">
                  <Link
                    to={`/produk/${product.slug}`}
                    onClick={() => setConfigOpen(false)}
                    className="h-28 w-22 rounded-xl overflow-hidden bg-[#F5F5F5] shrink-0"
                  >
                    <SafeImage
                      src={product.images[0]?.url}
                      alt={product.name}
                      className="h-full w-full object-cover object-top"
                    />
                  </Link>

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#707070]">
                          {product.collectionLabel}{qty > 1 ? ` (${qty} pcs)` : ''}
                        </p>
                        <Link
                          to={`/produk/${product.slug}`}
                          onClick={() => setConfigOpen(false)}
                          className="font-display text-base font-semibold text-[#1F1F1F] hover:underline"
                        >
                          {product.name}
                        </Link>
                      </div>
                      <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                        {formatRupiah((chosenVariant?.price ?? product.basePrice) * qty)}
                      </span>
                    </div>

                    {/* Color Swatches (>= 44px touch targets) */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-[#707070] mr-1">Warna:</span>
                      {colors.map((c) => {
                        const active = c.colorName === activeColor;
                        return (
                          <button
                            key={c.colorName}
                            type="button"
                            onClick={() => {
                              const match =
                                product.variants.find(
                                  (v) => v.colorName === c.colorName && v.stock - v.reserved > 0
                                ) ?? product.variants.find((v) => v.colorName === c.colorName);
                              if (match) {
                                setSelectedVariants((prev) => ({ ...prev, [product.id]: match.id }));
                              }
                            }}
                            className={`min-h-[44px] px-3.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              active
                                ? 'border-[#1F1F1F] bg-[#F5F5F5] font-semibold text-[#1F1F1F]'
                                : 'border-[#E1E1E1] bg-white text-[#4B4B4B] hover:border-[#707070]'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-black/20"
                              style={{ backgroundColor: c.colorHex }}
                            />
                            <span>{c.colorName}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Size Chips + Size Guide */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-[#707070] mr-1">Ukuran:</span>
                        {variantsForColor.map((v) => {
                          const avail = v.stock - v.reserved;
                          const out = avail < qty;
                          const active = chosenVariant?.id === v.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              disabled={out}
                              onClick={() =>
                                setSelectedVariants((prev) => ({ ...prev, [product.id]: v.id }))
                              }
                              className={`min-w-[46px] min-h-[44px] px-3.5 rounded-full border text-xs font-medium transition-colors ${
                                out
                                  ? 'border-[#E1E1E1] bg-[#F5F5F5] text-[#CACACA] line-through cursor-not-allowed'
                                  : active
                                    ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#FAFAFA] cursor-pointer'
                                    : 'border-[#E1E1E1] bg-white text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer'
                              }`}
                            >
                              {v.size}
                            </button>
                          );
                        })}
                      </div>

                      {itemSizeChart && (
                        <button
                          type="button"
                          onClick={() =>
                            setGuideTarget({
                              chart: itemSizeChart,
                              isKids: product.categorySlug === 'muslim-anak',
                            })
                          }
                          className="min-h-[44px] px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] underline cursor-pointer"
                        >
                          <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Panduan Ukuran</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#E1E1E1] space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-xs text-[#707070]">Total Harga Paket</p>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-display text-2xl font-bold text-[#1F1F1F] tabular-nums">
                    {formatRupiah(pricing.finalPrice)}
                  </span>
                  {pricing.savings > 0 && (
                    <span className="text-xs text-[#707070] line-through tabular-nums">
                      {formatRupiah(pricing.normalTotal)}
                    </span>
                  )}
                </div>
              </div>
              {pricing.savings > 0 && (
                <span className="text-xs font-semibold text-[#2E7D5B] tabular-nums">
                  Anda hemat {formatRupiah(pricing.savings)}
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                disabled={!allInStock}
                onClick={() => handleAddBundle(false)}
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Paket ke Keranjang</span>
              </Button>
              <Button
                variant="secondary"
                size="lg"
                disabled={!allInStock}
                onClick={() => handleAddBundle(true)}
              >
                <span>Beli Paket Langsung</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      <SizeGuideModal
        open={Boolean(guideTarget)}
        onClose={() => setGuideTarget(null)}
        sizeChart={guideTarget?.chart}
        isKids={Boolean(guideTarget?.isKids)}
      />
    </section>
  );
}
