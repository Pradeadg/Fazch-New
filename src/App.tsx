import React from 'react';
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

  if (clean === '/') return <HomePage />;
  if (clean === '/katalog') return <CatalogPage />;
  if (clean.startsWith('/produk/')) {
    const slug = decodeURIComponent(clean.slice('/produk/'.length));
    return <ProductDetailPage slug={slug} />;
  }
  if (clean === '/checkout') return <CheckoutPage />;
  if (clean.startsWith('/pembayaran/')) {
    const orderNo = decodeURIComponent(clean.slice('/pembayaran/'.length));
    return <PaymentPage orderNo={orderNo} />;
  }
  if (clean === '/lacak') return <TrackOrderPage />;
  if (clean === '/wishlist') return <WishlistPage />;
  if (clean === '/akun') return <AccountPage />;
  if (clean === '/blog') return <BlogListPage />;
  if (clean.startsWith('/blog/')) {
    const slug = decodeURIComponent(clean.slice('/blog/'.length));
    return <BlogDetailPage slug={slug} />;
  }
  if (clean === '/tentang') return <AboutPage />;
  if (clean === '/kontak') return <ContactPage />;
  if (clean === '/privasi') return <PrivacyPage />;
  if (clean === '/admin') return <AdminPage />;

  return <NotFoundPage />;
}

function StorefrontShell() {
  const { pathname } = useRouter();
  const { offline, refreshBootstrap, toasts, dismissToast } = useStore();
  const clean = pathname.replace(/\/+$/, '') || '/';
  const isAdminRoute = clean === '/admin';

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
      <OfflineBanner offline={offline} onRetry={() => void refreshBootstrap()} />
      <Header />
      <main className="flex-1">
        <PageView />
      </main>
      <Footer />
      <CartPanel />
      <VariantPickerModal />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <StoreProvider>
        <StorefrontShell />
      </StoreProvider>
    </RouterProvider>
  );
}
