/** True when the OS asks for reduced motion. Safe where `matchMedia` does not exist (jsdom, old WebViews). */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
