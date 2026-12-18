import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { formatRupiah } from '../../utils/format';
import type { Category, Product } from '../../types/fazch';
import { Button, ConfirmDialog, SafeImage } from '../ui/Primitives';
import { AdminProductEditor, type ProductSavePayload } from './AdminProductEditor';
import { AdminViewToggle, type AdminViewMode } from './AdminViewToggle';

interface AdminProductsProps {
  products: Product[];
  categories: Category[];
  editorOpen: boolean;
  editingProduct: Product | null;
  onOpenCreate: () => void;
  onOpenEdit: (product: Product) => void;
  onCloseEditor: () => void;
  onSaveProduct: (payload: ProductSavePayload, existingId?: string) => Promise<boolean>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onQuickStockSave: (
    productId: string,
    variantStocks: Array<{ variantId: string; stock: number }>
  ) => Promise<boolean>;
  onToggleActive: (product: Product) => Promise<void>;
}

export function AdminProducts({
  products,
  categories,
  editorOpen,
  editingProduct,
  onOpenCreate,
  onOpenEdit,
  onCloseEditor,
  onSaveProduct,
  onDeleteProduct,
  onQuickStockSave,
  onToggleActive,
}: AdminProductsProps) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'draft' | 'low'>('all');
  const [viewMode, setViewMode] = useState<AdminViewMode>('list');
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});
  const [savingStockProductId, setSavingStockProductId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.slug, c.name])),
    [categories]
  );

  const filtered = useMemo(() => {
    let list = products;
    if (catFilter) list = list.filter((p) => p.categorySlug === catFilter);
    if (statusFilter === 'active') list = list.filter((p) => p.isActive);
    if (statusFilter === 'draft') list = list.filter((p) => !p.isActive);
    if (statusFilter === 'low') {
      list = list.filter((p) => p.variants.some((v) => Math.max(0, v.stock - v.reserved) <= 3));
    }
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.collectionLabel.toLowerCase().includes(q) ||
          p.variants.some((v) => v.sku.toLowerCase().includes(q))
      );
    }
    return list;
  }, [products, catFilter, statusFilter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1F1F1F]">
            Produk ({products.length})
          </h1>
          <p className="text-xs sm:text-sm text-[#707070]">
            Kelola foto, harga, varian warna &amp; ukuran, serta perbarui stok dengan cepat.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={onOpenCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah Produk
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <label htmlFor="admin-products-search" className="sr-only">
            Cari produk
          </label>
          <Search
            className="h-4 w-4 text-[#707070] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="admin-products-search"
            name="productQuery"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama produk, koleksi, atau kode SKU…"
            className="w-full h-10 pl-10 pr-3.5 rounded-full border border-[#E1E1E1] bg-white text-sm text-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F]"
          />
        </div>

        <div>
          <label htmlFor="admin-products-category" className="sr-only">
            Filter kategori
          </label>
          <select
            id="admin-products-category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-10 px-3.5 rounded-full border border-[#E1E1E1] bg-white text-xs font-medium text-[#1F1F1F]"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="admin-products-status" className="sr-only">
            Filter status produk
          </label>
          <select
            id="admin-products-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-11 px-3.5 rounded-full border border-[#E1E1E1] bg-white text-xs font-medium text-[#1F1F1F]"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="draft">Draf</option>
            <option value="low">Stok Menipis (≤ 3)</option>
          </select>
        </div>

        <div className="sm:ml-auto">
          <AdminViewToggle value={viewMode} onChange={setViewMode} label="Tampilan daftar atau kartu produk" />
        </div>
      </div>

      {/* Products List or Card Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E1E1E1] bg-white p-10 text-center text-sm text-[#707070]">
          Tidak ada produk yang sesuai filter.
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {filtered.map((p) => {
            const totalStock = p.variants.reduce(
              (sum, v) => sum + Math.max(0, v.stock - v.reserved),
              0
            );
            const hasLow = p.variants.some((v) => Math.max(0, v.stock - v.reserved) <= 3);
            const categoryName = categoryNameMap.get(p.categorySlug) ?? p.categorySlug;

            return (
              <article
                key={p.id}
                className="flex flex-col rounded-2xl border border-[#E1E1E1] bg-white p-3.5 transition-shadow hover:fazch-media-shadow"
              >
                <div className="relative aspect-[5/7] w-full overflow-hidden rounded-xl bg-[#F5F5F5] mb-3.5">
                  <SafeImage
                    src={p.images[0]?.url}
                    alt={p.name}
                    className={`h-full w-full object-cover object-top ${p.isActive ? '' : 'opacity-65 grayscale'}`}
                  />
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        p.isActive
                          ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                          : 'bg-white text-[#707070] border-[#E1E1E1]'
                      }`}
                    >
                      {p.isActive ? 'Aktif' : 'Draf'}
                    </span>
                    {hasLow && (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FFF7E6] text-[#B26A00] border border-[#F3D8A8]">
                        Stok Menipis
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    aria-label={`Hapus ${p.name}`}
                    className="absolute top-2 right-2 h-11 w-11 rounded-full border border-[#E1E1E1] bg-white/95 text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col space-y-1.5 px-0.5">
                  <p className="text-xs text-[#707070] truncate">
                    {p.collectionLabel} · {categoryName}
                  </p>
                  <h2 className="font-display text-base font-semibold text-[#1F1F1F] leading-snug line-clamp-2">
                    {p.name}
                  </h2>
                  <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
                    <span className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                      {formatRupiah(p.basePrice)}
                    </span>
                    {p.comparePrice && p.comparePrice > p.basePrice && (
                      <span className="text-xs text-[#707070] line-through tabular-nums">
                        {formatRupiah(p.comparePrice)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4B4B4B] tabular-nums">
                    Total stok: <strong className="text-[#1F1F1F]">{totalStock}</strong> · Terjual: {p.soldCount}
                  </p>
                </div>

                <div className="mt-3 pt-3 border-t border-[#EEEEEE] flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" className="flex-1" onClick={() => onOpenEdit(p)}>
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void onToggleActive(p)}>
                    {p.isActive ? 'Draf' : 'Tampilkan'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => {
            const totalStock = p.variants.reduce(
              (sum, v) => sum + Math.max(0, v.stock - v.reserved),
              0
            );
            const hasLow = p.variants.some((v) => Math.max(0, v.stock - v.reserved) <= 3);
            const dirtyCount = p.variants.filter(
              (v) => stockDrafts[v.id] !== undefined && stockDrafts[v.id] !== v.stock
            ).length;
            const categoryName = categoryNameMap.get(p.categorySlug) ?? p.categorySlug;

            return (
              <div
                key={p.id}
                className="rounded-2xl border border-[#E1E1E1] bg-white p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center gap-4">
                  <SafeImage
                    src={p.images[0]?.url}
                    alt={p.name}
                    className="h-16 w-14 rounded-xl object-cover bg-[#F5F5F5] shrink-0"
                  />
                  <div className="flex-1 min-w-[200px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold text-[#1F1F1F]">
                        {p.name}
                      </h2>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                          p.isActive
                            ? 'bg-[#E9F6EF] text-[#2E7D5B] border-[#B6E0C9]'
                            : 'bg-[#F5F5F5] text-[#707070] border-[#E1E1E1]'
                        }`}
                      >
                        {p.isActive ? 'Aktif' : 'Draf'}
                      </span>
                      {hasLow && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#FFF7E6] text-[#B26A00] border border-[#F3D8A8]">
                          Stok Menipis
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#707070] mt-0.5">
                      {p.collectionLabel} · {categoryName} ·{' '}
                      <span className="font-semibold text-[#1F1F1F] tabular-nums">
                        {formatRupiah(p.basePrice)}
                      </span>{' '}
                      · Total stok: <span className="tabular-nums font-medium">{totalStock}</span> ·
                      Terjual: <span className="tabular-nums">{p.soldCount}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => void onToggleActive(p)}>
                      {p.isActive ? 'Simpan ke Draf' : 'Tampilkan'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => onOpenEdit(p)}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ubah
                    </Button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      aria-label={`Hapus ${p.name}`}
                      className="h-11 w-11 rounded-full border border-[#E1E1E1] text-[#C62828] hover:bg-[#FDECEC] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Quick Stock Editor per Variant */}
                <div className="pt-3 border-t border-[#EEEEEE] flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#707070] mr-1">
                    Stok Varian:
                  </span>
                  {p.variants.map((v) => {
                    const currentVal = stockDrafts[v.id] ?? v.stock;
                    return (
                      <label
                        key={v.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1E1E1] bg-[#FAFAFA] px-2.5 py-1 text-xs"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: v.colorHex }}
                        />
                        <span className="text-[#403F3F] font-medium">
                          {v.colorName.split(' ')[0]} · {v.size}
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={currentVal}
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [v.id]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          aria-label={`Stok ${p.name} ${v.colorName} ${v.size}`}
                          className="w-14 h-11 px-1.5 rounded bg-white border border-[#E1E1E1] text-center text-sm font-semibold tabular-nums focus-visible:ring-2 focus-visible:ring-[#1F1F1F] focus-visible:outline-none"
                        />
                      </label>
                    );
                  })}

                  {dirtyCount > 0 && (
                    <Button
                      variant="primary"
                      size="sm"
                      loading={savingStockProductId === p.id}
                      onClick={async () => {
                        setSavingStockProductId(p.id);
                        try {
                          const updates = p.variants.map((v) => ({
                            variantId: v.id,
                            stock: stockDrafts[v.id] ?? v.stock,
                          }));
                          const ok = await onQuickStockSave(p.id, updates);
                          if (ok) {
                            setStockDrafts((prev) => {
                              const next = { ...prev };
                              for (const v of p.variants) delete next[v.id];
                              return next;
                            });
                          }
                        } finally {
                          setSavingStockProductId(null);
                        }
                      }}
                    >
                      Simpan Stok ({dirtyCount})
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editorOpen && (
        <AdminProductEditor
          key={editingProduct?.id || 'new-product'}
          open={editorOpen}
          product={editingProduct}
          categories={categories}
          onClose={onCloseEditor}
          onSave={onSaveProduct}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Produk?"
        description={`Produk "${deleteTarget?.name || ''}" beserta seluruh stok variannya akan dihapus permanen dari katalog.`}
        confirmLabel="Ya, Hapus Produk"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDeleteProduct(deleteTarget.id);
          } finally {
            setDeleting(false);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
