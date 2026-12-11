import { useCallback, useEffect, useState } from 'react';

/**
 * The rendered width of an element, in CSS pixels (ResizeObserver). Charts use it as their viewBox width so one SVG
 * unit is one pixel: a wider page gets a wider layout, never bigger text. `min` is the narrowest layout; below it the
 * chart scales down as before. Returns [ref, width]: attach `ref` to the element (a callback ref, so it also works
 * when the element mounts after data loads). Before the first measure, or without ResizeObserver, width is `min`.
 */
export function useWidth(min) {
  const [el, setEl] = useState(null);
  const [w, setW] = useState(min);
  const ref = useCallback((node) => setEl(node), []);
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(min, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el, min]);
  return [ref, w];
}
