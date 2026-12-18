import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  hash: string;
  searchParams: URLSearchParams;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  setQueryParams: (updates: Record<string, string | null | undefined>, replace?: boolean) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function scrollToTopInstant() {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
}

function scrollToHashOrTop(hash: string) {
  if (typeof window === 'undefined') return;
  if (hash && hash.length > 1) {
    let id: string;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      scrollToTopInstant();
      return;
    }
    window.requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (target) {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      } else {
        scrollToTopInstant();
      }
    });
    return;
  }
  scrollToTopInstant();
  window.requestAnimationFrame(() => scrollToTopInstant());
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
    hash: typeof window !== 'undefined' ? window.location.hash : '',
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll to top (or #hash target) strictly after React commits the new route DOM
  useLayoutEffect(() => {
    scrollToHashOrTop(locationState.hash);
  }, [locationState.pathname, locationState.hash]);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    if (options?.replace) {
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } else {
      window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
    const sameRouteAndHash =
      url.pathname === window.location.pathname && url.hash === window.location.hash;
    setLocationState({ pathname: url.pathname, search: url.search, hash: url.hash });
    if (sameRouteAndHash) {
      scrollToHashOrTop(url.hash);
    }
  }, []);

  const setQueryParams = useCallback(
    (updates: Record<string, string | null | undefined>, replace = true) => {
      const next = new URLSearchParams(window.location.search);
      for (const [key, val] of Object.entries(updates)) {
        if (val === null || val === undefined || val === '') {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      }
      const queryStr = next.toString();
      const hash = window.location.hash;
      const target = `${window.location.pathname}${queryStr ? `?${queryStr}` : ''}${hash}`;
      if (replace) {
        window.history.replaceState({}, '', target);
      } else {
        window.history.pushState({}, '', target);
      }
      setLocationState({
        pathname: window.location.pathname,
        search: queryStr ? `?${queryStr}` : '',
        hash,
      });
      if ('hal' in updates) {
        window.requestAnimationFrame(() => scrollToTopInstant());
      }
    },
    []
  );

  const searchParams = new URLSearchParams(locationState.search);

  return (
    <RouterContext.Provider
      value={{
        pathname: locationState.pathname,
        search: locationState.search,
        hash: locationState.hash,
        searchParams,
        navigate,
        setQueryParams,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}

export function Link({
  to,
  children,
  className,
  onClick,
  ariaLabel,
  ...rest
}: Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: string;
  ariaLabel?: string;
}) {
  const { navigate } = useRouter();
  return (
    <a
      href={to}
      aria-label={ariaLabel}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onClick?.(e);
        navigate(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
