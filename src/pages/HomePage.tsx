import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Clock, Star } from 'lucide-react';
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
import { Button, SafeImage, Skeleton, VideoBannerMedia } from '../components/ui/Primitives';

function formatPromoEndBadge(endsAt: string | undefined, nowMs: number): string | null {
  if (!endsAt) return null;
  const endMs = new Date(endsAt).getTime();
  if (Number.isNaN(endMs) || endMs <= nowMs) return null;
  const diffMs = endMs - nowMs;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  if (diffMs <= sevenDaysMs) {
    const totalMinutes = Math.max(1, Math.floor(diffMs / 60000));
    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
    const mins = totalMinutes % 60;
    if (days > 0) return `Berakhir dlm ${days}h ${hours}j`;
    return `Berakhir dlm ${hours}j ${mins}m`;
  }
  return `Berlaku s.d. ${formatDateIndo(endsAt)}`;
}

const FALLBACK_HERO_SLIDES: Array<{
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  videoUrl?: string;
  ctaLabel: string;
  ctaUrl: string;
  imagePosition: string;
}> = [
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
  const [nowMs, setNowMs] = useState(() => Date.now());

  const heroSlides = useMemo(() => {
    if (heroBanners.length > 0) {
      return heroBanners.map((b) => ({
        id: b.id,
        eyebrow: b.eyebrow || 'Koleksi Terbaru FAZCH',
        title: b.title,
        subtitle: b.subtitle,
        imageUrl: b.imageUrl,
        videoUrl: b.videoUrl,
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
        videoUrl: override?.videoUrl,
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
          videoUrl: b.videoUrl,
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

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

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

  const activeHeroIdx = heroIdx % Math.max(1, heroSlides.length);
  const activeHero = heroSlides[activeHeroIdx];
  const activeBannerIdx = bannerIdx % Math.max(1, banners.length);
  const activeBanner = banners[activeBannerIdx];
  const promoCountdownBadge = formatPromoEndBadge(activeBanner?.endsAt, nowMs);
  const campaignBanners = useMemo(() => {
    if (banners.length >= 3) return banners.slice(1, 3);
    if (banners.length === 2) return banners.slice(0, 2);
    return [];
  }, [banners]);
  const material = settings.materialHighlight;

  return (
    <div>
      {/* Block 1 — Full-Bleed Editorial Hero (slot='hero', eager LCP poster, video showcase + crossfade) */}
      <section
        aria-label="Sorotan Utama FAZCH"
        className="relative w-full min-h-[76vh] lg:min-h-[86vh] overflow-hidden bg-[#1F1F1F] flex items-end"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocus={() => setHeroPaused(true)}
        onBlur={() => setHeroPaused(false)}
      >
        {/* Stacked Full-Bleed Slide Media with Smooth Crossfade */}
        <div className="absolute inset-0">
          {heroSlides.map((slide, idx) => {
            const isActive = idx === activeHeroIdx;
            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-200 ease-out ${
                  isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                <VideoBannerMedia
                  imageUrl={slide.imageUrl}
                  videoUrl={slide.videoUrl}
                  alt={isActive ? slide.title : ''}
                  active={isActive}
                  loading={idx === 0 || isActive ? 'eager' : 'lazy'}
                  fetchPriority={idx === 0 || isActive ? 'high' : undefined}
                  style={{ objectPosition: slide.imagePosition }}
                  imageClassName="h-full w-full object-cover"
                  videoClassName="h-full w-full object-cover"
                  controlPositionClass="top-6 right-4 md:top-8 md:right-8 lg:right-12 z-30"
                  showVideoBadge={Boolean(slide.videoUrl)}
                  badgePositionClass="top-6 left-4 md:top-8 md:left-8 lg:left-12 z-20"
                />
              </div>
            );
          })}
          {/* Multi-layer editorial dark scrim (rgba(0,0,0,0.35-0.55) equivalent for WCAG AA contrast) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.35)' }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/15 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="hidden md:block absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent pointer-events-none"
          />
        </div>

        {/* Foreground Editorial Copy & Floating Pill CTA */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-12 sm:py-16 lg:py-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl">
              <p className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-sm border border-white/25 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FAFAFA] mb-5">
                {activeHero.eyebrow}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] lg:leading-[64px] font-semibold text-[#FAFAFA] text-balance">
                {activeHero.title}
              </h1>
              <p className="mt-4 sm:mt-5 text-sm sm:text-base lg:text-[17px] text-[#FAFAFA]/85 leading-relaxed max-w-xl">
                {activeHero.subtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate(activeHero.ctaUrl)}
                  className="min-h-[48px] px-7 rounded-full bg-[#FAFAFA] text-[#1F1F1F] hover:bg-white shadow-lg text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2.5 transition-all duration-150 ease-out cursor-pointer"
                >
                  <span>{activeHero.ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link
                  to="/lacak"
                  className="min-h-[48px] px-6 rounded-full border border-white/35 bg-black/25 backdrop-blur-sm inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#FAFAFA] hover:bg-white/15 hover:border-white/60 transition-colors duration-150"
                >
                  <span>Lacak Pesanan</span>
                </Link>
              </div>
            </div>

            {heroSlides.length > 1 && (
              <div className="flex items-center justify-between lg:justify-end gap-4 pt-2 lg:pt-0">
                <div className="flex items-center gap-2" role="tablist" aria-label="Pilih sorotan utama">
                  {heroSlides.map((s, idx) => {
                    const selected = idx === activeHeroIdx;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-label={`Slide ${idx + 1}: ${s.title}`}
                        onClick={() => setHeroIdx(idx)}
                        className="min-h-[44px] min-w-[44px] px-1 inline-flex items-center justify-center cursor-pointer"
                      >
                        <span
                          className={`h-1.5 rounded-full transition-all duration-200 ${
                            selected ? 'w-8 bg-[#FAFAFA]' : 'w-2.5 bg-white/45 hover:bg-white/75'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Sorotan sebelumnya"
                    onClick={() =>
                      setHeroIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                    }
                    className="h-11 w-11 rounded-full border border-white/30 bg-black/25 backdrop-blur-sm inline-flex items-center justify-center text-[#FAFAFA] hover:bg-white/15 hover:border-white/60 transition-colors duration-150 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sorotan berikutnya"
                    onClick={() => setHeroIdx((prev) => (prev + 1) % heroSlides.length)}
                    className="h-11 w-11 rounded-full border border-white/30 bg-black/25 backdrop-blur-sm inline-flex items-center justify-center text-[#FAFAFA] hover:bg-white/15 hover:border-white/60 transition-colors duration-150 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Block 2 — Shop by Category (slot='category_tile', R2 always-visible labels) */}
      <section aria-label="Kategori Utama" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 pt-16 pb-10 lg:pt-20 lg:pb-12">
        <div
          className={`grid grid-cols-1 gap-6 lg:gap-8 ${
            categoryTiles.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
          }`}
        >
          {loading
            ? [0, 1].map((i) => <Skeleton key={i} className="aspect-[4/3] w-full" />)
            : categoryTiles.map((tile) => (
                <div
                  key={tile.id}
                  className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#EFEFF0] border border-[#E1E1E1] transition-shadow duration-200 hover:fazch-media-shadow"
                >
                  <VideoBannerMedia
                    imageUrl={tile.imageUrl}
                    videoUrl={tile.videoUrl}
                    alt={tile.title}
                    imageClassName="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                    videoClassName="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                    showVideoBadge={Boolean(tile.videoUrl)}
                    badgePositionClass="top-4 left-4 z-20"
                    controlPositionClass="top-4 right-4 z-20"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/80 via-black/35 to-transparent z-10"
                  />
                  <Link
                    to={tile.ctaUrl}
                    aria-label={`${tile.title} — ${tile.ctaLabel}`}
                    className="absolute inset-0 z-10"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-6 sm:p-7 flex items-end justify-between gap-4 text-[#FAFAFA]">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-wide">
                        {tile.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-white/85 mt-1 line-clamp-1">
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
                </div>
              ))}
        </div>
      </section>

      {/* Block 3 — Produk Terbaru (ProductCard with interactive color swatches) */}
      <section aria-labelledby="heading-terbaru" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-1.5">
              Rilis Terpilih
            </p>
            <h2
              id="heading-terbaru"
              className="font-display text-3xl md:text-[36px] md:leading-[44px] font-semibold text-[#1F1F1F]"
            >
              Produk Terbaru
            </h2>
            <p className="text-sm text-[#707070] mt-1.5">
              Klik dot warna pada kartu untuk melihat pratinjau varian sebelum memilih ukuran.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/katalog?urut=terbaru')}
            className="min-h-[44px] px-5 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold uppercase tracking-[0.1em] text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer"
          >
            <span>More</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10 md:gap-x-8 md:gap-y-12">
          {loading
            ? [0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-[5/7] w-full" />
                  <Skeleton className="h-4 w-2/3 mx-auto rounded-md" />
                  <Skeleton className="h-4 w-1/3 mx-auto rounded-md" />
                </div>
              ))
            : latestProducts.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>

        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={() => navigate('/katalog')}
            className="min-h-[46px] px-9 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold uppercase tracking-[0.12em] text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] transition-colors duration-150 cursor-pointer"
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
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
              <div className="lg:col-span-6">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#EAEAEA] border border-[#E1E1E1] fazch-media-shadow">
                  <SafeImage
                    src={material.imageUrl}
                    alt={material.title}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
              <div className="lg:col-span-6 space-y-5">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070]">
                  {material.eyebrow}
                </p>
                <h2
                  id="heading-material"
                  className="font-display text-3xl sm:text-4xl md:text-[38px] md:leading-[46px] font-semibold text-[#1F1F1F] text-balance"
                >
                  {material.title}
                </h2>
                <p className="text-sm sm:text-base text-[#1F1F1F] font-medium leading-relaxed">
                  {material.subtitle}
                </p>
                <p className="text-sm text-[#4B4B4B] leading-relaxed">{material.body}</p>

                {material.highlights.length > 0 && (
                  <ul className="space-y-3 pt-1">
                    {material.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-3 text-sm text-[#1F1F1F]">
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
                    className="inline-flex items-center gap-2 min-h-[46px] px-7 rounded-full border-[1.5px] border-[#1F1F1F] bg-white text-xs font-semibold uppercase tracking-[0.1em] text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] transition-colors duration-150"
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

      {/* Block 5 — Koleksi per Momen (Occasion Tabs) + Asymmetric Dark Promo Banner */}
      <section aria-labelledby="heading-momen" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-1.5">
              Kurasi Sesuai Aktivitas
            </p>
            <h2
              id="heading-momen"
              className="font-display text-3xl md:text-[36px] md:leading-[44px] font-semibold text-[#1F1F1F]"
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
                  className={`min-h-[44px] px-5 rounded-full text-xs font-semibold transition-colors duration-150 cursor-pointer ${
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
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10 md:gap-x-8 md:gap-y-12">
            {occasionProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-10 text-center">
            <p className="text-sm text-[#707070]">
              Belum ada produk yang ditandai untuk momen {OCCASION_LABELS[activeOccasion]}.
            </p>
          </div>
        )}

        <div className="mt-10 flex justify-end">
          <Link
            to={`/katalog?momen=${activeOccasion}`}
            className="min-h-[44px] inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#1F1F1F] hover:underline"
          >
            <span>Lihat Semua Koleksi {OCCASION_LABELS[activeOccasion]}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Conditional Asymmetric Dark Promo Banner inside Block 5 (R4) */}
        {banners.length > 0 && activeBanner && (
          <div
            aria-label="Promosi FAZCH"
            className="mt-14 lg:mt-16"
            onMouseEnter={() => setBannerPaused(true)}
            onMouseLeave={() => setBannerPaused(false)}
            onFocus={() => setBannerPaused(true)}
            onBlur={() => setBannerPaused(false)}
          >
            <div className="group relative rounded-2xl overflow-hidden bg-[#1F1F1F] border border-[#1F1F1F] text-[#FAFAFA] grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 p-8 sm:p-10 lg:p-14 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-medium uppercase tracking-[0.14em] text-white/75">
                      {activeBanner.eyebrow || 'Penawaran Koleksi FAZCH'}
                    </span>
                    {promoCountdownBadge && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-semibold tracking-[0.06em] text-[#FAFAFA] tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>{promoCountdownBadge}</span>
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-3xl sm:text-4xl lg:text-[42px] lg:leading-[48px] font-semibold text-[#FAFAFA] text-balance">
                    {activeBanner.title}
                  </h3>
                  <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-lg">
                    {activeBanner.subtitle}
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <Link
                    to={activeBanner.ctaUrl}
                    onClick={() => track('promo_banner_click', { bannerId: activeBanner.id })}
                    className="inline-flex items-center gap-2.5 min-h-[48px] px-7 rounded-full bg-[#FAFAFA] text-[#1F1F1F] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-white transition-colors duration-150"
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
                        className="h-11 w-11 rounded-full border border-white/25 inline-flex items-center justify-center text-[#FAFAFA] hover:bg-white/10 transition-colors duration-150 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="text-xs text-white/75 tabular-nums px-1">
                        {activeBannerIdx + 1} / {banners.length}
                      </span>
                      <button
                        type="button"
                        aria-label="Banner berikutnya"
                        onClick={() => setBannerIdx((prev) => (prev + 1) % banners.length)}
                        className="h-11 w-11 rounded-full border border-white/25 inline-flex items-center justify-center text-[#FAFAFA] hover:bg-white/10 transition-colors duration-150 cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Bold Framed/Bleed Product or Video Showcase on Right */}
              <div className="lg:col-span-5 relative min-h-[280px] sm:min-h-[340px] lg:min-h-[420px] p-4 sm:p-6 lg:p-5 flex items-stretch">
                <div className="relative w-full rounded-xl overflow-hidden bg-[#2C2C2C] border border-white/10">
                  <VideoBannerMedia
                    imageUrl={activeBanner.imageUrl}
                    videoUrl={activeBanner.videoUrl}
                    alt={activeBanner.title}
                    imageClassName="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                    videoClassName="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                    showVideoBadge={Boolean(activeBanner.videoUrl)}
                    badgePositionClass="top-3 left-3 z-20"
                    controlPositionClass="bottom-3 right-3 z-20"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none"
                  />
                </div>
              </div>
            </div>

            {/* Athora-Inspired 2-Up Editorial Campaign Banner Cards */}
            {campaignBanners.length > 0 && (
              <div className="mt-6 lg:mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
                {campaignBanners.map((card) => {
                  const cardBadge = formatPromoEndBadge(card.endsAt, nowMs);
                  return (
                    <div
                      key={card.id}
                      className="group relative aspect-[16/11] sm:aspect-[16/10] rounded-2xl overflow-hidden bg-[#1F1F1F] border border-[#E1E1E1] transition-shadow duration-200 hover:fazch-media-shadow"
                    >
                      <VideoBannerMedia
                        imageUrl={card.imageUrl}
                        videoUrl={card.videoUrl}
                        alt={card.title}
                        imageClassName="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                        videoClassName="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                        showVideoBadge={Boolean(card.videoUrl)}
                        badgePositionClass="top-4 left-4 z-20"
                        controlPositionClass="top-4 right-4 z-20"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15 z-10"
                      />
                      <Link
                        to={card.ctaUrl}
                        onClick={() => track('promo_banner_click', { bannerId: card.id })}
                        aria-label={`${card.title} — ${card.ctaLabel}`}
                        className="absolute inset-0 z-10"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-6 sm:p-8 flex flex-col justify-end gap-2.5 text-[#FAFAFA]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/80">
                            {card.eyebrow || 'Kampanye Editorial FAZCH'}
                          </span>
                          {cardBadge && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-semibold tracking-[0.06em] text-[#FAFAFA] tabular-nums">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              <span>{cardBadge}</span>
                            </span>
                          )}
                        </div>
                        <h4 className="font-display text-2xl sm:text-[26px] sm:leading-[32px] font-semibold text-[#FAFAFA] text-balance">
                          {card.title}
                        </h4>
                        <p className="text-xs sm:text-sm text-white/85 line-clamp-2 max-w-md">
                          {card.subtitle}
                        </p>
                        <div className="pt-1">
                          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FAFAFA] text-[#1F1F1F] text-xs font-semibold uppercase tracking-[0.08em]">
                            <span>{card.ctaLabel}</span>
                            <ArrowRight
                              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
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
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 lg:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-1.5">
                  Ulasan Pembeli Terverifikasi
                </p>
                <h2
                  id="heading-reviews"
                  className="font-display text-3xl md:text-[36px] md:leading-[44px] font-semibold text-[#1F1F1F]"
                >
                  Kata Keluarga FAZCH
                </h2>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
              {verifiedReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-[#E1E1E1] bg-[#FAFAFA] p-6 sm:p-7 flex flex-col justify-between space-y-5"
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
                  <div className="pt-4 border-t border-[#E1E1E1] flex items-center justify-between gap-2 text-xs">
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
          <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-16 lg:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#707070] mb-1.5">
                  Catatan Editorial
                </p>
                <h2
                  id="heading-blog"
                  className="font-display text-3xl md:text-[36px] md:leading-[44px] font-semibold text-[#1F1F1F]"
                >
                  Jurnal &amp; Panduan
                </h2>
                <p className="text-sm text-[#707070] mt-1.5">
                  Tips bahan, panduan ukuran, dan cara merawat busana muslim agar tahan lama.
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate('/blog')}>
                Semua Artikel
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
              {latestPosts.map((post) => (
                <article
                  key={post.id}
                  className="group bg-white rounded-2xl overflow-hidden border border-[#E1E1E1] flex flex-col transition-shadow duration-200 hover:fazch-media-shadow"
                >
                  <Link to={`/blog/${post.slug}`} className="block aspect-[4/3] bg-[#EAEAEA] overflow-hidden border-b border-[#E1E1E1]">
                    <SafeImage
                      src={post.coverUrl}
                      alt={post.title}
                      className="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                    />
                  </Link>
                  <div className="p-6 flex flex-col flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#707070] mb-2.5">
                      <span>{post.category}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={post.publishedAt}>{formatDateIndo(post.publishedAt)}</time>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#1F1F1F] leading-snug mb-2">
                      <Link to={`/blog/${post.slug}`} className="hover:underline">
                        {post.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-[#4B4B4B] leading-relaxed line-clamp-3 mb-5">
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
