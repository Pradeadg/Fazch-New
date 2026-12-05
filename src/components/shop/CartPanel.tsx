import React, { useMemo, useRef } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import {
  computeFreeShippingProgress,
  formatRupiah,
  selectCartAddons,
} from '../../utils/format';
import { track } from '../../utils/analytics';
import { Button, EmptyState, SafeImage, useFocusTrap } from '../ui/Primitives';
import { AreaSearchInput } from './AreaSearchInput';

export function CartPanel() {
  const { navigate } = useRouter();
  const {
    cartOpen,
    setCartOpen,
    resolvedCart,
    cartCount,
    cartSubtotal,
    appliedBundles,
    products,
    settings,
    selectedArea,
    selectedRate,
    ratesLoading,
    orderTotals,
    selectShippingArea,
    updateCartQty,
    removeFromCart,
    addToCart,
    openVariantPicker,
  } = useStore();

  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(cartOpen, panelRef, () => setCartOpen(false));

  const freeShipping = useMemo(
    () =>
      computeFreeShippingProgress(
        orderTotals.discountedSubtotal,
        settings.freeShippingThreshold,
        settings.freeShippingEnabled
      ),
    [orderTotals.discountedSubtotal, settings.freeShippingEnabled, settings.freeShippingThreshold]
  );

  // R5.6: Quick add-ons to help reach free shipping threshold
  const cartAddons = useMemo(
    () =>
      selectCartAddons({
        products,
        cartProductIds: resolvedCart.map((i) => i.product.id),
        remainingForFreeShipping: freeShipping.remaining,
        max: 2,
      }),
    [products, resolvedCart, freeShipping.remaining]
  );

  const handleCheckoutClick = () => {
    setCartOpen(false);
    track('begin_checkout', { itemCount: cartCount, subtotal: cartSubtotal });
    navigate('/checkout');
  };

  return (
    <AnimatePresence>
      {cartOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Keranjang Belanja"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCartOpen(false);
          }}
        >
          {/* Desktop: floating right panel / Mobile: full-height slide-over drawer (R9.1) */}
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={{ x: 24, opacity: 0.85 }}
            animate={{
              x: 0,
              opacity: 1,
              transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
            }}
            exit={{
              x: 24,
              opacity: 0,
              transition: { duration: 0.12, ease: 'easeOut' },
            }}
            className="w-full max-w-[440px] h-dvh max-h-dvh md:h-auto md:max-h-[calc(100dvh-2rem)] md:m-4 md:rounded-2xl bg-white fazch-popover flex flex-col overflow-hidden overscroll-contain focus:outline-none"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EEEEEE]">
              <h2 className="font-display text-lg font-semibold text-[#1F1F1F] tabular-nums">
                Keranjang ({cartCount})
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Tutup keranjang"
                className="h-11 w-11 -mr-2 rounded-full inline-flex items-center justify-center text-[#403F3F] hover:bg-[#F5F5F5] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Free Shipping Progress Strip (R9.5, pure monochrome #F5F5F5) */}
            {freeShipping.enabled && resolvedCart.length > 0 && (
              <div className="px-5 py-3 bg-[#F5F5F5]">
                <div className="flex items-center gap-2 text-xs font-medium text-[#1F1F1F] mb-2">
                  <Truck className="h-4 w-4 shrink-0 text-[#403F3F]" aria-hidden="true" />
                  {freeShipping.reached ? (
                    <span className="text-[#2E7D5B] font-semibold">
                      Gratis ongkir aktif untuk pesanan ini.
                    </span>
                  ) : (
                    <span>
                      Tambah{' '}
                      <strong className="tabular-nums">{formatRupiah(freeShipping.remaining)}</strong>{' '}
                      lagi untuk gratis ongkir
                    </span>
                  )}
                </div>
                <div
                  className="h-1.5 w-full rounded-full bg-[#E1E1E1] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={freeShipping.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={`h-full transition-[width,background-color] duration-200 ${
                      freeShipping.reached ? 'bg-[#2E7D5B]' : 'bg-[#1F1F1F]'
                    }`}
                    style={{ width: `${freeShipping.percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 space-y-6">
              {resolvedCart.length === 0 ? (
                <EmptyState
                  icon={<ShoppingBag className="h-9 w-9 stroke-[1.5]" aria-hidden="true" />}
                  title="Keranjang Masih Kosong"
                  description="Temukan koko linen dan setelan muslim anak yang sejuk untuk keseharian keluarga."
                  actionLabel="Mulai Belanja"
                  onAction={() => {
                    setCartOpen(false);
                    navigate('/katalog');
                  }}
                />
              ) : (
                <>
                  {/* Item List */}
                  <ul className="divide-y divide-[#EEEEEE]">
                    {resolvedCart.map((item) => (
                      <li key={item.variantId} className="py-4 first:pt-0 last:pb-0 flex gap-3.5">
                        <SafeImage
                          src={item.product.images[0]?.url}
                          alt={item.product.name}
                          width={128}
                          height={160}
                          className="h-20 w-16 rounded-lg object-cover object-top bg-[#F5F5F5] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-[#1F1F1F] leading-snug line-clamp-2">
                              {item.product.name}
                            </p>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.variantId)}
                              aria-label={`Hapus ${item.product.name} ukuran ${item.variant.size}`}
                              className="h-11 w-11 -mr-2 -mt-2 rounded-full inline-flex items-center justify-center text-[#707070] hover:text-[#C62828] hover:bg-[#F5F5F5] cursor-pointer shrink-0"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                          <p className="text-xs text-[#707070] mt-0.5">
                            {item.variant.colorName} · Ukuran {item.variant.size}
                          </p>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center border border-[#E1E1E1] rounded-full bg-white">
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.variantId, item.qty - 1)}
                                aria-label={`Kurangi jumlah ${item.product.name}`}
                                className="h-11 w-11 inline-flex items-center justify-center text-[#1F1F1F] hover:bg-[#F5F5F5] rounded-l-full cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <span className="w-7 text-center text-xs font-semibold tabular-nums">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                disabled={item.qty >= item.availableStock}
                                onClick={() => updateCartQty(item.variantId, item.qty + 1)}
                                aria-label={`Tambah jumlah ${item.product.name}`}
                                className="h-11 w-11 inline-flex items-center justify-center text-[#1F1F1F] hover:bg-[#F5F5F5] disabled:text-[#CACACA] rounded-r-full cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                              {formatRupiah(item.lineTotal)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Quick Add-On Recommendations to close Free Shipping Gap (R5.6) */}
                  {!freeShipping.reached && cartAddons.length > 0 && (
                    <div className="space-y-2.5 pt-2">
                      <p className="text-xs font-semibold text-[#403F3F]">
                        Lengkapi untuk Hemat Ongkir
                      </p>
                      <div className="space-y-2">
                        {cartAddons.map((addon) => (
                          <div
                            key={addon.id}
                            className="flex items-center gap-3 py-1.5"
                          >
                            <SafeImage
                              src={addon.images[0]?.url}
                              alt={addon.name}
                              width={80}
                              height={96}
                              className="h-12 w-10 rounded-lg object-cover object-top bg-[#F5F5F5] shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-[#1F1F1F] truncate">
                                {addon.name}
                              </p>
                              <p className="text-xs text-[#707070] tabular-nums">
                                {formatRupiah(addon.basePrice)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (addon.variants.length === 1) {
                                  addToCart(addon.variants[0].id, 1);
                                } else {
                                  const firstAvail = addon.variants.find((v) => v.stock - v.reserved > 0);
                                  if (firstAvail && addon.variants.every((v) => v.size === 'All Size')) {
                                    addToCart(firstAvail.id, 1);
                                  } else {
                                    openVariantPicker(addon, 'cart');
                                  }
                                }
                              }}
                              className="min-h-[44px] px-4 rounded-full border border-[#1F1F1F]/30 bg-white text-[#1F1F1F] text-xs font-semibold hover:border-[#1F1F1F] hover:bg-[#F5F5F5] transition-colors cursor-pointer shrink-0"
                            >
                              + Tambah
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Destination Picker for Transparent Shipping Estimate (R9.3–R9.4) */}
                  <div className="space-y-2 pt-2">
                    <AreaSearchInput
                      id="cart-area-search"
                      label="Estimasi Ongkir ke Tujuan kamu"
                      selectedLabel={selectedArea?.label || ''}
                      onSelect={(area) => void selectShippingArea(area)}
                      compact
                    />
                    {ratesLoading && (
                      <p className="text-xs text-[#707070]">Menghitung estimasi ongkir…</p>
                    )}
                    {selectedRate && !ratesLoading && (
                      <p className="text-xs text-[#4B4B4B]">
                        {selectedRate.courier} {selectedRate.service} · {selectedRate.estimatedArrivalLabel}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer Totals & Checkout CTA */}
            {resolvedCart.length > 0 && (
              <div className="px-5 py-4 border-t border-[#EEEEEE] bg-[#FAFAFA] space-y-3.5">
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center justify-between text-[#4B4B4B]">
                    <span>Subtotal</span>
                    <span className="font-medium text-[#1F1F1F] tabular-nums">
                      {formatRupiah(orderTotals.subtotal)}
                    </span>
                  </div>
                  {orderTotals.bundleDiscount > 0 && (
                    <div className="flex items-center justify-between text-[#2E7D5B]">
                      <span className="truncate pr-2">
                        Diskon Paket ({appliedBundles.map((b) => b.title).join(', ')})
                      </span>
                      <span className="font-semibold tabular-nums shrink-0">
                        -{formatRupiah(orderTotals.bundleDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[#4B4B4B]">
                    <span>Estimasi Ongkir</span>
                    {selectedRate ? (
                      orderTotals.freeShippingApplied ? (
                        <span className="font-semibold text-[#2E7D5B]">GRATIS</span>
                      ) : (
                        <span className="font-medium text-[#1F1F1F] tabular-nums">
                          {formatRupiah(orderTotals.effectiveShippingCost)}
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-[#707070]">Pilih tujuan</span>
                    )}
                  </div>
                  <div className="pt-2.5 border-t border-[#E1E1E1] flex items-baseline justify-between">
                    <span className="text-sm font-medium text-[#403F3F]">Total Sementara</span>
                    <span className="font-display text-xl font-bold text-[#1F1F1F] tabular-nums">
                      {formatRupiah(orderTotals.total)}
                    </span>
                  </div>
                </div>

                <Button variant="primary" size="lg" fullWidth onClick={handleCheckoutClick}>
                  Lanjut ke Checkout
                </Button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
