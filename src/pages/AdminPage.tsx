import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import type { AnalyticsPeriod, Banner, Bundle, LookbookItem, OrderStatus, Product } from '../types/fazch';
import { Skeleton } from '../components/ui/Primitives';
import type { AdminOverviewData, AdminView } from '../components/admin/adminTypes';
import { AdminShell } from '../components/admin/AdminShell';
import { AdminOverview } from '../components/admin/AdminOverview';
import { AdminOrders } from '../components/admin/AdminOrders';
import { AdminProducts } from '../components/admin/AdminProducts';
import { AdminBundles } from '../components/admin/AdminBundles';
import { AdminLookbook } from '../components/admin/AdminLookbook';
import type { ProductSavePayload } from '../components/admin/AdminProductEditor';
import { AdminCustomers } from '../components/admin/AdminCustomers';
import { AdminBanners, AdminBlog, AdminCategories } from '../components/admin/AdminContent';
import { AdminSettings } from '../components/admin/AdminSettings';
import { useNavigationGuard } from '../components/admin/useUnsavedChangesGuard';

import { adminTab } from '../utils/authNavigation';
import { authPost } from './SignInPage';

export function AdminPage() {
  const { refreshBootstrap, showToast } = useStore();
  const { searchParams, setQueryParams } = useRouter();

  const [activeView, setActiveViewState] = useState<AdminView>(() =>
    adminTab(searchParams.get('tab'))
  );
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Cross-view drilldowns
  const [selectedOrderId, setSelectedOrderIdState] = useState<string | null>(() =>
    searchParams.get('order')
  );
  const [productEditorOpen, setProductEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const tabParam = searchParams.get('tab');
  const orderParam = searchParams.get('order');

  useEffect(() => {
    setActiveViewState(adminTab(tabParam));
  }, [tabParam]);

  useEffect(() => {
    setSelectedOrderIdState(orderParam);
  }, [orderParam]);

  // Navigation guard (R22.10, EC-10): any admin form with unsaved edits asks before leaving
  const { confirmDiscard: confirmNavigate, DiscardDialog: NavigationDiscardDialog } =
    useNavigationGuard();

  const setActiveView = useCallback(
    (view: AdminView) => {
      if (view === activeView) return;
      confirmNavigate(() => {
        setActiveViewState(view);
        setQueryParams({ tab: view, ...(view !== 'orders' ? { order: null } : {}) }, true);
      });
    },
    [activeView, confirmNavigate, setQueryParams]
  );

  const setSelectedOrderId = useCallback(
    (orderId: string | null) => {
      setSelectedOrderIdState(orderId);
      setQueryParams({ order: orderId }, true);
    },
    [setQueryParams]
  );

  useEffect(() => {
    void authPost('admin-tab', { tab: activeView }).catch(() => {});
  }, [activeView]);

  const loadOverview = useCallback(async (nextPeriod: AnalyticsPeriod) => {
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/overview?period=' + nextPeriod);
      if (res.status === 403) {
        window.location.replace(window.location.href);
        return;
      }
      if (!res.ok) throw new Error('Dashboard gagal dimuat');
      setOverview(await res.json() as AdminOverviewData);
    } catch {
      showToast('Dashboard belum bisa dimuat. Coba lagi.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  useEffect(() => { void loadOverview(period); }, [period, loadOverview]);

  const handleApiAction = async (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: unknown,
    successMsg?: string
  ): Promise<boolean> => {
    try {
      const res = await fetch(url, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === 'REAUTH_REQUIRED') {
          confirmNavigate(() => window.location.assign('/masuk?mode=reauth'));
          return false;
        }
        if (res.status === 403) window.location.replace(window.location.href);
        const message =
          data.code === 'ORDER_CLOSED' || data.message
            ? data.message
            : 'Perubahan belum dapat disimpan. Silakan coba lagi.';
        showToast(message, 'error');
        return false;
      }
      if (successMsg) showToast(successMsg, 'success');
      await Promise.all([loadOverview(period), refreshBootstrap()]);
      return true;
    } catch {
      showToast('Koneksi terputus saat menghubungi server. Periksa koneksi internet lalu coba lagi.', 'error');
      return false;
    }
  };

  return (
    <>
      <AdminShell
        activeView={activeView}
        onSelectView={setActiveView}
        onQuickCreateProduct={() => {
          confirmNavigate(() => {
            setActiveViewState('products');
            setQueryParams({ tab: 'products', order: null }, true);
            setEditingProduct(null);
            setProductEditorOpen(true);
          });
        }}
        onInspectOrder={(orderId) => {
          confirmNavigate(() => {
            setActiveViewState('orders');
            setSelectedOrderIdState(orderId);
            setQueryParams({ tab: 'orders', order: orderId }, true);
          });
        }}
        onViewStore={(event) => {
          event.preventDefault();
          confirmNavigate(() => {
            void authPost('admin-tab', { tab: activeView }).catch(() => {}).finally(() => window.location.assign('/'));
          });
        }}
        onManageFactors={() => confirmNavigate(() => window.location.assign('/masuk?mode=faktor'))}
        onLogout={() => {
          confirmNavigate(() => {
            void authPost('logout').then(() => window.location.assign('/masuk')).catch(() => showToast('Belum bisa keluar. Coba lagi.', 'error'));
          });
        }}
        overview={overview}
      >
      {loadingData && !overview ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        overview && (
          <>
            {activeView === 'overview' && (
              <AdminOverview
                period={period}
                onChangePeriod={(p) => setPeriod(p)}
                funnel={overview.funnel}
                onNavigateOrders={() => setActiveView('orders')}
                onNavigateProducts={() => setActiveView('products')}
              />
            )}

            {activeView === 'orders' && (
              <AdminOrders
                orders={overview.orders}
                selectedOrderId={selectedOrderId}
                onSelectOrder={setSelectedOrderId}
                onUpdateOrder={(orderId, payload: { status: OrderStatus; trackingNo: string | null; note?: string }) =>
                  handleApiAction(
                    `/api/admin/orders/${orderId}`,
                    'PATCH',
                    payload,
                    'Status pesanan dan riwayat pengiriman diperbarui.'
                  )
                }
              />
            )}

            {activeView === 'products' && (
              <AdminProducts
                products={overview.products}
                categories={overview.categories}
                editorOpen={productEditorOpen}
                editingProduct={editingProduct}
                onOpenCreate={() => {
                  setEditingProduct(null);
                  setProductEditorOpen(true);
                }}
                onOpenEdit={(prod) => {
                  setEditingProduct(prod);
                  setProductEditorOpen(true);
                }}
                onCloseEditor={() => {
                  setProductEditorOpen(false);
                  setEditingProduct(null);
                }}
                onSaveProduct={(payload: ProductSavePayload, existingId?: string) =>
                  handleApiAction(
                    existingId ? `/api/admin/products/${existingId}` : '/api/admin/products',
                    existingId ? 'PATCH' : 'POST',
                    payload,
                    existingId ? 'Produk berhasil diperbarui.' : 'Produk baru berhasil ditambahkan.'
                  )
                }
                onDeleteProduct={async (productId) => {
                  await handleApiAction(
                    `/api/admin/products/${productId}`,
                    'DELETE',
                    undefined,
                    'Produk dihapus dari katalog.'
                  );
                }}
                onQuickStockSave={async (productId, variantStocks) =>
                  handleApiAction(
                    `/api/admin/products/${productId}`,
                    'PATCH',
                    { variantStocks },
                    'Stok produk diperbarui.'
                  )
                }
                onToggleActive={async (product) => {
                  await handleApiAction(
                    `/api/admin/products/${product.id}`,
                    'PATCH',
                    { isActive: !product.isActive },
                    product.isActive ? 'Produk disimpan sebagai draf.' : 'Produk ditampilkan di toko.'
                  );
                }}
              />
            )}

            {activeView === 'bundles' && (
              <AdminBundles
                bundles={overview.bundles}
                products={overview.products}
                onSaveBundle={(payload, existingId) =>
                  handleApiAction(
                    existingId ? `/api/admin/bundles/${existingId}` : '/api/admin/bundles',
                    existingId ? 'PATCH' : 'POST',
                    payload,
                    existingId ? 'Paket hemat diperbarui.' : 'Paket hemat baru disimpan.'
                  )
                }
                onDeleteBundle={async (id) => {
                  await handleApiAction(
                    `/api/admin/bundles/${id}`,
                    'DELETE',
                    undefined,
                    'Paket hemat dihapus.'
                  );
                }}
                onToggleBundle={async (b: Bundle) => {
                  await handleApiAction(
                    `/api/admin/bundles/${b.id}`,
                    'PATCH',
                    { isActive: !b.isActive },
                    b.isActive ? 'Paket hemat disembunyikan.' : 'Paket hemat diaktifkan.'
                  );
                }}
              />
            )}

            {activeView === 'categories' && (
              <AdminCategories
                categories={overview.categories}
                onSaveCategory={(payload, existingId) =>
                  handleApiAction(
                    existingId ? `/api/admin/categories/${existingId}` : '/api/admin/categories',
                    existingId ? 'PATCH' : 'POST',
                    payload,
                    existingId ? 'Kategori diperbarui.' : 'Kategori baru ditambahkan.'
                  )
                }
                onDeleteCategory={async (id) => {
                  await handleApiAction(
                    `/api/admin/categories/${id}`,
                    'DELETE',
                    undefined,
                    'Kategori dihapus.'
                  );
                }}
              />
            )}

            {activeView === 'customers' && (
              <AdminCustomers
                customers={overview.customers}
                onInspectOrder={(orderId) => {
                  setActiveViewState('orders');
                  setSelectedOrderIdState(orderId);
                  setQueryParams({ tab: 'orders', order: orderId }, true);
                }}
              />
            )}

            {activeView === 'banners' && (
              <AdminBanners
                banners={overview.banners}
                categories={overview.categories}
                onSaveBanner={(payload, existingId) =>
                  handleApiAction(
                    existingId ? `/api/admin/banners/${existingId}` : '/api/admin/banners',
                    existingId ? 'PATCH' : 'POST',
                    payload,
                    existingId ? 'Banner diperbarui.' : 'Banner baru disimpan.'
                  )
                }
                onDeleteBanner={async (id) => {
                  await handleApiAction(
                    `/api/admin/banners/${id}`,
                    'DELETE',
                    undefined,
                    'Banner dihapus.'
                  );
                }}
                onToggleBanner={async (b: Banner) => {
                  await handleApiAction(
                    `/api/admin/banners/${b.id}`,
                    'PATCH',
                    { isActive: !b.isActive },
                    b.isActive ? 'Banner dinonaktifkan.' : 'Banner diaktifkan.'
                  );
                }}
              />
            )}

            {activeView === 'lookbooks' && (
              <AdminLookbook
                lookbooks={overview.lookbooks}
                products={overview.products}
                onSaveLookbook={(payload, existingId) =>
                  handleApiAction(
                    existingId ? `/api/admin/lookbooks/${existingId}` : '/api/admin/lookbooks',
                    existingId ? 'PATCH' : 'POST',
                    payload,
                    existingId ? 'Inspirasi gaya diperbarui.' : 'Inspirasi gaya baru disimpan.'
                  )
                }
                onDeleteLookbook={async (id) => {
                  await handleApiAction(
                    `/api/admin/lookbooks/${id}`,
                    'DELETE',
                    undefined,
                    'Inspirasi gaya dihapus.'
                  );
                }}
                onToggleLookbook={async (item: LookbookItem) => {
                  await handleApiAction(
                    `/api/admin/lookbooks/${item.id}`,
                    'PATCH',
                    { isActive: !item.isActive },
                    item.isActive ? 'Inspirasi gaya disembunyikan.' : 'Inspirasi gaya ditampilkan.'
                  );
                }}
              />
            )}

            {activeView === 'blog' && (
              <AdminBlog
                posts={overview.posts}
                onSavePost={(payload, existingId) =>
                  handleApiAction(
                    existingId ? `/api/admin/posts/${existingId}` : '/api/admin/posts',
                    existingId ? 'PATCH' : 'POST',
                    payload,
                    existingId ? 'Artikel diperbarui.' : 'Artikel diterbitkan.'
                  )
                }
                onDeletePost={async (id) => {
                  await handleApiAction(
                    `/api/admin/posts/${id}`,
                    'DELETE',
                    undefined,
                    'Artikel dihapus.'
                  );
                }}
              />
            )}

            {activeView === 'settings' && (
              <AdminSettings
                settings={overview.settings}
                faqs={overview.faqs}
                users={overview.users}
                onSaveSettings={(patch) =>
                  handleApiAction(
                    '/api/admin/settings',
                    'PATCH',
                    patch,
                    'Pengaturan toko disimpan.'
                  )
                }
                onSaveFaq={(payload, existingId) =>
                  handleApiAction(
                    existingId ? `/api/admin/faqs/${existingId}` : '/api/admin/faqs',
                    existingId ? 'PATCH' : 'POST',
                    payload,
                    existingId ? 'FAQ diperbarui.' : 'FAQ baru ditambahkan.'
                  )
                }
                onDeleteFaq={async (id) => {
                  await handleApiAction(
                    `/api/admin/faqs/${id}`,
                    'DELETE',
                    undefined,
                    'FAQ dihapus.'
                  );
                }}
                onUpdateUserRole={async (userId, role) => {
                  await handleApiAction(
                    `/api/admin/users/${userId}/role`,
                    'PATCH',
                    { role },
                    `Peran akun diubah menjadi ${role === 'admin' ? 'Admin' : 'Pelanggan'}.`
                  );
                }}
              />
            )}
          </>
        )
      )}
      </AdminShell>
      {NavigationDiscardDialog}
    </>
  );
}
