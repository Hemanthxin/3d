'use client';

import { useEffect, useState } from 'react';
import { motion } from '@/lib/motion';

const PRELOAD = ['/img/night.jpg', '/img/stage-1.jpg', '/img/stage-2.jpg', '/img/stage-3.jpg', '/img/villa-d.jpg'];
const WORD = 'GOLDEN CITY';

export default function Loader() {
  const [pct, setPct] = useState(0);
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('is-loading');
    window.scrollTo(0, 0);

    let loaded = 0;
    PRELOAD.forEach((src) => {
      const img = new Image();
      img.onload = img.onerror = () => (loaded += 1);
      img.src = src;
    });

    const start = performance.now();
    let v = 0;
    let raf = 0;
    let t1 = 0;
    let t2 = 0;
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      const real = loaded / PRELOAD.length;
      const target = Math.min(real * 100, t < 1.6 ? t * 55 : 100, t > 9 ? 100 : 99.99);
      v += (Math.max(target, t > 9 ? 100 : 0) - v) * 0.06;
      setPct(Math.round(v));
      if (v > 99.5 && t > 2) {
        setPct(100);
        t1 = window.setTimeout(() => {
          setDone(true);
          root.classList.remove('is-loading');
          root.classList.add('is-ready');
          motion.ready = true;
          motion.lenis?.start();
        }, 350);
        t2 = window.setTimeout(() => setGone(true), 2200);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (gone) return null;

  return (
    <div className={`loader ${done ? 'loader--done' : ''}`} role="status" aria-live="polite" aria-label={`Loading ${pct}%`}>
      <div className="loader__panel loader__panel--a" />
      <div className="loader__panel loader__panel--b" />
      <div className="loader__inner">
        <p className="loader__word" aria-hidden="true">
          {WORD.split('').map((c, i) => (
            <span key={i} style={{ animationDelay: `${0.15 + i * 0.07}s` }}>
              {c === ' ' ? ' ' : c}
            </span>
          ))}
        </p>
        <span className="loader__rule">
          <span style={{ transform: `scaleX(${pct / 100})` }} />
        </span>
        <div className="loader__meta">
          <span>MR · Mulbagal</span>
          <span className="loader__pct">{String(pct).padStart(3, '0')}%</span>
        </div>
      </div>
    </div>
  );
}
