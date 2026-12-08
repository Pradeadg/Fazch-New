import React, { useEffect, useMemo } from 'react';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { estimateReadTime, formatDateIndo } from '../utils/format';
import { track } from '../utils/analytics';
import { ProductCard } from '../components/shop/ProductCard';
import { EmptyState, SafeImage } from '../components/ui/Primitives';
import { NotFoundPage } from './InfoPages';

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={i} className="font-semibold text-[#1F1F1F]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

/**
 * Safe Markdown renderer producing plain React elements (no raw HTML injection).
 */
export function SafeMarkdown({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/).filter(Boolean);
  return (
    <div className="space-y-6 text-[16.5px] leading-[1.78] text-[#403F3F] text-pretty break-words [overflow-wrap:anywhere] min-w-0">
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        if (trimmed.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className="font-display text-2xl sm:text-[26px] sm:leading-[34px] tracking-[-0.015em] font-semibold text-[#1F1F1F] pt-5 break-words [overflow-wrap:anywhere]"
            >
              {trimmed.slice(3)}
            </h2>
          );
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h3
              key={idx}
              className="font-display text-xl font-semibold text-[#1F1F1F] pt-3 break-words [overflow-wrap:anywhere]"
            >
              {trimmed.slice(4)}
            </h3>
          );
        }
        const lines = trimmed.split('\n').map((l) => l.trim());
        if (lines.every((l) => l.startsWith('- ') || l.startsWith('* '))) {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-2 marker:text-[#707070] break-words [overflow-wrap:anywhere]">
              {lines.map((l, li) => (
                <li key={li} className="break-words [overflow-wrap:anywhere]">{renderInlineBold(l.slice(2))}</li>
              ))}
            </ul>
          );
        }
        return <p key={idx} className="break-words [overflow-wrap:anywhere]">{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function BlogListPage() {
  const { searchParams, setQueryParams } = useRouter();
  const { posts } = useStore();
  const selectedCategory = searchParams.get('kategori') || '';
  const page = Math.max(1, Number(searchParams.get('hal')) || 1);
  const perPage = 7;

  const categories = useMemo(
    () => Array.from(new Set(posts.map((p) => p.category))),
    [posts]
  );

  const filtered = useMemo(
    () => (selectedCategory ? posts.filter((p) => p.category === selectedCategory) : posts),
    [posts, selectedCategory]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const items = filtered.slice((safePage - 1) * perPage, safePage * perPage);
  const leadPost = safePage === 1 && items.length > 0 ? items[0] : null;
  const gridPosts = leadPost ? items.slice(1) : items;

  const filterOptions = [
    { key: '', label: 'Semua Topik' },
    ...categories.map((cat) => ({ key: cat, label: cat })),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-12 md:py-16 space-y-12">
      <header className="space-y-4 pb-8 border-b border-[#E1E1E1]">
        <h1 className="font-display text-4xl sm:text-[44px] sm:leading-[50px] tracking-[-0.02em] font-semibold text-[#1F1F1F] text-balance">
          Jurnal &amp; Panduan FAZCH
        </h1>
        <p className="text-sm sm:text-base text-[#4B4B4B] max-w-[54ch] leading-relaxed text-pretty">
          Artikel pilihan seputar karakter kain, panduan menentukan ukuran ayah dan anak, serta perawatan busana muslim agar tahan lama.
        </p>

        {categories.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter topik jurnal"
            className="pt-3 flex items-center gap-2 flex-nowrap overflow-x-auto snap-x snap-mandatory pb-1 -mx-4 px-4 sm:mx-0 sm:px-0"
          >
            {filterOptions.map((opt) => {
              const active = selectedCategory === opt.key;
              return (
                <button
                  key={opt.key || 'all'}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setQueryParams({ kategori: opt.key || null, hal: null })}
                  className={`relative shrink-0 snap-start whitespace-nowrap min-h-[44px] px-5 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-[#FAFAFA]'
                      : 'bg-[#F5F5F5] text-[#4B4B4B] hover:text-[#1F1F1F]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="blog-category-pill"
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 rounded-full bg-[#1F1F1F]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {items.length === 0 ? (
        <EmptyState
          title="Belum Ada Artikel"
          description="Belum ada artikel untuk kategori yang dipilih."
          actionLabel="Tampilkan Semua"
          onAction={() => setQueryParams({ kategori: null, hal: null })}
        />
      ) : (
        <>
          {/* Featured Lead Article Split */}
          {leadPost && (
            <article className="group grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pb-12 border-b border-[#E1E1E1]">
              <Link
                to={`/blog/${leadPost.slug}`}
                className="lg:col-span-7 block aspect-[16/10] rounded-2xl overflow-hidden bg-[#F5F5F5]"
              >
                <SafeImage
                  src={leadPost.coverUrl}
                  alt={leadPost.title}
                  loading="eager"
                  className="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                />
              </Link>

              <div className="lg:col-span-5 space-y-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#707070]">
                  <span className="font-semibold text-[#1F1F1F]">{leadPost.category}</span>
                  <time dateTime={leadPost.publishedAt}>{formatDateIndo(leadPost.publishedAt)}</time>
                  <span className="tabular-nums">{estimateReadTime(leadPost.bodyMd)} mnt baca</span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl lg:text-[34px] lg:leading-[40px] tracking-[-0.02em] font-semibold text-[#1F1F1F] text-balance break-words [overflow-wrap:anywhere] min-w-0">
                  <Link to={`/blog/${leadPost.slug}`} className="hover:underline underline-offset-4 break-words [overflow-wrap:anywhere]">
                    {leadPost.title}
                  </Link>
                </h2>

                <p className="text-sm sm:text-base text-[#4B4B4B] leading-relaxed line-clamp-4 text-pretty break-words [overflow-wrap:anywhere] min-w-0">
                  {leadPost.excerpt}
                </p>

                <div className="pt-1">
                  <Link
                    to={`/blog/${leadPost.slug}`}
                    className="group/cta min-h-[46px] px-7 rounded-full bg-[#1F1F1F] text-[#FAFAFA] hover:bg-black active:scale-[0.98] text-xs font-semibold inline-flex items-center gap-2 transition-[background-color,transform] duration-150"
                  >
                    <span>Baca Artikel</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            </article>
          )}

          {/* Editorial Article Grid */}
          {gridPosts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
              {gridPosts.map((post) => (
                <article key={post.id} className="group flex flex-col">
                  <Link
                    to={`/blog/${post.slug}`}
                    className="block aspect-[4/3] rounded-2xl bg-[#F5F5F5] overflow-hidden mb-5"
                  >
                    <SafeImage
                      src={post.coverUrl}
                      alt={post.title}
                      className="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                    />
                  </Link>

                  <div className="flex flex-col flex-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-3 text-xs text-[#707070]">
                      <span className="font-semibold text-[#1F1F1F]">{post.category}</span>
                      <time dateTime={post.publishedAt}>{formatDateIndo(post.publishedAt)}</time>
                    </div>

                    <h2 className="font-display text-xl font-semibold text-[#1F1F1F] leading-snug text-balance break-words [overflow-wrap:anywhere] min-w-0">
                      <Link to={`/blog/${post.slug}`} className="hover:underline underline-offset-4 break-words [overflow-wrap:anywhere]">
                        {post.title}
                      </Link>
                    </h2>

                    <p className="text-sm text-[#4B4B4B] leading-relaxed line-clamp-3 text-pretty break-words [overflow-wrap:anywhere] min-w-0">
                      {post.excerpt}
                    </p>

                    <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-[#EEEEEE]">
                      <Link
                        to={`/blog/${post.slug}`}
                        className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] hover:underline"
                      >
                        <span>Baca Artikel</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <span className="text-xs text-[#707070] tabular-nums">
                        {estimateReadTime(post.bodyMd)} mnt baca
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex flex-wrap justify-center gap-2 pt-4">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-current={p === safePage ? 'page' : undefined}
                  onClick={() => setQueryParams({ hal: String(p) }, false)}
                  className={`h-11 w-11 rounded-full text-sm font-medium tabular-nums cursor-pointer transition-colors ${
                    p === safePage
                      ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                      : 'border border-[#E1E1E1] text-[#1F1F1F] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function BlogDetailPage({ slug }: { slug: string }) {
  const { posts, products } = useStore();
  const post = useMemo(() => posts.find((p) => p.slug === slug) ?? null, [posts, slug]);

  useEffect(() => {
    if (!post) return;
    document.title = post.metaTitle || `${post.title} — FAZCH`;
    track('blog_view', { postId: post.id, category: post.category });
    return () => {
      document.title = 'FAZCH — Busana Muslim Pria & Anak';
    };
  }, [post]);

  if (!post) return <NotFoundPage />;

  const relatedPosts = posts.filter((p) => p.id !== post.id).slice(0, 2);
  const relatedProducts = products
    .filter((p) => post.relatedProductSlugs.includes(p.slug))
    .slice(0, 3);

  return (
    <article className="max-w-5xl mx-auto px-4 md:px-8 lg:px-12 py-12 md:py-16 space-y-12">
      <header className="space-y-5 max-w-3xl min-w-0">
        <Link
          to="/blog"
          className="min-h-[44px] inline-flex items-center gap-2 text-xs font-semibold text-[#4B4B4B] hover:text-[#1F1F1F]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Jurnal</span>
        </Link>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#707070]">
          <span className="font-semibold text-[#1F1F1F]">{post.category}</span>
          <time dateTime={post.publishedAt}>{formatDateIndo(post.publishedAt)}</time>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {estimateReadTime(post.bodyMd)} menit baca
          </span>
        </div>

        <h1 className="font-display text-3xl sm:text-[42px] sm:leading-[48px] tracking-[-0.02em] font-semibold text-[#1F1F1F] text-balance break-words [overflow-wrap:anywhere] min-w-0">
          {post.title}
        </h1>
        <p className="text-base sm:text-lg text-[#4B4B4B] leading-relaxed text-pretty break-words [overflow-wrap:anywhere] min-w-0">
          {post.excerpt}
        </p>
      </header>

      <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-[#F5F5F5]">
        <SafeImage
          src={post.coverUrl}
          alt={post.title}
          loading="eager"
          width={1280}
          height={720}
          className="h-full w-full object-cover object-top"
        />
      </div>

      <div className="max-w-2xl mx-auto min-w-0">
        <SafeMarkdown content={post.bodyMd} />
      </div>

      {relatedProducts.length > 0 && (
        <section className="pt-10 border-t border-[#E1E1E1] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-[#1F1F1F]">
              Produk Terkait Artikel Ini
            </h2>
            <Link
              to="/katalog"
              className="min-h-[44px] px-5 rounded-full border-[1.5px] border-[#1F1F1F] text-xs font-semibold text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-[#FAFAFA] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Jelajahi Koleksi</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 md:gap-8">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {relatedPosts.length > 0 && (
        <section className="pt-10 border-t border-[#E1E1E1] space-y-5">
          <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">Artikel Lainnya</h2>
          <div className="divide-y divide-[#E1E1E1] border-y border-[#E1E1E1]">
            {relatedPosts.map((rp) => (
              <Link
                key={rp.id}
                to={`/blog/${rp.slug}`}
                className="group py-5 flex items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors px-2 -mx-2 rounded-xl"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-3 text-xs text-[#707070]">
                    <span className="font-medium text-[#1F1F1F]">{rp.category}</span>
                    <time dateTime={rp.publishedAt}>{formatDateIndo(rp.publishedAt)}</time>
                  </div>
                  <p className="font-display text-lg font-semibold text-[#1F1F1F] group-hover:underline underline-offset-4 break-words [overflow-wrap:anywhere]">
                    {rp.title}
                  </p>
                </div>
                <ArrowRight
                  className="h-4 w-4 text-[#4B4B4B] shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
