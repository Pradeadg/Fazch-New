import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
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
    <div className="space-y-5 text-base leading-relaxed text-[#4B4B4B]">
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        if (trimmed.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className="font-display text-2xl font-semibold text-[#1F1F1F] pt-3"
            >
              {trimmed.slice(3)}
            </h2>
          );
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} className="font-display text-xl font-semibold text-[#1F1F1F] pt-2">
              {trimmed.slice(4)}
            </h3>
          );
        }
        const lines = trimmed.split('\n').map((l) => l.trim());
        if (lines.every((l) => l.startsWith('- ') || l.startsWith('* '))) {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1.5">
              {lines.map((l, li) => (
                <li key={li}>{renderInlineBold(l.slice(2))}</li>
              ))}
            </ul>
          );
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function BlogListPage() {
  const { posts } = useStore();
  const [selectedCategory, setSelectedCategory] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 6;

  const categories = useMemo(
    () => Array.from(new Set(posts.map((p) => p.category))),
    [posts]
  );

  const filtered = useMemo(
    () => (selectedCategory ? posts.filter((p) => p.category === selectedCategory) : posts),
    [posts, selectedCategory]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const items = filtered.slice((page - 1) * perPage, page * perPage);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-10 md:py-14 space-y-8">
      <div className="space-y-3 pb-6 border-b border-[#E1E1E1]">
        <h1 className="font-display text-3xl md:text-[40px] md:leading-[48px] font-semibold text-[#1F1F1F]">
          Jurnal &amp; Panduan FAZCH
        </h1>
        <p className="text-sm md:text-base text-[#707070] max-w-2xl">
          Artikel pilihan seputar bahan kain busana muslim, panduan memilih ukuran untuk ayah dan anak, serta tips perawatan pakaian.
        </p>

        {categories.length > 0 && (
          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('');
                setPage(1);
              }}
              className={`min-h-[40px] px-4 rounded-full text-sm font-medium cursor-pointer ${
                !selectedCategory
                  ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                  : 'bg-[#F5F5F5] text-[#4B4B4B] hover:text-[#1F1F1F]'
              }`}
            >
              Semua Topik
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setPage(1);
                }}
                className={`min-h-[40px] px-4 rounded-full text-sm font-medium cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                    : 'bg-[#F5F5F5] text-[#4B4B4B] hover:text-[#1F1F1F]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Belum Ada Artikel"
          description="Belum ada artikel untuk kategori yang dipilih."
          actionLabel="Tampilkan Semua"
          onAction={() => setSelectedCategory('')}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {items.map((post) => (
              <article
                key={post.id}
                className="group rounded-2xl border border-[#E1E1E1] overflow-hidden bg-white flex flex-col"
              >
                <Link to={`/blog/${post.slug}`} className="block aspect-[4/3] bg-[#F5F5F5] overflow-hidden">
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
                    <span aria-hidden="true">·</span>
                    <span>{estimateReadTime(post.bodyMd)} mnt baca</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#1F1F1F] leading-snug mb-2">
                    <Link to={`/blog/${post.slug}`} className="hover:underline">
                      {post.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-[#4B4B4B] leading-relaxed line-clamp-3 mb-4">
                    {post.excerpt}
                  </p>
                  <Link
                    to={`/blog/${post.slug}`}
                    className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F1F1F] hover:underline"
                  >
                    <span>Baca Artikel</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 pt-4">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`h-10 w-10 rounded-full text-sm font-medium cursor-pointer ${
                    p === page
                      ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                      : 'border border-[#E1E1E1] text-[#1F1F1F]'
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
    <article className="max-w-4xl mx-auto px-4 md:px-8 py-10 md:py-14 space-y-10">
      <div className="space-y-4">
        <Link
          to="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B4B4B] hover:text-[#1F1F1F]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Jurnal</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#707070]">
          <span>{post.category}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={post.publishedAt}>{formatDateIndo(post.publishedAt)}</time>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {estimateReadTime(post.bodyMd)} menit baca
          </span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1F1F] leading-tight text-balance">
          {post.title}
        </h1>
        <p className="text-lg text-[#4B4B4B] leading-relaxed">{post.excerpt}</p>
      </div>

      <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-[#F5F5F5]">
        <SafeImage src={post.coverUrl} alt={post.title} className="h-full w-full object-cover object-top" />
      </div>

      <SafeMarkdown content={post.bodyMd} />

      {relatedProducts.length > 0 && (
        <section className="pt-10 border-t border-[#E1E1E1] space-y-6">
          <h2 className="font-display text-2xl font-semibold text-[#1F1F1F]">
            Produk Terkait Artikel Ini
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {relatedPosts.length > 0 && (
        <section className="pt-10 border-t border-[#E1E1E1] space-y-5">
          <h2 className="font-display text-xl font-semibold text-[#1F1F1F]">Artikel Lainnya</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {relatedPosts.map((rp) => (
              <Link
                key={rp.id}
                to={`/blog/${rp.slug}`}
                className="p-5 rounded-2xl border border-[#E1E1E1] hover:bg-[#F5F5F5] transition-colors space-y-1.5"
              >
                <p className="text-xs text-[#707070]">
                  {rp.category} · {formatDateIndo(rp.publishedAt)}
                </p>
                <p className="font-display text-lg font-semibold text-[#1F1F1F]">{rp.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
