'use client';

import { useEffect, useState } from 'react';

const CARDS = [
  { title: 'Sky lounge', meta: 'Level 34', tone: 'dusk' },
  { title: 'Infinity pool', meta: 'Level 18', tone: 'sea' },
  { title: 'Garden court', meta: 'Podium', tone: 'leaf' },
];

/** Fanned 3D stack of cards that cycles; click to advance. */
export default function CardStack() {
  const [front, setFront] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setFront((f) => (f + 1) % CARDS.length), 3800);
    return () => window.clearInterval(id);
  }, []);

  return (
    <button
      type="button"
      className="stack"
      onClick={() => setFront((f) => (f + 1) % CARDS.length)}
      aria-label="Show next amenity"
    >
      {CARDS.map((c, i) => {
        const depth = (i - front + CARDS.length) % CARDS.length;
        return (
          <div key={c.title} className={`stack__card tone-${c.tone}`} data-depth={depth}>
            <div className="stack__art" />
            <div className="stack__label">
              <span>{c.title}</span>
              <small>{c.meta}</small>
            </div>
          </div>
        );
      })}
    </button>
  );
}
