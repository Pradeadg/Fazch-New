import React, { useMemo } from 'react';
import { Link } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { WishlistCards } from '../components/shop/WishlistCards';

export function WishlistPage() {
  const { products, wishlist, userProfile } = useStore();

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
            : 'Simpan busana favorit kamu agar tersimpan di akun dan mudah ditemukan kapan saja.'}
        </p>
        {!userProfile && (
          <p className="mt-2 text-xs text-[#4B4B4B]">
            <Link to="/masuk?next=%2Fwishlist" className="font-semibold text-[#1F1F1F] underline underline-offset-4 hover:opacity-75">
              Masuk ke akun
            </Link>{' '}
            untuk menyimpan produk baru dan menyinkronkan wishlist antar-perangkat.
          </p>
        )}
      </div>

      <WishlistCards products={savedProducts} className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10 md:gap-x-8 md:gap-y-12" />
    </div>
  );
}
