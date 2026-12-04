'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PROJECT } from '@/lib/site';
import { createRideAudio, type RideAudio } from '@/lib/world/rideAudio';
import type { RideWorld } from '@/lib/world/ride';

/* Neon night ride from Mulbagal to the layout gate. The 3D world lives in lib/world/ride.ts; scroll (or auto-ride) drives it. */

const CHAPTERS = [
  { a: 0.012, b: 0.085, pos: 'l', k: 'Mulbagal · Kolar District', t: ['7:10 PM.', 'The town lights up.'], s: 'Filter coffee, wet tarmac, and one road heading home.' },
  { a: 0.115, b: 0.19, pos: 'r', k: 'Bazaar street', t: ['One road.', 'Four kilometres.'] },
  { a: 0.255, b: 0.325, pos: 'l', k: '3 km to go', t: ['Leave the noise', 'behind you.'] },
  { a: 0.36, b: 0.45, pos: 'l', k: 'Ancient witnesses', t: ['Past the', 'granite hills.'], s: 'The old rocks of Kolar keep watch over the road, as they always have.' },
  { a: 0.53, b: 0.61, pos: 'r', k: 'By the lake', t: ['Still water.', 'Open sky.'] },
  { a: 0.645, b: 0.72, pos: 'l', k: '2 km to go', t: ['This is the part', 'you will love.'] },
  { a: 0.8, b: 0.875, pos: 'l', k: 'Kadripura · Sonnavadi', t: ['There it is.', 'Almost home.'], s: 'Beside VR Gold City: look for the golden lights.' },
];
const STOPS = [{ at: 0, n: 'Mulbagal' }, { at: 0.39, n: 'Granite hills' }, { at: 0.56, n: 'Lake' }, { at: 1, n: 'MR Golden City' }];
const RIDE_SECONDS = 84;
const tel = PROJECT.phone.replace(/[^\d+]/g, '');
const wa = `https://wa.me/${tel.replace(/\D/g, '')}?text=${encodeURIComponent('Hi! I just took the ride to MR Golden City. I would like to book a site visit.')}`;

export default function Ride() {
  const host = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const kmh = useRef<HTMLElement>(null);
  const togo = useRef<HTMLElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const audio = useRef<RideAudio | null>(null);
  const autoRef = useRef(false);
  const startedRef = useRef(false);
  const jump = useRef(false);
  const [state, setState] = useState<'loading' | 'ready' | 'riding' | 'failed'>('loading');
  const [auto, setAutoState] = useState(false);
  const [sound, setSound] = useState(false);
  const [chapter, setChapter] = useState(-1);
  const [arrived, setArrived] = useState(false);

  const setAuto = useCallback((v: boolean) => { autoRef.current = v; setAutoState(v); }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('ride-page');
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let world: RideWorld | null = null, dead = false, raf = 0, P = 0, prev = 0, pos = 0, ch = -1, arr = false;
    const mouse = { x: 0, y: 0, sx: 0, sy: 0 };

    const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse') { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; } };
    const takeOver = () => { if (startedRef.current && autoRef.current) setAuto(false); };
    const onKey = (e: KeyboardEvent) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) takeOver(); };
    const onResize = () => world?.resize();
    const onHide = () => { if (document.hidden) audio.current?.stop(); else if (root.dataset.sound === '1') audio.current?.start(); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('wheel', takeOver, { passive: true });
    window.addEventListener('touchmove', takeOver, { passive: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onHide);

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (!world) return;
      const dt = Math.min(0.1, (time - prev) / 1000), max = Math.max(1, track.current!.offsetHeight - innerHeight);
      prev = time;
      if (jump.current) { jump.current = false; pos = 0; P = 0; window.scrollTo(0, 0); }
      if (autoRef.current) {
        pos = Math.min(max, pos + (max / RIDE_SECONDS) * dt);
        window.scrollTo(0, pos);
        if (pos >= max - 1) setAuto(false);
      } else pos = window.scrollY;
      const target = Math.min(1, Math.max(0, pos / max));
      P += (target - P) * (reduced ? 1 : 1 - Math.exp(-dt * 2.6));
      if (Math.abs(target - P) < 0.00003) P = target;
      mouse.sx += (mouse.x - mouse.sx) * 0.04;
      mouse.sy += (mouse.y - mouse.sy) * 0.04;
      world.frame(P, mouse.sx, mouse.sy, time);

      if (process.env.NODE_ENV === 'development') host.current!.dataset.info = JSON.stringify(world.info());

      const v = world.kmh(), q = world.road(P);
      if (kmh.current) kmh.current.textContent = String(Math.round(v));
      if (togo.current) togo.current.textContent = (4 * (1 - q)).toFixed(1);
      line.current?.style.setProperty('--q', String(q));
      audio.current?.update(v, P);
      const c = startedRef.current ? CHAPTERS.findIndex((x) => P >= x.a && P <= x.b) : -1;
      if (c !== ch) setChapter((ch = c));
      const a = startedRef.current && P > 0.955;
      if (a !== arr) setArrived((arr = a));
    };

    (document.fonts?.ready ?? Promise.resolve())
      .then(() => import('@/lib/world/ride'))
      .then(async ({ createRide }) => {
        if (dead) return;
        const w = createRide(host.current!);
        world = w;
        await w.ready;
        if (dead) return;
        raf = requestAnimationFrame(loop);
        setTimeout(() => !dead && setState((s) => (s === 'loading' ? 'ready' : s)), 900);
      })
      .catch((e) => { console.error(e); if (!dead) setState('failed'); });

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      root.classList.remove('ride-page');
      delete root.dataset.sound;
      history.scrollRestoration = 'auto';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('wheel', takeOver);
      window.removeEventListener('touchmove', takeOver);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onHide);
      audio.current?.dispose();
      audio.current = null;
      world?.dispose();
    };
  }, [setAuto]);

  const playSound = (on: boolean) => {
    if (on) (audio.current ??= createRideAudio()).start();
    else audio.current?.stop();
    document.documentElement.dataset.sound = on ? '1' : '0';
    setSound(on);
  };
  const begin = (withSound: boolean) => {
    startedRef.current = true;
    setState('riding');
    if (withSound) playSound(true);
    setAuto(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  };

  return (
    <main className={`ride is-${state}${arrived ? ' is-arrived' : ''}${auto ? ' is-auto' : ''}`}>
      <div ref={host} className="ride__canvas" role="img" aria-label="3D night ride from Mulbagal to MR Golden City" />
      <div ref={track} className="ride__track" />
      <div className="ride__shade" />

      <header className="ride__top">
        <Link href="/" className="ride__brand"><b>MR</b><span>Golden City</span></Link>
        <div className="ride__ctrls">
          <button type="button" className={auto ? 'on' : ''} aria-pressed={auto} onClick={() => { if (!arrived) setAuto(!auto); }}>Auto-ride</button>
          <button type="button" className={sound ? 'on' : ''} aria-pressed={sound} onClick={() => playSound(!sound)}>Sound</button>
        </div>
      </header>

      {CHAPTERS.map((c, i) => (
        <section key={c.k} className={`ride__ch ride__ch--${c.pos}${chapter === i ? ' is-on' : ''}`} aria-hidden={chapter !== i}>
          <p className="ride__k">{c.k}</p>
          <h2><span>{c.t[0]}</span><span><em>{c.t[1]}</em></span></h2>
          {c.s && <p className="ride__s">{c.s}</p>}
        </section>
      ))}

      <footer className="ride__hud">
        <div className="ride__num"><strong ref={kmh}>0</strong><span>km/h</span></div>
        <div className="ride__line" ref={line} aria-hidden="true">
          <i className="ride__fill" />
          {STOPS.map((s) => <span key={s.n} style={{ left: `${s.at * 100}%` }}>{s.n}</span>)}
          <i className="ride__dot" />
        </div>
        <div className="ride__num ride__num--r"><strong ref={togo}>4.0</strong><span>km to go</span></div>
      </footer>
      <p className="ride__hint">Scroll to ride</p>

      <section className="ride__final" aria-hidden={!arrived} inert={!arrived}>
        <p className="ride__k">You have arrived</p>
        <h2>Welcome <em>home.</em></h2>
        <p className="ride__s">Your plot is waiting, four kilometres from Mulbagal.</p>
        <div className="ride__btns">
          <a className="ride__btn ride__btn--hot" href={`tel:${tel}`}>Book a free site visit</a>
          <a className="ride__btn" href={wa} target="_blank" rel="noopener">WhatsApp us</a>
          <button type="button" className="ride__btn" onClick={() => { jump.current = true; setAuto(true); }}>Ride again</button>
        </div>
        <p className="ride__meta">Kadripura · Sonnavadi · Mulbagal 563131 · Artist&rsquo;s impression</p>
      </section>

      <section className="ride__intro" aria-hidden={state === 'riding'} inert={state === 'riding'}>
        <div>
          <p className="ride__k">MR Golden City presents</p>
          <h1>The Ride <em>Home</em></h1>
          <p className="ride__s">Four kilometres of neon, rain and open road, from Mulbagal town to your gate.</p>
          {state === 'failed' ? (
            <p className="ride__s">This ride needs 3D graphics (WebGL), which this browser could not start. <Link href="/">Go to the main site</Link></p>
          ) : state === 'loading' ? (
            <p className="ride__load">Lighting up the road</p>
          ) : (
            <div className="ride__btns">
              <button type="button" className="ride__btn ride__btn--hot" onClick={() => begin(true)}>Start the ride</button>
              <button type="button" className="ride__btn" onClick={() => begin(false)}>Start without sound</button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
