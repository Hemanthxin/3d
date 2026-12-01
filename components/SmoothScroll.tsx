'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import { motion, pinProgress, viewProgress, prefersReduced } from '@/lib/motion';

/**
 * Smooth (inertial) scrolling plus one rAF loop that writes a `--p` CSS variable
 * (0 → 1) onto every element marked `data-scroll="pin"` or `data-scroll="view"`.
 * CSS then turns that number into transforms, so most motion needs no JS.
 */
export default function SmoothScroll() {
  useEffect(() => {
    let lenis: Lenis | null = null;
    if (!prefersReduced()) {
      lenis = new Lenis({ lerp: 0.08, smoothWheel: true });
      motion.lenis = lenis;
      if (!motion.ready) lenis.stop();
    }

    let els: HTMLElement[] = [];
    const last = new WeakMap<HTMLElement, number>();
    const collect = () => {
      els = Array.from(document.querySelectorAll<HTMLElement>('[data-scroll]'));
    };
    collect();
    const mo = new MutationObserver(collect);
    mo.observe(document.body, { childList: true, subtree: true });

    let raf = 0;
    const loop = (t: number) => {
      lenis?.raf(t);
      const root = document.documentElement;
      const max = root.scrollHeight - window.innerHeight;
      root.style.setProperty('--page', (max > 0 ? window.scrollY / max : 0).toFixed(4));
      for (const el of els) {
        const p = el.dataset.scroll === 'pin' ? pinProgress(el) : viewProgress(el);
        const prev = last.get(el);
        if (prev === undefined || Math.abs(prev - p) > 0.0005) {
          el.style.setProperty('--p', p.toFixed(4));
          last.set(el, p);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href');
      if (!id || id.length < 2) return;
      const el = document.querySelector<HTMLElement>(id);
      if (!el) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(el, { duration: 2 });
      else el.scrollIntoView();
    };
    document.addEventListener('click', onClick);

    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      lenis?.destroy();
      motion.lenis = null;
      document.removeEventListener('click', onClick);
    };
  }, []);

  return null;
}
