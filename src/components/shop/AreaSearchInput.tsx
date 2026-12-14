import React, { useEffect, useId, useRef, useState } from 'react';
import { Loader2, MapPin, X } from 'lucide-react';
import type { ShippingArea } from '../../types/fazch';

export function AreaSearchInput({
  id,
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
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listboxId = `${inputId}-listbox`;
  const [draft, setDraft] = useState('');
  const query = selectedLabel || draft;
  const [search, setSearch] = useState<{ query: string; areas: ShippingArea[]; failed?: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeOptionRef = useRef<HTMLDivElement>(null);

  // A selection made in another surface (e.g. the cart) replaces this draft.
  if (selectedLabel && draft) setDraft('');

  const currentSearch = search?.query === query ? search : null;
  const results = currentSearch?.areas ?? [];
  const loading = open && !currentSearch;
  const activeArea = open && activeIndex !== null ? results.at(activeIndex) : undefined;
  const optionId = (area: ShippingArea) => `${listboxId}-${area.code}`;
  const activeId = activeArea ? optionId(activeArea) : undefined;

  useEffect(() => {
    if (activeId) activeOptionRef.current?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/shipping/areas?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Area search failed');
        const data = (await res.json()) as { areas: ShippingArea[] };
        if (!controller.signal.aborted) setSearch({ query, areas: data.areas });
      } catch {
        if (!controller.signal.aborted) setSearch({ query, areas: [], failed: true });
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const close = () => {
    setOpen(false);
    setActiveIndex(null);
    setSearch(null);
  };

  const choose = (area: ShippingArea) => {
    setDraft('');
    close();
    onSelect(area);
  };

  const edit = (value: string) => {
    setDraft(value);
    setSearch(null);
    setActiveIndex(null);
    setOpen(true);
    if (selectedLabel && value !== selectedLabel) onSelect(null);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        setOpen(true);
        const down = event.key === 'ArrowDown';
        const index = activeArea ? results.indexOf(activeArea) : -1;
        const nextIndex = down ? Math.min(results.length - 1, index + 1) : Math.max(0, index - 1);
        setActiveIndex(activeArea ? nextIndex : down ? 0 : -1);
        break;
      }
      case 'Enter':
        if (open) {
          event.preventDefault();
          if (activeArea) choose(activeArea);
        }
        break;
      case 'Escape':
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        break;
    }
  };

  const message = error || (!selectedLabel && draft.trim() ? 'Pilih area tujuan dari hasil pencarian.' : '');

  return (
    <div className="relative">
      {label && (
        <label
          htmlFor={inputId}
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
          ref={inputRef}
          id={inputId}
          name={inputId}
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={query}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          aria-describedby={message ? `${inputId}-message` : undefined}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={close}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ketik kecamatan, kota, atau kode pos (mis. Kebayoran, Bandung, 40114)…"
          className={`w-full ${
            compact ? 'h-11 text-xs sm:text-sm' : 'h-11 text-sm'
          } pl-10 pr-12 rounded-xl bg-white text-[#1F1F1F] placeholder:text-[#707070] border transition-colors ${
            error
              ? 'border-[#C62828]'
              : 'border-[#D9D9D9] focus:border-[#1F1F1F]'
          }`}
        />
        {loading && !query && (
          <Loader2
            className="h-4 w-4 text-[#707070] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        )}
        {query && (
          <button
            type="button"
            aria-label="Hapus area tujuan"
            onClick={() => {
              inputRef.current?.focus();
              edit('');
            }}
            className="h-11 w-11 rounded-full inline-flex items-center justify-center text-[#707070] hover:bg-black/5 absolute right-0 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {message && (
        <p id={`${inputId}-message`} role={error ? 'alert' : 'status'} className={`mt-1.5 text-xs ${error ? 'text-[#C62828]' : 'text-[#707070]'}`}>
          {message}
        </p>
      )}

      {open && (
        <div
          className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-[#E1E1E1] rounded-xl fazch-popover max-h-64 overflow-y-auto overscroll-contain"
        >
          <div id={listboxId} role="listbox" aria-label={label || 'Area tujuan'} aria-busy={loading} className="divide-y divide-[#E1E1E1]">
            {results.map((area) => (
              <div
                ref={activeArea === area ? activeOptionRef : undefined}
                key={area.code}
                id={optionId(area)}
                role="option"
                aria-selected={activeArea === area}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(area)}
                className={`w-full min-h-[44px] px-4 py-2.5 text-left hover:bg-[#F5F5F5] transition-colors cursor-pointer flex flex-col justify-center ${activeArea === area ? 'bg-[#F5F5F5]' : ''}`}
              >
                <span className="text-sm font-medium text-[#1F1F1F]">
                  {area.district}, {area.city}
                </span>
                <span className="text-xs text-[#707070]">
                  {area.province} · Kode Pos {area.postalCode}
                </span>
              </div>
            ))}
          </div>
          {results.length === 0 && (
            <p role="status" className={`p-3.5 text-xs ${currentSearch?.failed ? 'text-[#C62828]' : 'text-[#707070]'}`}>
              {loading ? 'Mencari area tujuan…' : currentSearch?.failed
                ? 'Gagal memuat daftar area. Periksa koneksi kamu.'
                : 'Area tidak ditemukan. Coba ketik nama kota besar atau kode pos.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
