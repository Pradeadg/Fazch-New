import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { parseVersionedPayload } from '../utils/format';

const STORAGE_VERSION = 1;
const STORAGE_PREFIX = 'fazch:v1:';

export const FAZCH_STORAGE_KEYS = {
  cart: `${STORAGE_PREFIX}cart`,
  wishlist: `${STORAGE_PREFIX}wishlist`,
  recent: `${STORAGE_PREFIX}recent`,
  checkout: `${STORAGE_PREFIX}checkout`,
} as const;

export function clearAllFazchLocalData(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    Object.values(FAZCH_STORAGE_KEYS).forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // Graceful degradation when storage is blocked (R11.7)
  }
}

export function useLocalStore<T>(
  key: keyof typeof FAZCH_STORAGE_KEYS,
  initialValue: T,
  debounceMs = 350
): [T, (updater: T | ((prev: T) => T)) => void, () => void] {
  const storageKey = FAZCH_STORAGE_KEYS[key];
  const initialRef = useRef(initialValue);

  const [state, setState] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const raw = window.localStorage.getItem(storageKey);
      return parseVersionedPayload(raw, STORAGE_VERSION, initialValue);
    } catch {
      return initialValue;
    }
  });

  const timerRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    const persist = () => {
      try {
        const envelope = {
          version: STORAGE_VERSION,
          updatedAt: new Date().toISOString(),
          data: state,
        };
        window.localStorage.setItem(storageKey, JSON.stringify(envelope));
      } catch {
        // Ignore quota / private browsing errors (R11.7)
      }
    };
    if (debounceMs === 0) {
      persist();
      return;
    }
    timerRef.current = window.setTimeout(persist, debounceMs);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [state, storageKey, debounceMs]);

  const reset = useCallback(() => {
    setState(initialRef.current);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
  }, [storageKey]);

  return [state, setState, reset];
}
