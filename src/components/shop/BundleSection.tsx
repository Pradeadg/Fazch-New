import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Layers, ShoppingBag } from 'lucide-react';
import { Link, useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { computeBundlePricingSummary, formatRupiah } from '../../utils/format';
import type { Bundle, Product, ProductVariant } from '../../types/fazch';
import { Button, SafeImage } from '../ui/Primitives';

function pickInitialVariant(product: Product): ProductVariant | undefined {
  return product.variants.find((v) => v.stock - v.reserved > 0) ?? product.variants[0];
}

export function BundleSection() {
  const { navigate } = useRouter();
  const { bundles, products, addMultipleToCart, showToast } = useStore();

  const activeBundles = useMemo(
    () =>
      bundles.filter((b) => {
        if (!b.isActive || b.items.length === 0) return false;
        return b.items.every((bi) => products.some((p) => p.id === bi.productId));
      }),
    [bundles, products]
  );

  const [selectedBundleId, setSelectedBundleId] = useState<string>('');
  const activeBundle: Bundle | undefined = useMemo(() => {
    if (activeBundles.length === 0) return undefined;
    return activeBundles.find((b) => b.id === selectedBundleId) ?? activeBundles[0];
  }, [activeBundles, selectedBundleId]);

  // Map productId -> chosen variantId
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
    if (ok && checkoutAfter) {
      navigate('/checkout');
    }
  };

  return (
    <section
      id="paket-hemat"
      aria-labelledby="heading-bundle"
      className="bg-[#F5F5F5] border-y border-[#E1E1E1]"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-1.5">
              Paket Hemat &amp; Set Serasi
            </p>
            <h2
              id="heading-bundle"
              className="font-display text-3xl md:text-[36px] md:leading-[44px] font-semibold text-[#1F1F1F]"
            >
              Bundle Ayah &amp; Anak
            </h2>
            <p className="text-sm text-[#707070] mt-1.5">
              Rakit ukuran &amp; warna tiap item dalam 1 paket — diskon otomatis terhitung di keranjang.
            </p>
          </div>

          {activeBundles.length > 1 && (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pilih paket bundle">
              {activeBundles.map((b) => {
                const selected = b.id === activeBundle.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedBundleId(b.id)}
                    className={`min-h-[44px] px-5 rounded-full text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                      selected
                        ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                        : 'bg-white border border-[#E1E1E1] text-[#4B4B4B] hover:border-[#1F1F1F] hover:text-[#1F1F1F]'
                    }`}
                  >
                    {b.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Editorial Bundle Preview */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E1E1E1] overflow-hidden flex flex-col">
            <div className="relative aspect-[4/3] bg-[#EAEAEA] overflow-hidden">
              <SafeImage
                src={activeBundle.imageUrl}
                alt={activeBundle.title}
                className="h-full w-full object-cover object-top"
              />
              {pricing.savings > 0 && (
                <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold tabular-nums">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hemat {formatRupiah(pricing.savings)} ({pricing.discountPct}%)</span>
                </span>
              )}
            </div>
            <div className="p-6 flex flex-col flex-1 justify-between space-y-4">
              <div>
                <p className="text-xs font-medium text-[#707070]">{activeBundle.subtitle}</p>
                <h3 className="font-display text-xl font-semibold text-[#1F1F1F] mt-1">
                  {activeBundle.title}
                </h3>
                <p className="text-sm text-[#4B4B4B] leading-relaxed mt-2">
                  {activeBundle.description}
                </p>
              </div>

              <div className="pt-4 border-t border-[#EEEEEE] space-y-2">
                <div className="flex items-center justify-between text-xs text-[#707070]">
                  <span>Harga Satuan Normal</span>
                  <span className="line-through tabular-nums">{formatRupiah(pricing.normalTotal)}</span>
                </div>
                <div className="flex items-center justify-between text-xs font-medium text-[#2E7D5B]">
                  <span>Potongan Paket</span>
                  <span className="tabular-nums">- {formatRupiah(pricing.savings)}</span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-semibold text-[#1F1F1F]">Total Harga Paket</span>
                  <span className="font-display text-2xl font-bold text-[#1F1F1F] tabular-nums">
                    {formatRupiah(pricing.finalPrice)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Bundle Item Variant Selectors */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E1E1E1] p-5 sm:p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#707070]">
                  Pilih Warna &amp; Ukuran Tiap Item ({bundleItemsResolved.length} Produk)
                </p>
                <span className="text-xs font-medium text-[#2E7D5B] inline-flex items-center gap-1">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Tervalidasi Server
                </span>
              </div>

              <div className="divide-y divide-[#EEEEEE]">
                {bundleItemsResolved.map(({ qty, product, chosenVariant }) => {
                  const colors = Array.from(
                    new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()
                  ).map(([colorName, colorHex]) => ({ colorName, colorHex }));
                  const activeColor = chosenVariant?.colorName ?? colors[0]?.colorName ?? '';
                  const variantsForColor = product.variants.filter(
                    (v) => v.colorName === activeColor
                  );

                  return (
                    <div key={product.id} className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row gap-4">
                      <Link
                        to={`/produk/${product.slug}`}
                        className="h-24 w-20 rounded-xl overflow-hidden bg-[#F5F5F5] border border-[#E1E1E1] shrink-0"
                      >
                        <SafeImage
                          src={product.images[0]?.url}
                          alt={product.name}
                          className="h-full w-full object-cover object-top"
                        />
                      </Link>

                      <div className="flex-1 min-w-0 space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-medium uppercase tracking-wider text-[#707070]">
                              {product.collectionLabel} {qty > 1 ? `· ${qty} pcs` : ''}
                            </p>
                            <Link
                              to={`/produk/${product.slug}`}
                              className="font-display text-base font-semibold text-[#1F1F1F] hover:underline"
                            >
                              {product.name}
                            </Link>
                          </div>
                          <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                            {formatRupiah((chosenVariant?.price ?? product.basePrice) * qty)}
                          </span>
                        </div>

                        {/* Color Swatches */}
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
                                className={`min-h-[32px] px-2.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  active
                                    ? 'border-[#1F1F1F] bg-[#F5F5F5] font-semibold text-[#1F1F1F]'
                                    : 'border-[#E1E1E1] bg-white text-[#4B4B4B] hover:border-[#707070]'
                                }`}
                              >
                                <span
                                  className="h-3 w-3 rounded-full border border-black/20"
                                  style={{ backgroundColor: c.colorHex }}
                                />
                                <span>{c.colorName}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Size Chips */}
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
                                className={`min-w-[42px] min-h-[34px] px-3 rounded-full border text-xs font-medium transition-colors ${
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
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E1E1E1] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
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
      </div>
    </section>
  );
}
