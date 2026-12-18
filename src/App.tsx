import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { RouterProvider, useRouter } from './context/RouterContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { CartPanel } from './components/shop/CartPanel';
import { QuickView } from './components/shop/QuickView';
import { VariantPickerModal } from './components/shop/VariantPickerModal';
import { OfflineBanner, ToastViewport } from './components/ui/Primitives';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { PaymentPage } from './pages/PaymentPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { WishlistPage } from './pages/WishlistPage';
import { AccountPage } from './pages/AccountPage';
import { clearSignInReturn, EmailLinkPage, SignInPage } from './pages/SignInPage';
import { OwnerInvitationPage } from './pages/OwnerInvitationPage';
import { BlogDetailPage, BlogListPage } from './pages/BlogPages';
import { AboutPage, ContactPage, NotFoundPage, PrivacyPage } from './pages/InfoPages';

const AdminPage = React.lazy(() =>
  import('./pages/AdminPage').then((module) => ({ default: module.AdminPage }))
);

function AdminLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[#F5F5F5] flex flex-col p-6 animate-pulse" role="status" aria-label="Memuat panel admin...">
      <div className="h-12 bg-[#EFEFF0] rounded-lg mb-6 w-full max-w-xs" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="h-28 bg-[#EFEFF0] rounded-xl" />
        <div className="h-28 bg-[#EFEFF0] rounded-xl" />
        <div className="h-28 bg-[#EFEFF0] rounded-xl" />
      </div>
      <div className="h-96 bg-[#EFEFF0] rounded-xl w-full" />
    </div>
  );
}

function AdminGate() {
  const [allowed, setAllowed] = React.useState(false);
  React.useEffect(() => {
    let current: AbortController | undefined;
    let legacy = false;
    const verify = async () => {
      if (legacy) return;
      current?.abort();
      const request = new AbortController();
      current = request;
      try {
        const response = await fetch('/api/auth/admin-navigation', { signal: request.signal });
        const data = await response.json();
        if (request.signal.aborted) return;
        if (response.ok && data.legacyMode === true) {
          legacy = true;
          setAllowed(true);
          return;
        }
        setAllowed(response.ok && data.allowed === true);
        if (response.ok && data.allowed !== true) window.location.replace(window.location.href);
      } catch {
        if (!request.signal.aborted) setAllowed(false);
      }
    };
    const checkVisible = () => { if (!legacy && document.visibilityState === 'visible') void verify(); };
    void verify();
    window.addEventListener('pageshow', verify);
    window.addEventListener('focus', verify);
    const timer = window.setInterval(checkVisible, 5000);
    return () => {
      current?.abort();
      window.clearInterval(timer);
      window.removeEventListener('pageshow', verify);
      window.removeEventListener('focus', verify);
    };
  }, []);
  return allowed ? <AdminPage /> : <AdminLoadingSkeleton />;
}

function PageView() {
  const { pathname } = useRouter();
  const clean = pathname.replace(/\/+$/, '') || '/';

  let content: React.ReactNode;
  if (clean === '/') content = <HomePage />;
  else if (clean === '/katalog') content = <CatalogPage />;
  else if (clean.startsWith('/produk/')) {
    const slug = decodeURIComponent(clean.slice('/produk/'.length));
    content = <ProductDetailPage slug={slug} />;
  } else if (clean === '/checkout') content = <CheckoutPage />;
  else if (clean.startsWith('/pembayaran/')) {
    const orderNo = decodeURIComponent(clean.slice('/pembayaran/'.length));
    content = <PaymentPage orderNo={orderNo} />;
  } else if (clean === '/lacak') content = <TrackOrderPage />;
  else if (clean === '/wishlist') content = <WishlistPage />;
  else if (clean === '/akun') content = <AccountPage />;
  else if (clean === '/masuk') content = <SignInPage />;
  else if (clean === '/atur-ulang-sandi') content = <EmailLinkPage purpose="reset" />;
  else if (clean === '/verifikasi-email') content = <EmailLinkPage purpose="verify" />;
  else if (clean === '/setup-pemilik') content = <OwnerInvitationPage key="setup" purpose="setup" />;
  else if (clean === '/calon-pemilik') content = <OwnerInvitationPage key="transfer" purpose="transfer" />;
  else if (clean === '/pemulihan-pemilik') content = <OwnerInvitationPage key="recovery" purpose="recovery" />;
  else if (clean === '/blog') content = <BlogListPage />;
  else if (clean.startsWith('/blog/')) {
    const slug = decodeURIComponent(clean.slice('/blog/'.length));
    content = <BlogDetailPage slug={slug} />;
  } else if (clean === '/tentang') content = <AboutPage />;
  else if (clean === '/kontak') content = <ContactPage />;
  else if (clean === '/privasi') content = <PrivacyPage />;
  else content = <NotFoundPage />;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={clean}
        // A transform here would make the fixed PDP purchase bar relative to the page during entry.
        initial={{ opacity: 0, y: clean.startsWith('/produk/') ? 0 : 7 }}
        animate={{
          opacity: 1,
          y: 0,
          transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
        }}
        exit={{
          opacity: 0,
          transition: { duration: 0.11, ease: 'easeOut' },
        }}
      >
        {content}
      </motion.div>
    </AnimatePresence>
  );
}

function StorefrontShell() {
  const { pathname } = useRouter();
  const { offline, refreshBootstrap, toasts, dismissToast, quickView, closeQuickView, products } = useStore();
  const quickProduct = products.find((product) => product.id === quickView?.productId);
  React.useEffect(() => {
    if (quickView && !quickProduct) closeQuickView();
  }, [quickView, quickProduct, closeQuickView]);
  const clean = pathname.replace(/\/+$/, '') || '/';
  React.useEffect(() => {
    if (clean !== '/masuk' && clean !== '/atur-ulang-sandi' && clean !== '/verifikasi-email') {
      clearSignInReturn();
    }
  }, [clean]);
  const isAdminRoute = clean.toLowerCase() === '/admin';
  const hasMobileStickyBar = clean.startsWith('/produk/');

  if (isAdminRoute) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F5F5F5] text-[#1F1F1F]">
        <OfflineBanner offline={offline} onRetry={() => void refreshBootstrap()} />
        <React.Suspense fallback={<AdminLoadingSkeleton />}>
          <AdminGate />
        </React.Suspense>
        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#1F1F1F] pb-[var(--pdp-action-height,0px)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-full focus:bg-[#1F1F1F] focus:text-[#FAFAFA] focus:text-sm focus:font-semibold"
      >
        Langsung ke konten utama
      </a>
      <OfflineBanner offline={offline} onRetry={() => void refreshBootstrap()} />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <PageView />
      </main>
      <Footer largeMobileTargets={hasMobileStickyBar || clean === '/privasi'} />
      <CartPanel />
      <VariantPickerModal />
      {quickView && quickProduct && <QuickView key={quickProduct.id} product={quickProduct} trigger={quickView.trigger} onClose={closeQuickView} />}
      <ToastViewport
        toasts={toasts}
        onDismiss={dismissToast}
        bottomOffsetClass={hasMobileStickyBar ? 'bottom-[calc(var(--pdp-action-height,0px)+1.25rem)]' : 'bottom-5'}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <RouterProvider>
        <StoreProvider>
          <StorefrontShell />
        </StoreProvider>
      </RouterProvider>
    </MotionConfig>
  );
}
