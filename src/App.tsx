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
import { AdminPage } from './pages/AdminPage';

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
  else if (clean === '/admin') content = <AdminPage />;
  else content = <NotFoundPage />;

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
        <AdminPage />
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
