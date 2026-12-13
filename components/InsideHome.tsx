'use client';

import { useEffect, useRef } from 'react';
import { pinProgress, clamp } from '@/lib/motion';

/* Act III: a walk through the finished home. Each room opens like a doorway: the next room
   grows out of the middle of the current one while that one rushes past the camera. */
const ROOMS = [
  { img: '/img/in-stair.jpg', title: 'Step inside', note: 'Entrance & staircase' },
  { img: '/img/in-living.jpg', title: 'The living room', note: 'East-facing, Vastu-aligned' },
  { img: '/img/in-lounge.jpg', title: 'The family lounge', note: 'Space for every evening together' },
  { img: '/img/in-salon.jpg', title: 'The dining salon', note: 'Open to light and garden' },
  { img: '/img/in-bed.jpg', title: 'The master bedroom', note: 'Your design, your budget' },
  { img: '/img/in-bath.jpg', title: 'The spa bath', note: 'Quiet, bright, finished' },
];

const smooth = (t: number) => t * t * (3 - 2 * t);

export default function InsideHome() {
  const section = useRef<HTMLElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const copy = useRef<(HTMLElement | null)[]>([]);
  const bar = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const sec = section.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let P = 0;
    let prev = performance.now();
    let on = false;
    const io = new IntersectionObserver(([e]) => (on = e.isIntersecting), { rootMargin: '20% 0px' });
    io.observe(sec);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!on) return;
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const target = pinProgress(sec);
      P += (target - P) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
      const T = P * ROOMS.length; // 0 .. 6
      let current = 0;
      layers.current.forEach((el, i) => {
        if (!el) return;
        const d = T - i; // <0 not yet, 0..1 current, >1 passed
        let scale: number, opacity: number;
        if (d < -1) { scale = 0.55; opacity = 0; }
        else if (d < 0) {
          // arriving: grows from the doorway in the previous room's centre
          const k = smooth(clamp(d + 1));
          scale = 0.55 + 0.45 * k;
          opacity = k;
        } else {
          // current: slow push in, then rush past and fade
          const k = clamp(d);
          const rush = smooth(clamp((d - 0.62) / 0.38));
          scale = 1 + 0.1 * k + 1.1 * rush;
          opacity = 1 - rush;
        }
        if (d >= 0 && d < 1) current = i;
        el.style.opacity = String(opacity);
        el.style.transform = `scale(${scale.toFixed(4)})`;
        el.style.zIndex = String(i);
        el.style.visibility = opacity < 0.003 ? 'hidden' : 'visible';
      });
      copy.current.forEach((el, i) => el?.classList.toggle('is-active', i === Math.min(current, ROOMS.length - 1)));
      if (bar.current) bar.current.style.transform = `scaleX(${clamp(P)})`;
      if (count.current) count.current.textContent = `${String(Math.min(current, ROOMS.length - 1) + 1).padStart(2, '0')} / ${String(ROOMS.length).padStart(2, '0')}`;
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  return (
    <section id="inside" ref={section} className="inside" data-tone="light">
      <div className="inside__sticky">
        <div className="inside__stage" aria-hidden="true">
          {ROOMS.map((r, i) => (
            <div
              key={r.img}
              ref={(el) => {
                layers.current[i] = el;
              }}
              className="inside__layer"
              style={{ backgroundImage: `url(${r.img})`, visibility: i === 0 ? 'visible' : 'hidden', opacity: i === 0 ? 1 : 0 }}
            />
          ))}
        </div>
        <div className="inside__shade" />

        <p className="eyebrow inside__eyebrow">
          <i /> Act III · Inside your home
        </p>

        {ROOMS.map((r, i) => (
          <article
            key={r.title}
            ref={(el) => {
              copy.current[i] = el;
            }}
            className={`inside__copy ${i === 0 ? 'is-active' : ''}`}
          >
            <h2>
              {r.title.split(' ').map((w, n) => (
                <span key={n} style={{ transitionDelay: `${n * 70}ms` }}>
                  {w}&nbsp;
                </span>
              ))}
            </h2>
            <p>{r.note}</p>
          </article>
        ))}

        <div className="inside__meter" aria-hidden="true">
          <span ref={count}>01 / 06</span>
          <i>
            <b ref={bar} />
          </i>
        </div>
        <p className="inside__note">Representative interiors of homes that can be built on these plots.</p>
      </div>
    </section>
  );
}
