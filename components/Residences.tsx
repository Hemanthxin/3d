'use client';

import { useEffect, useRef } from 'react';
import { RESIDENCES } from '@/lib/site';

/** Pinned section: vertical scroll moves a row of large residence cards sideways. */
export default function Residences() {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fit = () => {
      const s = section.current,
        t = track.current;
      if (!s || !t) return;
      if (window.innerWidth < 760) {
        s.style.height = '';
        s.style.removeProperty('--dist');
        return;
      }
      const dist = Math.max(0, t.scrollWidth - window.innerWidth);
      s.style.setProperty('--dist', `${dist}px`);
      s.style.height = `${window.innerHeight + dist}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (track.current) ro.observe(track.current);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, []);

  return (
    <section id="residences" ref={section} className="residences" data-scroll="pin" data-tone="light">
      <div className="residences__sticky">
        <div ref={track} className="residences__track">
          <div className="residences__intro">
            <p className="eyebrow">
              <i /> Collection
            </p>
            <h2 className="display">
              Choose your <em>plot.</em>
            </h2>
            <p className="muted">
              Four plot sizes, from a first home to a corner villa. Every plot faces a blacktop road, with water and power
              at the boundary.
            </p>
            <span className="residences__hint">
              Keep scrolling <i>→</i>
            </span>
          </div>
          {RESIDENCES.map((r) => (
            <article key={r.n} className="res-card" data-cursor="View">
              <div className="res-card__img" style={{ backgroundImage: `url(${r.img})` }} />
              <div className="res-card__shade" />
              <span className="res-card__n">{r.n}</span>
              <div className="res-card__body">
                <h3 className="serif">{r.name}</h3>
                <p>{r.size}</p>
                <div className="res-card__tags">
                  {r.tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              </div>
              <div className="res-card__price glass-card">
                <small>Starting</small>
                <strong>{r.price}</strong>
              </div>
            </article>
          ))}
          <div className="residences__end">
            <p className="serif">
              Not sure which plot <em>fits?</em>
            </p>
            <a href="#plans" className="btn btn--gold" data-cursor="Layout">
              See the layout plan →
            </a>
            <small>Images show homes that can be built on each plot size.</small>
          </div>
        </div>
      </div>
    </section>
  );
}
