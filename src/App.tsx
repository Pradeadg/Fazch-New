import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { RouterProvider, useRouter } from './context/RouterContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { CartPanel } from './components/shop/CartPanel';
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
import { BlogDetailPage, BlogListPage } from './pages/BlogPages';
import { AboutPage, ContactPage, NotFoundPage, PrivacyPage } from './pages/InfoPages';

const AdminPage = React.lazy(() =>
  import('./pages/AdminPage').then((module) => ({ default: module.AdminPage }))
);
const SignInPage = React.lazy(() => import('./pages/SignInPage').then((module) => ({ default: module.SignInPage })));
const EmailLinkPage = React.lazy(() => import('./pages/SignInPage').then((module) => ({ default: module.EmailLinkPage })));
const OwnerInvitationPage = React.lazy(() => import('./pages/OwnerInvitationPage').then((module) => ({ default: module.OwnerInvitationPage })));

function OwnerAuthRoute({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabled] = React.useState<boolean | null>(null);
  React.useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/status', { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.json())
      .then((status) => setEnabled(status.ownerMode === true))
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, []);
  if (enabled === null) return <AdminLoadingSkeleton />;
  if (!enabled) return <NotFoundPage />;
  return <React.Suspense fallback={<AdminLoadingSkeleton />}>{children}</React.Suspense>;
}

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
  else if (clean === '/blog') content = <BlogListPage />;
  else if (clean.startsWith('/blog/')) {
    const slug = decodeURIComponent(clean.slice('/blog/'.length));
    content = <BlogDetailPage slug={slug} />;
  } else if (clean === '/tentang') content = <AboutPage />;
  else if (clean === '/kontak') content = <ContactPage />;
  else if (clean === '/privasi') content = <PrivacyPage />;
  else if (clean === '/masuk') content = <OwnerAuthRoute><SignInPage /></OwnerAuthRoute>;
  else if (clean === '/atur-ulang-sandi') content = <OwnerAuthRoute><EmailLinkPage purpose="reset" /></OwnerAuthRoute>;
  else if (clean === '/setup-pemilik' || clean === '/pemulihan-pemilik') {
    content = <OwnerAuthRoute><OwnerInvitationPage purpose={clean === '/setup-pemilik' ? 'setup' : 'recovery'} /></OwnerAuthRoute>;
  }
  else if (clean === '/admin') {
    content = (
      <React.Suspense fallback={<AdminLoadingSkeleton />}>
        <AdminPage />
      </React.Suspense>
    );
  } else content = <NotFoundPage />;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={clean}
        initial={{ opacity: 0, y: 7 }}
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
  const { offline, refreshBootstrap, toasts, dismissToast } = useStore();
  const clean = pathname.replace(/\/+$/, '') || '/';
  const isAdminRoute = clean === '/admin';
  const hasMobileStickyBar = clean.startsWith('/produk/');

  if (isAdminRoute) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F5F5F5] text-[#1F1F1F]">
        <OfflineBanner offline={offline} onRetry={() => void refreshBootstrap()} />
        <React.Suspense fallback={<AdminLoadingSkeleton />}>
          <AdminPage />
        </React.Suspense>
        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#1F1F1F]">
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
      <Footer />
      <CartPanel />
      <VariantPickerModal />
      <ToastViewport
        toasts={toasts}
        onDismiss={dismissToast}
        bottomOffsetClass={hasMobileStickyBar ? 'bottom-24 md:bottom-5' : 'bottom-5'}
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
