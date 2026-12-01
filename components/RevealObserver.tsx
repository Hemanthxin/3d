'use client';

import { useEffect, useState } from 'react';

/**
 * Adds `.in` to every [data-reveal] element as it enters the viewport,
 * and drives the little chapter indicator in the corner.
 */
export default function RevealObserver() {
  const [chapter, setChapter] = useState({ n: '01', name: 'Arrival' });

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
    );
    document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

    const chapters = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const el = e.target as HTMLElement;
          setChapter({ n: el.dataset.chapterN ?? '', name: el.dataset.chapter ?? '' });
        });
      },
      { rootMargin: '-50% 0px -50% 0px' }
    );
    document.querySelectorAll('[data-chapter]').forEach((el) => chapters.observe(el));

    return () => {
      io.disconnect();
      chapters.disconnect();
    };
  }, []);

  return (
    <div className="chapter" aria-hidden="true">
      <span className="chapter__n" key={chapter.n}>
        {chapter.n}
      </span>
      <span className="chapter__line" />
      <span className="chapter__name" key={chapter.name}>
        {chapter.name}
      </span>
    </div>
  );
}
