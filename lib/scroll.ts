// Shared mutable state between the DOM (scroll) and the WebGL scene.
// Plain objects avoid React re-renders on every scroll/frame tick.

export const scroll = {
  /** 0 → top of page, 1 → bottom */
  progress: 0,
};

export const sceneState = {
  /** smoothed scroll progress used by the camera */
  p: 0,
  /** 0 = above the clouds (day), 1 = below the clouds (dusk) */
  mix: 0,
  ready: false,
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Small deterministic RNG so the city/clouds look the same on every load. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
