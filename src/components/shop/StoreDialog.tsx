import React, { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function StoreDialog({ title, mode, trigger, onClose, onKeyDown, children }: {
  title: string;
  mode: 'sheet' | 'gallery';
  trigger: HTMLElement | null;
  onClose: () => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLDialogElement>) => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const pathname = window.location.pathname;
    const scroll = window.scrollY;
    const x = window.scrollX;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      root.style.overflow = previous;
      if (pathname !== window.location.pathname) return;
      window.scrollTo(x, scroll);
      const fallback = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('main');
      if (fallback && !fallback.hasAttribute('tabindex')) fallback.tabIndex = -1;
      (trigger?.isConnected ? trigger : fallback)?.focus({ preventScroll: true });
    };
  }, [trigger]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (mode === 'sheet' && event.target === event.currentTarget) onClose(); }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key !== 'Tab') return;
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
        )].filter((element) => element.getClientRects().length);
        const first = controls[0];
        const last = controls.at(-1);
        if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
      className={`fixed overscroll-contain border-0 ${mode === 'gallery'
        ? 'inset-0 m-0 h-dvh max-h-dvh w-full max-w-none bg-[#1F1F1F] text-white'
        : 'inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none rounded-t-2xl bg-white text-[#1F1F1F] fazch-popover backdrop:bg-black/50 backdrop:backdrop-blur-[2px] min-[769px]:inset-0 min-[769px]:m-auto min-[769px]:max-w-lg min-[769px]:rounded-2xl'}`}
    >
      <div className={`px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] ${mode === 'gallery' ? 'flex h-full min-h-0 flex-col gap-2' : 'space-y-4'}`}>
        <header className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-display text-xl font-semibold">{title}</h2>
          <button autoFocus type="button" onClick={onClose} aria-label={mode === 'gallery' ? 'Tutup galeri' : 'Tutup'}
            className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-current cursor-pointer ${mode === 'gallery' ? 'hover:bg-white/15' : 'hover:bg-[#F5F5F5]'}`}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
