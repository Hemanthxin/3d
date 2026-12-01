'use client';

import { useEffect } from 'react';

/** Adds `.in` to [data-reveal] elements as they enter the viewport (one-shot). Also runs count-up numbers. */
export default function Reveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const el = e.target as HTMLElement;
          el.classList.add('in');
          io.unobserve(el);
          el.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp);
          if (el.dataset.count) countUp(el);
        });
      },
      { threshold: 0.18, rootMargin: '0px 0px -6% 0px' }
    );
    const scan = () => document.querySelectorAll('[data-reveal]:not(.in)').forEach((el) => io.observe(el));
    scan();
    const t = window.setTimeout(scan, 1500);
    return () => {
      io.disconnect();
      window.clearTimeout(t);
    };
  }, []);
  return null;
}

function countUp(el: HTMLElement) {
  if (el.dataset.counted) return;
  el.dataset.counted = '1';
  const target = parseFloat(el.dataset.count ?? '0');
  const dec = (el.dataset.count ?? '').split('.')[1]?.length ?? 0;
  const start = performance.now();
  const dur = 2000;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - t, 4);
    el.textContent = (target * e).toFixed(dec);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
