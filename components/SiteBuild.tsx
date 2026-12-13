'use client';

import { useEffect, useRef } from 'react';
import { SITE } from '@/lib/site';
import { pinProgress } from '@/lib/motion';
import type { SiteWorld } from '@/lib/world/site';

/* ════════════════════════════════════════════════════════════════════════════
   3D construction story on the REAL site. The world itself lives in lib/world/.
   Scroll drives: survey → roads → foundations → structure → finish → show home → evening.
   ════════════════════════════════════════════════════════════════════════════ */

const CHAPTERS = [
  { at: 0.0, n: '01', title: 'The Land', body: 'Satellite view of the site at Kadripura, Sonnavadi, beside VR Gold City, just outside Mulbagal.' },
  { at: 0.1, n: '02', title: 'Survey &\nBoundary', body: 'The land is surveyed, plots are marked out, and a compound wall rises around the layout.' },
  { at: 0.22, n: '03', title: 'Roads &\nEntrance', body: '40 ft main road, 30 ft internal roads and a grand entrance arch, all laid before handover.' },
  { at: 0.34, n: '04', title: 'Site &\nFoundation', body: 'Plinths are poured plot by plot on firm red earth: the base for generations.' },
  { at: 0.5, n: '05', title: 'Structure\n& Form', body: 'Columns, slabs and walls rise floor by floor across the community.' },
  { at: 0.68, n: '06', title: 'Finish &\nGreenery', body: 'Roofs, windows, avenue trees, a park and street lights complete the picture.' },
  { at: 0.8, n: '07', title: 'Inside a\nHome', body: 'A G+1 villa broken down: foundation, ground floor, first floor and roof.' },
  { at: 0.9, n: '08', title: 'Welcome\nHome', body: 'Golden hour at MR Golden City. Gates open, lights coming on, your family home.' },
  { at: 0.925, n: '09', title: 'Step\nInside', body: 'Through the front door of a finished MR Golden City home, a bright hall opens into the living space.' },
  { at: 0.97, n: '10', title: 'Your\nLiving Room', body: 'Evening light, warm lamps and room to live: this is the view from your own sofa.' },
];

export default function SiteBuild() {
  const section = useRef<HTMLElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const texts = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const labels = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sec = section.current!;
    const host = wrap.current!;
    const chapterEls = Array.from(texts.current!.querySelectorAll<HTMLElement>('[data-ch]'));
    const labelEls = Array.from(labels.current!.querySelectorAll<HTMLElement>('[data-lv]'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let world: SiteWorld | null = null;
    let dead = false;
    let visible = false;
    let raf = 0;
    let P = 0;
    let prev = 0;
    let active = -1;
    const mouse = { x: 0, y: 0, sx: 0, sy: 0 };

    const onMove = (ev: PointerEvent) => {
      mouse.x = ev.clientX / innerWidth - 0.5;
      mouse.y = ev.clientY / innerHeight - 0.5;
    };
    const onResize = () => world?.resize();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('resize', onResize);

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const target = pinProgress(sec);
      const dt = Math.min(0.1, (time - prev) / 1000);
      prev = time;
      P += (target - P) * (reduced ? 1 : 1 - Math.exp(-dt * 4.2)); // same glide on 60 and 120 Hz screens
      if (Math.abs(target - P) < 0.00005) P = target;

      let ch = 0;
      CHAPTERS.forEach((c, i) => P >= c.at - 0.001 && (ch = i));
      if (ch !== active) {
        active = ch;
        chapterEls.forEach((el, i) => el.classList.toggle('is-active', i === ch));
        sec.dataset.ch = String(ch);
      }
      if (bar.current) bar.current.style.transform = `scaleY(${P})`;
      if (!world) return;

      mouse.sx += (mouse.x - mouse.sx) * 0.04;
      mouse.sy += (mouse.y - mouse.sy) * 0.04;
      world.frame(P, mouse.sx, mouse.sy, reduced ? 0 : time);
      const ex = world.explode();
      labelEls.forEach((el) => {
        const p = world!.label(Number(el.dataset.lv));
        el.style.transform = `translate3d(${Math.min(p.x, host.clientWidth - el.offsetWidth - 10)}px, ${p.y}px, 0)`;
        el.style.opacity = String(ex > 0.5 && p.ok ? (ex - 0.5) * 2 : 0);
      });
    };

    // The 3D world is a separate chunk: fetch it only once the visitor is close to this section.
    const io = new IntersectionObserver(
      ([en]) => {
        visible = en.isIntersecting;
        if (visible && !world && !dead && !raf) {
          raf = requestAnimationFrame(loop);
          import('@/lib/world/site')
            .then(({ createSiteWorld }) => {
              if (dead) return;
              world = createSiteWorld(host, SITE);
              world.ready.then(() => host.classList.add('is-live'));
              if (process.env.NODE_ENV !== 'production') (window as unknown as { __world: SiteWorld }).__world = world;
            })
            .catch(() => host.classList.add('is-fallback'));
        }
      },
      { rootMargin: '120% 0px' }
    );
    io.observe(sec);

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      world?.dispose();
    };
  }, []);

  return (
    <section id="home" ref={section} className="build" data-tone="light">
      <span id="journey" aria-hidden="true" />
      <div className="build__sticky">
        <div ref={wrap} className="build__canvas" aria-hidden="true" />
        <div className="build__shade" />

        <div className="build__head">
          <p className="eyebrow">
            <i /> On the real site · Kadripura, Sonnavadi
          </p>
        </div>

        <div className="build__brand" aria-hidden="false">
          <h1>
            MR <em>Golden</em> City
          </h1>
          <p>Gated residential plots · Mulbagal. Scroll to watch the land become home.</p>
        </div>

        <div ref={labels} className="build__labels" aria-hidden="true">
          {['Foundation & plinth', 'Ground floor', 'First floor', 'Roof & parapet'].map((l, i) => (
            <span key={l} data-lv={i}>
              <i /> {l}
            </span>
          ))}
        </div>

        <div ref={texts} className="story__stages build__stages">
          {CHAPTERS.map((c) => (
            <article key={c.n} className="story__stage" data-ch={c.n}>
              <span className="story__n">{c.n} / {String(CHAPTERS.length).padStart(2, '0')}</span>
              <h2 className="story__title">
                {c.title.split('\n').map((l) => (
                  <span key={l} className="line">
                    <span>{l}</span>
                  </span>
                ))}
              </h2>
              <p className="story__body">{c.body}</p>
            </article>
          ))}
        </div>

        <ol className="story__rail build__rail" aria-hidden="true">
          <span className="story__track">
            <span ref={bar} />
          </span>
          {CHAPTERS.map((c, i) => (
            <li key={c.n} data-i={i}>
              <b>{c.n}</b>
              <span>{c.title.replace('\n', ' ')}</span>
            </li>
          ))}
        </ol>

        <p className="build__note">Artist’s impression on actual satellite imagery of the site. Imagery © Esri, Maxar.</p>
      </div>
    </section>
  );
}
