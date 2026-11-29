import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { formatDateIndo, selectRecommendations } from '../utils/format';
import { track } from '../utils/analytics';
import { ProductCard } from '../components/shop/ProductCard';
import { TrustBand } from '../components/layout/TrustBand';
import { Button, SafeImage, Skeleton } from '../components/ui/Primitives';

const HERO_SLIDES = [
  {
    eyebrow: 'Koleksi Terbaru FAZCH',
    title: 'Tampil Rapi & Modern Bersama Fazch',
    body: 'Busana muslim pria dan anak berdesain monokrom bersih dengan kain katun linen pilihan yang sejuk untuk ibadah dan keseharian keluarga.',
    image: '/src/assets/images/hero_fazch_editorial_1795944070562.jpg',
    imageAlt: 'Koleksi Busana Muslim Pria dan Anak FAZCH',
    ctaLabel: 'Belanja Sekarang',
    ctaHref: '/katalog',
  },
  {
    eyebrow: 'Busana Muslim Pria',
    title: 'Potongan Kurta & Koko Linen Minimalis',
    body: 'Jahitan rapi, bahan ringan tidak mudah kusut, dan warna netral yang mudah dipadukan dari Jumat hingga acara formal.',
    image: '/src/assets/images/cat_muslim_pria_1795944069844.jpg',
    imageAlt: 'Koleksi Busana Muslim Pria FAZCH',
    ctaLabel: 'Lihat Koleksi Pria',
    ctaHref: '/katalog?kategori=muslim-pria',
  },
  {
    eyebrow: 'Busana Muslim Anak',
    title: 'Nyaman & Sejuk untuk Aktivitas Si Kecil',
    body: 'Setelan koko anak berbahan katun lembut yang ramah kulit, tersedia serasi untuk momen kompak ayah dan anak.',
    image: '/src/assets/images/cat_muslim_anak_1795944071571.jpg',
    imageAlt: 'Koleksi Busana Muslim Anak FAZCH',
    ctaLabel: 'Lihat Koleksi Anak',
    ctaHref: '/katalog?kategori=muslim-anak',
  },
];

export function HomePage() {
  const { navigate } = useRouter();
  const { loading, categories, products, banners, posts, recentIds, resolvedCart } = useStore();

  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);

  // Subtle hero carousel matching Figma's 3-dot indicator
  useEffect(() => {
    if (heroPaused) return;
    const id = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 7000);
    return () => window.clearInterval(id);
  }, [heroPaused]);

  // R4.5: Auto-play carousel for multiple active banners, pauses on hover/focus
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

  const recommendations = useMemo(() => {
    return selectRecommendations({
      products,
      recentIds,
      cartProductIds: resolvedCart.map((c) => c.product.id),
      max: 6,
    });
  }, [products, recentIds, resolvedCart]);

  const latestPosts = useMemo(() => posts.slice(0, 3), [posts]);

  const activeHero = HERO_SLIDES[heroIdx];
  const activeBanner = banners[bannerIdx % Math.max(1, banners.length)];

  return (
    <div>
      {/* 1. Studio Editorial Hero matching Figma (Left Model Photo + Right Editorial Copy on #ECECEC) */}
      <section
        aria-label="Sorotan Utama FAZCH"
        className="bg-[#ECECEC] border-b border-[#E1E1E1]"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
      >
        <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 md:gap-10 py-6 md:py-10 lg:py-12">
            {/* Left Studio Photography (cleanly framed, zero text over faces) */}
            <div className="md:col-span-6 lg:col-span-6">
              <div className="w-full aspect-[4/3] md:aspect-[5/4] rounded-2xl overflow-hidden bg-[#E5E5E5]">
                <SafeImage
                  src={activeHero.image}
                  alt={activeHero.imageAlt}
                  className="h-full w-full object-cover object-[70%_18%] md:object-center"
                />
              </div>
            </div>

            {/* Right Clean Editorial Typography + Pill Outline CTA matching Figma */}
            <div className="md:col-span-6 lg:col-span-6 py-2 md:py-12 md:pl-4 lg:pl-8 flex flex-col justify-center">
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#707070] mb-3">
                {activeHero.eyebrow}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[48px] lg:leading-[54px] font-semibold text-[#1F1F1F] text-balance">
                {activeHero.title}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[#4B4B4B] leading-relaxed max-w-lg">
                {activeHero.body}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate(activeHero.ctaHref)}
                  className="min-h-[48px] px-7 rounded-full border-[1.5px] border-[#1F1F1F] bg-white/80 hover:bg-[#1F1F1F] hover:text-[#FAFAFA] text-[#1F1F1F] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <span>{activeHero.ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link
                  to="/lacak"
                  className="min-h-[44px] px-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#403F3F] hover:text-[#1F1F1F] hover:underline"
                >
                  <span>Lacak Pesanan</span>
                </Link>
              </div>

              {/* Minimalist slide indicators matching Figma bottom-right */}
              <div className="mt-8 flex items-center justify-end gap-2" role="tablist" aria-label="Pilih sorotan utama">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.eyebrow}
                    type="button"
                    role="tab"
                    aria-selected={idx === heroIdx}
                    aria-label={`Slide ${idx + 1}: ${s.eyebrow}`}
                    onClick={() => setHeroIdx(idx)}
                    className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                      idx === heroIdx ? 'w-6 bg-[#1F1F1F]' : 'w-2 bg-[#CACACA] hover:bg-[#707070]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Category Tiles Pria / Anak (R2 — clean studio lookbook pair directly below hero) */}
      <section aria-label="Kategori Utama" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 pt-10 pb-8 md:pt-12 md:pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {loading
            ? [0, 1].map((i) => <Skeleton key={i} className="aspect-[4/3] w-full" />)
            : categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/katalog?kategori=${cat.slug}`}
                  className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#EAEAEA] block"
                >
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.04]"
                  />
                  {/* Subtle bottom scrim keeping model face crystal clear while ensuring 4.5:1 contrast for always-visible label (R2.2) */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4 text-[#FAFAFA]">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-wide">
                        {cat.name}
                      </h2>
                      <p className="text-xs sm:text-sm text-white/85 mt-0.5 line-clamp-1">
                        {cat.description}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0">
                      <span>Lihat Koleksi</span>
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

      {/* 3. Latest Product matching Figma ("Latest Product" + subtitle + pill outline "MORE →" + centered "LEBIH BANYAK") */}
      <section aria-labelledby="heading-terbaru" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-10 md:py-12">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h2
              id="heading-terbaru"
              className="font-display text-2xl md:text-[32px] md:leading-[40px] font-semibold text-[#1F1F1F]"
            >
              Latest Product
            </h2>
            <p className="text-sm text-[#707070] mt-1">
              Pilihan produk busana muslim pria dan anak terbaru dari FAZCH
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/katalog')}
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

      {/* 4. Conditional In-Page Promotional Banner (R4) */}
      {banners.length > 0 && activeBanner && (
        <section
          aria-label="Promosi FAZCH"
          className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-8 md:py-10"
          onMouseEnter={() => setBannerPaused(true)}
          onMouseLeave={() => setBannerPaused(false)}
          onFocus={() => setBannerPaused(true)}
          onBlur={() => setBannerPaused(false)}
        >
          <div className="relative rounded-2xl overflow-hidden bg-[#1F1F1F] text-[#FAFAFA] grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-8 md:p-12 flex flex-col justify-center space-y-4">
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/70">
                Penawaran Koleksi FAZCH
              </p>
              <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold text-white text-balance">
                {activeBanner.title}
              </h2>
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
        </section>
      )}

      {/* 5. Recommendation Row (R5) */}
      {recommendations.length > 0 && (
        <section aria-labelledby="heading-rekomendasi" className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-10 md:py-14">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2
                id="heading-rekomendasi"
                className="font-display text-2xl md:text-[32px] md:leading-[40px] font-semibold text-[#1F1F1F]"
              >
                {recentIds.length > 0 ? 'Rekomendasi Untuk Anda' : 'Paling Diminati'}
              </h2>
              <p className="text-sm text-[#707070] mt-1">
                {recentIds.length > 0
                  ? 'Dipilih berdasarkan kategori yang baru saja Anda lihat.'
                  : 'Pilihan terlaris dari pelanggan FAZCH bulan ini.'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8 md:gap-x-7 md:gap-y-10">
            {recommendations.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 6. Blog Section — 3 Latest Articles (R6.1) */}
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

      {/* 7. Signature Centered Dark Monochrome Trust Band (Figma + R17.1) */}
      <TrustBand />
    </div>
  );
}
