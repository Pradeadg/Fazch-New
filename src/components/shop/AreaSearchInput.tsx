import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, X } from 'lucide-react';
import type { ShippingArea } from '../../types/fazch';

export function AreaSearchInput({
  id = 'area-search-input',
  label = 'Kecamatan / Kota / Kode Pos',
  selectedLabel,
  error,
  onSelect,
  compact = false,
}: {
  id?: string;
  label?: string;
  selectedLabel: string;
  error?: string;
  onSelect: (area: ShippingArea | null) => void;
  compact?: boolean;
}) {
  const [query, setQuery] = useState(selectedLabel);
  const [results, setResults] = useState<ShippingArea[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetchErr, setFetchErr] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(selectedLabel);
  }, [selectedLabel]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFetchErr(null);
      try {
        const res = await fetch(`/api/shipping/areas?q=${encodeURIComponent(query.trim())}`);
        if (!res.ok) throw new Error('Area search failed');
        const data = (await res.json()) as { areas: ShippingArea[] };
        setResults(data.areas);
      } catch {
        setFetchErr('Gagal memuat daftar area. Periksa koneksi Anda.');
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, open]);

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[#4B4B4B] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <MapPin
          className="h-4 w-4 text-[#707070] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={id}
          name={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={query}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            if (!e.target.value.trim()) onSelect(null);
          }}
          placeholder="Ketik kecamatan, kota, atau kode pos (mis. Kebayoran, Bandung, 40114)…"
          className={`w-full ${
            compact ? 'h-11 text-xs sm:text-sm' : 'h-11 text-sm'
          } pl-10 pr-12 rounded-full bg-white text-[#1F1F1F] placeholder:text-[#707070] border transition-colors ${
            error
              ? 'border-[#C62828]'
              : 'border-[#E1E1E1] focus:border-[#1F1F1F]'
          }`}
        />
        {loading ? (
          <Loader2
            className="h-4 w-4 text-[#707070] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        ) : query ? (
          <button
            type="button"
            aria-label="Hapus area tujuan"
            onClick={() => {
              setQuery('');
              onSelect(null);
              setOpen(true);
            }}
            className="h-11 w-11 rounded-full inline-flex items-center justify-center text-[#707070] hover:bg-black/5 absolute right-0 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-[#C62828]">
          {error}
        </p>
      )}

      {open && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-[#E1E1E1] rounded-xl fazch-popover max-h-64 overflow-y-auto overscroll-contain divide-y divide-[#E1E1E1]"
        >
          {fetchErr ? (
            <p className="p-3.5 text-xs text-[#C62828]">{fetchErr}</p>
          ) : results.length === 0 ? (
            <p className="p-3.5 text-xs text-[#707070]">
              Area tidak ditemukan. Coba ketik nama kota besar atau kode pos.
            </p>
          ) : (
            results.map((area) => (
              <button
                key={area.code}
                type="button"
                role="option"
                onClick={() => {
                  setQuery(area.label);
                  setOpen(false);
                  onSelect(area);
                }}
                className="w-full min-h-[44px] px-4 py-2.5 text-left hover:bg-[#F5F5F5] transition-colors cursor-pointer flex flex-col justify-center"
              >
                <span className="text-sm font-medium text-[#1F1F1F]">
                  {area.district}, {area.city}
                </span>
                <span className="text-xs text-[#707070]">
                  {area.province} · Kode Pos {area.postalCode}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
