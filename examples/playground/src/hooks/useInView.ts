import { useEffect, useState, type RefObject } from 'react';

/** A `rootMargin` for work that should start a little before its element scrolls onto the screen. */
export const NEAR_VIEWPORT_MARGIN = '400px';

/**
 * Returns whether the element is in the viewport. `rootMargin` extends the
 * viewport's edges (e.g. '400px'), so that the element counts as in view a little
 * before it scrolls onto the screen.
 */
export function useInView(ref: RefObject<Element | null>, rootMargin = '0px'): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // without IntersectionObserver we can't tell, so we treat the element as always in view
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return inView;
}

/** Returns whether the element has been in the viewport yet. Once it has, this stays true. */
export function useHasBeenInView(ref: RefObject<Element | null>, rootMargin = '0px'): boolean {
  const inView = useInView(ref, rootMargin);
  const [hasBeenInView, setHasBeenInView] = useState(false);

  useEffect(() => {
    if (inView) setHasBeenInView(true);
  }, [inView]);

  return hasBeenInView;
}
