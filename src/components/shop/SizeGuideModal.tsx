import React, { useState } from 'react';
import type { SizeChart } from '../../types/fazch';
import { recommendSizeFromFit } from '../../utils/format';
import { Modal } from '../ui/Primitives';

export function SizeGuideModal({
  open,
  onClose,
  sizeChart,
  isKids,
}: {
  open: boolean;
  onClose: () => void;
  sizeChart: SizeChart | undefined;
  isKids: boolean;
}) {
  const [tab, setTab] = useState<'table' | 'fit'>('table');
  const [heightCm, setHeightCm] = useState(isKids ? '122' : '172');
  const [weightKg, setWeightKg] = useState(isKids ? '22' : '68');

  if (!sizeChart) return null;

  const parsedH = Number(heightCm);
  const parsedW = Number(weightKg);
  const recommended =
    parsedH >= 80 && parsedH <= 210 && parsedW >= 10 && parsedW <= 140
      ? recommendSizeFromFit(parsedH, parsedW, isKids)
      : null;

  return (
    <Modal open={open} onClose={onClose} title={sizeChart.title} maxWidthClass="max-w-2xl">
      <div className="space-y-5">
        {/* Segmented Control: Table vs Fit Finder (R8.7 & R8.9) */}
        <div className="inline-flex items-center gap-1 p-1 bg-[#F5F5F5] rounded-full">
          <button
            type="button"
            onClick={() => setTab('table')}
            className={`min-h-[44px] px-4 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              tab === 'table'
                ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
            }`}
          >
            Tabel Ukuran (cm)
          </button>
          <button
            type="button"
            onClick={() => setTab('fit')}
            className={`min-h-[44px] px-4 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              tab === 'fit'
                ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
            }`}
          >
            Cek Rekomendasi Ukuran
          </button>
        </div>

        {tab === 'table' ? (
          <>
            <p className="text-sm text-[#4B4B4B] leading-relaxed">{sizeChart.note}</p>
            <div className="overflow-x-auto border border-[#E1E1E1] rounded-xl">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F5F5F5] border-b border-[#E1E1E1] text-[#1F1F1F]">
                    <th className="py-3 px-4 font-semibold">Ukuran</th>
                    <th className="py-3 px-4 font-semibold">Lebar Dada</th>
                    <th className="py-3 px-4 font-semibold">Panjang Baju</th>
                    <th className="py-3 px-4 font-semibold">Lebar Bahu</th>
                    <th className="py-3 px-4 font-semibold">Tinggi Badan</th>
                    <th className="py-3 px-4 font-semibold">Berat Badan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E1E1] tabular-nums">
                  {sizeChart.rows.map((row) => (
                    <tr key={row.size} className="hover:bg-[#FAFAFA]">
                      <td className="py-3 px-4 font-semibold text-[#1F1F1F]">{row.size}</td>
                      <td className="py-3 px-4 text-[#4B4B4B]">{row.chestCm}</td>
                      <td className="py-3 px-4 text-[#4B4B4B]">{row.lengthCm}</td>
                      <td className="py-3 px-4 text-[#4B4B4B]">{row.shoulderCm}</td>
                      <td className="py-3 px-4 text-[#4B4B4B]">{row.recommendedHeightCm}</td>
                      <td className="py-3 px-4 text-[#4B4B4B]">{row.recommendedWeightKg}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-[#4B4B4B]">
              Masukkan tinggi dan berat badan untuk melihat saran ukuran dari tabel ukuran FAZCH.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="fit-height" className="block text-sm font-medium text-[#1F1F1F] mb-1.5">
                  Tinggi Badan (cm)
                </label>
                <input
                  id="fit-height"
                  name="heightCm"
                  type="number"
                  inputMode="numeric"
                  min={80}
                  max={210}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#EEEEEE] text-[#1F1F1F] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="fit-weight" className="block text-sm font-medium text-[#1F1F1F] mb-1.5">
                  Berat Badan (kg)
                </label>
                <input
                  id="fit-weight"
                  name="weightKg"
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={140}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#EEEEEE] text-[#1F1F1F] tabular-nums"
                />
              </div>
            </div>
            {recommended && (
              <div className="p-4 rounded-xl bg-[#F5F5F5] border border-[#E1E1E1]">
                <p className="text-xs text-[#707070] mb-1">Rekomendasi Ukuran FAZCH</p>
                <p className="font-display text-2xl font-bold text-[#1F1F1F]">Size {recommended}</p>
                <p className="text-xs text-[#4B4B4B] mt-1">
                  Bila kamu lebih suka potongan longgar, pertimbangkan naik 1 ukuran.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
