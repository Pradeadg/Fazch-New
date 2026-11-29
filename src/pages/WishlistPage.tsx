import React, { useMemo } from 'react';
import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { formatRupiah, getProductAvailableStock } from '../utils/format';
import { Button, EmptyState, SafeImage } from '../components/ui/Primitives';

export function WishlistPage() {
  const { navigate } = useRouter();
  const { products, wishlist, toggleWishlist, addToCart, openVariantPicker } = useStore();

  const savedProducts = useMemo(
    () =>
      wishlist
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [wishlist, products]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 py-10 md:py-14 space-y-8">
      <div className="pb-6 border-b border-[#EEEEEE]">
        <h1 className="font-display text-3xl md:text-[38px] md:leading-[44px] font-semibold text-[#1F1F1F]">
          Wishlist
        </h1>
        <p className="text-sm text-[#707070] mt-1">
          {savedProducts.length > 0
            ? `List dari kesukaanmu (${savedProducts.length} produk tersimpan).`
            : 'Simpan busana favorit Anda untuk dibeli kapan saja.'}
        </p>
      </div>

      {savedProducts.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-9 w-9 stroke-[1.5]" aria-hidden="true" />}
          title="Wishlist Masih Kosong"
          description="Ketuk ikon hati pada produk yang Anda sukai agar mudah ditemukan kembali nanti."
          actionLabel="Jelajahi Koleksi"
          onAction={() => navigate('/katalog')}
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-8 md:gap-x-7 md:gap-y-10">
          {savedProducts.map((product) => {
            const avail = getProductAvailableStock(product);
            const soldOut = avail <= 0;
            return (
              <article key={product.id} className="group flex flex-col">
                <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#EAEAEA] mb-3.5">
                  <Link to={`/produk/${product.slug}`} className="block h-full w-full">
                    <SafeImage
                      src={product.images[0]?.url}
                      alt={product.name}
                      className={`h-full w-full object-cover object-top transition-transform duration-200 ${
                        soldOut ? 'opacity-50 grayscale' : 'group-hover:scale-[1.03]'
                      }`}
                    />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={`Hapus ${product.name} dari wishlist`}
                    className="absolute top-3 right-3 h-10 w-10 rounded-full bg-white/95 border border-[#E1E1E1] inline-flex items-center justify-center text-[#403F3F] hover:text-[#C62828] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {soldOut && (
                    <span className="absolute inset-x-3 bottom-3 py-1.5 rounded-full bg-white/95 text-center text-xs font-semibold text-[#403F3F]">
                      Habis
                    </span>
                  )}
                </div>

                {/* Centered Figma lookbook metadata */}
                <div className="flex flex-col items-center text-center flex-1 space-y-1">
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#707070]">
                    {product.collectionLabel}
                  </p>
                  <Link
                    to={`/produk/${product.slug}`}
                    className="font-display text-base font-semibold text-[#1F1F1F] hover:underline line-clamp-2"
                  >
                    {product.name}
                  </Link>
                  <p className="text-sm font-semibold text-[#1F1F1F] tabular-nums">
                    {formatRupiah(product.basePrice)}
                  </p>
                  <div className="pt-2.5 w-full mt-auto">
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      disabled={soldOut}
                      onClick={() => {
                        if (product.variants.length > 1) {
                          openVariantPicker(product, 'cart');
                        } else if (product.variants[0]) {
                          addToCart(product.variants[0].id, 1, { openCart: true });
                        }
                      }}
                    >
                      <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{soldOut ? 'Habis' : 'Pindah ke Keranjang'}</span>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
