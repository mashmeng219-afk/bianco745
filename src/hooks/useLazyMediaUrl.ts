import { useEffect, useRef, useState } from 'react';
import {
  getCachedFsMediaUrl,
  isFsMediaRef,
  MediaVariant,
  resolveFsMediaUrl,
} from '../firebase/mediaStore';

interface UseLazyMediaOptions {
  variant?: MediaVariant;
  /** When true, waits until the attached ref is near the viewport before fetching from Firestore. */
  lazy?: boolean;
  rootMargin?: string;
}

/**
 * Resolves `fsmedia:{id}` references lazily and uses persistent IndexedDB + memory cache.
 * Non-fsmedia URLs (regular paths, http URLs, data URLs) pass through immediately.
 */
export function useLazyMediaUrl<T extends HTMLElement = HTMLDivElement>(
  src: string | null | undefined,
  options?: UseLazyMediaOptions
): {
  url: string | null;
  loading: boolean;
  ref: React.RefObject<T | null>;
} {
  const variant: MediaVariant = options?.variant ?? 'full';
  const lazy = options?.lazy ?? false;
  const rootMargin = options?.rootMargin ?? '240px';
  const ref = useRef<T | null>(null);

  const isRef = isFsMediaRef(src);
  const initialUrl = !src ? null : isRef ? getCachedFsMediaUrl(src, variant) : src;

  const [url, setUrl] = useState<string | null>(initialUrl);
  const [loading, setLoading] = useState<boolean>(Boolean(isRef && !initialUrl));
  const [inView, setInView] = useState<boolean>(!lazy);

  useEffect(() => {
    if (!lazy) {
      setInView(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lazy, rootMargin, src]);

  useEffect(() => {
    let alive = true;
    if (!src) {
      setUrl(null);
      setLoading(false);
      return;
    }
    if (!isFsMediaRef(src)) {
      setUrl(src);
      setLoading(false);
      return;
    }
    const cached = getCachedFsMediaUrl(src, variant);
    if (cached) {
      setUrl(cached);
      setLoading(false);
      return;
    }
    if (!inView) {
      setLoading(true);
      return;
    }
    setLoading(true);
    resolveFsMediaUrl(src, { variant })
      .then((resolved) => {
        if (!alive) return;
        setUrl(resolved);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setUrl(null);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [src, variant, inView]);

  return { url, loading, ref };
}

/**
 * Simple value-only lazy resolver for components that do not need an observer ref.
 */
export function useResolvedFsMedia(
  src: string | null | undefined,
  variant: MediaVariant = 'full'
): string | null {
  const { url } = useLazyMediaUrl(src, { variant, lazy: false });
  return url;
}
