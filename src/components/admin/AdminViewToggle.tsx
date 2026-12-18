import React from 'react';
import { LayoutGrid, List } from 'lucide-react';

export type AdminViewMode = 'list' | 'card';

export function AdminViewToggle({
  value,
  onChange,
  label = 'Tampilan daftar atau kartu',
}: {
  value: AdminViewMode;
  onChange: (mode: AdminViewMode) => void;
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center rounded-full border border-[#E1E1E1] bg-white p-1 shrink-0"
    >
      <button
        type="button"
        aria-pressed={value === 'list'}
        onClick={() => onChange('list')}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F] ${
          value === 'list'
            ? 'bg-[#1F1F1F] text-[#FAFAFA]'
            : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
        }`}
      >
        <List className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Daftar</span>
      </button>
      <button
        type="button"
        aria-pressed={value === 'card'}
        onClick={() => onChange('card')}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F] ${
          value === 'card'
            ? 'bg-[#1F1F1F] text-[#FAFAFA]'
            : 'text-[#4B4B4B] hover:text-[#1F1F1F]'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kartu</span>
      </button>
    </div>
  );
}
