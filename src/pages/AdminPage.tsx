import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import type { AnalyticsPeriod, Banner, BannerSlot, Bundle, LookbookItem, OrderStatus, Product } from '../types/fazch';
import { Button, PasswordInput, Skeleton } from '../components/ui/Primitives';
import { adminFetch, setLegacyAdminToken, type AdminNavigationOptions, type AdminOverviewData, type AdminSubNavConfig, type AdminView, type SettingsSubTab } from '../components/admin/adminTypes';
import { AdminShell } from '../components/admin/AdminShell';
import { AdminOverview } from '../components/admin/AdminOverview';
import { AdminOrders } from '../components/admin/AdminOrders';
import { AdminProducts } from '../components/admin/AdminProducts';
import { AdminBundles } from '../components/admin/AdminBundles';
import { AdminLookbook } from '../components/admin/AdminLookbook';
import type { ProductSavePayload } from '../components/admin/AdminProductEditor';
import { AdminReviewPhotos } from '../components/admin/AdminReviewPhotos';
import { AdminCustomers } from '../components/admin/AdminCustomers';
import { AdminBanners, AdminBlog, AdminCategories } from '../components/admin/AdminContent';
import { AdminSettings } from '../components/admin/AdminSettings';
import { useNavigationGuard } from '../components/admin/useUnsavedChangesGuard';

import { adminTab } from '../utils/authNavigation';
import { authPost } from './SignInPage';

function resolveSettingsSubTab(params: URLSearchParams, hash: string): SettingsSubTab {
  if (hash === '#akses-pemilik') return 'users';
  const bagian = params.get('bagian');
  if (bagian === 'store' || bagian === 'editorial' || bagian === 'faq' || bagian === 'users') {
    return bagian;
  }
  return 'store';
}

function resolveBannerSlot(params: URLSearchParams): BannerSlot {
  const raw = params.get('bagian') ?? params.get('slot');
  if (raw === 'hero' || raw === 'promo' || raw === 'category_tile') return raw;
  return 'hero';
}

export function AdminPage() {
  const { refreshBootstrap, showToast } = useStore();
  const { searchParams, hash, navigate, setQueryParams } = useRouter();

  const [authMode, setAuthMode] = useState<{ ownerMode: boolean; needsSetup: boolean; reviewModeration?: boolean } | null>(null);
  const [legacySignedIn, setLegacySignedIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/status', { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Status unavailable');
      const status = await response.json();
      if (!controller.signal.aborted) setAuthMode(status);
    }).catch(() => {
      if (!controller.signal.aborted) setAuthError('Akses Dashboard belum bisa dimuat.');
    });
    return () => { controller.abort(); setLegacyAdminToken(); };
  }, []);

  const ownerMode = authMode?.ownerMode === true;
  const ready = ownerMode || legacySignedIn;

  const [activeView, setActiveViewState] = useState<AdminView>(() =>
    adminTab(searchParams.get('tab'))
  );
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>(() =>
    resolveSettingsSubTab(searchParams, hash)
  );
  const [bannerSlotTab, setBannerSlotTab] = useState<BannerSlot>(() =>
    resolveBannerSlot(searchParams)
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
  const bagianParam = searchParams.get('bagian');
  const slotParam = searchParams.get('slot');
  const orderParam = searchParams.get('order');

  useEffect(() => {
    const resolvedView = adminTab(tabParam);
    setActiveViewState(resolvedView);
    const params = new URLSearchParams(window.location.search);
    if (resolvedView === 'settings') {
      setSettingsSubTab(resolveSettingsSubTab(params, hash));
    } else if (resolvedView === 'banners') {
      setBannerSlotTab(resolveBannerSlot(params));
    }
  }, [tabParam, bagianParam, slotParam, hash]);

  useEffect(() => {
    setSelectedOrderIdState(orderParam);
  }, [orderParam]);

  // Navigation guard (R22.10, EC-10): any admin form with unsaved edits asks before leaving
  const { confirmDiscard: confirmNavigate, DiscardDialog: NavigationDiscardDialog, showConfirm: navigationPending } =
    useNavigationGuard();
  const pendingFocusIdRef = useRef<string | null>(null);

  useEffect(() => {
    const targetId = pendingFocusIdRef.current;
    if (!targetId) return;
    const el = document.getElementById(targetId);
    if (el) {
      pendingFocusIdRef.current = null;
      el.focus({ preventScroll: true });
    }
  }, [activeView, settingsSubTab, bannerSlotTab]);

  const setActiveView = useCallback(
    (view: AdminView, options?: AdminNavigationOptions) => {
      if (view === activeView) {
        options?.onNavigate?.();
        return;
      }
      confirmNavigate(() => {
        setActiveViewState(view);
        if (view === 'settings') setSettingsSubTab('store');
        if (view === 'banners') setBannerSlotTab('hero');
        if (view !== 'orders') setSelectedOrderIdState(null);
        navigate(`/admin?tab=${view}`, { replace: true });
        options?.onNavigate?.();
      });
    },
    [activeView, confirmNavigate, navigate]
  );

  const selectSettingsSubTab = useCallback(
    (next: SettingsSubTab, options?: AdminNavigationOptions) => {
      if (activeView === 'settings' && next === settingsSubTab) {
        options?.onNavigate?.();
        return;
      }
      confirmNavigate(() => {
        if (options?.moveFocus) {
          pendingFocusIdRef.current = `settings-subtab-${next}`;
        }
        setActiveViewState('settings');
        setSettingsSubTab(next);
        const targetUrl =
          next === 'users'
            ? '/admin?tab=settings#akses-pemilik'
            : next === 'store'
              ? '/admin?tab=settings'
              : `/admin?tab=settings&bagian=${next}`;
        navigate(targetUrl, { replace: true });
        options?.onNavigate?.();
      });
    },
    [activeView, settingsSubTab, confirmNavigate, navigate]
  );

  const selectBannerSlot = useCallback(
    (next: BannerSlot, options?: AdminNavigationOptions) => {
      if (activeView === 'banners' && next === bannerSlotTab) {
        options?.onNavigate?.();
        return;
      }
      confirmNavigate(() => {
        if (options?.moveFocus) {
          pendingFocusIdRef.current = `banners-subtab-${next}`;
        }
        setActiveViewState('banners');
        setBannerSlotTab(next);
        const targetUrl = next === 'hero' ? '/admin?tab=banners' : `/admin?tab=banners&bagian=${next}`;
        navigate(targetUrl, { replace: true });
        options?.onNavigate?.();
      });
    },
    [activeView, bannerSlotTab, confirmNavigate, navigate]
  );

  const subNavsByView = useMemo<Partial<Record<AdminView, AdminSubNavConfig>>>(() => {
    const bannersList = overview?.banners ?? [];
    const countForSlot = (slot: BannerSlot) =>
      bannersList.filter((b) => (b.slot || 'promo') === slot).length;

    return {
      banners: {
        title: 'Hero & Banner',
        subtitle: 'Posisi Tayang',
        asideAriaLabel: 'Navigasi Hero & Banner',
        tablistAriaLabel: 'Jenis banner',
        items: [
          {
            id: 'hero',
            label: 'Hero Utama',
            badge: overview ? countForSlot('hero') : undefined,
            active: bannerSlotTab === 'hero',
            buttonId: 'banners-subtab-hero',
            onSelect: (opts) => selectBannerSlot('hero', opts),
          },
          {
            id: 'promo',
            label: 'Banner Promo',
            badge: overview ? countForSlot('promo') : undefined,
            active: bannerSlotTab === 'promo',
            buttonId: 'banners-subtab-promo',
            onSelect: (opts) => selectBannerSlot('promo', opts),
          },
          {
            id: 'category_tile',
            label: 'Kartu Kategori',
            badge: overview ? countForSlot('category_tile') : undefined,
            active: bannerSlotTab === 'category_tile',
            buttonId: 'banners-subtab-category_tile',
            onSelect: (opts) => selectBannerSlot('category_tile', opts),
          },
        ],
      },
      settings: {
        title: 'Pengaturan Toko',
        subtitle: 'Subbagian',
        asideAriaLabel: 'Navigasi pengaturan',
        tablistAriaLabel: 'Bagian pengaturan',
        items: [
          {
            id: 'store',
            label: 'Toko & Ongkir',
            active: settingsSubTab === 'store',
            buttonId: 'settings-subtab-store',
            onSelect: (opts) => selectSettingsSubTab('store', opts),
          },
          {
            id: 'editorial',
            label: 'Pengumuman & Bahan',
            active: settingsSubTab === 'editorial',
            buttonId: 'settings-subtab-editorial',
            onSelect: (opts) => selectSettingsSubTab('editorial', opts),
          },
          {
            id: 'faq',
            label: 'Tanya Jawab',
            badge: overview ? overview.faqs.length : undefined,
            active: settingsSubTab === 'faq',
            buttonId: 'settings-subtab-faq',
            onSelect: (opts) => selectSettingsSubTab('faq', opts),
          },
          {
            id: 'users',
            label: ownerMode ? 'Akses Pemilik' : 'Akses Admin',
            active: settingsSubTab === 'users',
            buttonId: 'settings-subtab-users',
            onSelect: (opts) => selectSettingsSubTab('users', opts),
          },
        ],
      },
    };
  }, [overview, bannerSlotTab, settingsSubTab, selectBannerSlot, selectSettingsSubTab, ownerMode]);

  const setSelectedOrderId = useCallback(
    (orderId: string | null) => {
      setSelectedOrderIdState(orderId);
      setQueryParams({ order: orderId }, true);
    },
    [setQueryParams]
  );

  useEffect(() => {
    if (ownerMode) void authPost('admin-tab', { tab: activeView }).catch(() => {});
  }, [activeView, ownerMode]);

  const loadOverview = useCallback(async (nextPeriod: AnalyticsPeriod) => {
    setLoadingData(true);
    try {
      const res = await adminFetch('/api/admin/overview?period=' + nextPeriod);
      if (res.status === 403) {
        if (ownerMode) window.location.replace(window.location.href);
        else { setLegacyAdminToken(); setLegacySignedIn(false); setOverview(null); }
        return;
      }
      if (!res.ok) throw new Error('Dashboard gagal dimuat');
      setOverview(await res.json() as AdminOverviewData);
    } catch {
      showToast('Dashboard belum bisa dimuat. Coba lagi.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [ownerMode, showToast]);

  useEffect(() => { if (ready) void loadOverview(period); }, [period, loadOverview, ready]);

  const handleApiAction = async (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: unknown,
    successMsg?: string
  ): Promise<boolean> => {
    try {
      const res = await adminFetch(url, {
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
        if (res.status === 403 && ownerMode) window.location.replace(window.location.href);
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

  async function handleLegacyLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    setAuthLoading(true);
    setAuthError('');
    try {
      const response = await fetch(authMode?.needsSetup ? '/api/admin/bootstrap' : '/api/admin/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.token !== 'string') {
        if (data.code === 'ALREADY_CONFIGURED') setAuthMode({ ownerMode: false, needsSetup: false });
        throw new Error(data.message || 'Belum bisa masuk ke Dashboard.');
      }
      setLegacyAdminToken(data.token);
      setAuthMode({ ownerMode: false, needsSetup: false });
      setLegacySignedIn(true);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Belum bisa masuk ke Dashboard.');
    } finally {
      setAuthLoading(false);
    }
  }

  if (!authMode) return authError ? <p role="alert" className="mx-auto max-w-md p-6">{authError}</p> :
    <Skeleton className="mx-auto my-12 h-64 w-full max-w-md" />;

  if (!ready) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#F5F5F5] px-4 py-12">
      <h1 className="font-display text-2xl font-semibold">{authMode.needsSetup ? 'Buat Kata Sandi Admin' : 'Masuk ke Pengelola Toko'}</h1>
      <form onSubmit={handleLegacyLogin} className="w-full max-w-md space-y-4 rounded-2xl border border-[#E1E1E1] bg-white p-6">
        <label htmlFor="admin-password" className="block text-sm font-medium">Kata Sandi Admin</label>
        <PasswordInput id="admin-password" name="password" required minLength={authMode.needsSetup ? 8 : undefined}
          autoComplete={authMode.needsSetup ? 'new-password' : 'current-password'} />
        {authError && <p role="alert" className="text-sm text-[#C62828]">{authError}</p>}
        <Button type="submit" fullWidth loading={authLoading}>{authMode.needsSetup ? 'Simpan & Masuk' : 'Masuk'}</Button>
      </form>
      <Link to="/" className="text-sm underline">Kembali ke Beranda Toko</Link>
    </div>
  );

  return (
    <>
      <AdminShell
        reviewModeration={authMode.reviewModeration === true}
        activeView={activeView}
        onSelectView={setActiveView}
        navigationPending={navigationPending}
        subNavsByView={subNavsByView}
        onQuickCreateProduct={() => {
          confirmNavigate(() => {
            setActiveViewState('products');
            navigate('/admin?tab=products', { replace: true });
            setEditingProduct(null);
            setProductEditorOpen(true);
          });
        }}
        onInspectOrder={(orderId) => {
          confirmNavigate(() => {
            setActiveViewState('orders');
            setSelectedOrderIdState(orderId);
            navigate(`/admin?tab=orders&order=${encodeURIComponent(orderId)}`, { replace: true });
          });
        }}
        onViewStore={(event) => {
          event.preventDefault();
          confirmNavigate(() => {
            if (ownerMode) void authPost('admin-tab', { tab: activeView }).catch(() => {}).finally(() => window.location.assign('/'));
            else navigate('/');
          });
        }}
        onManageFactors={ownerMode ? () => confirmNavigate(() => window.location.assign('/masuk?mode=faktor')) : undefined}
        onLogout={() => {
          confirmNavigate(() => {
            if (!ownerMode) { setLegacyAdminToken(); setLegacySignedIn(false); setOverview(null); return; }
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

            {activeView === 'review-photos' && authMode.reviewModeration && <AdminReviewPhotos />}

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
                activeSlot={bannerSlotTab}
                onSelectSlot={(slot) => {
                  setBannerSlotTab(slot);
                  navigate(slot === 'hero' ? '/admin?tab=banners' : `/admin?tab=banners&bagian=${slot}`, {
                    replace: true,
                  });
                }}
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
                activeSubTab={settingsSubTab}
                onUpdateUserRole={ownerMode ? undefined : async (id, role) => {
                  await handleApiAction('/api/admin/users/' + encodeURIComponent(id) + '/role', 'PATCH', { role }, 'Peran diperbarui.');
                }}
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
