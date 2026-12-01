'use client';

import { useMemo, useState } from 'react';

type Status = 'available' | 'booked' | 'sold';
type Plot = { id: number; x: number; y: number; w: number; h: number; size: string; facing: string; status: Status };

// Deterministic pseudo-random so the plan looks the same on every load.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/**
 * Illustrative layout plan: rows of plots between roads, with a park and entrance.
 * Replace with the client's approved layout (SVG export from the surveyor's CAD file is ideal).
 */
function buildPlots(): Plot[] {
  const r = rng(42);
  const plots: Plot[] = [];
  let id = 1;
  const rows = [
    { y: 6, h: 14, facing: 'North' },
    { y: 20, h: 14, facing: 'South' },
    { y: 42, h: 14, facing: 'North' },
    { y: 56, h: 14, facing: 'South' },
    { y: 78, h: 14, facing: 'North' },
  ];
  rows.forEach((row, ri) => {
    let x = 6;
    while (x < 154) {
      if (ri >= 3 && x > 104 && x < 150) {
        x = 150; // park block
        continue;
      }
      const big = r() > 0.72;
      const w = big ? 12 : 8;
      if (x + w > 154) break;
      const s = r();
      plots.push({
        id: id++,
        x,
        y: row.y,
        w,
        h: row.h,
        size: big ? '40 × 60' : r() > 0.5 ? '30 × 40' : '30 × 50',
        facing: row.facing,
        status: s > 0.78 ? 'sold' : s > 0.62 ? 'booked' : 'available',
      });
      x += w;
    }
  });
  return plots;
}

export default function LayoutPlan() {
  const plots = useMemo(buildPlots, []);
  const [hover, setHover] = useState<Plot | null>(null);
  const counts = plots.reduce((a, p) => ((a[p.status] = (a[p.status] ?? 0) + 1), a), {} as Record<Status, number>);

  return (
    <section id="plans" className="plans" data-tone="light">
      <div className="plans__copy" data-reveal>
        <p className="eyebrow">
          <i /> Layout plan
        </p>
        <h2 className="display display--sm">
          Pick your <em>plot.</em>
        </h2>
        <p className="muted">
          Tap or hover over any plot to see its size, facing and availability. Corner and park-facing plots go first.
        </p>
        <dl className="plans__facts">
          <div>
            <dt>Available</dt>
            <dd className="c-available">{counts.available ?? 0}</dd>
          </div>
          <div>
            <dt>Booked</dt>
            <dd className="c-booked">{counts.booked ?? 0}</dd>
          </div>
          <div>
            <dt>Sold</dt>
            <dd className="c-sold">{counts.sold ?? 0}</dd>
          </div>
        </dl>
        <div className="plans__hover glass-card" aria-live="polite">
          {hover ? (
            <>
              <strong className="serif">Plot No. {hover.id}</strong>
              <span>
                {hover.size} ft · {hover.facing} facing
              </span>
              <b className={`c-${hover.status}`}>{hover.status}</b>
            </>
          ) : (
            <span>Tap a plot on the plan to see its details →</span>
          )}
        </div>
        <a href="#contact" className="btn btn--gold" data-cursor="Book">
          Hold a plot for site visit →
        </a>
      </div>

      <div className="plans__sheet" data-reveal>
        <svg viewBox="0 0 160 98" className="layout" role="img" aria-label="Illustrative layout plan of MR Golden City">
          <rect x="0" y="0" width="160" height="98" rx="3" className="layout__ground" />
          {/* roads */}
          <rect x="0" y="34" width="160" height="8" className="layout__road" />
          <rect x="0" y="70" width="160" height="8" className="layout__road" />
          <rect x="0" y="0" width="6" height="98" className="layout__road" />
          <rect x="154" y="0" width="6" height="98" className="layout__road" />
          <line x1="0" y1="38" x2="160" y2="38" className="layout__lane" />
          <line x1="0" y1="74" x2="160" y2="74" className="layout__lane" />
          <text x="80" y="39.2" className="layout__roadlabel">40 FT MAIN ROAD</text>
          <text x="80" y="75.2" className="layout__roadlabel">30 FT ROAD</text>
          {/* park */}
          <rect x="106" y="43" width="46" height="26" rx="2" className="layout__park" />
          {Array.from({ length: 14 }).map((_, i) => (
            <circle key={i} cx={110 + (i % 7) * 6.4} cy={48 + Math.floor(i / 7) * 14} r="2" className="layout__tree" />
          ))}
          <text x="129" y="57.5" className="layout__parklabel">PARK & PLAY AREA</text>
          {/* plots */}
          {plots.map((p, i) => (
            <g
              key={p.id}
              className={`layout__plot is-${p.status} ${hover?.id === p.id ? 'is-hover' : ''}`}
              style={{ ['--d' as string]: `${i * 12}ms` }}
              onMouseEnter={() => setHover(p)}
              onFocus={() => setHover(p)}
              onClick={() => setHover(p)}
              tabIndex={0}
              role="button"
              aria-label={`Plot ${p.id}, ${p.size} feet, ${p.facing} facing, ${p.status}`}
            >
              <rect x={p.x + 0.3} y={p.y + 0.3} width={p.w - 0.6} height={p.h - 0.6} rx="0.6" />
              <text x={p.x + p.w / 2} y={p.y + p.h / 2 + 1}>
                {p.id}
              </text>
            </g>
          ))}
          {/* entrance */}
          <g className="layout__gate" transform="translate(0 38)">
            <path d="M-1 -5 L7 -5 M-1 5 L7 5" />
            <text x="10" y="1" textAnchor="start">ENTRANCE ARCH</text>
          </g>
          <g className="plan__north" transform="translate(150 92)">
            <circle r="3" />
            <path d="M0 -2.2 L1.2 1.6 L0 0.8 L-1.2 1.6 Z" />
          </g>
        </svg>
        <div className="plans__legend">
          <span><i className="is-available" /> Available</span>
          <span><i className="is-booked" /> Booked</span>
          <span><i className="is-sold" /> Sold</span>
          <em>Illustrative plan. Final layout as per approval.</em>
        </div>
      </div>
    </section>
  );
}
