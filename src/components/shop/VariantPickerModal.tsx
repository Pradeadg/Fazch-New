import React, { useEffect, useMemo, useState } from 'react';
import { Ruler } from 'lucide-react';
import { useRouter } from '../../context/RouterContext';
import { useStore } from '../../context/StoreContext';
import { formatRupiah } from '../../utils/format';
import { Button, Modal, SafeImage } from '../ui/Primitives';
import { SizeGuideModal } from './SizeGuideModal';

export function VariantPickerModal() {
  const { navigate } = useRouter();
  const { variantPicker, closeVariantPicker, addToCart, sizeCharts } = useStore();

  const product = variantPicker?.product ?? null;
  const intent = variantPicker?.intent ?? 'cart';
  const preselectedColorName = variantPicker?.preselectedColorName;

  const colors = useMemo(() => {
    if (!product) return [];
    return Array.from(new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()).map(
      ([colorName, colorHex]) => ({ colorName, colorHex })
    );
  }, [product]);

  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    if (product) {
      const preselected = preselectedColorName
        ? product.variants.find(
            (v) => v.colorName === preselectedColorName && v.stock - v.reserved > 0
          ) ?? product.variants.find((v) => v.colorName === preselectedColorName)
        : undefined;
      const firstInStock =
        preselected ?? product.variants.find((v) => v.stock - v.reserved > 0) ?? product.variants[0];
      setSelectedColor(firstInStock?.colorName ?? '');
      const forColor = product.variants.filter(
        (v) => v.colorName === (firstInStock?.colorName ?? '') && v.stock - v.reserved > 0
      );
      setSelectedSize(forColor.length === 1 ? forColor[0].size : '');
      setError(null);
      setSizeGuideOpen(false);
    }
  }, [product, preselectedColorName]);

  const previewImage = useMemo(() => {
    if (!product || product.images.length === 0) return undefined;
    if (!selectedColor) return product.images[0];
    const needle = selectedColor.toLowerCase();
    const matched = product.images.find((img) => img.alt.toLowerCase().includes(needle));
    if (matched) return matched;
    const idx = colors.findIndex((c) => c.colorName === selectedColor);
    return product.images[idx] ?? product.images[0];
  }, [product, selectedColor, colors]);

  if (!product) return null;

  const variantsForColor = product.variants.filter((v) => v.colorName === selectedColor);
  const matchedVariant = variantsForColor.find((v) => v.size === selectedSize);
  const sizeChart = sizeCharts.find((sc) => sc.categorySlug === product.categorySlug);

  const handleConfirm = () => {
    if (!selectedColor) {
      setError('Pilih warna terlebih dahulu.');
      return;
    }
    if (!selectedSize || !matchedVariant) {
      setError('Pilih ukuran yang tersedia terlebih dahulu.');
      return;
    }
    const available = matchedVariant.stock - matchedVariant.reserved;
    if (available <= 0) {
      setError('Ukuran ini sedang habis. Pilih ukuran lain.');
      return;
    }
    const ok = addToCart(matchedVariant.id, 1, { openCart: intent === 'cart' });
    if (ok) {
      closeVariantPicker();
      if (intent === 'checkout') {
        navigate('/checkout');
      }
    }
  };

  return (
    <>
      <Modal open={Boolean(product)} onClose={closeVariantPicker} title="Pilih Varian Produk">
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <SafeImage
              src={previewImage?.url}
              alt={previewImage?.alt || product.name}
              className="h-20 w-16 rounded-xl object-cover object-top bg-[#F5F5F5] shrink-0"
            />
            <div>
              <p className="text-xs text-[#707070]">{product.collectionLabel}</p>
              <h3 className="font-display text-lg font-semibold text-[#1F1F1F]">{product.name}</h3>
              <p className="text-base font-semibold text-[#1F1F1F] tabular-nums mt-0.5">
                {formatRupiah(matchedVariant?.price ?? product.basePrice)}
              </p>
            </div>
          </div>

          {/* Color Swatches */}
          <div>
            <p className="text-sm font-medium text-[#1F1F1F] mb-2.5">
              Warna: <span className="text-[#707070] font-normal">{selectedColor}</span>
            </p>
            <div className="flex flex-wrap gap-2.5">
              {colors.map((c) => {
                const active = c.colorName === selectedColor;
                return (
                  <button
                    key={c.colorName}
                    type="button"
                    onClick={() => {
                      setSelectedColor(c.colorName);
                      const avail = product.variants.filter(
                        (v) => v.colorName === c.colorName && v.stock - v.reserved > 0
                      );
                      setSelectedSize(avail.length === 1 ? avail[0].size : '');
                      setError(null);
                    }}
                    aria-label={`Pilih warna ${c.colorName}`}
                    aria-pressed={active}
                    className={`min-h-[44px] px-3.5 rounded-full border inline-flex items-center gap-2 text-sm cursor-pointer transition-colors ${
                      active
                        ? 'border-[#1F1F1F] bg-[#F5F5F5] font-medium text-[#1F1F1F]'
                        : 'border-[#E1E1E1] bg-white text-[#4B4B4B] hover:border-[#707070]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: c.colorHex }}
                    />
                    <span>{c.colorName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Chips + Panduan Ukuran */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-[#1F1F1F]">Ukuran</p>
                {matchedVariant && matchedVariant.stock - matchedVariant.reserved <= 3 && (
                  <span className="text-xs font-medium text-[#B26A00]">
                    Sisa {matchedVariant.stock - matchedVariant.reserved}
                  </span>
                )}
              </div>
              {sizeChart && (
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="min-h-[44px] px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1F1F] underline hover:text-[#403F3F] cursor-pointer"
                >
                  <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Panduan Ukuran</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {variantsForColor.map((v) => {
                const avail = v.stock - v.reserved;
                const out = avail <= 0;
                const active = v.size === selectedSize;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={out}
                    onClick={() => {
                      setSelectedSize(v.size);
                      setError(null);
                    }}
                    className={`min-w-[54px] min-h-[44px] px-4 rounded-full border text-sm font-medium transition-colors ${
                      out
                        ? 'border-[#E1E1E1] bg-[#F5F5F5] text-[#CACACA] line-through cursor-not-allowed'
                        : active
                          ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#FAFAFA] cursor-pointer'
                          : 'border-[#E1E1E1] bg-white text-[#1F1F1F] hover:border-[#1F1F1F] cursor-pointer'
                    }`}
                  >
                    {v.size}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#C62828] font-medium">
              {error}
            </p>
          )}

          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <Button variant="primary" fullWidth onClick={handleConfirm}>
              {intent === 'checkout' ? 'Lanjut ke Checkout' : 'Tambah ke Keranjang'}
            </Button>
            <Button variant="secondary" onClick={closeVariantPicker}>
              Batal
            </Button>
          </div>
        </div>
      </Modal>

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        sizeChart={sizeChart}
        isKids={product.categorySlug === 'muslim-anak'}
      />
    </>
  );
}
