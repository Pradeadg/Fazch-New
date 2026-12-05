import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link, useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { formatRupiah } from '../../utils/format';
import type { LookbookItem, Product, ProductVariant } from '../../types/fazch';
import { Button, SafeImage, VideoBannerMedia, useFocusTrap } from '../ui/Primitives';

function pickDefaultVariant(product: Product): ProductVariant | undefined {
  return product.variants.find((v) => v.stock - v.reserved > 0) ?? product.variants[0];
}

export function LookbookSection() {
  const { navigate } = useRouter();
  const { lookbooks, products, addToCart, addMultipleToCart } = useStore();

  const activeLooks = useMemo(
    () =>
      lookbooks
        .filter((l) => l.isActive && l.productIds.length > 0)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .slice(0, 4),
    [lookbooks]
  );

  const [selectedLook, setSelectedLook] = useState<LookbookItem | null>(null);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const modalRef = useRef<HTMLDivElement>(null);

  useFocusTrap(Boolean(selectedLook), modalRef, () => setSelectedLook(null));

  useEffect(() => {
    if (!selectedLook) return;
    const initial: Record<string, string> = {};
    for (const pid of selectedLook.productIds) {
      const prod = products.find((p) => p.id === pid);
      if (prod) {
        const v = pickDefaultVariant(prod);
        if (v) initial[prod.id] = v.id;
      }
    }
    setSelectedVariants(initial);
  }, [selectedLook, products]);

  if (activeLooks.length === 0) return null;

  const taggedProducts = selectedLook
    ? selectedLook.productIds
        .map((pid) => products.find((p) => p.id === pid && p.isActive))
        .filter((p): p is Product => Boolean(p))
    : [];

  const handleAddAllLook = () => {
    const entries = taggedProducts
      .map((prod) => {
        const chosen =
          prod.variants.find((v) => v.id === selectedVariants[prod.id]) ?? pickDefaultVariant(prod);
        return chosen && chosen.stock - chosen.reserved > 0
          ? { variantId: chosen.id, qty: 1 }
          : null;
      })
      .filter((e): e is { variantId: string; qty: number } => e !== null);

    if (entries.length === 0) return;
    const ok = addMultipleToCart(entries, {
      openCart: true,
      label: selectedLook ? `Look "${selectedLook.title}"` : 'Lookbook',
    });
    if (ok) setSelectedLook(null);
  };

  return (
    <section id="lookbook" aria-labelledby="heading-lookbook" className="scroll-mt-28 max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 lg:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div>
          <h2
            id="heading-lookbook"
            className="font-display text-3xl md:text-[36px] md:leading-[44px] font-semibold text-[#1F1F1F]"
          >
            Inspirasi Gaya
          </h2>
          <p className="text-sm text-[#707070] mt-1.5">
            Klik foto untuk memilih varian busana yang dikenakan dan langsung masukkan ke keranjang.
          </p>
        </div>
        <Link
          to="/katalog"
          className="min-h-[44px] px-5 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] inline-flex items-center gap-2 transition-colors duration-150"
        >
          <span>Semua Produk</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 md:gap-7">
        {activeLooks.map((look) => {
          const itemCount = look.productIds.filter((id) => products.some((p) => p.id === id)).length;
          return (
            <div
              key={look.id}
              className="group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#EAEAEA] text-left transition-shadow duration-200 hover:fazch-media-shadow"
            >
              <VideoBannerMedia
                imageUrl={look.imageUrl}
                videoUrl={look.videoUrl}
                alt={look.title}
                imageClassName="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                videoClassName="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                controlPositionClass="top-3 left-3 z-20"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/60 via-black/20 to-transparent z-10"
              />
              <button
                type="button"
                onClick={() => setSelectedLook(look)}
                aria-label={`Lihat produk dalam ${look.title}`}
                className="absolute inset-0 z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F1F1F]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-4 text-[#FAFAFA]">
                <h3 className="font-display text-base sm:text-lg font-semibold leading-snug">
                  {look.title}
                </h3>
                <p className="text-xs text-white/85 line-clamp-1 mt-0.5">{look.caption}</p>
                <p className="text-[11px] text-white/75 tabular-nums mt-1">
                  {itemCount} item pilihan
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Monochrome Inspirasi Gaya Drawer / Modal */}
      <AnimatePresence>
        {selectedLook && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Inspirasi Gaya: ${selectedLook.title}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-end sm:justify-center bg-black/50 sm:p-6 overscroll-contain"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSelectedLook(null);
            }}
          >
            <motion.div
              ref={modalRef}
              tabIndex={-1}
              initial={{ opacity: 0, y: 10 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
              }}
              exit={{
                opacity: 0,
                y: 8,
                transition: { duration: 0.12, ease: 'easeOut' },
              }}
              className="w-full max-w-4xl h-dvh max-h-dvh sm:h-auto sm:max-h-[90dvh] bg-white sm:rounded-2xl border border-[#E1E1E1] fazch-popover flex flex-col overflow-hidden overscroll-contain focus:outline-none"
            >
            {/* Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E1E1E1]">
              <div>
                <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1F1F1F]">
                  {selectedLook.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLook(null)}
                aria-label="Tutup Inspirasi Gaya"
                className="h-11 w-11 -mr-2 rounded-full inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 bg-[#F5F5F5] border-b md:border-b-0 md:border-r border-[#E1E1E1] p-5 flex flex-col justify-between">
                <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#EAEAEA] border border-[#E1E1E1]">
                  <VideoBannerMedia
                    imageUrl={selectedLook.imageUrl}
                    videoUrl={selectedLook.videoUrl}
                    alt={selectedLook.title}
                    imageClassName="h-full w-full object-cover object-top"
                    videoClassName="h-full w-full object-cover object-top"
                    badgePositionClass="top-3 left-3 z-20"
                    controlPositionClass="bottom-3 right-3 z-20"
                  />
                </div>
                <p className="text-xs sm:text-sm text-[#4B4B4B] leading-relaxed mt-4">
                  {selectedLook.caption}
                </p>
              </div>

              <div className="md:col-span-7 p-5 sm:p-6 space-y-4">
                <p className="text-xs font-semibold text-[#403F3F]">
                  Produk dalam tampilan ini ({taggedProducts.length})
                </p>

                <div className="divide-y divide-[#EEEEEE]">
                  {taggedProducts.map((prod) => {
                    const chosen =
                      prod.variants.find((v) => v.id === selectedVariants[prod.id]) ??
                      pickDefaultVariant(prod);
                    const colors = Array.from(
                      new Map(prod.variants.map((v) => [v.colorName, v.colorHex])).entries()
                    ).map(([colorName, colorHex]) => ({ colorName, colorHex }));
                    const activeColor = chosen?.colorName ?? colors[0]?.colorName ?? '';
                    const variantsForColor = prod.variants.filter(
                      (v) => v.colorName === activeColor
                    );
                    const chosenAvail = chosen ? chosen.stock - chosen.reserved : 0;

                    return (
                      <div key={prod.id} className="py-4 first:pt-1 space-y-3">
                        <div className="flex gap-3.5">
                          <Link
                            to={`/produk/${prod.slug}`}
                            onClick={() => setSelectedLook(null)}
                            className="h-20 w-16 rounded-lg overflow-hidden bg-[#F5F5F5] border border-[#E1E1E1] shrink-0"
                          >
                            <SafeImage
                              src={prod.images[0]?.url}
                              alt={prod.name}
                              width={128}
                              height={160}
                              className="h-full w-full object-cover object-top"
                            />
                          </Link>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-[#707070]">
                              {prod.collectionLabel}
                            </p>
                            <Link
                              to={`/produk/${prod.slug}`}
                              onClick={() => setSelectedLook(null)}
                              className="font-display text-sm sm:text-base font-semibold text-[#1F1F1F] hover:underline"
                            >
                              {prod.name}
                            </Link>
                            <p className="text-sm font-semibold text-[#1F1F1F] tabular-nums mt-0.5">
                              {formatRupiah(chosen?.price ?? prod.basePrice)}
                            </p>
                          </div>
                        </div>

                        {/* Swatches (>= 44px touch targets) */}
                        <div className="flex flex-wrap items-center gap-2">
                          {colors.map((c) => {
                            const active = c.colorName === activeColor;
                            return (
                              <button
                                key={c.colorName}
                                type="button"
                                onClick={() => {
                                  const match =
                                    prod.variants.find(
                                      (v) => v.colorName === c.colorName && v.stock - v.reserved > 0
                                    ) ?? prod.variants.find((v) => v.colorName === c.colorName);
                                  if (match) {
                                    setSelectedVariants((prev) => ({ ...prev, [prod.id]: match.id }));
                                  }
                                }}
                                className={`min-h-[44px] px-3.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                                  active
                                    ? 'border-[#1F1F1F] bg-[#F5F5F5] font-semibold text-[#1F1F1F]'
                                    : 'border-[#E1E1E1] bg-white text-[#4B4B4B]'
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

                        {/* Sizes + Direct Actions (>= 44px touch targets) */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-2">
                            {variantsForColor.map((v) => {
                              const avail = v.stock - v.reserved;
                              const out = avail <= 0;
                              const active = chosen?.id === v.id;
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  disabled={out}
                                  onClick={() =>
                                    setSelectedVariants((prev) => ({ ...prev, [prod.id]: v.id }))
                                  }
                                  className={`min-w-[44px] min-h-[44px] px-3.5 rounded-full border text-xs font-medium ${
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

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!chosen || chosenAvail <= 0}
                              onClick={() => {
                                if (!chosen) return;
                                addToCart(chosen.id, 1, { openCart: true });
                                setSelectedLook(null);
                              }}
                              className="min-h-[44px] px-4 rounded-full border border-[#1F1F1F] text-xs font-semibold text-[#1F1F1F] hover:bg-[#F5F5F5] disabled:opacity-40 cursor-pointer"
                            >
                              + Keranjang
                            </button>
                            <button
                              type="button"
                              disabled={!chosen || chosenAvail <= 0}
                              onClick={() => {
                                if (!chosen) return;
                                const ok = addToCart(chosen.id, 1, { openCart: false });
                                if (ok) {
                                  setSelectedLook(null);
                                  navigate('/checkout');
                                }
                              }}
                              className="min-h-[44px] px-4 rounded-full bg-[#1F1F1F] text-[#FAFAFA] text-xs font-semibold hover:bg-black disabled:opacity-40 cursor-pointer"
                            >
                              Beli Langsung
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-4 border-t border-[#E1E1E1] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#707070]">
                Pilih warna &amp; ukuran tiap produk lalu tambahkan sekaligus ke keranjang.
              </p>
              <Button variant="primary" size="md" onClick={handleAddAllLook}>
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Semua ke Keranjang</span>
              </Button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
