import React, { useMemo } from 'react';
import { Heart } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/shop/ProductCard';
import { EmptyState } from '../components/ui/Primitives';

export function WishlistPage() {
  const { navigate } = useRouter();
  const { products, wishlist } = useStore();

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
          Wishlist Saya
        </h1>
        <p className="text-sm text-[#707070] mt-1">
          {savedProducts.length > 0
            ? `Daftar busana pilihanmu (${savedProducts.length} produk tersimpan).`
            : 'Simpan busana favorit kamu untuk dibeli kapan saja.'}
        </p>
      </div>

      {savedProducts.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-9 w-9 stroke-[1.5]" aria-hidden="true" />}
          title="Wishlist Masih Kosong"
          description="Ketuk ikon hati pada produk yang kamu sukai agar mudah ditemukan kembali nanti."
          actionLabel="Jelajahi Koleksi"
          onAction={() => navigate('/katalog')}
        />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10 md:gap-x-8 md:gap-y-12">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
