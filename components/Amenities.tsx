'use client';

import { useState } from 'react';
import { AMENITIES } from '@/lib/site';

/** "Time to exhale." — hover/tap an amenity and the photo swaps with a curtain reveal. */
export default function Amenities() {
  const [active, setActive] = useState(0);
  return (
    <section className="amenities" data-tone="light">
      <div className="amenities__visual" data-reveal>
        {AMENITIES.map((a, i) => (
          <div
            key={a.name}
            className={`amenities__img ${i === active ? 'is-active' : ''}`}
            style={{ backgroundImage: `url(${a.img})` }}
            aria-hidden={i !== active}
          />
        ))}
        <p className="amenities__overlay">
          Time to <em>exhale.</em>
        </p>
        <span className="amenities__count">
          {String(active + 1).padStart(2, '0')} / {String(AMENITIES.length).padStart(2, '0')}
        </span>
      </div>
      <div className="amenities__list">
        <p className="eyebrow eyebrow--dark" data-reveal>
          <i /> Layout amenities
        </p>
        <ul>
          {AMENITIES.map((a, i) => (
            <li key={a.name} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
              <button
                type="button"
                className={i === active ? 'is-active' : ''}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
              >
                <span className="amenities__n">{String(i + 1).padStart(2, '0')}</span>
                <span className="amenities__name">{a.name}</span>
                <span className="amenities__meta">{a.meta}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
