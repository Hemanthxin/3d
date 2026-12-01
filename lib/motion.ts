// Shared helpers for scroll-driven motion.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/** Progress of a tall "pinned" section: 0 when its top hits the viewport top, 1 when its bottom hits the viewport bottom. */
export function pinProgress(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const span = r.height - window.innerHeight;
  return span > 0 ? clamp(-r.top / span) : 0;
}

/** Progress of an element passing through the viewport: 0 as it enters at the bottom, 1 as it leaves at the top. */
export function viewProgress(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  return clamp((vh - r.top) / (vh + r.height));
}

type LenisLike = { scrollTo: (t: HTMLElement | number, o?: object) => void; stop: () => void; start: () => void };

export const motion: { lenis: LenisLike | null; ready: boolean } = { lenis: null, ready: false };

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
