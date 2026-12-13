'use client';

import { useEffect, useState } from 'react';
import { PROJECT } from '@/lib/site';
import { motion } from '@/lib/motion';

const LINKS = [
  { href: '#home', label: 'The Land' },
  { href: '#inside', label: 'Inside' },
  { href: '#location', label: 'Location' },
  { href: '#residences', label: 'Plots' },
  { href: '#plans', label: 'Layout' },
  { href: '#contact', label: 'Contact' },
];

export default function Nav() {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('#home');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 40);
      setHidden(y > last + 2 && y > 500);
      if (y < last - 2) setHidden(false);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(`#${e.target.id}`)),
      { rootMargin: '-45% 0px -50% 0px' }
    );
    LINKS.forEach((l) => {
      const el = document.querySelector(l.href);
      if (el) io.observe(el);
    });
    return () => {
      window.removeEventListener('scroll', onScroll);
      io.disconnect();
    };
  }, []);

  // Lock page scroll while the mobile menu is open; close on Escape.
  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', open);
    if (open) motion.lenis?.stop();
    else motion.lenis?.start();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const tel = `tel:${PROJECT.phone.replace(/\s/g, '')}`;

  return (
    <>
      <header className={`nav ${hidden && !open ? 'nav--hidden' : ''} ${scrolled ? 'nav--scrolled' : ''} ${open ? 'nav--open' : ''}`}>
        <a href="#home" className="nav__logo" aria-label="MR Golden City home" onClick={() => setOpen(false)}>
          <span className="nav__mark">MR</span>
          <span className="nav__word">Golden City</span>
        </a>
        <nav className="nav__pill" aria-label="Primary">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className={active === l.href ? 'is-active' : ''}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="nav__end">
          <a href="#contact" className="nav__cta" data-cursor="Enquire">
            <span>Book a visit</span>
            <i aria-hidden="true">→</i>
          </a>
          <button
            type="button"
            className="nav__burger"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            <i />
            <i />
          </button>
        </div>
      </header>

      <div id="mobile-menu" className={`mmenu ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <nav aria-label="Mobile">
          {LINKS.map((l, i) => (
            <a
              key={l.href}
              href={l.href}
              tabIndex={open ? 0 : -1}
              className={active === l.href ? 'is-active' : ''}
              style={{ transitionDelay: open ? `${0.08 + i * 0.04}s` : '0s' }}
              onClick={() => setOpen(false)}
            >
              <small>{String(i + 1).padStart(2, '0')}</small>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="mmenu__foot">
          <a href={tel} className="btn btn--dark" tabIndex={open ? 0 : -1}>
            Call {PROJECT.phone}
          </a>
          <p>{PROJECT.address}</p>
        </div>
      </div>
    </>
  );
}
