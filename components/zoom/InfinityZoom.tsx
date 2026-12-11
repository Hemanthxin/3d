'use client';

import { useEffect, useRef, useState } from 'react';
import { CHAPTERS, N, PICTURES, chapterOf, pictureUrl } from '@/lib/zoom';
import { PROJECT } from '@/lib/site';

const VERT = `#version 300 es
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D u0, u1, u2;
uniform vec2 res;
uniform float f;
out vec4 o;
float edge(vec2 uv, float e){
  float d = 0.5 - max(abs(uv.x - 0.5), abs(uv.y - 0.5));
  if (e < 1e-4) return d > 0.0 ? 1.0 : 0.0;
  float t = clamp(d / e, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
void main(){
  vec2 p = gl_FragCoord.xy - res * 0.5;
  p.y = -p.y;
  float S = max(res.x, res.y) * exp2(f);
  vec2 uv0 = p / S + 0.5;
  vec2 uv1 = p / (S * 0.5) + 0.5;
  vec2 uv2 = p / (S * 0.25) + 0.5;
  vec3 c = texture(u0, uv0, -0.5).rgb;
  float k = clamp((f - 0.72) / 0.28, 0.0, 1.0);
  float e1 = 0.03 * (1.0 - k * k * (3.0 - 2.0 * k));
  c = mix(c, texture(u1, uv1, -0.5).rgb, edge(uv1, e1));
  c = mix(c, texture(u2, uv2, -0.5).rgb, edge(uv2, 0.03));
  o = vec4(c, 1.0);
}`;

type Slot = { tex: WebGLTexture | null; tier: number; busy: boolean };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const wrap = (i: number) => ((i % N) + N) % N;
/** signed ring distance from picture k to picture i, -16..16 */
const dist = (i: number, k: number) => wrap(i - k + 16) - 16;

export default function InfinityZoom() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heightRef = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const nextRef = useRef<(() => void) | null>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hint, setHint] = useState(true);
  const [chapter, setChapter] = useState({ shown: 0, leaving: false });
  const [nextIdx, setNextIdx] = useState(5);
  const [contact, setContact] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) {
      setFailed(true);
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const uRes = gl.getUniformLocation(prog, 'res');
    const uF = gl.getUniformLocation(prog, 'f');
    ['u0', 'u1', 'u2'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(prog, n), i));
    gl.bindVertexArray(gl.createVertexArray());

    const maxAniso = (() => {
      const ext = gl.getExtension('EXT_texture_filter_anisotropic');
      return ext ? gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 0;
    })();
    const anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');

    // placeholder so an unloaded picture never breaks a frame
    const blank = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([13, 20, 32, 255]));

    const slots: Slot[] = PICTURES.map(() => ({ tex: null, tier: -1, busy: false }));
    let alive = true;
    let active = 0;
    let sharpTier: 1 | 2 | 3 = 3;

    const upload = (i: number, img: HTMLImageElement, tier: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisoExt) gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxAniso));
      const old = slots[i].tex;
      slots[i].tex = t;
      slots[i].tier = tier;
      if (old) gl.deleteTexture(old);
    };

    const load = (i: number, tier: number) =>
      new Promise<void>((resolve) => {
        const s = slots[i];
        s.busy = true;
        active++;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => {
          if (alive) upload(i, img, tier);
          s.busy = false;
          active--;
          resolve();
        };
        img.onerror = () => {
          s.busy = false;
          active--;
          resolve();
        };
        img.src = pictureUrl(i, tier as 0 | 1 | 2 | 3);
      });

    // ---------- state ----------
    let T = 4.1;
    let v = reduced ? 0 : 0.085;
    let dir = 1;
    let paused = false;
    let hShown = PICTURES[4].height;
    let opened = false;
    let lastNearest = -1;
    let lastChapter = 0;
    const DRIFT = 0.085;

    const push = (dv: number) => {
      v = clamp(v + dv, -3.2, 3.2);
      if (dv !== 0) dir = dv > 0 ? 1 : -1;
      setHint(false);
    };

    // ---------- sizing ----------
    let W = 0;
    let H = 0;
    const resize = () => {
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      while (cw * ch * dpr * dpr > 9.5e6 && dpr > 0.5) dpr -= 0.25;
      W = Math.round(cw * dpr);
      H = Math.round(ch * dpr);
      canvas.width = W;
      canvas.height = H;
      gl.viewport(0, 0, W, H);
      const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
      sharpTier = W > 1100 && !mobile ? 3 : W > 560 ? 2 : 1;
    };
    resize();
    window.addEventListener('resize', resize);

    // ---------- loading ----------
    const wanted = (i: number) => {
      const d = dist(i, Math.floor(T));
      if (d >= -1 && d <= 3) return sharpTier;
      if (d >= -5 && d <= 9) return 1;
      return 0;
    };
    const keepOk = (i: number, cur: number) => {
      const d = dist(i, Math.floor(T));
      if (cur >= 2) return d >= -4 && d <= 6;
      if (cur === 1) return d >= -7 && d <= 11;
      return true;
    };
    const schedule = () => {
      if (!alive || !opened) return;
      const k = Math.floor(T);
      const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => {
        return Math.abs(dist(a, k)) - Math.abs(dist(b, k));
      });
      for (const i of order) {
        if (active >= 3) break;
        const s = slots[i];
        if (s.busy) continue;
        const want = wanted(i);
        if (s.tier < want) load(i, want);
        else if (s.tier > want && !keepOk(i, s.tier)) load(i, want);
      }
    };
    const sched = window.setInterval(schedule, 200);

    // initial 512 px pass — drives the loader
    (async () => {
      let done = 0;
      let next = 0;
      const total = N;
      const worker = async () => {
        while (alive && next < total) {
          const i = next++;
          await load(i, 0);
          done++;
          setProgress(done / total);
        }
      };
      await Promise.race([
        Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]),
        new Promise((r) => setTimeout(r, 15000)),
      ]);
      if (!alive) return;
      if (slots.every((s) => s.tier < 0)) {
        setFailed(true);
        return;
      }
      opened = true;
      setReady(true);
    })();

    // ---------- input ----------
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= window.innerHeight;
      push(clamp(dy, -240, 240) * 0.0022);
    };
    let dragging = false;
    let lastY = 0;
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('a,button,[data-ui]')) return;
      dragging = true;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
      canvas.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      push(-(e.clientY - lastY) * 0.008);
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
      canvas.style.cursor = 'grab';
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('[data-modal]')) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') push(0.9);
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') push(-0.9);
      else if (e.key === ' ') {
        e.preventDefault();
        paused = !paused;
        setHint(false);
      } else return;
      e.preventDefault?.();
    };
    nextRef.current = () => push(1.5);
    canvas.style.cursor = 'grab';
    window.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey);

    // ---------- frame ----------
    let raf = 0;
    let prev = performance.now();
    let leaveTimer = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      const drift = reduced || paused ? 0 : DRIFT * dir;
      const rate = Math.abs(v) > Math.abs(drift) ? 1.6 : 0.8;
      v += (drift - v) * (1 - Math.exp(-rate * dt));
      T = wrap(T + v * dt);

      const k = Math.floor(T);
      const f = T - k;
      for (let j = 0; j < 3; j++) {
        gl.activeTexture(gl.TEXTURE0 + j);
        gl.bindTexture(gl.TEXTURE_2D, slots[wrap(k + j)].tex ?? blank);
      }
      gl.uniform2f(uRes, W, H);
      gl.uniform1f(uF, f);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // readouts
      const a = PICTURES[k].height;
      const b = PICTURES[wrap(k + 1)].height;
      const target = a + (b - a) * smooth(f);
      hShown += (target - hShown) * (1 - Math.exp(-6 * dt));
      if (heightRef.current) heightRef.current.textContent = String(Math.round(hShown));
      if (dotRef.current) dotRef.current.style.bottom = `${clamp(hShown / 240, 0, 1) * 100}%`;

      const nearest = wrap(Math.round(T));
      if (nearest !== lastNearest) {
        lastNearest = nearest;
        setNextIdx(wrap(nearest + 1));
        const c = chapterOf(nearest);
        if (c !== lastChapter) {
          lastChapter = c;
          setChapter((s) => ({ ...s, leaving: true }));
          window.clearTimeout(leaveTimer);
          leaveTimer = window.setTimeout(() => setChapter({ shown: c, leaving: false }), 820);
        }
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.clearInterval(sched);
      window.clearTimeout(leaveTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
      slots.forEach((s) => s.tex && gl.deleteTexture(s.tex));
      gl.deleteTexture(blank);
    };
  }, []);

  const ch = CHAPTERS[chapter.shown];
  const next = PICTURES[nextIdx];
  const tel = `tel:${PROJECT.phone.replace(/\s/g, '')}`;

  return (
    <div className={`zoom ${ready ? 'is-ready' : ''}`}>
      <canvas ref={canvasRef} className="zoom__canvas" aria-label="Endless dive through MR Golden City residences" />
      <div className="zoom__shade zoom__shade--top" />
      <div className="zoom__shade zoom__shade--bottom" />

      {failed && (
        <div className="zoom__fail" role="alert">
          <p>This experience needs WebGL 2 and access to the image host.</p>
          <a href="/classic">Open the classic site</a>
        </div>
      )}

      <div className="zoom__loader" aria-hidden={ready}>
        <span className="zoom__loader-mark">MR</span>
        <i>
          <b style={{ transform: `scaleX(${progress})` }} />
        </i>
      </div>

      <header className="zoom__nav" data-ui>
        <nav>
          <button type="button" onClick={() => nextRef.current?.()}>
            Find Your Plot
          </button>
          <button type="button" onClick={() => setContact(true)}>
            Get in Touch
          </button>
        </nav>
        <div className="zoom__brand">
          <strong>MR</strong>
          <span>GOLDEN CITY</span>
        </div>
        <nav className="zoom__nav-r">
          <a href="/classic#residences">Plots &amp; Layout</a>
          <a href="/classic">View Full Site</a>
        </nav>
      </header>

      <section className="zoom__headline" data-ui>
        <p className={`zoom__label ${chapter.leaving ? 'is-out' : ''}`}>
          <i />
          {ch.label}
        </p>
        <h1 aria-live="polite">
          {ch.lines.map((l, n) => (
            <span key={`${chapter.shown}-${n}`} className="zoom__line">
              <span className={chapter.leaving ? 'is-out' : 'is-in'} style={{ transitionDelay: `${n * 60}ms` }}>
                {l}
              </span>
            </span>
          ))}
        </h1>
      </section>

      <aside className="zoom__cards" data-ui>
        <button type="button" className="zoom__card zoom__card--next" onClick={() => nextRef.current?.()}>
          <span
            className="zoom__thumb"
            style={{ backgroundImage: `url(${pictureUrl(nextIdx, 0)})` }}
            aria-hidden="true"
          />
          <span className="zoom__card-txt">
            <small>NEXT</small>
            <strong key={nextIdx}>{next.title}</strong>
            <em key={`l${nextIdx}`}>{next.line}</em>
          </span>
          <span className="zoom__arrow" aria-hidden="true">
            →
          </span>
        </button>
        <div className="zoom__card zoom__card--height">
          <p>
            <span ref={heightRef}>212</span>
            <sub>m</sub>
          </p>
          <small>above sea level</small>
        </div>
      </aside>

      <div className="zoom__ruler" aria-hidden="true">
        <i />
        {[0, 60, 120, 180, 240].map((m) => (
          <b key={m} style={{ bottom: `${(m / 240) * 100}%` }}>
            {m} m
          </b>
        ))}
        <span ref={dotRef} className="zoom__dot" />
      </div>

      <div className={`zoom__hint ${hint ? '' : 'is-gone'}`} aria-hidden="true">
        <span className="zoom__mouse" />
        SCROLL TO DIVE IN
      </div>

      {contact && (
        <div className="zoom__modal" data-modal role="dialog" aria-modal="true" aria-label="Contact MR Golden City">
          <div className="zoom__modal-card">
            <button type="button" className="zoom__close" onClick={() => setContact(false)} aria-label="Close">
              ×
            </button>
            <p className="zoom__label">
              <i />
              Book a free site visit
            </p>
            <h2>Own a piece of the golden land.</h2>
            <p>
              {PROJECT.address}. Site visits every day, 9:30 am to 6:30 pm, with free pick-up from Mulbagal or Kolar.
            </p>
            <div className="zoom__modal-actions">
              <a className="zoom__btn" href={tel}>
                Call {PROJECT.phone}
              </a>
              <a className="zoom__btn zoom__btn--ghost" href={`mailto:${PROJECT.email}`}>
                {PROJECT.email}
              </a>
            </div>
            <small>RERA: {PROJECT.rera}</small>
          </div>
        </div>
      )}
    </div>
  );
}
