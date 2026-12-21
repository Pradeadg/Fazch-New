import { customerFetch, setCustomerToken } from '../utils/customerFetch';
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { clearAllFazchLocalData, useLocalStore } from '../hooks/useLocalStore';
import { track } from '../utils/analytics';
import {
  calculateBundleDiscounts,
  calculateOrderTotals,
  mergeLocalAndServerCart,
  mergeLocalAndServerWishlist,
} from '../utils/format';
import type {
  AppliedBundleSummary,
  Banner,
  BlogPost,
  BootstrapPayload,
  Bundle,
  Category,
  CheckoutDraft,
  FaqItem,
  LocalCartItem,
  LookbookItem,
  Order,
  Product,
  ProductVariant,
  ShippingArea,
  ShippingRate,
  SiteSettings,
  SizeChart,
  UserProfile,
} from '../types/fazch';

export interface ToastMessage {
  id: string;
  tone: 'info' | 'success' | 'error';
  text: string;
  retry?: () => void;
}

export interface ResolvedCartItem {
  variantId: string;
  product: Product;
  variant: ProductVariant;
  unitPrice: number;
  qty: number;
  availableStock: number;
  lineTotal: number;
}

const DEFAULT_CHECKOUT_DRAFT: CheckoutDraft = {
  name: '',
  phone: '',
  areaCode: '',
  areaLabel: '',
  city: '',
  district: '',
  postalCode: '',
  streetAddress: '',
  shippingRateId: '',
  paymentMethod: 'qris',
  remember: true,
};

const DEFAULT_SETTINGS: SiteSettings = {
  freeShippingThreshold: 250000,
  freeShippingEnabled: true,
  exchangePolicyEnabled: true,
  exchangePolicyDays: 7,
  exchangePolicySummary: 'Garansi Tukar Ukuran 7 Hari',
  exchangePolicyTerms: '',
  contactEmail: 'halo@fazch.id',
  contactWhatsapp: '6281288004420',
  contactAddress: '',
  contactHours: 'Senin – Sabtu, 09.00 – 18.00 WIB',
};

interface StoreContextValue {
  loading: boolean;
  offline: boolean;
  categories: Category[];
  products: Product[];
  banners: Banner[];
  heroBanners: Banner[];
  categoryTileBanners: Banner[];
  allBanners: Banner[];
  bundles: Bundle[];
  lookbooks: LookbookItem[];
  posts: BlogPost[];
  faqs: FaqItem[];
  sizeCharts: SizeChart[];
  settings: SiteSettings;
  refreshBootstrap: () => Promise<void>;
  // Cart & shipping preview (shared between CartPanel and Checkout so totals stay identical — R9.10)
  cart: LocalCartItem[];
  resolvedCart: ResolvedCartItem[];
  cartCount: number;
  cartSubtotal: number;
  appliedBundles: AppliedBundleSummary[];
  cartWeightGrams: number;
  availableRates: ShippingRate[];
  outOfStandardCoverage: boolean;
  ratesLoading: boolean;
  selectedRate: ShippingRate | null;
  shippingNeedsSelection: boolean;
  orderTotals: ReturnType<typeof calculateOrderTotals>;
  selectShippingArea: (area: ShippingArea | null) => void;
  selectShippingRateId: (rateId: string) => void;
  addToCart: (variantId: string, qty?: number, options?: { openCart?: boolean; silent?: boolean; availableStock?: number }) => boolean;
  addMultipleToCart: (
    entries: Array<{ variantId: string; qty: number }>,
    options?: { openCart?: boolean; label?: string }
  ) => boolean;
  updateCartQty: (variantId: string, nextQty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;

  quickView: { productId: string; trigger: HTMLElement } | null;
  openQuickView: (productId: string, trigger: HTMLElement) => void;
  closeQuickView: () => void;

  // Cart panel & quick variant picker modal
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  variantPicker: { product: Product; intent: 'cart' | 'checkout'; preselectedColorName?: string } | null;
  openVariantPicker: (product: Product, intent: 'cart' | 'checkout', preselectedColorName?: string) => void;
  closeVariantPicker: () => void;

  // Wishlist & recent (R11, R15)
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  recentIds: string[];
  recordProductView: (productId: string) => void;

  // Checkout draft & local data clearing (R11)
  checkoutDraft: CheckoutDraft;
  updateCheckoutDraft: (patch: Partial<CheckoutDraft>) => void;
  onOrderPaidCleanup: () => void;
  clearSavedDeviceData: () => void;

  // Last created order in memory (for instant PaymentPage & Success transition without requiring re-entry)
  activeOrder: Order | null;
  setActiveOrder: (order: Order | null) => void;

  sessionReady: boolean;
  customerOtp: boolean;
  verificationRequired: boolean | null;
  userProfile: UserProfile | null;
  loginUser: (input: { email: string; password: string; remember: boolean; destination?: string; pendingWishlistProductId?: string } | { challenge: string; code: string }) => Promise<{ ok: boolean; error?: string; status?: string; challenge?: string; destination?: string }>;
  registerUser: (input: { fullName: string; email: string; phone?: string; password: string; destination?: string; pendingWishlistProductId?: string }) => Promise<{ ok: boolean; error?: string; fields?: Record<string, string>; destination?: string }>;
  logoutUser: () => void;
  setUserProfile: (profile: UserProfile | null) => void;

  // Toasts
  toasts: ToastMessage[];
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [bootstrap, setBootstrap] = useState<BootstrapPayload>({
    categories: [],
    products: [],
    banners: [],
    bundles: [],
    lookbooks: [],
    posts: [],
    faqs: [],
    sizeCharts: [],
    settings: DEFAULT_SETTINGS,
  });

  const [cart, setCart, resetCart] = useLocalStore<LocalCartItem[]>('cart', [], 0);
  const [legacyWishlist, , resetLegacyWishlist] = useLocalStore<string[]>('wishlist', [], 0);
  const [accountWishlist, setAccountWishlist] = useState<string[]>([]);
  const [recentIds, setRecentIds, resetRecent] = useLocalStore<string[]>('recent', [], 300);
  const [checkoutDraft, setCheckoutDraft, resetCheckoutDraft] = useLocalStore<CheckoutDraft>(
    'checkout',
    DEFAULT_CHECKOUT_DRAFT,
    0
  );

  const [cartOpen, setCartOpen] = useState(false);
  const [quickView, setQuickView] = useState<{ productId: string; trigger: HTMLElement } | null>(null);
  const closeQuickView = useCallback(() => setQuickView(null), []);
  const [variantPicker, setVariantPicker] = useState<{
    product: Product;
    intent: 'cart' | 'checkout';
    preselectedColorName?: string;
  } | null>(null);

  const [shippingQuote, setShippingQuote] = useState<{
    areaCode: string;
    weightGrams: number;
    rates: ShippingRate[];
    outOfStandardCoverage: boolean;
  } | null>(null);
  const [shippingReview, setShippingReview] = useState<{ areaCode: string; rateId: string; cost?: number; weight: number } | null>(null);
  const shippingNeedsSelection = checkoutDraft.shippingNeedsSelection === true;

  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [customerOtp, setCustomerOtp] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState<boolean | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info', retry?: () => void) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, text, retry }]);
    if (!retry) window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshBootstrap = useCallback(async () => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('/api/bootstrap', { signal: controller.signal });
      if (!res.ok) throw new Error('Bootstrap failed');
      const data = (await res.json()) as BootstrapPayload;
      setBootstrap(data);
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  // EC-2: Offline detection & auto-retry when connection returns
  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => {
      setOffline(false);
      void refreshBootstrap();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [refreshBootstrap]);

  // Resolve cart items against current catalog
  const resolvedCart = useMemo<ResolvedCartItem[]>(() => {
    const list: ResolvedCartItem[] = [];
    for (const item of cart) {
      for (const product of bootstrap.products) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (variant) {
          const unitPrice = variant.price ?? product.basePrice;
          const availableStock = Math.max(0, variant.stock - variant.reserved);
          list.push({
            variantId: variant.id,
            product,
            variant,
            unitPrice,
            qty: item.qty,
            availableStock,
            lineTotal: unitPrice * item.qty,
          });
          break;
        }
      }
    }
    return list;
  }, [cart, bootstrap.products]);

  const cartCount = useMemo(() => resolvedCart.reduce((s, i) => s + i.qty, 0), [resolvedCart]);
  const cartSubtotal = useMemo(() => resolvedCart.reduce((s, i) => s + i.lineTotal, 0), [resolvedCart]);
  const cartWeightGrams = useMemo(
    () => Math.max(250, resolvedCart.reduce((s, i) => s + i.product.weightGrams * i.qty, 0)),
    [resolvedCart]
  );

  const { areaCode } = checkoutDraft;
  useEffect(() => {
    if (!areaCode) return;
    const controller = new AbortController();
    const request = { areaCode, weightGrams: cartWeightGrams };
    setShippingQuote(null);

    async function fetchRates() {
      try {
        const res = await fetch('/api/shipping/rates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Rates error');
        const data = (await res.json()) as {
          area: ShippingArea;
          rates: ShippingRate[];
          outOfStandardCoverage: boolean;
        };
        if (controller.signal.aborted) return;
        if (data.area.code !== request.areaCode) throw new Error('Rates area mismatch');
        const priorRate = shippingReview?.areaCode === request.areaCode
          ? data.rates.find((rate) => rate.id === shippingReview.rateId)
          : undefined;
        const changedAfterLogin = Boolean(shippingReview?.areaCode === request.areaCode
          && (!priorRate || priorRate.cost !== shippingReview.cost || request.weightGrams !== shippingReview.weight));
        setShippingQuote({
          ...request,
          rates: data.rates,
          outOfStandardCoverage: data.outOfStandardCoverage,
        });
        setCheckoutDraft((prev) => {
          if (prev.areaCode !== request.areaCode || controller.signal.aborted) return prev;
          const mustSelect = changedAfterLogin || prev.shippingNeedsSelection;
          const match = mustSelect ? null : data.rates.find((rate) => rate.id === prev.shippingRateId) ?? data.rates[0];
          return {
            ...prev,
            areaLabel: data.area.label,
            city: data.area.city,
            district: data.area.district,
            postalCode: data.area.postalCode,
            shippingRateId: match?.id ?? '',
            shippingNeedsSelection: mustSelect || undefined,
          };
        });
        setOffline(false);
      } catch {
        if (controller.signal.aborted) return;
        setShippingQuote({ ...request, rates: [], outOfStandardCoverage: false });
        setCheckoutDraft((prev) => prev.areaCode === request.areaCode && !controller.signal.aborted
          ? { ...prev, shippingRateId: '' }
          : prev);
      }
    }

    void fetchRates();
    return () => controller.abort();
  }, [areaCode, cartWeightGrams, setCheckoutDraft, shippingReview]);

  const selectShippingArea = useCallback(
    (area: ShippingArea | null) => {
      if (area?.code !== areaCode) {
        setShippingQuote(null);
        setShippingReview(null);
      }
      setCheckoutDraft((prev) => ({
        ...prev,
        areaCode: area?.code ?? '',
        areaLabel: area?.label ?? '',
        city: area?.city ?? '',
        district: area?.district ?? '',
        postalCode: area?.postalCode ?? '',
        shippingRateId: area && area.code === prev.areaCode ? prev.shippingRateId : '',
        shippingNeedsSelection: area && area.code === prev.areaCode ? prev.shippingNeedsSelection : undefined,
      }));
      if (area) track('add_shipping_info', { areaZone: area.zone });
    },
    [areaCode, setCheckoutDraft]
  );

  const selectShippingRateId = useCallback(
    (rateId: string) => {
      setCheckoutDraft((prev) => ({ ...prev, shippingRateId: rateId, shippingNeedsSelection: undefined }));
    },
    [setCheckoutDraft]
  );

  const currentQuote = shippingQuote?.areaCode === areaCode && shippingQuote.weightGrams === cartWeightGrams
    ? shippingQuote
    : null;
  const availableRates = currentQuote?.rates ?? [];
  const outOfStandardCoverage = currentQuote?.outOfStandardCoverage ?? false;
  const ratesLoading = Boolean(areaCode) && !currentQuote;
  const selectedRate = shippingNeedsSelection ? null
    : availableRates.find((rate) => rate.id === checkoutDraft.shippingRateId) ?? availableRates[0] ?? null;

  const bundleCalc = useMemo(
    () =>
      calculateBundleDiscounts({
        items: resolvedCart.map((i) => ({
          productId: i.product.id,
          unitPrice: i.unitPrice,
          qty: i.qty,
        })),
        bundles: bootstrap.bundles ?? [],
      }),
    [resolvedCart, bootstrap.bundles]
  );

  const orderTotals = useMemo(
    () =>
      calculateOrderTotals({
        items: resolvedCart.map((i) => ({ unitPrice: i.unitPrice, qty: i.qty })),
        bundleDiscount: bundleCalc.bundleDiscount,
        shippingCost: selectedRate ? selectedRate.cost : null,
        freeShippingThreshold: bootstrap.settings.freeShippingThreshold,
        freeShippingEnabled: bootstrap.settings.freeShippingEnabled,
      }),
    [resolvedCart, bundleCalc.bundleDiscount, selectedRate, bootstrap.settings]
  );

  const accountId = userProfile?.id;
  const wishlist = userProfile ? accountWishlist : legacyWishlist;
  const currentAccount = useRef(accountId);
  const wishlistNow = useRef(accountWishlist);
  const legacyWishlistRef = useRef(legacyWishlist);
  const syncQueue = useRef(Promise.resolve());
  const latestSync = useRef(0);
  useLayoutEffect(() => { currentAccount.current = accountId; }, [accountId]);
  useLayoutEffect(() => { wishlistNow.current = accountWishlist; }, [accountWishlist]);
  useLayoutEffect(() => { legacyWishlistRef.current = legacyWishlist; }, [legacyWishlist]);

  const syncAccountData = useCallback(
    function sync(nextCart: LocalCartItem[], nextWishlist: string[]) {
      if (!accountId) return;
      const sequence = ++latestSync.current;
      syncQueue.current = syncQueue.current.then(async () => {
        if (currentAccount.current !== accountId || sequence !== latestSync.current) return;
        try {
          const response = await customerFetch('/api/auth/sync', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cartItems: nextCart, wishlistProductIds: nextWishlist }),
          });
          if (!response.ok) throw new Error('Sync failed');
        } catch {
          if (currentAccount.current !== accountId || sequence !== latestSync.current) return;
          showToast('Perubahan belum tersimpan ke akun.', 'error', () => {
            if (currentAccount.current === accountId && sequence === latestSync.current) {
              sync(nextCart, nextWishlist);
            }
          });
        }
      });
    },
    [accountId, showToast]
  );

  const addToCart = useCallback(
    (variantId: string, qty = 1, options?: { openCart?: boolean; silent?: boolean; availableStock?: number }): boolean => {
      let foundProduct: Product | undefined;
      let foundVariant: ProductVariant | undefined;
      for (const p of bootstrap.products) {
        const v = p.variants.find((x) => x.id === variantId);
        if (v) {
          foundProduct = p;
          foundVariant = v;
          break;
        }
      }
      if (!foundProduct || !foundVariant) return false;
      const available = options?.availableStock ?? Math.max(0, foundVariant.stock - foundVariant.reserved);
      if (available <= 0) {
        if (!options?.silent) showToast('Maaf, varian ini sedang habis.', 'error');
        return false;
      }

      const existing = cart.find((c) => c.variantId === variantId);
      const desired = (existing?.qty ?? 0) + qty;
      const clamped = Math.min(available, desired);
      if (desired > available) {
        if (!options?.silent) showToast(`Maksimal ${available} item tersedia untuk ukuran ${foundVariant.size}.`, 'info');
        if (existing && existing.qty >= clamped) return false;
      } else if (!options?.silent) {
        showToast(`${foundProduct.name} (${foundVariant.size}) ditambahkan ke keranjang.`, 'success');
      }

      const nextCart = existing
        ? cart.map((c) => (c.variantId === variantId ? { ...c, qty: clamped } : c))
        : [...cart, { variantId, qty: clamped }];
      setCart(nextCart);
      syncAccountData(nextCart, wishlist);
      track('add_to_cart', { productId: foundProduct.id, qty });
      if (options?.openCart) {
        setCartOpen(true);
        track('view_cart', { itemCount: nextCart.length });
      }
      return true;
    },
    [bootstrap.products, cart, setCart, showToast, syncAccountData, wishlist]
  );

  const addMultipleToCart = useCallback(
    (
      entries: Array<{ variantId: string; qty: number }>,
      options?: { openCart?: boolean; label?: string }
    ): boolean => {
      if (entries.length === 0) return false;
      let nextCart = [...cart];
      let addedCount = 0;

      for (const entry of entries) {
        let foundProduct: Product | undefined;
        let foundVariant: ProductVariant | undefined;
        for (const p of bootstrap.products) {
          const v = p.variants.find((x) => x.id === entry.variantId);
          if (v) {
            foundProduct = p;
            foundVariant = v;
            break;
          }
        }
        if (!foundProduct || !foundVariant) continue;
        const available = Math.max(0, foundVariant.stock - foundVariant.reserved);
        if (available <= 0) continue;

        const existing = nextCart.find((c) => c.variantId === entry.variantId);
        const desired = (existing?.qty ?? 0) + Math.max(1, entry.qty);
        const clamped = Math.min(available, desired);
        nextCart = existing
          ? nextCart.map((c) => (c.variantId === entry.variantId ? { ...c, qty: clamped } : c))
          : [...nextCart, { variantId: entry.variantId, qty: clamped }];
        addedCount += 1;
        track('add_to_cart', { productId: foundProduct.id, qty: entry.qty });
      }

      if (addedCount === 0) {
        showToast('Stok item yang dipilih sedang habis.', 'error');
        return false;
      }

      setCart(nextCart);
      syncAccountData(nextCart, wishlist);
      showToast(
        options?.label
          ? `${options.label} ditambahkan ke keranjang.`
          : `${addedCount} produk berhasil ditambahkan ke keranjang.`,
        'success'
      );
      if (options?.openCart !== false) {
        setCartOpen(true);
        track('view_cart', { itemCount: nextCart.length });
      }
      return true;
    },
    [bootstrap.products, cart, setCart, showToast, syncAccountData, wishlist]
  );

  const updateCartQty = useCallback(
    (variantId: string, nextQty: number) => {
      if (nextQty <= 0) {
        const nextCart = cart.filter((c) => c.variantId !== variantId);
        setCart(nextCart);
        syncAccountData(nextCart, wishlist);
        return;
      }
      const resolved = resolvedCart.find((r) => r.variantId === variantId);
      const maxStock = resolved ? resolved.availableStock : 20;
      if (nextQty > maxStock) {
        showToast(`Stok tersisa hanya ${maxStock} item.`, 'info');
      }
      const clamped = Math.max(1, Math.min(maxStock, nextQty));
      const nextCart = cart.map((c) => (c.variantId === variantId ? { ...c, qty: clamped } : c));
      setCart(nextCart);
      syncAccountData(nextCart, wishlist);
    },
    [cart, resolvedCart, setCart, showToast, syncAccountData, wishlist]
  );

  const removeFromCart = useCallback(
    (variantId: string) => {
      const nextCart = cart.filter((c) => c.variantId !== variantId);
      setCart(nextCart);
      syncAccountData(nextCart, wishlist);
      showToast('Item dihapus dari keranjang.', 'info');
    },
    [cart, setCart, showToast, syncAccountData, wishlist]
  );

  const clearCart = useCallback(() => {
    resetCart();
    syncAccountData([], wishlist);
  }, [resetCart, syncAccountData, wishlist]);

  const toggleWishlist = useCallback(
    (productId: string) => {
      if (!currentAccount.current) return;
      const current = wishlistNow.current;
      const exists = current.includes(productId);
      const next = exists ? current.filter((id) => id !== productId) : [productId, ...current];
      wishlistNow.current = next;
      setAccountWishlist(next);
      syncAccountData(cart, next);
      if (!exists) {
        track('wishlist_add', { productId });
        showToast('Disimpan ke wishlist.', 'success');
      } else {
        showToast('Dihapus dari wishlist.', 'info');
      }
    },
    [cart, showToast, syncAccountData]
  );

  const isWishlisted = useCallback(
    (productId: string) => Boolean(userProfile) && accountWishlist.includes(productId),
    [accountWishlist, userProfile]
  );

  const recordProductView = useCallback(
    (productId: string) => {
      setRecentIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 12));
    },
    [setRecentIds]
  );

  const updateCheckoutDraft = useCallback(
    (patch: Partial<CheckoutDraft>) => {
      setCheckoutDraft((prev) => ({ ...prev, ...patch }));
    },
    [setCheckoutDraft]
  );

  // R11.6: On paid order, clear cart; keep contact/address only if "remember" is checked
  const onOrderPaidCleanup = useCallback(() => {
    resetCart();
    if (!checkoutDraft.remember) {
      resetCheckoutDraft();
    }
  }, [checkoutDraft.remember, resetCart, resetCheckoutDraft]);

  // R11.5: Clear all saved local data
  const clearSavedDeviceData = useCallback(() => {
    clearAllFazchLocalData();
    resetCart();
    resetLegacyWishlist();
    resetRecent();
    resetCheckoutDraft();
    showToast('Semua data tersimpan di perangkat ini telah dihapus.', 'info');
  }, [resetCart, resetCheckoutDraft, resetLegacyWishlist, resetRecent, showToast]);

  const loginUser = useCallback(
    async (input: { email: string; password: string; remember: boolean; destination?: string; pendingWishlistProductId?: string } | { challenge: string; code: string }) => {
      try {
        const res = await fetch('challenge' in input ? '/api/auth/customer-otp/verify' : '/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...input,
            localWishlist: legacyWishlist,
            localCart: cart,
          }),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.message || 'Gagal masuk.' };
        if (data.status !== 'customer') {
          if (data.status === 'factor') {
            setUserProfile(null);
            setAccountWishlist([]);
          }
          return { ok: true, status: data.status, challenge: data.challenge };
        }
        setCustomerToken(data.token);
        setUserProfile(data.profile);
        if (data.destination === '/checkout' && checkoutDraft.areaCode && checkoutDraft.shippingRateId) {
          setShippingQuote(null);
          setShippingReview({
            areaCode: checkoutDraft.areaCode, rateId: checkoutDraft.shippingRateId,
            cost: selectedRate?.cost, weight: cartWeightGrams,
          });
        }
        setAccountWishlist(mergeLocalAndServerWishlist([], data.wishlistProductIds || []));
        resetLegacyWishlist();
        setCart(mergeLocalAndServerCart(cart, data.cartItems || []));
        showToast(`Selamat datang kembali, ${data.profile.fullName}.`, 'success');
        return { ok: true, status: data.status, destination: data.destination };
      } catch {
        return { ok: false, error: 'Koneksi bermasalah. Coba lagi.' };
      }
    },
    [cart, cartWeightGrams, checkoutDraft.areaCode, checkoutDraft.shippingRateId, legacyWishlist, resetLegacyWishlist, selectedRate?.cost, setCart, showToast]
  );

  const registerUser = useCallback(
    async (input: { fullName: string; email: string; phone?: string; password: string; destination?: string; pendingWishlistProductId?: string }) => {
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...input, localCart: cart, localWishlist: legacyWishlist }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.message || 'Pendaftaran gagal.', fields: data.fields };
        }
        if (data.status === 'customer') {
          setCustomerToken(data.token);
          setUserProfile(data.profile);
          setAccountWishlist(data.wishlistProductIds);
          setCart(mergeLocalAndServerCart(cart, data.cartItems));
          resetLegacyWishlist();
          return { ok: true, destination: data.destination };
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Koneksi bermasalah. Coba lagi.' };
      }
    },
    [cart, legacyWishlist, resetLegacyWishlist, setCart]
  );

  useEffect(() => {
    const controller = new AbortController();
    let initialized = false;
    let latest = 0;
    const restore = async () => {
      const request = ++latest;
      try {
        const reply = await customerFetch('/api/auth/session', { signal: controller.signal });
        if (!reply.ok) throw new Error('Session status unavailable');
        const data = await reply.json();
        if (controller.signal.aborted || request !== latest) return;
        setCustomerOtp(data.customerOtp === true);
        setVerificationRequired(data.verificationRequired !== false);
        if (data.status === 'customer') {
          setUserProfile((current) => current?.id === data.profile.id ? current : data.profile);
          if (!initialized) {
            setCart((current) => mergeLocalAndServerCart(current, data.cartItems));
            const legacy = legacyWishlistRef.current;
            const merged = mergeLocalAndServerWishlist(legacy, data.wishlistProductIds || []);
            setAccountWishlist(merged);
            if (legacy.length > 0) {
              resetLegacyWishlist();
              void customerFetch('/api/auth/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ wishlistProductIds: merged }),
              }).catch(() => {});
            }
          }
        } else {
          setUserProfile(null);
          setAccountWishlist([]);
        }
      } catch {
        if (!controller.signal.aborted && request === latest) {
          setUserProfile(null);
          setAccountWishlist([]);
        }
      } finally {
        if (!controller.signal.aborted && request === latest) {
          initialized = true;
          setSessionReady(true);
        }
      }
    };
    void restore();
    window.addEventListener('focus', restore);
    window.addEventListener('pageshow', restore);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void restore();
    }, 30_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', restore);
      window.removeEventListener('pageshow', restore);
    };
  }, [resetLegacyWishlist, setCart]);

  const logoutUser = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Logout failed');
      setCustomerToken();
      setUserProfile(null);
      setAccountWishlist([]);
      resetLegacyWishlist();
      showToast('Kamu telah keluar dari akun.', 'info');
    } catch {
      showToast('Belum bisa keluar. Coba lagi.', 'error');
    }
  }, [resetLegacyWishlist, showToast]);

  const promoBanners = useMemo(
    () => bootstrap.banners.filter((b) => (b.slot || 'promo') === 'promo'),
    [bootstrap.banners]
  );
  const heroBanners = useMemo(
    () => bootstrap.banners.filter((b) => b.slot === 'hero'),
    [bootstrap.banners]
  );
  const categoryTileBanners = useMemo(
    () => bootstrap.banners.filter((b) => b.slot === 'category_tile'),
    [bootstrap.banners]
  );

  return (
    <StoreContext.Provider
      value={{
        loading,
        offline,
        categories: bootstrap.categories,
        products: bootstrap.products,
        banners: promoBanners,
        heroBanners,
        categoryTileBanners,
        allBanners: bootstrap.banners,
        bundles: bootstrap.bundles ?? [],
        lookbooks: bootstrap.lookbooks ?? [],
        posts: bootstrap.posts,
        faqs: bootstrap.faqs,
        sizeCharts: bootstrap.sizeCharts,
        settings: bootstrap.settings,
        refreshBootstrap,
        cart,
        resolvedCart,
        cartCount,
        cartSubtotal,
        appliedBundles: bundleCalc.appliedBundles,
        cartWeightGrams,
        availableRates,
        outOfStandardCoverage,
        ratesLoading,
        selectedRate,
        shippingNeedsSelection,
        orderTotals,
        selectShippingArea,
        selectShippingRateId,
        addToCart,
        addMultipleToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        cartOpen,
        setCartOpen,
        quickView,
        openQuickView: (productId, trigger) => setQuickView({ productId, trigger }),
        closeQuickView,
        variantPicker,
        openVariantPicker: (product, intent, preselectedColorName) =>
          setVariantPicker({ product, intent, preselectedColorName }),
        closeVariantPicker: () => setVariantPicker(null),
        wishlist,
        toggleWishlist,
        isWishlisted,
        recentIds,
        recordProductView,
        checkoutDraft,
        updateCheckoutDraft,
        onOrderPaidCleanup,
        clearSavedDeviceData,
        activeOrder,
        setActiveOrder,
        sessionReady,
        customerOtp, verificationRequired,
        userProfile,
        loginUser,
        registerUser,
        logoutUser,
        setUserProfile,
        toasts,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
