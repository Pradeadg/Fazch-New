import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import {
  filterProductsByOccasion,
  formatDateIndo,
  OCCASION_LABELS,
} from '../utils/format';
import { track } from '../utils/analytics';
import type { OccasionTag } from '../types/fazch';
import { ProductCard } from '../components/shop/ProductCard';
import { BundleSection } from '../components/shop/BundleSection';
import { LookbookSection } from '../components/shop/LookbookSection';
import { TrustBand } from '../components/layout/TrustBand';
import { Button, SafeImage, Skeleton } from '../components/ui/Primitives';

const FALLBACK_HERO_SLIDES = [
  {
    id: 'fallback-hero-1',
    eyebrow: 'Koleksi Terbaru FAZCH',
    title: 'Tampil Rapi & Modern Bersama Fazch',
    subtitle:
      'Busana muslim pria dan anak berdesain monokrom bersih dengan kain katun linen pilihan yang sejuk untuk ibadah dan keseharian keluarga.',
    imageUrl: '/src/assets/images/hero_fazch_editorial_1795944070562.jpg',
    ctaLabel: 'Belanja Sekarang',
    ctaUrl: '/katalog',
    imagePosition: '70% 18%',
  },
];

const OCCASION_TABS: Array<{ id: OccasionTag; label: string }> = [
  { id: 'harian', label: OCCASION_LABELS.harian },
  { id: 'shalat', label: OCCASION_LABELS.shalat },
  { id: 'formal', label: OCCASION_LABELS.formal },
  { id: 'couple', label: OCCASION_LABELS.couple },
];

export function HomePage() {
  const { navigate } = useRouter();
  const {
    loading,
    categories,
    products,
    banners,
    heroBanners,
    categoryTileBanners,
    posts,
    settings,
  } = useStore();

  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);
  const [activeOccasion, setActiveOccasion] = useState<OccasionTag>('harian');

  const heroSlides = useMemo(() => {
    if (heroBanners.length > 0) {
      return heroBanners.map((b) => ({
        id: b.id,
        eyebrow: b.eyebrow || 'Koleksi Terbaru FAZCH',
        title: b.title,
        subtitle: b.subtitle,
        imageUrl: b.imageUrl,
        ctaLabel: b.ctaLabel || 'Belanja Sekarang',
        ctaUrl: b.ctaUrl || '/katalog',
        imagePosition: b.metadata?.imagePosition || 'center',
      }));
    }
    return FALLBACK_HERO_SLIDES;
  }, [heroBanners]);

  const categoryTiles = useMemo(() => {
    const tiles = categories.map((cat) => {
      const override = categoryTileBanners.find(
        (b) => b.metadata?.categorySlug === cat.slug || b.ctaUrl.includes(`kategori=${cat.slug}`)
      );
      return {
        id: cat.id,
        slug: cat.slug,
        title: override?.title || cat.name,
        subtitle: override?.subtitle || cat.description,
        imageUrl: override?.imageUrl || cat.imageUrl,
        ctaLabel: override?.ctaLabel || 'Lihat Koleksi',
        ctaUrl: override?.ctaUrl || `/katalog?kategori=${cat.slug}`,
      };
    });
    for (const b of categoryTileBanners) {
      const slug = b.metadata?.categorySlug;
      const alreadyMatched = tiles.some(
        (t) => (slug && t.slug === slug) || b.ctaUrl.includes(`kategori=${t.slug}`)
      );
      if (!alreadyMatched) {
        tiles.push({
          id: b.id,
          slug: slug || 'koleksi',
          title: b.title,
          subtitle: b.subtitle,
          imageUrl: b.imageUrl,
          ctaLabel: b.ctaLabel || 'Lihat Koleksi',
          ctaUrl: b.ctaUrl || '/katalog',
        });
      }
    }
    return tiles;
  }, [categories, categoryTileBanners]);

  useEffect(() => {
    if (heroPaused || heroSlides.length <= 1) return;
    const id = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % heroSlides.length);
    }, 7000);
    return () => window.clearInterval(id);
  }, [heroPaused, heroSlides.length]);

  useEffect(() => {
    if (banners.length <= 1 || bannerPaused) return;
    const id = window.setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % banners.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [banners.length, bannerPaused]);

  const latestProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);
  }, [products]);

  const occasionProducts = useMemo(() => {
    const matched = filterProductsByOccasion(products, activeOccasion);
    return matched.slice(0, 3);
  }, [products, activeOccasion]);

  const verifiedReviews = useMemo(() => {
    const list: Array<{
      id: string;
      authorName: string;
      rating: number;
      body: string;
      variantLabel: string;
      productName: string;
      productSlug: string;
    }> = [];
    for (const p of products) {
      if (!p.isActive) continue;
      for (const r of p.reviews || []) {
        if (r.verified) {
          list.push({
            id: r.id,
            authorName: r.authorName,
            rating: r.rating,
            body: r.body,
            variantLabel: r.variantLabel,
            productName: p.name,
            productSlug: p.slug,
          });
        }
      }
    }
    return list.slice(0, 3);
  }, [products]);

  const latestPosts = useMemo(() => posts.slice(0, 3), [posts]);

  const activeHero = heroSlides[heroIdx % Math.max(1, heroSlides.length)];
  const activeBanner = banners[bannerIdx % Math.max(1, banners.length)];
  const material = settings.materialHighlight;

  return (
    <div>
      {/* Block 1 — Editorial Hero (slot='hero', eager LCP image) */}
      <section
        aria-label="Sorotan Utama FAZCH"
        className="bg-[#F5F5F5] border-b border-[#E1E1E1]"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocus={() => setHeroPaused(true)}
        onBlur={() => setHeroPaused(false)}
      >
        <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 md:gap-10 py-8 md:py-12 lg:py-14">
            <div className="md:col-span-6 lg:col-span-6">
              <div className="w-full aspect-[4/3] md:aspect-[5/4] rounded-2xl overflow-hidden bg-[#D9D9D9] border border-[#E1E1E1]">
                <SafeImage
                  src={activeHero.imageUrl}
                  alt={activeHero.title}
                  loading="eager"
                  fetchPriority="high"
                  style={{ objectPosition: activeHero.imagePosition }}
                  className="h-full w-full object-cover transition-opacity duration-200"
                />
              </div>
            </div>

            <div className="md:col-span-6 lg:col-span-6 py-2 md:py-10 md:pl-4 lg:pl-8 flex flex-col justify-center">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-3">
                {activeHero.eyebrow}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[48px] lg:leading-[54px] font-semibold text-[#1F1F1F] text-balance">
                {activeHero.title}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[#4B4B4B] leading-relaxed max-w-lg">
                {activeHero.subtitle}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate(activeHero.ctaUrl)}
                  className="min-h-[48px] px-7 rounded-full bg-[#1F1F1F] text-[#FAFAFA] hover:bg-black text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2.5 transition-colors duration-150 cursor-pointer"
                >
                  <span>{activeHero.ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link
                  to="/lacak"
                  className="min-h-[44px] px-4 rounded-full border border-[#E1E1E1] bg-white inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#403F3F] hover:border-[#1F1F1F] hover:text-[#1F1F1F] transition-colors duration-150"
                >
                  <span>Lacak Pesanan</span>
                </Link>
              </div>

              {heroSlides.length > 1 && (
                <div className="mt-8 flex items-center justify-end gap-2" role="tablist" aria-label="Pilih sorotan utama">
                  {heroSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === heroIdx % heroSlides.length}
                      aria-label={`Slide ${idx + 1}: ${s.title}`}
                      onClick={() => setHeroIdx(idx)}
                      className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                        idx === heroIdx % heroSlides.length
                          ? 'w-6 bg-[#1F1F1F]'
                          : 'w-2 bg-[#CACACA] hover:bg-[#707070]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Block 2 — Shop by Category (slot='category_tile', R2 always-visible labels) */}
      <section aria-label="Kategori Utama" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 pt-12 pb-8 md:pt-14 md:pb-10">
        <div
          className={`grid grid-cols-1 gap-6 ${
            categoryTiles.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
          }`}
        >
          {loading
            ? [0, 1].map((i) => <Skeleton key={i} className="aspect-[4/3] w-full" />)
            : categoryTiles.map((tile) => (
                <Link
                  key={tile.id}
                  to={tile.ctaUrl}
                  className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#EFEFF0] border border-[#E1E1E1] block"
                >
                  <SafeImage
                    src={tile.imageUrl}
                    alt={tile.title}
                    className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4 text-[#FAFAFA]">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-wide">
                        {tile.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-white/85 mt-0.5 line-clamp-1">
                        {tile.subtitle}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0">
                      <span>{tile.ctaLabel}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* Block 3 — Produk Terbaru (ProductCard with interactive color swatches) */}
      <section aria-labelledby="heading-terbaru" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-10 md:py-12">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h2
              id="heading-terbaru"
              className="font-display text-2xl md:text-[32px] md:leading-[40px] font-semibold text-[#1F1F1F]"
            >
              Produk Terbaru
            </h2>
            <p className="text-sm text-[#707070] mt-1">
              Klik dot warna pada kartu untuk melihat pratinjau varian sebelum memilih ukuran.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/katalog?urut=terbaru')}
            className="min-h-[42px] px-5 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold uppercase tracking-[0.1em] text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span>More</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8 md:gap-x-7 md:gap-y-10">
          {loading
            ? [0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-[3/4] w-full" />
                  <Skeleton className="h-4 w-2/3 mx-auto rounded-md" />
                  <Skeleton className="h-4 w-1/3 mx-auto rounded-md" />
                </div>
              ))
            : latestProducts.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => navigate('/katalog')}
            className="min-h-[44px] px-8 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold uppercase tracking-[0.12em] text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] transition-colors cursor-pointer"
          >
            Lebih Banyak
          </button>
        </div>
      </section>

      {/* Block 4 — Value & Material Craftsmanship Split (from site_settings.materialHighlight) */}
      {material && (
        <section
          aria-labelledby="heading-material"
          className="bg-[#F5F5F5] border-y border-[#E1E1E1]"
        >
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-12 md:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-6">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#EAEAEA] border border-[#E1E1E1]">
                  <SafeImage
                    src={material.imageUrl}
                    alt={material.title}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
              <div className="lg:col-span-6 space-y-4">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070]">
                  {material.eyebrow}
                </p>
                <h2
                  id="heading-material"
                  className="font-display text-2xl sm:text-3xl md:text-[36px] md:leading-[44px] font-semibold text-[#1F1F1F] text-balance"
                >
                  {material.title}
                </h2>
                <p className="text-sm sm:text-base text-[#1F1F1F] font-medium leading-relaxed">
                  {material.subtitle}
                </p>
                <p className="text-sm text-[#4B4B4B] leading-relaxed">{material.body}</p>

                {material.highlights.length > 0 && (
                  <ul className="space-y-2.5 pt-1">
                    {material.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#1F1F1F]">
                        <span className="h-5 w-5 rounded-full bg-[#1F1F1F] text-[#FAFAFA] inline-flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="pt-3">
                  <Link
                    to={material.ctaUrl}
                    className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-full border-[1.5px] border-[#1F1F1F] bg-white text-xs font-semibold uppercase tracking-[0.1em] text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] transition-colors"
                  >
                    <span>{material.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Block 5 — Koleksi per Momen (Occasion Tabs) + Conditional Promo Banner */}
      <section aria-labelledby="heading-momen" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-12 md:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-1.5">
              Kurasi Sesuai Aktivitas
            </p>
            <h2
              id="heading-momen"
              className="font-display text-2xl md:text-[32px] md:leading-[40px] font-semibold text-[#1F1F1F]"
            >
              Koleksi per Momen
            </h2>
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Filter koleksi berdasarkan momen"
          >
            {OCCASION_TABS.map((tab) => {
              const selected = activeOccasion === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveOccasion(tab.id)}
                  className={`min-h-[40px] px-4 rounded-full text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                    selected
                      ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                      : 'bg-[#F5F5F5] text-[#4B4B4B] border border-[#E1E1E1] hover:border-[#1F1F1F] hover:text-[#1F1F1F]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {occasionProducts.length > 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8 md:gap-x-7 md:gap-y-10">
            {occasionProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-8 text-center">
            <p className="text-sm text-[#707070]">
              Belum ada produk yang ditandai untuk momen {OCCASION_LABELS[activeOccasion]}.
            </p>
          </div>
        )}

        <div className="mt-8 flex justify-end">
          <Link
            to={`/katalog?momen=${activeOccasion}`}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#1F1F1F] hover:underline"
          >
            <span>Lihat Semua Koleksi {OCCASION_LABELS[activeOccasion]}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Conditional Promo Banner inside Block 5 (R4) */}
        {banners.length > 0 && activeBanner && (
          <div
            aria-label="Promosi FAZCH"
            className="mt-10 md:mt-12"
            onMouseEnter={() => setBannerPaused(true)}
            onMouseLeave={() => setBannerPaused(false)}
            onFocus={() => setBannerPaused(true)}
            onBlur={() => setBannerPaused(false)}
          >
            <div className="relative rounded-2xl overflow-hidden bg-[#1F1F1F] text-[#FAFAFA] grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 p-8 md:p-12 flex flex-col justify-center space-y-4">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/70">
                  {activeBanner.eyebrow || 'Penawaran Koleksi FAZCH'}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold text-white text-balance">
                  {activeBanner.title}
                </h3>
                <p className="text-sm md:text-base text-white/80 leading-relaxed max-w-lg">
                  {activeBanner.subtitle}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <Link
                    to={activeBanner.ctaUrl}
                    onClick={() => track('promo_banner_click', { bannerId: activeBanner.id })}
                    className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-full bg-white text-[#1F1F1F] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#EEEEEE] transition-colors"
                  >
                    <span>{activeBanner.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  {banners.length > 1 && (
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        aria-label="Banner sebelumnya"
                        onClick={() =>
                          setBannerIdx((prev) => (prev - 1 + banners.length) % banners.length)
                        }
                        className="h-10 w-10 rounded-full border border-white/25 inline-flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="text-xs text-white/75 tabular-nums">
                        {bannerIdx + 1} / {banners.length}
                      </span>
                      <button
                        type="button"
                        aria-label="Banner berikutnya"
                        onClick={() => setBannerIdx((prev) => (prev + 1) % banners.length)}
                        className="h-10 w-10 rounded-full border border-white/25 inline-flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="lg:col-span-5 min-h-[240px] lg:min-h-[340px] bg-[#403F3F]">
                <SafeImage
                  src={activeBanner.imageUrl}
                  alt={activeBanner.title}
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Block 6 — Bundle Ayah & Anak / Paket Hemat */}
      <BundleSection />

      {/* Block 7 — Lookbook ("Shop the Look") */}
      <LookbookSection />

      {/* Block 8A — Conditional Verified Reviews (D7: hidden when no verified reviews exist) */}
      {verifiedReviews.length > 0 && (
        <section
          aria-labelledby="heading-reviews"
          className="border-t border-[#E1E1E1] bg-white"
        >
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-12 md:py-14">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-1">
                  Ulasan Pembeli Terverifikasi
                </p>
                <h2
                  id="heading-reviews"
                  className="font-display text-2xl md:text-[32px] md:leading-[40px] font-semibold text-[#1F1F1F]"
                >
                  Kata Keluarga FAZCH
                </h2>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {verifiedReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-0.5" aria-label={`Rating ${rev.rating} dari 5`}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-4 w-4 ${
                              i < rev.rating ? 'fill-[#DDC018] text-[#DDC018]' : 'text-[#CACACA]'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-[#2E7D5B]">Pembeli Terverifikasi</span>
                    </div>
                    <p className="text-sm text-[#1F1F1F] leading-relaxed">“{rev.body}”</p>
                  </div>
                  <div className="pt-3 border-t border-[#E1E1E1] flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#1F1F1F]">{rev.authorName}</p>
                      <p className="text-[#707070]">{rev.variantLabel}</p>
                    </div>
                    <Link
                      to={`/produk/${rev.productSlug}`}
                      className="font-semibold text-[#1F1F1F] hover:underline truncate max-w-[140px]"
                    >
                      {rev.productName}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Block 8B — Latest Stories (Blog 3 articles — R6.1) */}
      {latestPosts.length > 0 && (
        <section aria-labelledby="heading-blog" className="bg-[#F5F5F5] border-t border-[#E1E1E1]">
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-14 md:py-16">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h2
                  id="heading-blog"
                  className="font-display text-2xl md:text-[32px] md:leading-[40px] font-semibold text-[#1F1F1F]"
                >
                  Jurnal &amp; Panduan
                </h2>
                <p className="text-sm text-[#707070] mt-1">
                  Tips bahan, panduan ukuran, dan cara merawat busana muslim agar tahan lama.
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate('/blog')}>
                Semua Artikel
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {latestPosts.map((post) => (
                <article
                  key={post.id}
                  className="group bg-white rounded-2xl overflow-hidden border border-[#E1E1E1] flex flex-col"
                >
                  <Link to={`/blog/${post.slug}`} className="block aspect-[4/3] bg-[#EAEAEA] overflow-hidden">
                    <SafeImage
                      src={post.coverUrl}
                      alt={post.title}
                      className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  </Link>
                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#707070] mb-2">
                      <span>{post.category}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={post.publishedAt}>{formatDateIndo(post.publishedAt)}</time>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#1F1F1F] leading-snug mb-2">
                      <Link to={`/blog/${post.slug}`} className="hover:underline">
                        {post.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-[#4B4B4B] leading-relaxed line-clamp-3 mb-4">
                      {post.excerpt}
                    </p>
                    <Link
                      to={`/blog/${post.slug}`}
                      className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F1F1F] hover:underline"
                    >
                      <span>Baca Selengkapnya</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Block 8C — Signature Monochrome Trust Band (R17.1) */}
      <TrustBand />
    </div>
  );
}
