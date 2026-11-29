import React, { useMemo, useState } from 'react';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { OCCASION_LABELS } from '../utils/format';
import type { OccasionTag } from '../types/fazch';
import { ProductCard } from '../components/shop/ProductCard';
import { TrustBand } from '../components/layout/TrustBand';
import { Button, EmptyState, Skeleton } from '../components/ui/Primitives';

const ITEMS_PER_PAGE = 6;
const OCCASION_KEYS: OccasionTag[] = ['harian', 'shalat', 'formal', 'couple'];

const PRICE_BUCKETS = [
  { id: '', label: 'Semua Harga' },
  { id: '0-100000', label: 'Di bawah Rp 100.000' },
  { id: '100000-200000', label: 'Rp 100.000 – Rp 200.000' },
  { id: '200000-9999999', label: 'Di atas Rp 200.000' },
];

export function CatalogPage() {
  const { searchParams, setQueryParams, navigate } = useRouter();
  const { loading, categories, products } = useStore();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const selectedCategory = searchParams.get('kategori') || '';
  const selectedOccasion = searchParams.get('momen') || '';
  const selectedColor = searchParams.get('warna') || '';
  const selectedSize = searchParams.get('ukuran') || '';
  const selectedPrice = searchParams.get('harga') || '';
  const sortBy = searchParams.get('urut') || 'populer';
  const searchQuery = searchParams.get('q') || '';
  const currentPage = Math.max(1, Number(searchParams.get('hal')) || 1);

  const allColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      for (const v of p.variants) {
        map.set(v.colorName, v.colorHex);
      }
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [products]);

  const allSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      for (const v of p.variants) set.add(v.size);
    }
    const order = ['S', 'M', 'L', 'XL', '4T', '6T', '8T', '10T', 'All Size'];
    return Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory) {
      list = list.filter((p) => p.categorySlug === selectedCategory);
    }
    if (selectedOccasion) {
      list = list.filter((p) => p.occasions?.includes(selectedOccasion as OccasionTag));
    }
    if (selectedColor) {
      list = list.filter((p) => p.variants.some((v) => v.colorName === selectedColor));
    }
    if (selectedSize) {
      list = list.filter((p) =>
        p.variants.some((v) => v.size === selectedSize && v.stock - v.reserved > 0)
      );
    }
    if (selectedPrice) {
      const [minStr, maxStr] = selectedPrice.split('-');
      const min = Number(minStr) || 0;
      const max = Number(maxStr) || Infinity;
      list = list.filter((p) => p.basePrice >= min && p.basePrice <= max);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.collectionLabel.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'termurah') {
      list.sort((a, b) => a.basePrice - b.basePrice);
    } else if (sortBy === 'termahal') {
      list.sort((a, b) => b.basePrice - a.basePrice);
    } else if (sortBy === 'terbaru') {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else {
      list.sort((a, b) => b.soldCount - a.soldCount);
    }

    return list;
  }, [products, selectedCategory, selectedOccasion, selectedColor, selectedSize, selectedPrice, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);
  const hasAnyFilter = Boolean(
    selectedCategory || selectedOccasion || selectedColor || selectedSize || selectedPrice || searchQuery
  );

  const resetAllFilters = () => {
    navigate('/katalog', { replace: true });
    setMobileFilterOpen(false);
  };

  const updateFilter = (key: string, value: string | null) => {
    setQueryParams({ [key]: value, hal: null });
  };

  // Minimalist Figma-inspired sidebar controls (Radio Kategori, Circular Color Swatches, Size Chips, Clean Price list)
  const renderFilterControls = () => (
    <div className="space-y-8">
      {/* Kategori — crisp radio circles matching Figma */}
      <div>
        <h3 className="font-display text-sm font-semibold text-[#1F1F1F] mb-3.5">Kategori</h3>
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => updateFilter('kategori', null)}
            className="w-full min-h-[36px] flex items-center gap-2.5 text-left text-sm text-[#1F1F1F] hover:opacity-80 cursor-pointer"
          >
            <span
              className={`h-4 w-4 rounded-full border-[1.5px] flex items-center justify-center shrink-0 ${
                !selectedCategory ? 'border-[#1F1F1F]' : 'border-[#CACACA]'
              }`}
            >
              {!selectedCategory && <span className="h-2 w-2 rounded-full bg-[#1F1F1F]" />}
            </span>
            <span className={!selectedCategory ? 'font-semibold' : 'text-[#4B4B4B]'}>Semua</span>
          </button>

          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateFilter('kategori', cat.slug)}
                className="w-full min-h-[36px] flex items-center gap-2.5 text-left text-sm text-[#1F1F1F] hover:opacity-80 cursor-pointer"
              >
                <span
                  className={`h-4 w-4 rounded-full border-[1.5px] flex items-center justify-center shrink-0 ${
                    active ? 'border-[#1F1F1F]' : 'border-[#CACACA]'
                  }`}
                >
                  {active && <span className="h-2 w-2 rounded-full bg-[#1F1F1F]" />}
                </span>
                <span className={active ? 'font-semibold' : 'text-[#4B4B4B]'}>
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Momen Pemakaian (R5.2, R7.1) */}
      <div>
        <h3 className="font-display text-sm font-semibold text-[#1F1F1F] mb-3.5">Momen Pemakaian</h3>
        <div className="flex flex-wrap gap-2">
          {OCCASION_KEYS.map((occ) => {
            const active = selectedOccasion === occ;
            return (
              <button
                key={occ}
                type="button"
                onClick={() => updateFilter('momen', active ? null : occ)}
                aria-pressed={active}
                className={`min-h-[36px] px-3.5 rounded-full border text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#FAFAFA]'
                    : 'border-[#E1E1E1] bg-white text-[#1F1F1F] hover:border-[#1F1F1F]'
                }`}
              >
                {OCCASION_LABELS[occ]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Warna — crisp circular swatch grid matching Figma */}
      <div>
        <div className="flex items-center justify-between mb-3.5">
          <h3 className="font-display text-sm font-semibold text-[#1F1F1F]">Warna</h3>
          {selectedColor && (
            <span className="text-xs text-[#707070]">{selectedColor}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5">
          {allColors.map((c) => {
            const active = selectedColor === c.name;
            return (
              <button
                key={c.name}
                type="button"
                title={c.name}
                aria-label={`Filter warna ${c.name}`}
                aria-pressed={active}
                onClick={() => updateFilter('warna', active ? null : c.name)}
                className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                  active
                    ? 'ring-2 ring-[#1F1F1F] ring-offset-2 scale-105'
                    : 'hover:scale-105 ring-1 ring-black/15'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Ukuran */}
      <div>
        <h3 className="font-display text-sm font-semibold text-[#1F1F1F] mb-3.5">Ukuran</h3>
        <div className="flex flex-wrap gap-2">
          {allSizes.map((sz) => {
            const active = selectedSize === sz;
            return (
              <button
                key={sz}
                type="button"
                onClick={() => updateFilter('ukuran', active ? null : sz)}
                aria-pressed={active}
                className={`min-w-[44px] min-h-[38px] px-3 rounded-full border text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#FAFAFA]'
                    : 'border-[#E1E1E1] bg-white text-[#1F1F1F] hover:border-[#1F1F1F]'
                }`}
              >
                {sz}
              </button>
            );
          })}
        </div>
      </div>

      {/* Harga — clean minimal underlined style matching Figma */}
      <div>
        <h3 className="font-display text-sm font-semibold text-[#1F1F1F] mb-3.5">Harga</h3>
        <div className="space-y-1.5">
          {PRICE_BUCKETS.map((b) => {
            const active = selectedPrice === b.id;
            return (
              <button
                key={b.id || 'all'}
                type="button"
                onClick={() => updateFilter('harga', b.id || null)}
                className={`w-full py-2 text-left text-sm border-b transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1F1F1F] text-[#1F1F1F] font-semibold'
                    : 'border-[#EEEEEE] text-[#4B4B4B] hover:border-[#CACACA] hover:text-[#1F1F1F]'
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      {hasAnyFilter && (
        <Button variant="secondary" size="sm" fullWidth onClick={resetAllFilters}>
          Hapus Filter
        </Button>
      )}
    </div>
  );

  return (
    <div>
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-10 md:py-16">
        {/* Header Row matching editorial layout ("Kategori" eyebrow + Title on left, pill outline "Urutkan Berdasarkan" on right) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E1E1E1] mb-10">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-1.5">
              Kategori
            </p>
            <h1 className="font-display text-3xl md:text-[40px] md:leading-[48px] font-semibold text-[#1F1F1F]">
              {searchQuery
                ? `Hasil Pencarian "${searchQuery}"`
                : activeCategoryObj
                  ? activeCategoryObj.name
                  : selectedOccasion && OCCASION_LABELS[selectedOccasion as OccasionTag]
                    ? `Koleksi ${OCCASION_LABELS[selectedOccasion as OccasionTag]}`
                    : 'Semua Koleksi FAZCH'}
            </h1>
            <p className="text-xs text-[#707070] mt-2 tabular-nums">
              Menampilkan {filteredProducts.length} produk
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden min-h-[44px] px-4 rounded-full border border-[#1F1F1F] inline-flex items-center gap-2 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F5F5F5] cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filter</span>
            </button>

            <div className="relative">
              <label htmlFor="catalog-sort" className="sr-only">
                Urutkan Berdasarkan
              </label>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) => setQueryParams({ urut: e.target.value, hal: null })}
                className="appearance-none h-11 pl-5 pr-10 rounded-full bg-white border-[1.5px] border-[#1F1F1F] text-xs font-semibold text-[#1F1F1F] cursor-pointer"
              >
                <option value="populer">Urutkan: Paling Populer</option>
                <option value="terbaru">Urutkan: Terbaru</option>
                <option value="termurah">Urutkan: Paling Murah</option>
                <option value="termahal">Urutkan: Paling Mahal</option>
              </select>
              <ChevronDown
                className="h-4 w-4 text-[#1F1F1F] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Main Layout: Minimal Sidebar + 3-Col Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <aside aria-label="Filter katalog" className="hidden lg:block lg:col-span-3 pr-2">
            {renderFilterControls()}
          </aside>

          <div className="lg:col-span-9">
            {loading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10 md:gap-x-7 md:gap-y-12">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="aspect-[5/7] w-full" />
                ))}
              </div>
            ) : pageItems.length === 0 ? (
              <EmptyState
                title="Produk Tidak Ditemukan"
                description="Tidak ada produk yang cocok dengan kombinasi filter atau kata kunci saat ini. Hapus filter atau jelajahi kategori utama kami."
                actionLabel="Hapus Filter"
                onAction={resetAllFilters}
                secondaryLabel="Lihat Busana Muslim Pria"
                onSecondary={() => navigate('/katalog?kategori=muslim-pria')}
              />
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10 md:gap-x-7 md:gap-y-12">
                  {pageItems.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {/* Figma Pill Pagination (KEMBALI  1 2 3  SELANJUTNYA — R7.3) */}
                {totalPages > 1 && (
                  <nav
                    aria-label="Navigasi halaman katalog"
                    className="mt-12 pt-6 flex items-center justify-center gap-3"
                  >
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setQueryParams({ hal: String(safePage - 1) }, false)}
                      className="min-h-[42px] px-5 rounded-full border border-[#1F1F1F] text-xs font-semibold uppercase tracking-wider text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-white disabled:border-[#E1E1E1] disabled:text-[#CACACA] disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      Kembali
                    </button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          aria-current={pageNum === safePage ? 'page' : undefined}
                          onClick={() => setQueryParams({ hal: String(pageNum) }, false)}
                          className={`h-10 w-10 rounded-full text-sm font-semibold tabular-nums cursor-pointer transition-colors ${
                            pageNum === safePage
                              ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                              : 'text-[#707070] hover:bg-[#F5F5F5] hover:text-[#1F1F1F]'
                          }`}
                        >
                          {pageNum}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setQueryParams({ hal: String(safePage + 1) }, false)}
                      className="min-h-[42px] px-5 rounded-full border border-[#1F1F1F] text-xs font-semibold uppercase tracking-wider text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-white disabled:border-[#E1E1E1] disabled:text-[#CACACA] disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      Selanjutnya
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        </div>

        {/* Mobile Filter Sheet */}
        {mobileFilterOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter Katalog"
            className="fixed inset-0 z-50 bg-black/45 flex justify-end lg:hidden"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setMobileFilterOpen(false);
            }}
          >
            <div className="w-full max-w-sm bg-white h-full overflow-y-auto p-6">
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#E1E1E1]">
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">Filter Produk</h2>
                <button
                  type="button"
                  aria-label="Tutup filter"
                  onClick={() => setMobileFilterOpen(false)}
                  className="h-11 w-11 -mr-2 rounded-full inline-flex items-center justify-center hover:bg-[#F5F5F5] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderFilterControls()}
              <div className="mt-6">
                <Button variant="primary" fullWidth onClick={() => setMobileFilterOpen(false)}>
                  Terapkan ({filteredProducts.length} produk)
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <TrustBand />
    </div>
  );
}
