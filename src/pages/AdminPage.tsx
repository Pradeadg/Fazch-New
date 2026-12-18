import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import type { AnalyticsPeriod, Banner, Bundle, LookbookItem, OrderStatus, Product } from '../types/fazch';
import { Button, PasswordInput, Skeleton } from '../components/ui/Primitives';
import { adminAuthorization, ownerCookieSession, type AdminOverviewData, type AdminView } from '../components/admin/adminTypes';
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

const VALID_ADMIN_VIEWS: AdminView[] = [
  'overview',
  'orders',
  'products',
  'bundles',
  'categories',
  'customers',
  'banners',
  'lookbooks',
  'blog',
  'settings',
];

function parseAdminView(raw: string | null): AdminView {
  if (raw && VALID_ADMIN_VIEWS.includes(raw as AdminView)) {
    return raw as AdminView;
  }
  return 'overview';
}

export function AdminPage() {
  const { refreshBootstrap, showToast } = useStore();
  const { searchParams, setQueryParams, navigate } = useRouter();

  // Keep admin token strictly in React memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [ownerMode, setOwnerMode] = useState(false);
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeView, setActiveViewState] = useState<AdminView>(() =>
    parseAdminView(searchParams.get('tab'))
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
    setActiveViewState(parseAdminView(tabParam));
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
    const controller = new AbortController();
    fetch('/api/admin/status', { signal: controller.signal, cache: 'no-store' })
      .then((r) => r.json())
      .then(async (status) => {
        if (status.ownerMode !== true) {
          setNeedsSetup(Boolean(status.needsSetup));
          return;
        }
        setOwnerMode(true);
        const response = await fetch('/api/admin-auth/admin-navigation', { signal: controller.signal, cache: 'no-store' });
        const session = await response.json();
        if (session.allowed) {
          if (!new URLSearchParams(window.location.search).has('tab')) setQueryParams({ tab: session.tab });
          setAdminToken(ownerCookieSession);
        } else navigate(session.expired ? '/masuk?admin=expired' : '/masuk', { replace: true });
      })
      .catch(() => { if (!controller.signal.aborted) setNeedsSetup(false); });
    return () => controller.abort();
  }, [navigate, setQueryParams]);

  useEffect(() => {
    if (!ownerMode || !adminToken) return;
    void fetch('/api/admin-auth/admin-tab', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tab: activeView }),
    }).catch(() => undefined);
  }, [ownerMode, adminToken, activeView]);

  const loadOverview = useCallback(
    async (token: string, nextPeriod: AnalyticsPeriod = period) => {
      setLoadingData(true);
      try {
        const res = await fetch(`/api/admin/overview?period=${nextPeriod}`, {
          headers: adminAuthorization(token),
        });
        if (!res.ok) {
          setAdminToken(null);
          if (token === ownerCookieSession) navigate('/masuk?admin=expired', { replace: true });
          return;
        }
        const data = (await res.json()) as AdminOverviewData;
        setOverview(data);
      } finally {
        setLoadingData(false);
      }
    },
    [period, navigate]
  );

  useEffect(() => {
    if (adminToken) void loadOverview(adminToken, period);
  }, [adminToken, period, loadOverview]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.message || 'Kata sandi tidak cocok. Silakan coba lagi.');
        return;
      }
      setAdminToken(data.token);
      setNeedsSetup(false);
      setPasswordInput('');
      showToast('Selamat datang di Pengelola Toko FAZCH.', 'success');
    } catch {
      setAuthError('Koneksi bermasalah. Periksa internet kamu lalu coba lagi.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleApiAction = async (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: unknown,
    successMsg?: string
  ): Promise<boolean> => {
    if (!adminToken) return false;
    try {
      const res = await fetch(url, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...adminAuthorization(adminToken),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message =
          data.code === 'ORDER_CLOSED' || data.message
            ? data.message
            : 'Perubahan belum dapat disimpan. Silakan coba lagi.';
        showToast(message, 'error');
        return false;
      }
      if (successMsg) showToast(successMsg, 'success');
      await Promise.all([loadOverview(adminToken, period), refreshBootstrap()]);
      return true;
    } catch {
      showToast('Koneksi terputus saat menghubungi server. Periksa koneksi internet lalu coba lagi.', 'error');
      return false;
    }
  };

  // Auth Gate (Monochrome Studio Login / First-Run Setup)
  if (ownerMode && !adminToken) return <Skeleton className="mx-auto my-12 h-64 w-full max-w-md" />;
  if (!adminToken) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-[#F5F5F5]">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#1F1F1F] text-[#FAFAFA] font-display text-base font-bold tracking-wider">
              FZ
            </span>
            <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
              {needsSetup ? 'Buat Kata Sandi Admin' : 'Masuk ke Pengelola Toko'}
            </h1>
            <p className="text-sm text-[#707070] max-w-sm mx-auto">
              {needsSetup
                ? 'Atur kata sandi pertama kali (minimal 8 karakter) untuk mengakses dasbor toko FAZCH.'
                : 'Kelola pesanan, katalog produk, dan tampilan toko FAZCH dari satu tempat.'}
            </p>
          </div>

          <form
            onSubmit={handleAdminAuth}
            className="p-6 rounded-2xl border border-[#E1E1E1] bg-white space-y-4 fazch-media-shadow"
          >
            <div>
              <label
                htmlFor="admin-pass"
                className="flex items-center gap-2 text-sm font-medium text-[#1F1F1F] mb-1.5"
              >
                <Lock className="h-3.5 w-3.5 text-[#707070]" aria-hidden="true" />
                <span>{needsSetup ? 'Kata Sandi Baru' : 'Kata Sandi Admin'}</span>
              </label>
              <PasswordInput
                id="admin-pass"
                name="adminPassword"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                required
                minLength={needsSetup ? 8 : 1}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Minimal 8 karakter…"
                toggleLabel="kata sandi admin"
                inputClassName="w-full h-11 pl-3.5 pr-12 rounded-lg bg-[#EEEEEE] text-sm text-[#1F1F1F] placeholder:text-[#595959]"
              />
            </div>
            {authError && (
              <p role="alert" className="text-xs font-medium text-[#C62828]">
                {authError}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={authLoading}
              disabled={needsSetup === null}
            >
              {needsSetup ? 'Simpan & Masuk' : 'Masuk'}
            </Button>
          </form>

          <div className="text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#403F3F] hover:text-[#1F1F1F] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kembali ke Beranda Toko</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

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
        onLogout={() => {
          confirmNavigate(() => {
            if (ownerMode) {
              void fetch('/api/admin-auth/logout', { method: 'POST' })
                .then((response) => {
                  if (!response.ok) throw new Error('Logout failed');
                  setAdminToken(null);
                  setOverview(null);
                  navigate('/masuk', { replace: true });
                })
                .catch(() => showToast('Belum berhasil keluar. Coba lagi.', 'error'));
              return;
            }
            setAdminToken(null);
            setOverview(null);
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
                adminToken={adminToken}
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
                adminToken={adminToken}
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
                adminToken={adminToken}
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
                adminToken={adminToken}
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
                adminToken={adminToken}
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
                adminToken={adminToken}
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
                adminToken={adminToken}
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
