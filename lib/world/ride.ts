/* The Ride Home: Mulbagal → MR Golden City on a rain-wet neon night. Driven by progress P (0..1).
   World space is the site's own (x = east, z = south), so the ride ends at the real layout gate. */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Cine } from './cine';
import { Lib, anchorDepth, boxGeo, boxMat, frameGeo, railGeo, shared } from './mats';
import { grassTex, frondTex, leafMat, leafTex, palmGeo, shrubGeo, treeGeo, tuftGeo } from './foliage';
import { carGeo, tipperGeo } from './vehicles';
import { buildLayout, CAR, X0, type Key } from './layout';
import { personGeo, personMat } from './people';
import { lampGeo, signTexture } from './site';
import { NeonSky, Mirror, flareTex, glowMat, poolMat, signAtlas, signMesh, softTex, type SignDef } from './neon';
import { autoGeo, hot, motoGeo, motoWheel, riderGeo } from './moto';
import { clamp, lerp, rng, smooth } from './util';

const V3 = THREE.Vector3, HALF = 6, RY = 0.2;
const PINK = '#ff2f92', CYAN = '#1fd8ff', VIOLET = '#8a4dff', AMBER = '#ffae3d', LIME = '#4dffa0', RED = '#ff3b45', GOLD = '#ffc46a';
const NEON = [PINK, CYAN, VIOLET, AMBER, LIME, RED];

/* ── route ── */
const curve = new THREE.CatmullRomCurve3(([[-2090, 262], [-1960, 250], [-1820, 244], [-1680, 222], [-1500, 130], [-1320, 22], [-1130, -32], [-940, 34], [-760, 104], [-590, 66], [-440, 8], [-330, 0], [-240, 0], [-120, 0], [0, 0], [112, 0]] as const).map(([x, z]) => new V3(x, 0, z)), false, 'centripetal');
curve.arcLengthDivisions = 3000;
const LEN = curve.getLength(), DS = 2, NS = Math.floor(LEN / DS) + 1;
const px = new Float32Array(NS), pz = new Float32Array(NS), tx = new Float32Array(NS), tz = new Float32Array(NS);
for (let i = 0; i < NS; i++) { const u = Math.min(1, (i * DS) / LEN), p = curve.getPointAt(u), t = curve.getTangentAt(u); px[i] = p.x; pz[i] = p.z; tx[i] = t.x; tz[i] = t.z; }
type At = { x: number; z: number; tx: number; tz: number; ry: number };
const at = (s: number, off = 0): At => { const f = clamp(s / DS, 0, NS - 1.001), i = Math.floor(f), k = f - i, a = lerp(tx[i], tx[i + 1], k), b = lerp(tz[i], tz[i + 1], k), l = Math.hypot(a, b), X = a / l, Z = b / l; return { x: lerp(px[i], px[i + 1], k) - Z * off, z: lerp(pz[i], pz[i + 1], k) + X * off, tx: X, tz: Z, ry: Math.atan2(X, Z) }; };
const sOfX = (x: number) => { let a = 0, b = NS - 1; while (b - a > 1) { const m = (a + b) >> 1; if (px[m] < x) a = m; else b = m; } return a * DS; };
const S0 = 112, S1 = sOfX(X0 + 36), TOWN = 470, SGATE = sOfX(X0);

/* ── land ── */
const hh = (x: number, y: number) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(hh(i, j), hh(i + 1, j), u), lerp(hh(i, j + 1), hh(i + 1, j + 1), u), v); };
const HILLS = ([[905, -120, 92, 46], [1010, -190, 120, 70], [790, -210, 100, 44], [1480, 170, 95, 40], [1600, 250, 130, 62], [1330, -230, 120, 52], [640, 210, 90, 34]] as const).map(([s, off, r, h]) => ({ ...at(s, off), r, h }));
const LK = { ...at(1195, 118), a: 170, b: 92 };
const lake = (x: number, z: number) => { const dx = x - LK.x, dz = z - LK.z, u = dx * LK.tx + dz * LK.tz, v = -dx * LK.tz + dz * LK.tx; return Math.hypot(u / LK.a, v / LK.b) + (vn(x * 0.03, z * 0.03) - 0.5) * 0.22; };
const roadDist = (x: number, z: number) => { let d = 1e9; const c = clamp(Math.round(sOfX(x) / DS), 0, NS - 1); for (let i = Math.max(0, c - 60); i < Math.min(NS, c + 60); i += 3) { const e = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (e < d) d = e; } return Math.sqrt(d); };
const height = (x: number, z: number, d = roadDist(x, z)) => {
  const open = smooth(16, 110, d) * smooth(150, 330, Math.abs(x) < 130 ? Math.abs(z) + 40 : Math.hypot(Math.max(0, Math.abs(x) - 130), z) + 40 * (Math.abs(z) < 150 ? 1 : 0) + (x < -260 ? 300 : 0));
  let h = -0.06 + ((vn(x * 0.011, z * 0.011) - 0.35) * 15 + vn(x * 0.04, z * 0.04) * 2.4) * open + vn(x * 0.2, z * 0.2) * 0.16 * smooth(8, 14, d);
  for (const k of HILLS) { const q = Math.hypot(x - k.x, z - k.z) / k.r; if (q < 1.6) h += k.h * Math.pow(Math.max(0, 1 - q * q * 0.4), 3) * smooth(12, 60, d); }
  const l = lake(x, z); if (l < 1.5) h = lerp(lerp(-2.6, 0.3, smooth(0.86, 1.04, l)), h, smooth(1.02, 1.5, l));
  return h;
};

type It = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; c?: string; s: number; k?: number; rx?: number; rz?: number };
type K = Key | 'led' | 'bulb' | 'rockA' | 'rockB' | 'hoop' | 'tarp';

const SIGNS: SignDef[] = [
  { id: 'town', t: 'MULBAGAL', w: 10, h: 1.7, c: PINK, b: CYAN }, { id: 'townk', t: 'ಮುಳಬಾಗಿಲು', w: 6.4, h: 1.2, c: AMBER, b: AMBER, plain: true },
  { id: 'chai', t: 'CHAI', w: 3.2, h: 1.1, c: AMBER, b: PINK }, { id: 'coffee', t: 'Filter Coffee', w: 5.4, h: 1.15, c: AMBER, b: RED, font: 'script' }, { id: 'kaapi', t: 'ಕಾಫಿ', w: 2.6, h: 1.1, c: PINK, b: CYAN },
  { id: 'hotel', t: 'ಹೋಟೆಲ್', w: 4.2, h: 1.15, c: CYAN, b: PINK }, { id: 'dosa', t: 'DOSA CORNER', w: 6, h: 1.15, c: RED, b: AMBER }, { id: 'silks', t: 'Silks & Sarees', w: 6, h: 1.15, c: PINK, b: VIOLET, font: 'script' },
  { id: 'med', t: 'MEDICALS', w: 5, h: 1.1, c: LIME, b: LIME }, { id: 'bake', t: 'BAKERY', w: 4.4, h: 1.1, c: AMBER, b: CYAN }, { id: 'mob', t: 'MOBILES', w: 4.6, h: 1.1, c: CYAN, b: VIOLET }, { id: 'jew', t: 'JEWELLERS', w: 5.4, h: 1.1, c: GOLD, b: PINK }, { id: 'juice', t: 'FRESH JUICE', w: 5.4, h: 1.1, c: LIME, b: AMBER }, { id: 'cine', t: 'CINEMA', w: 5.6, h: 1.5, c: RED, b: AMBER },
  { id: 'vh', t: 'HOTEL', w: 0.95, h: 4.4, c: PINK, b: CYAN, v: true }, { id: 'vt', t: 'TIFFIN', w: 0.95, h: 4.8, c: CYAN, b: PINK, v: true }, { id: 'vl', t: 'LODGE', w: 0.95, h: 4.4, c: VIOLET, b: PINK, v: true }, { id: 'vc', t: 'CHAI', w: 0.95, h: 3.6, c: AMBER, b: RED, v: true }, { id: 'vm', t: 'MUSIC', w: 0.95, h: 4.4, c: LIME, b: VIOLET, v: true },
  { id: 'k3', t: '3 KM', w: 3.4, h: 1.5, c: CYAN, plain: true }, { id: 'k2', t: '2 KM', w: 3.4, h: 1.5, c: PINK, plain: true }, { id: 'k1', t: '1 KM', w: 3.4, h: 1.5, c: GOLD, plain: true },
  { id: 'bb1', t: 'MR GOLDEN CITY', w: 12, h: 3.6, c: GOLD, b: PINK, font: 'serif', sub: 'PLOTS  ·  STRAIGHT AHEAD' }, { id: 'bb2', t: 'Almost home', w: 12, h: 3.6, c: PINK, b: CYAN, font: 'script', sub: 'KADRIPURA  ·  SONNAVADI' },
];
const DEF = Object.fromEntries(SIGNS.map((s) => [s.id, s]));

export type RideWorld = ReturnType<typeof createRide>;

export function createRide(host: HTMLElement, o: { base?: string } = {}) {
  const base = o.base ?? '/world', lite = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
  let pr = Math.min(devicePixelRatio, lite ? 1.25 : 1.5); renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; host.appendChild(renderer.domElement);
  const cine = new Cine(renderer, lite), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, 0.3, 5200), lib = new Lib(base, lite ? 4 : 12), r = rng(2026), pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const mirror = new Mirror(lite ? 0.35 : 0.5, RY), AZ = 0.13, sky = new NeonSky(renderer, base, AZ); scene.add(sky.mesh);
  shared.night.value = 1; shared.paint.value = 2; shared.wind.value = 1.2;
  const fog = (scene.fog = new THREE.Fog('#3a1440', 70, 1500));
  const sun = new THREE.DirectionalLight('#ff6f8e', 1.1), fill = new THREE.HemisphereLight('#5a49c8', '#4a1638', 0.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.07; sun.shadow.radius = 3;
  { const c = sun.shadow.camera; c.left = c.bottom = -62; c.right = c.top = 62; c.near = 5; c.far = 420; }
  const moon = new THREE.DirectionalLight('#7f8dff', 0.8); moon.position.set(-0.55, 0.8, -0.35); moon.layers.enable(1); const flood = [[860, -16, '#ff8f4a'], [985, -22, '#ff3f9c']].map(([s, off, c]) => { const q = at(s as number, off as number), p = new THREE.PointLight(c as string, 520, 230, 1.15); p.position.set(q.x, height(q.x, q.z) + 24, q.z); scene.add(p); return p; });
  scene.add(sun, sun.target, fill, moon); sun.layers.enable(1); fill.layers.enable(1);
  const sunDir = new V3(Math.cos(AZ) * 0.97, 0.24, Math.sin(AZ) * 0.97).normalize();

  /* ── placement helpers ── */
  const I = {} as Record<K, It[]>, put = (k: K, i: It) => { (I[k] ??= []).push(i); };
  const signs: { m: THREE.Matrix4; id: string; k?: number; fl?: number }[] = [], pools: { p: THREE.Vector3; w: number; l: number; ry: number; c: THREE.Color; s: number; wall?: boolean }[] = [], glows: { p: THREE.Vector3; w: number; h: number; c: THREE.Color }[] = [], emit: { s: number; p: THREE.Vector3; c: THREE.Color }[] = [];
  const col = (c: string, k = 1) => new THREE.Color(c).multiplyScalar(k), T = new THREE.Object3D();
  const addSign = (id: string, x: number, y: number, z: number, ry: number, s: number, k = 1, scale = 1, fl = 0) => { const d = DEF[id]; T.position.set(x, y, z); T.rotation.set(0, ry, 0); T.scale.set(d.w * scale, d.h * scale, 1); T.updateMatrix(); signs.push({ m: T.matrix.clone(), id, k, fl }); void s; };
  const tree = (s: number, off: number, k: number) => { if (off > 0 && off < 60 && s > 1070 && s < 1330) return; const p = at(s, off), h = height(p.x, p.z); if (h < -0.4) return; put(pick(['treeA', 'treeB', 'treeC'] as const), { x: p.x, y: h, z: p.z, sx: k, sy: k * (0.9 + r() * 0.25), sz: k, ry: r() * 6.28, s }); };
  const palm = (s: number, off: number, k: number) => { const p = at(s, off), h = height(p.x, p.z); if (h < -0.4) return; put(pick(['palmA', 'palmB'] as const), { x: p.x, y: h, z: p.z, sx: k, sy: k * (0.9 + r() * 0.35), sz: k, ry: r() * 6.28, s }); };
  const lamp = (s: number, side: number, c: string, off = HALF + 1.1) => {
    const p = at(s, side * off), ry = side > 0 ? p.ry : p.ry + Math.PI, hx = p.x + Math.cos(ry) * 1.78, hz = p.z - Math.sin(ry) * 1.78; put('lamp', { ...p, y: 0, sx: 1, sy: 1, sz: 1, ry, s }); put('lampHead', { ...p, y: 0, sx: 1, sy: 1, sz: 1, ry, s, c });
    pools.push({ p: new V3(p.x + Math.cos(ry) * 2.6, RY + 0.03, p.z - Math.sin(ry) * 2.6), w: 19, l: 23, ry: p.ry, c: col(c, 2.5), s }); glows.push({ p: new V3(hx, 7.45, hz), w: 5.6, h: 1.4, c: col(c, 1.5) }); emit.push({ s, p: new V3(hx, 6.4, hz), c: col(c) });
  };

  /* ── town: shops, boards, awnings, balconies, outlined in neon ── */
  const BODY = ['#c9b6d6', '#b7c9d4', '#d9b3a4', '#d6c79a', '#a9c7b4', '#cfcac0', '#c38f9c', '#8fa3c2'], shopIds = ['coffee', 'silks', 'med', 'dosa', 'mob', 'bake', 'hotel', 'jew', 'juice', 'chai'], vIds = ['vh', 'vt', 'vl', 'vc', 'vm']; let si = 0;
  for (const side of [-1, 1]) for (let s = 8; s < TOWN;) {
    const w = 7.4 + r() * 3.6, sc = s + w / 2, D = 9 + r() * 3, front = HALF + 4, q = at(sc, side * front), ry = Math.atan2(side * q.tz, -side * q.tx), cs = Math.cos(ry), sn = Math.sin(ry), fl = 1 + Math.floor(Math.pow(r(), 0.75) * 3), H = 3.5, top = 0.25 + H + (fl - 1) * 3.2, body = pick(BODY), n1 = pick(NEON), n2 = pick(NEON);
    s += w + (r() < 0.12 ? 3.2 : 0.12);
    const L = (k: K, lx: number, y: number, lz: number, sx: number, sy: number, sz: number, c?: string, dr = 0, m = 1) => put(k, { x: q.x + lx * cs + lz * sn, y, z: q.z - lx * sn + lz * cs, sx, sy, sz, ry: ry + dr, c, s: sc, k: m }), W = (lx: number, y: number, lz: number) => new V3(q.x + lx * cs + lz * sn, y, q.z - lx * sn + lz * cs);
    L('trim', 0, 0, -D / 2, w, top, D, body); L('conc', 0, 0, 0.5, w, 0.24, 1.1, '#b9b2a6');
    // shopfront
    const open = r() < 0.8, sw = w - 1.1;
    if (open) { L('glass', 0, 0.3, 0.02, sw, 2.55, 0.06); L('frame', 0, 0.3, 0.07, sw, 2.55, 0.08, '#16161c'); L('tframe', 0, 0.24, 0.06, sw + 0.3, 2.72, 0.2, '#e9e4da'); } else for (let k = 0; k < 13; k++) L('metal', 0, 0.3 + k * 0.196, 0.05 + (k % 2) * 0.02, sw, 0.19, 0.06, '#6d7480');
    if (r() < 0.75) { const ac = pick(['#a8293b', '#1c6a78', '#c57b22', '#4a2f78', '#22694b']), n = 8; for (let k = 0; k < n; k++) L('tarp', -w / 2 + (k + 0.5) * (w / n), 2.78, 0.86, w / n, 0.07, 1.8, k % 2 ? '#e8e2d6' : ac); }
    // board and lettering
    const id = open ? shopIds[si++ % shopIds.length] : pick(['mob', 'bake', 'jew']), d = DEF[id], k = Math.min(1, (w - 0.8) / d.w), by = 3.62; L('metal', 0, by - 0.08, 0.14, w - 0.5, 1.28, 0.22, '#0d0d14'); { const p = W(0, by + 0.56, 0.3); addSign(id, p.x, p.y, p.z, ry, sc, 1, k, r() < 0.25 ? r() + 0.01 : 0); }
    const c1 = d.c; pools.push({ p: W(0, by + 0.7, 0.06), w: w * 1.25, l: 5.6, ry, c: col(c1, 9), s: sc, wall: true }, { p: W(0, RY + 0.08, 3.4), w: w * 1.7, l: 11, ry, c: col(c1, 3.2), s: sc }, { p: W(0, RY + 0.085, 1.6), w: w * 1.1, l: 5, ry, c: col(open ? '#ffc98a' : '#000', 3.4), s: sc }); emit.push({ s: sc, p: W(0, 3.4, 2.2), c: col(c1) });
    // upper floors
    for (let f = 1; f < fl; f++) {
      const y = 0.25 + H + (f - 1) * 3.2, n = w > 9 ? 3 : 2, bal = r() < 0.5; L('trim', 0, y - 0.12, 0.12, w + 0.1, 0.16, 0.45, '#e9e2d6');
      for (let j = 0; j < n; j++) { const lx = ((j + 0.5) / n - 0.5) * (w - 0.6); L('glass', lx, y + 0.85 + (f === 1 ? 0.55 : 0), 0.02, 1.35, 1.35, 0.06); L('frame', lx, y + 0.85 + (f === 1 ? 0.55 : 0), 0.06, 1.35, 1.35, 0.08, '#1c1c22'); L('tframe', lx, y + 0.75 + (f === 1 ? 0.55 : 0), 0.08, 1.6, 1.58, 0.18, '#ece6da'); if (r() < 0.35) L('metal', lx + 0.9, y + 1, 0.2, 0.75, 0.5, 0.34, '#c9c9c6'); }
      if (bal && f > 1) { L('conc', 0, y - 0.1, 0.75, w - 0.6, 0.14, 1.4, '#d2cabd'); L('rail', 0, y + 0.04, 1.4, w - 0.6, 0.95, 0.06, '#22222a'); }
    }
    L('trim', 0, top, -D / 2 + 0.1, w + 0.2, 0.18, D + 0.4, '#d9d2c6'); L('trim', 0, top + 0.18, 0.05, w + 0.1, 0.7, 0.16, body); if (r() < 0.7) L('tank', (r() - 0.5) * (w - 3), top + 0.18, -3 - r() * 3, 1.3, 1.4, 1.3, '#15151a');
    // neon outlines
    if (r() < 0.72) { L('led', 0, top + 0.9, 0.17, w, 0.06, 0.06, n1, 0, 5); if (r() < 0.6) for (const e of [-1, 1]) L('led', e * (w / 2 - 0.05), by + 1.4, 0.13, 0.06, top - by - 0.6, 0.06, n1, 0, 4); pools.push({ p: W(0, top + 0.2, 0.2), w: w * 1.1, l: 2.6, ry, c: col(n1, 8), s: sc, wall: true }); }
    if (fl > 1 && r() < 0.72) { const v = pick(vIds), vd = DEF[v], e = r() < 0.5 ? -1 : 1, y = 5.1 + vd.h / 2, p = W(e * (w / 2 - 0.5), y, 0.95); L('metal', e * (w / 2 - 0.5), 5.05, 0.95, 0.16, vd.h + 0.1, 1.05, '#0b0b12'); L('metal', e * (w / 2 - 0.5), 6, 0.3, 0.06, 0.06, 0.8, '#333'); for (const g of [0, Math.PI]) { const a = q.ry + Math.PI + g; addSign(v, p.x + Math.sin(a) * 0.1, p.y, p.z + Math.cos(a) * 0.1, a, sc, 1.1, 1, r() < 0.3 ? r() + 0.01 : 0); } pools.push({ p: W(e * (w / 2 - 0.5), y, 0.07), w: 4.4, l: 7, ry, c: col(vd.c, 9), s: sc, wall: true }); }
  }
  /* bulbs strung across the street, gantry at the start */
  for (let s = 34; s < TOWN + 6; s += 21) { const a = at(s, -HALF - 3.8), b = at(s + 5, HALF + 3.8), c = pick([[AMBER], [PINK, CYAN], [AMBER, PINK, LIME, CYAN], [GOLD]]); for (let i = 0; i <= 30; i++) { const t = i / 30; put('bulb', { x: lerp(a.x, b.x, t), y: 8.4 - Math.sin(t * Math.PI) * 1.7, z: lerp(a.z, b.z, t), sx: 1, sy: 1, sz: 1, ry: 0, c: c[i % c.length], s, k: 7 }); if (i < 30) { const u = (i + 0.5) / 30, dy = (8.4 - Math.sin(((i + 1) / 30) * Math.PI) * 1.7) - (8.4 - Math.sin(t * Math.PI) * 1.7), L = Math.hypot(b.x - a.x, b.z - a.z) / 30; put('metal', { x: lerp(a.x, b.x, u), y: 8.42 - Math.sin(u * Math.PI) * 1.7, z: lerp(a.z, b.z, u), sx: 0.02, sy: 0.02, sz: Math.hypot(L, dy), ry: Math.atan2(b.x - a.x, b.z - a.z), rx: -Math.atan2(dy, L), c: '#111', s }); } } }
  const gantry = (s: number, w: number, hgt: number, c: string) => { const p = at(s); for (const e of [-1, 1]) { const q = at(s, e * w); put('metal', { ...q, y: 0, sx: 0.34, sy: hgt + 2.2, sz: 0.34, c: '#15151d', s }); put('led', { ...at(s - 0.2, e * w), y: 0.2, sx: 0.07, sy: hgt + 1.9, sz: 0.07, c, s, k: 5 }); } for (const y of [hgt, hgt + 2]) put('metal', { ...p, y, sx: w * 2, sy: 0.2, sz: 0.3, c: '#15151d', s }); return p; };
  { const p = gantry(168, HALF + 2.4, 7.4, CYAN); put('metal', { ...p, y: 7.55, sx: 10.4, sy: 1.9, sz: 0.2, c: '#0a0a12', s: 168 }); const f = p.ry + Math.PI; addSign('town', p.x - p.tx * 0.16, 8.5, p.z - p.tz * 0.16, f, 168, 1.2); addSign('townk', p.x - p.tx * 0.16, 10.3, p.z - p.tz * 0.16, f, 168, 1.2); pools.push({ p: new V3(p.x, RY + 0.04, p.z), w: 18, l: 16, ry: p.ry, c: col(PINK, 3), s: 168 }); }
  for (let s = 20; s < TOWN; s += 30) { lamp(s, 1, '#ff9d4a'); lamp(s + 15, -1, '#ff9d4a'); }

  /* ── countryside ── */
  for (let s = TOWN + 34; s < SGATE - 90; s += 46) lamp(s, (Math.round(s / 46) % 2) * 2 - 1, pick(['#ff9a4d', '#ff9a4d', '#ff7fb0', '#8fb6ff']), HALF + 1.6);
  const SE = SGATE - 70, n0 = lite ? 0.55 : 1;
  for (let i = 0; i < 250 * n0; i++) { const s = TOWN + 14 + r() * (SE - TOWN), sd = r() > 0.5 ? 1 : -1; tree(s, sd * (13 + Math.pow(r(), 1.7) * 150), 0.8 + r() * 0.8); }
  for (let i = 0; i < 230 * n0; i++) { const s = TOWN + 8 + r() * (SE - TOWN), sd = r() > 0.5 ? 1 : -1; palm(s, sd * (10.5 + Math.pow(r(), 2) * 90), 0.95 + r() * 0.75); }
  for (let s = 1040; s < 1360; s += 29) palm(s + r() * 9, 11 + r() * 4, 1.0 + r() * 0.5);
  for (let i = 0; i < 4200 * n0; i++) { const s = TOWN + r() * (SE - TOWN + 60), sd = r() > 0.5 ? 1 : -1, p = at(s, sd * (HALF + 1.7 + Math.pow(r(), 1.8) * 24)), h = height(p.x, p.z), k = 0.8 + r() * 1.1; if (h > -0.5) put('tuft', { x: p.x, y: h - 0.04, z: p.z, sx: k, sy: k * (0.6 + r() * 0.7), sz: k, ry: r() * 6, c: pick(['#e8d8a8', '#cfe0b0', '#f0caa0']), s }); }
  for (let i = 0; i < 380 * n0; i++) { const s = TOWN + r() * (SE - TOWN), sd = r() > 0.5 ? 1 : -1, p = at(s, sd * (HALF + 2.6 + r() * 14)), h = height(p.x, p.z), k = 0.9 + r() * 1.2; if (h > -0.4 && !(sd > 0 && s > 1080 && s < 1320)) put('shrub', { x: p.x, y: h, z: p.z, sx: k, sy: k, sz: k, ry: r() * 6, s }); }
  /* granite: house-sized boulders stacked on every hill */
  for (const h of HILLS) for (let i = 0; i < 88 * (lite ? 0.6 : 1); i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.98, x = h.x + Math.cos(a) * h.r * q, z = h.z + Math.sin(a) * h.r * q, d = roadDist(x, z), k = lerp(13, 2.6, Math.min(1, q * 0.75 + r() * 0.5)) * (h.h / 48); if (d < 16 + k) continue; put(r() > 0.5 ? 'rockA' : 'rockB', { x, y: height(x, z) + k * 0.12, z, sx: k * (1 + r() * 0.5), sy: k * (0.7 + r() * 0.5), sz: k * (0.9 + r() * 0.4), ry: r() * 6.28, rx: (r() - 0.5) * 0.5, s: sOfX(x) }); }
  for (let i = 0; i < 46; i++) { const s = TOWN + 60 + r() * (SE - TOWN - 60), p = at(s, (r() > 0.5 ? 1 : -1) * (11 + r() * 30)), k = 0.5 + r() * 1.5; put('rockA', { x: p.x, y: height(p.x, p.z) + k * 0.1, z: p.z, sx: k * 1.4, sy: k, sz: k, ry: r() * 6, s }); }
  /* hill-top shrine: stepped tower outlined in lights, with a lit stairway */
  { const h = HILLS[0], y0 = height(h.x, h.z) + 5, ry = at(h === HILLS[0] ? 905 : 0).ry; for (let i = 0; i < 8; i++) { const w = 9.4 - i * 1.02, y = y0 + i * 1.75; put('trim', { x: h.x, y: i ? y : y - 8, z: h.z, sx: w, sy: i ? 1.7 : 9.7, sz: w * 0.78, ry, c: i % 2 ? '#d8b78c' : '#e6c8a0', s: 905 }); for (const [a, b, lx, lz] of [[w + 0.1, 0.1, 0, 0.5], [w + 0.1, 0.1, 0, -0.5], [0.1, w * 0.78 + 0.1, 0.5, 0], [0.1, w * 0.78 + 0.1, -0.5, 0]]) { const dx = lx * w, dz = lz * w * 0.78; put('led', { x: h.x + dx * Math.cos(ry) + dz * Math.sin(ry), y: y + 1.62, z: h.z - dx * Math.sin(ry) + dz * Math.cos(ry), sx: a, sy: 0.13, sz: b, ry, c: i % 3 === 1 ? PINK : GOLD, s: 905, k: 5 }); } } put('finial', { x: h.x, y: y0 + 13.9, z: h.z, sx: 2, sy: 2, sz: 2, ry: 0, s: 905 }); glows.push({ p: new V3(h.x, y0 + 8, h.z), w: 70, h: 46, c: col('#ff8a4a', 0.12) });
    const foot = at(905, -14); for (let i = 0; i < 54; i++) { const t = i / 54, sw = Math.sin(t * 9) * 9 * (1 - t), x = lerp(foot.x, h.x, t) + foot.tx * sw, z = lerp(foot.z, h.z, t) + foot.tz * sw; for (const e of [-1.2, 1.2]) put('bulb', { x: x + foot.tx * e, y: height(x, z) + 1.5, z: z + foot.tz * e, sx: 1.7, sy: 1.7, sz: 1.7, ry: 0, c: GOLD, s: 905, k: 6 }); } }
  /* kilometre gates: tunnels of light */
  const gate = (s0: number, id: string, a: string, b: string) => { const ca = new THREE.Color(a), cb = new THREE.Color(b); for (let i = 0; i < 9; i++) { const s = s0 + i * 5.5, p = at(s), c = '#' + ca.clone().lerp(cb, i / 8).getHexString(); put('hoop', { ...p, y: RY, sx: 1, sy: 1, sz: 1, c, s, k: 5.5 }); pools.push({ p: new V3(p.x, RY + 0.04, p.z), w: 17, l: 8, ry: p.ry, c: col(c, 2.6), s }); emit.push({ s, p: new V3(p.x, 5, p.z), c: col(c) }); } const p = at(s0 - 0.4); addSign(id, p.x, 9.6, p.z, p.ry + Math.PI, s0, 1.3, 1.25); };
  gate(610, 'k3', CYAN, VIOLET); gate(1385, 'k2', PINK, VIOLET); gate(1690, 'k1', AMBER, PINK);
  const board = (s: number, off: number, id: string, turn: number) => { const p = at(s, off), ry = p.ry + Math.PI + turn, cs = Math.cos(ry), sn = Math.sin(ry), h = height(p.x, p.z); for (const e of [-4, 0, 4]) put('metal', { x: p.x + e * cs, y: h - 0.5, z: p.z - e * sn, sx: 0.3, sy: 6, sz: 0.3, ry, c: '#23232c', s }); put('metal', { x: p.x, y: h + 5, z: p.z, sx: 12.6, sy: 4.2, sz: 0.4, ry, c: '#08080f', s }); addSign(id, p.x + sn * 0.24, h + 7.1, p.z + cs * 0.24, ry, s, 1.1); pools.push({ p: new V3(p.x + sn * 6, RY + 0.05, p.z + cs * 6), w: 22, l: 16, ry, c: col(DEF[id].c, 5), s }); };
  board(730, 14, 'bb1', -0.3); board(1580, -14, 'bb2', 0.3);
  /* cat's eyes */
  for (let s = 6; s < SGATE - 6; s += 9) { const w = at(s + 2.6); put('led', { ...w, y: RY, sx: 0.085, sy: 0.02, sz: 0.05, c: '#fff2d8', s, k: 1.6 }); for (const e of [-1, 1]) { const q = at(s, e * (HALF - 0.28)); put('led', { ...q, y: RY, sx: 0.085, sy: 0.022, sz: 0.05, c: e > 0 ? AMBER : RED, s, k: 3 }); } }

  /* ── MR Golden City itself: the finished layout, edged in light ── */
  const { P: city } = buildLayout(), SMALL = /frame|rail|gate|tuft|shrub|solar|pane|metal|wood|kerb|paver/;
  const CK: Key[] = ['asphalt', 'kerb', 'paver', 'lawn', 'wall', 'trim', 'conc', 'stone', 'wood', 'glass', 'frame', 'tframe', 'rail', 'gate', 'metal', 'solar', 'tank', 'lamp', 'lampHead', 'treeA', 'treeB', 'treeC', 'palmA', 'palmB', 'shrub', 'tuft', 'carA', 'carB', 'finial', 'pane'];
  for (const k of CK) for (const it of city[k]) {
    if (it.out || it.x > 96 || ((it.x > 10 || Math.abs(it.z) > 48) && SMALL.test(k)) || (lite && Math.abs(it.z) > 46 && k !== 'wall' && k !== 'trim' && k !== 'glass')) continue;
    put(k === 'wall' ? 'trim' : k, { x: it.x, y: it.y, z: it.z, sx: it.sx, sy: it.sy, sz: it.sz, ry: it.ry, c: it.color, s: SGATE + (it.x - X0) });
    if (k === 'trim' && it.phase === 'roof' && it.sy === 0.08 && Math.max(it.sx, it.sz) > 3 && Math.abs(it.z) < 48) put('led', { x: it.x, y: it.y - 0.1, z: it.z, sx: it.sx + 0.02, sy: 0.07, sz: it.sz + 0.02, ry: it.ry, c: [GOLD, '#ff9d5c', PINK, GOLD, CYAN][Math.floor(hh(Math.round(it.z / 14), Math.round(it.x / 11)) * 5)], s: SGATE + (it.x - X0), k: 2.6 });
  }
  for (const l of city.lamp) { if (l.x > 96) continue; const hx = l.x + Math.cos(l.ry) * 1.78, hz = l.z - Math.sin(l.ry) * 1.78; pools.push({ p: new V3(hx, RY + 0.03, hz), w: 17, l: 17, ry: 0, c: col('#ffb066', 3.6), s: SGATE + l.x - X0 }); glows.push({ p: new V3(hx, 7.45 * l.sy, hz), w: 4.4, h: 1.1, c: col('#ffb066', 1.1) }); if (Math.abs(l.z) < 8) emit.push({ s: SGATE + l.x - X0, p: new V3(hx, 6.2, hz), c: col('#ffb066') }); }
  { const E = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c = GOLD, k = 6) => put('led', { x, y, z, sx, sy, sz, ry: 0, c, s: SGATE, k }); for (const s of [-1, 1]) { for (const e of [-1, 1]) E(X0 - 1.08, 5.5, s * 9.2 + e * 1.02, 0.07, 3.75, 0.07); E(X0 - 1.5, 5.45, s * 9.2, 0.07, 0.07, 2.95, PINK, 5); E(X0 - 1.0, 3.45, s * 13.4, 0.07, 0.07, 6.2, PINK, 5); } E(X0 - 1.28, 10.68, 0, 0.07, 0.07, 17.4); E(X0 - 0.92, 8.06, 0, 0.07, 0.07, 16.4); [[7.4, 0.5], [5.2, 0.55], [3, 0.6]].forEach(([w, h], i) => E(X0 - 0.9 + i * 0.1, 10.7 + i * 0.6 + h, 0, 0.06, 0.06, w + 0.25, i === 1 ? PINK : GOLD, 5)); for (const z of [-9.2, 9.2]) pools.push({ p: new V3(X0 - 1.42, 2.4, z), w: 4.2, l: 7, ry: -Math.PI / 2, c: col('#ffb45c', 14), s: SGATE, wall: true }); pools.push({ p: new V3(X0 - 0.95, 9.2, 0), w: 22, l: 6, ry: -Math.PI / 2, c: col('#ffb45c', 8), s: SGATE, wall: true }, { p: new V3(X0 - 4, RY + 0.05, 0), w: 26, l: 30, ry: Math.PI / 2, c: col('#ffb45c', 3), s: SGATE }); }
  for (let x = X0 - 60; x < X0 - 6; x += 8) for (const s of [-1, 1]) { pools.push({ p: new V3(x, 0.16, s * 8.4), w: 6, l: 6, ry: 0, c: col(x % 16 ? PINK : AMBER, 16), s: SGATE + x - X0 }); put('led', { x: x + 0.7, y: 0.12, z: s * 8.4, sx: 0.2, sy: 0.16, sz: 0.2, ry: 0, c: x % 16 ? PINK : AMBER, s: SGATE + x - X0, k: 5 }); }

  /* ── instance everything in stretches of road, so only nearby stretches are drawn ── */
  const depth = anchorDepth(), bx = () => boxGeo(0.025), std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...p }), N2 = (v: number) => new THREE.Vector2(v, v);
  const chunks: { m: THREE.InstancedMesh; a: number; b: number; far: number }[] = [], CH = 210;
  const add = (k: K, geo: THREE.BufferGeometry, mat: THREE.Material, p: { shadow?: boolean; depth?: boolean; ref?: boolean; far?: number; lit?: boolean } = {}) => {
    const by = new Map<number, It[]>(); (I[k] ?? []).forEach((i) => { const c = Math.floor(i.s / CH); (by.get(c) ?? by.set(c, []).get(c)!).push(i); });
    by.forEach((l, c) => { const m = new THREE.InstancedMesh(geo, mat, l.length), q = new THREE.Color(); l.forEach((i, n) => { T.position.set(i.x, i.y, i.z); T.rotation.set(i.rx ?? 0, i.ry, i.rz ?? 0, 'YXZ'); T.scale.set(i.sx, i.sy, i.sz); T.updateMatrix(); m.setMatrixAt(n, T.matrix); m.setColorAt(n, q.set(i.c ?? '#ffffff').multiplyScalar(p.lit ? i.k ?? 1 : 1)); }); m.castShadow = p.shadow ?? true; m.receiveShadow = !p.lit; if (p.depth) m.customDepthMaterial = depth; if (p.ref) m.layers.enable(1); m.computeBoundingSphere(); m.matrixAutoUpdate = false; scene.add(m); chunks.push({ m, a: c * CH, b: (c + 1) * CH, far: p.far ?? 900 }); });
  };
  const D = { depth: true, ref: true }, N = { shadow: false };
  add('asphalt', bx(), boxMat(lib.pbr('asphalt', { color: '#a8a8b0' }), { tile: 3.5, grime: 0.01 }), N); add('kerb', bx(), boxMat(lib.pbr('plaster'), { tile: 2, grime: 0.2 }), { ...N, far: 260 }); add('paver', bx(), boxMat(lib.pbr('paver'), { tile: 1.5 }), N); add('lawn', bx(), boxMat(lib.pbr('grass', { color: '#a4d47a' }), { tile: 2.4 }), N);
  add('trim', bx(), boxMat(lib.pbr('plaster', { normalScale: N2(0.7) }), { tile: 2.2, grime: 0.42 }), D); add('conc', bx(), boxMat(lib.pbr('plaster'), { tile: 1.6, grime: 0.45 }), D); add('stone', bx(), boxMat(lib.pbr('stone', { color: '#f0dfc8' }), { tile: 1.3 }), D); add('wood', bx(), boxMat(lib.pbr('wood', { color: '#c98f5e' }), { tile: 1.8 }), { depth: true, far: 300 });
  add('glass', boxGeo(0.005), boxMat(std({ color: '#aebfc6', roughness: 0.08, envMapIntensity: 1.2 }), { tile: 1, glass: true }), { shadow: false, ref: true }); add('frame', frameGeo(0.055, 2, 0.74), boxMat(std({ roughness: 0.4, metalness: 0.5 })), { ...N, far: 220 }); add('tframe', frameGeo(0.13, 0, 0), boxMat(lib.pbr('plaster'), { tile: 2 }), { ...N, far: 320 });
  add('rail', railGeo(lite ? 16 : 26), boxMat(std({ roughness: 0.35, metalness: 0.7 })), { depth: true, far: 220 }); add('gate', railGeo(26), boxMat(std({ roughness: 0.45, metalness: 0.6 })), { depth: true, far: 220 }); add('metal', bx(), boxMat(std({ roughness: 0.4, metalness: 0.4 })), { depth: true, ref: true, far: 420 }); add('tarp', bx(), boxMat(std({ roughness: 0.85 })), { depth: true, ref: true, far: 420 });
  add('solar', boxGeo(0.01), boxMat(std({ color: '#16243f', roughness: 0.12, metalness: 0.5 })), N); add('tank', new THREE.CylinderGeometry(0.5, 0.5, 1, 20).translate(0, 0.5, 0), std({ roughness: 0.4 })); add('pane', boxGeo(0.004), boxMat(std({ color: '#ffd9a8', roughness: 0.05, transparent: true, opacity: 0.35, emissive: new THREE.Color('#ffb060'), emissiveIntensity: 0.9, depthWrite: false })), N);
  add('finial', new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.36, 0.08], [0.16, 0.16], [0.13, 0.26], [0.33, 0.46], [0.36, 0.62], [0.26, 0.8], [0.1, 0.9], [0.14, 0.98], [0.06, 1.1], [0, 1.42]].map(([x, y]) => new THREE.Vector2(x, y)), 24), std({ color: '#e2ab4c', roughness: 0.22, metalness: 1, emissive: new THREE.Color('#ff9a30'), emissiveIntensity: 0.5 }), { ref: true });
  const ledM = new THREE.MeshBasicMaterial({ fog: true }), ledG = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), LIT = { shadow: false, ref: true, lit: true, far: 1200 };
  add('led', ledG, ledM, LIT); add('bulb', new THREE.SphereGeometry(0.062, 8, 6), ledM, LIT); add('hoop', (() => { const g = new THREE.TorusGeometry(8.1, 0.075, 8, 72, Math.PI); return g; })(), ledM, LIT);
  const Lg = lampGeo(); add('lamp', Lg.pole, std({ color: '#2c3038', roughness: 0.4, metalness: 0.7 }), { ref: true }); (I.lampHead ?? []).forEach((i) => { i.k = 13; i.c ??= '#ffb87a'; }); add('lampHead', Lg.head, ledM, LIT);
  const lm = leafMat(leafTex(), { sway: 0.07, trans: 0.5 }), pm = leafMat(frondTex(), { sway: 0.12, trans: 0.55, alpha: 0.35 }), gm = leafMat(grassTex(), { sway: 0.14, trans: 0.4, alpha: 0.35 }); lm.color.set('#aab28c'); pm.color.set('#b4ba9a');
  const bark = lib.pbr('bark', { vertexColors: true, color: '#b9a48c' }), pbark = lib.pbr('palmbark', { vertexColors: true, color: '#cfc3b0' }), FO = { ref: !lite, far: 620 };
  (['treeA', 'treeB', 'treeC'] as Key[]).forEach((k, i) => { const t = treeGeo(11 + i * 7, lite ? 90 : 170, [{}, { h: 5.6, w: 2.7, th: 2.9 }, { h: 4.4, w: 3.5, th: 1.7 }][i]); add(k, t.leaves, lm, { far: 620 }); add(k, t.wood, bark, { far: 400 }); });
  (['palmA', 'palmB'] as Key[]).forEach((k, i) => { const t = palmGeo(3 + i * 5, lite ? 14 : 20); add(k, t.leaves, pm, { ...FO, ref: true }); add(k, t.wood, pbark, FO); }); add('shrub', shrubGeo(4, lite ? 16 : 30), lm, { far: 240, shadow: false }); add('tuft', tuftGeo(1, 0.6), gm, { ...N, far: 260 });
  const carM = hot(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.6 }), 2.4), cA = carGeo(false, lite ? 0.08 : 0.06), cB = carGeo(true, lite ? 0.08 : 0.06), aG = autoGeo(), tG = tipperGeo();
  add('carA', cA, carM, { ref: true }); add('carB', cB, carM, { ref: true });
  /* rocks: rounded granite with dark rain streaks */
  const rock = (seed: number) => { const g = mergeVertices(new THREE.IcosahedronGeometry(1, lite ? 6 : 10).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position as THREE.BufferAttribute, v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = vn(v.x * 1.5 + seed, v.y * 1.5 + v.z * 1.7) * 0.42 + vn(v.z * 3.2 + seed, v.x * 3 - v.y * 2.4) * 0.13, sq = Math.pow(Math.abs(v.x) ** 3 + Math.abs(v.y) ** 3 + Math.abs(v.z) ** 3, -1 / 3); v.multiplyScalar(lerp(1, sq, 0.6) * (0.78 + n)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  const rockM = std({ color: '#a2968e', roughness: 0.82 }); rockM.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vW; float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5453); } float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ float a = n3(vW * 0.5) * 0.5 + n3(vW * 1.9) * 0.3 + n3(vW * 7.0) * 0.2, st = smoothstep(0.5, 0.75, n3(vec3(vW.x * 0.9, vW.y * 0.09, vW.z * 0.9)) * 0.7 + n3(vec3(vW.x * 3.0, vW.y * 0.2, vW.z * 3.0)) * 0.3); diffuseColor.rgb *= mix(vec3(0.5, 0.42, 0.38), vec3(1.15, 1.02, 0.95), a) * (1.0 - 0.62 * st); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 e = vec3(0.07, 0.0, 0.0), q = vW * 2.3; float b = n3(q) + n3(q * 3.1) * 0.4; vec3 g = vec3(n3(q + e.xyy) + n3((q + e.xyy) * 3.1) * 0.4 - b, n3(q + e.yxy) + n3((q + e.yxy) * 3.1) * 0.4 - b, n3(q + e.yyx) + n3((q + e.yyx) * 3.1) * 0.4 - b) / e.x; normal = normalize(normal - mat3(viewMatrix) * g * 0.16); }'); };
  add('rockA', rock(3), rockM, { ref: true }); add('rockB', rock(17), rockM, { ref: true });

  /* lettering, light pools, glows */
  const atlas = signAtlas(SIGNS, lite ? 4 : 12); scene.add(signMesh(atlas, signs));
  const soft = softTex(), flare = flareTex(), pM = poolMat(soft), mk = (geo: THREE.BufferGeometry, l: typeof pools) => { const m = new THREE.InstancedMesh(geo, pM, l.length); l.forEach((p, i) => { T.position.copy(p.p); T.rotation.set(0, p.ry, 0); T.scale.set(p.w, p.wall ? p.l : 1, p.wall ? 1 : p.l); T.updateMatrix(); m.setMatrixAt(i, T.matrix); m.setColorAt(i, p.c); }); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; };
  mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pools.filter((p) => !p.wall)); mk(new THREE.PlaneGeometry(1, 1), pools.filter((p) => p.wall)).layers.enable(1);
  const gM = glowMat(flare), glowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), gM, glows.length); glows.forEach((g, i) => { T.position.copy(g.p); T.rotation.set(0, 0, 0); T.scale.set(g.w, g.h, 1); T.updateMatrix(); glowMesh.setMatrixAt(i, T.matrix); glowMesh.setColorAt(i, g.c); }); glowMesh.frustumCulled = false; glowMesh.renderOrder = 4; scene.add(glowMesh);

  /* ── road, shoulders, pavements, land, lake ── */
  const ribbon = (a: number, b: number, ya: number, yb: number, s0: number, s1: number) => { if (a > b) { [a, b] = [b, a]; [ya, yb] = [yb, ya]; } const n = Math.ceil((s1 - s0) / 4), pos: number[] = [], uv: number[] = [], nor: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), p = at(s, a), q = at(s, b); pos.push(p.x, ya, p.z, q.x, yb, q.z); uv.push(a, s, b, s); nor.push(0, 1, 0, 0, 1, 0); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return g; };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.frustumCulled = false; scene.add(q); return q; };
  mesh(ribbon(-HALF, HALF, RY, RY, 0, LEN - 2), mirror.road(lib, HALF));
  const scaleUv = (m: THREE.MeshStandardMaterial, t: number) => { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vNormalMapUv = vRoughnessMapUv = uv / ${t.toFixed(2)};`); }; m.customProgramCacheKey = () => 'uv' + t; return m; };
  const pav = scaleUv(lib.pbr('paver', { color: '#b7afb4', side: THREE.DoubleSide, roughness: 0.55 }), 1.5), kerb = std({ color: '#b9b4ac', side: THREE.DoubleSide }), grit = scaleUv(lib.pbr('soil', { side: THREE.DoubleSide }), 3);
  for (const e of [-1, 1]) { mesh(ribbon(e * (HALF + 0.22), e * (HALF + 4.4), 0.36, 0.36, 0, TOWN + 4), pav); mesh(ribbon(e * HALF, e * (HALF + 0.24), 0.36, 0.36, 0, TOWN + 4), kerb); mesh(ribbon(e * HALF, e * HALF, 0.1, 0.36, 0, TOWN + 4), kerb); mesh(ribbon(e * (HALF - 0.04), e * (HALF + 2.4), RY - 0.01, -0.1, TOWN, SGATE - 62), grit); }
  { const w = 2900, dz = 1500, nx = lite ? 220 : 340, nz = lite ? 120 : 190, g = new THREE.PlaneGeometry(w, dz, nx, nz).rotateX(-Math.PI / 2).translate(-960, 0, 60), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const m = lib.pbr('soil', { envMapIntensity: 0.8 }); m.onBeforeCompile = (s) => { s.uniforms.gT = { value: lib.tex('grass_d', true) }; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW;\nvoid main() {').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz; vMapUv = vNormalMapUv = vRoughnessMapUv = vW.xz / 4.2;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D gT; varying vec3 vW; float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }\nvoid main() {').replace('#include <map_fragment>', '#include <map_fragment>\n{ float a = n2(vW.xz * 0.05) * 0.6 + n2(vW.xz * 0.21) * 0.4; diffuseColor.rgb = mix(mix(diffuseColor.rgb, texture2D(map, vW.zx / 17.0).rgb, 0.45) * (0.9 + 0.5 * a), texture2D(gT, vW.xz / 3.1).rgb * vec3(0.8, 1.05, 0.6), smoothstep(0.34, 0.56, a + n2(vW.xz * 1.7) * 0.16)); }'); }; m.customProgramCacheKey = () => 'rideland'; mesh(g, m); }
  const water = mesh(new THREE.PlaneGeometry(LK.a * 2.5, LK.b * 2.5).rotateX(-Math.PI / 2), mirror.water()); water.position.set(LK.x, -0.35, LK.z); water.rotation.y = LK.ry - Math.PI / 2;
  /* distant ranges, fading into the afterglow */
  const ridgeU = { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() } };
  for (let k = 0; k < 3; k++) { const R = 3400 - k * 700, n = 220, pos: number[] = [], yv: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, b = i % n, h = (40 + Math.pow(vn(b * 0.11 + k * 31, 3), 1.6) * 330 + vn(b * 0.5 + k * 9, 7) * 46) * (1 - k * 0.22); pos.push(Math.cos(a) * R, -60, Math.sin(a) * R, Math.cos(a) * R, h, Math.sin(a) * R); yv.push(0, 1); if (i < n) { const j = i * 2; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aY', new THREE.Float32BufferAttribute(yv, 1)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...ridgeU, k: { value: k / 2 } }, vertexShader: 'attribute float aY; varying float vY; varying vec3 vP; void main(){ vP = position; vY = position.y; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(cameraPosition.x, 0.0, cameraPosition.z), 1.0); }', fragmentShader: 'uniform vec3 c0, c1; uniform float k; varying float vY; varying vec3 vP; void main(){ float w = 0.5 + 0.5 * normalize(vP.xz).x; vec3 hz = mix(c0 * 0.5, c0, w * w); gl_FragColor = vec4(mix(hz, c1, (0.45 + 0.3 * k) * smoothstep(-10.0, 170.0, vY) + 0.12 * k), 1.0); }' })); m.frustumCulled = false; m.renderOrder = -9 + k; m.layers.enable(1); scene.add(m); }
  /* golden sky-beams over the city, visible from far down the road */
  const beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, c: { value: new THREE.Color('#ffab52') } }, vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float k; uniform vec3 c; varying vec2 vUv; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(c * f * pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.8) * 0.5 * k, 1.0); }' });
  const beams = [[-70, -50], [-70, 50], [-20, -20], [-20, 22], [50, 0]].map(([x, z]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(16, 1.6, 430, 28, 1, true).translate(0, 215, 0), beamM); m.position.set(x, 6, z); m.frustumCulled = false; m.renderOrder = 1; m.layers.enable(1); scene.add(m); return m; });
  /* gate sign */
  const signT = signTexture(), signM = new THREE.MeshStandardMaterial({ map: signT, emissiveMap: signT, emissive: new THREE.Color(1, 0.9, 0.76), emissiveIntensity: 2.6, roughness: 0.45 }), gs = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 1.72), signM); gs.position.set(X0 - 0.87, 9.25, 0); gs.rotation.y = -Math.PI / 2; gs.layers.enable(1); scene.add(gs);

  /* ── the bike ── */
  const bike = new THREE.Group(), lean = new THREE.Group(), mg = motoGeo(), wg = motoWheel(), part = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(g, m); q.castShadow = true; q.receiveShadow = true; q.layers.enable(1); lean.add(q); return q; };
  part(mg.body, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2 })); part(mg.metal, std({ vertexColors: true, roughness: 0.16, metalness: 1, envMapIntensity: 2.2 })); part(mg.dark, hot(std({ vertexColors: true, roughness: 0.5, metalness: 0.1 }))); part(riderGeo(), hot(std({ vertexColors: true, roughness: 0.5, envMapIntensity: 1.5 })));
  const wm = std({ vertexColors: true, roughness: 0.42, metalness: 0.6 }), wheels = [0.72, -0.68].map((z) => { const w = part(wg, wm); w.position.set(0, 0.337, z); return w; }); bike.add(lean); scene.add(bike);
  const head = new THREE.SpotLight('#ffe9c8', 420, 95, 0.46, 0.7, 1.55); head.position.set(0, 1.0, 0.72); head.target.position.set(0, -0.1, 16); lean.add(head, head.target);
  const rim = [0, 1].map(() => { const p = new THREE.PointLight('#fff', 0, 30, 1.5); scene.add(p); return { p, c: new THREE.Color(), t: new V3() }; });
  const key = new THREE.PointLight('#ff9ac8', 0, 16, 1.4); scene.add(key);
  const gateL = [-5, 5].map((z) => { const p = new THREE.PointLight('#ffb45c', 260, 46, 1.5); p.position.set(X0 - 8, 5.5, z); p.layers.enable(1); scene.add(p); return p; });

  /* ── traffic ── */
  const NV = lite ? 10 : 16, kinds = [cA, cB, aG, tG], vM = kinds.map((g, i) => { const m = new THREE.InstancedMesh(g, i > 1 ? hot(std({ vertexColors: true, roughness: 0.4, metalness: 0.15, envMapIntensity: 1.3 }), 1.6) : carM, NV); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.layers.enable(1); scene.add(m); return m; });
  const traffic = Array.from({ length: NV }, (_, i) => ({ kind: [0, 2, 1, 3, 2, 0, 1, 2][i % 8], on: i % 3 !== 2, u: (i + r() * 0.6) / NV, v: 11 + r() * 5, c: CAR[i % CAR.length] }));
  const parked = Array.from({ length: 15 }, (_, i) => { const e = r() > 0.5 ? 1 : -1; return { kind: pick([2, 2, 0, 1]), s: 48 + i * 27 + r() * 8, e, c: pick(CAR) }; });
  (() => { const by: Record<number, typeof parked> = {}; parked.forEach((p) => (by[p.kind] ??= []).push(p)); Object.entries(by).forEach(([k, l]) => { const m = new THREE.InstancedMesh(kinds[+k], std({ vertexColors: true, roughness: 0.3, metalness: 0.2, envMapIntensity: 1.5 }), l.length); l.forEach((p, i) => { const q = at(p.s, p.e * 5.0); T.position.set(q.x, RY, q.z); T.rotation.set(0, q.ry + (p.e > 0 ? Math.PI : 0), 0); T.scale.setScalar(1); T.updateMatrix(); m.setMatrixAt(i, T.matrix); m.setColorAt(i, new THREE.Color(p.c)); }); m.castShadow = m.receiveShadow = true; m.layers.enable(1); m.computeBoundingSphere(); scene.add(m); }); })();
  const vGlow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), gM, NV * 2 + 3), vPool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pM, NV * 2 + 2); for (const m of [vGlow, vPool]) { m.frustumCulled = false; m.renderOrder = 4; for (let i = 0; i < m.count; i++) m.setColorAt(i, col('#fff')); scene.add(m); } vGlow.layers.enable(1);

  /* evening crowd on the pavements */
  const pMat = personMat(), SH = ['#f2efe6', '#7fa3c4', '#c9583f', '#e0b04a', '#5f8a73', '#8d6aa8', '#d98aa0', '#2f6f7a'], folk = (['man', 'woman'] as const).map((kind) => { const n = lite ? 22 : 44, g = personGeo(kind), w = new Float32Array(n * 2), m = new THREE.InstancedMesh(g, pMat, n), a = Array.from({ length: n }, (_, i) => { const still = r() < 0.4; w.set([still ? 0 : 1, r() * 6.28], i * 2); m.setColorAt(i, new THREE.Color(pick(SH))); return { s: 30 + r() * (TOWN - 50), off: (r() > 0.5 ? 1 : -1) * (HALF + 0.8 + r() * 2.2), len: 14 + r() * 24, v: still ? 0 : 1 + r() * 0.3, o: r() * 90, ry: r() * 6.28, k: 0.94 + r() * 0.12 }; }); g.setAttribute('aWalk', new THREE.InstancedBufferAttribute(w, 2)); m.castShadow = true; m.frustumCulled = false; scene.add(m); return { m, a }; });
  /* fireflies */
  const NF = lite ? 90 : 240, flies = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMat(soft), NF), fo = Array.from({ length: NF }, () => [r() * 80 - 40, r(), r() * 60 - 30, r() * 9]); flies.frustumCulled = false; flies.renderOrder = 4; for (let i = 0; i < NF; i++) flies.setColorAt(i, col(r() > 0.3 ? '#d8ff7a' : '#ffb45c', 2.4)); scene.add(flies);

  /* ── camera: orbit keys around the bike (yaw° from behind, + = rider's right) ── */
  const KEYS = [
    { t: 0, yaw: 14, d: 40, h: 15, la: 46, lh: 3.5, f: 46 }, { t: 0.075, yaw: 4, d: 8.2, h: 2.7, la: 14, lh: 1.9, f: 50 }, { t: 0.16, yaw: -7, d: 5.2, h: 1.25, la: 10, lh: 1.7, f: 54 }, { t: 0.225, yaw: -32, d: 5.6, h: 1.5, la: 4, lh: 1.5, f: 48 }, { t: 0.275, yaw: 0, d: 8.4, h: 2.6, la: 18, lh: 2.6, f: 56 },
    { t: 0.36, yaw: 66, d: 9.5, h: 1.5, la: 2, lh: 2.9, f: 48 }, { t: 0.425, yaw: 88, d: 10, h: 1.3, la: 1, lh: 3.4, f: 46 }, { t: 0.485, yaw: 0, d: 9.5, h: 3.4, la: 14, lh: 1.8, f: 52 }, { t: 0.54, yaw: -62, d: 11, h: 4.6, la: 3, lh: 1.6, f: 48 }, { t: 0.59, yaw: -84, d: 10, h: 3.8, la: 0, lh: 1.6, f: 46 },
    { t: 0.655, yaw: -158, d: 5.8, h: 1.15, la: 0, lh: 1.25, f: 46 }, { t: 0.7, yaw: -172, d: 6.4, h: 1.4, la: 0, lh: 1.45, f: 46 }, { t: 0.765, yaw: -20, d: 9, h: 2.8, la: 16, lh: 2.4, f: 54 }, { t: 0.845, yaw: 8, d: 34, h: 15, la: 70, lh: 4, f: 44 }, { t: 0.905, yaw: 6, d: 12, h: 2.2, la: 36, lh: 6, f: 50 }, { t: 0.95, yaw: 5, d: 22, h: 2.2, la: 20, lh: 6.6, f: 46 }, { t: 1, yaw: 4, d: 58, h: 3.6, la: -8, lh: 7.4, f: 42 },
  ];
  const fld = ['yaw', 'd', 'h', 'la', 'lh', 'f'] as const, slope = fld.map((f) => KEYS.map((k, i) => { if (!i || i === KEYS.length - 1) return 0; const a = (k[f] - KEYS[i - 1][f]) / (k.t - KEYS[i - 1].t), b = (KEYS[i + 1][f] - k[f]) / (KEYS[i + 1].t - k.t); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); }));
  const shot = { yaw: 0, d: 0, h: 0, la: 0, lh: 0, f: 0 }, setShot = (P: number) => { let i = 0; while (i < KEYS.length - 2 && P > KEYS[i + 1].t) i++; const a = KEYS[i], b = KEYS[i + 1], w = b.t - a.t, t = clamp((P - a.t) / w), t2 = t * t, t3 = t2 * t; fld.forEach((f, j) => { shot[f] = a[f] * (2 * t3 - 3 * t2 + 1) + b[f] * (3 * t2 - 2 * t3) + w * (slope[j][i] * (t3 - 2 * t2 + t) + slope[j][i + 1] * (t3 - t2)); }); };
  /** Progress → metres: pull away gently, roll to a stop inside the gate. */
  const sAt = (P: number) => { const a = 0.05, b = 0.1, v = 1 / (1 - a / 2 - b / 2), q = P < a ? (v * P * P) / (2 * a) : P > 1 - b ? 1 - (v * (1 - P) ** 2) / (2 * b) : v * (P - a / 2); return S0 + (S1 - S0) * q; };

  let W = 1, H = 1, ok = false, dead = false, lastT = 0, slow = 0, tick = 0, envK = -1, lastS = -1, roll = 0, ms = 0, ln = 0, kmh = 0, portrait = false;
  const look = new V3(), tmp = new V3(), Q0 = new THREE.Quaternion(), M = new THREE.Matrix4(), S3 = new V3(), tc = new THREE.Color();
  // every light reaches both views, so each shader is built once; build them all in the background before the first frame
  scene.traverse((q) => { if ((q as THREE.Light).isLight) q.layers.enable(1); });
  const ready = sky.ready.then(async () => { if (dead) return; scene.environment = sky.env(0); envK = 0; renderer.setRenderTarget(cine.rt); const job = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await job; ok = true; });
  const resize = () => { W = host.clientWidth || 1; H = host.clientHeight || 1; renderer.setSize(W, H, false); cine.setSize(W, H); const b = Math.max(pr, 1); mirror.size(W * b, H * b); camera.aspect = W / H; portrait = W / H < 0.8; if (portrait) camera.setViewOffset(W, H, 0, H * 0.09, W, H); else camera.clearViewOffset(); }; resize();

  function frame(P: number, mx: number, my: number, timeMs: number) {
    if (dead || !ok) return;
    const time = timeMs / 1000, dt = clamp(time - lastT, 0.001, 0.1); lastT = time; shared.time.value = time;
    if (dt > 0.028) slow++; else slow = Math.max(0, slow - 0.5); if (slow > 40 && pr > 0.75) { pr = Math.max(0.75, pr - 0.2); renderer.setPixelRatio(pr); resize(); slow = 0; }
    const s = sAt(P), b = at(s, -2.5), ahead = at(s + 14); if (lastS < 0) lastS = s; const ds = clamp(s - lastS, -12, 12); lastS = s; ms += (ds / dt - ms) * (1 - Math.exp(-dt * 5)); kmh += (clamp(Math.abs(ms) * 2.35, 0, 92) - kmh) * (1 - Math.exp(-dt * 3));
    const turn = b.tx * ahead.tz - b.tz * ahead.tx; ln += (clamp(turn * 1.5 * Math.min(1, Math.abs(ms) / 18), -0.32, 0.32) - ln) * (1 - Math.exp(-dt * 3));
    bike.position.set(b.x, RY + Math.sin(time * 21) * 0.003 * Math.min(1, kmh / 20), b.z); bike.rotation.y = b.ry; lean.rotation.z = ln; roll += ds / 0.337; wheels.forEach((w) => (w.rotation.x = roll));

    /* camera */
    setShot(P); const ya = b.ry + Math.PI + (shot.yaw * Math.PI) / 180, dist = shot.d * (portrait ? (Math.abs(shot.yaw) > 40 && Math.abs(shot.yaw) < 120 ? 0.92 : 1.12) : 1), sw = Math.min(1, dist * 0.06), rx = -b.tz, rz = b.tx;
    // yaw + swings the camera to the rider's right
    camera.position.set(b.x + Math.sin(ya) * dist, shot.h + RY, b.z + Math.cos(ya) * dist); const shake = Math.min(1, kmh / 80) * 0.02;
    camera.position.x += rx * mx * sw * 2.2 + (vn(time * 7, 1) - 0.5) * shake; camera.position.z += rz * mx * sw * 2.2; camera.position.y = Math.max(0.65, camera.position.y - my * sw * 1.4 + (vn(time * 9, 5) - 0.5) * shake);
    const A = at(Math.min(LEN - 4, s + Math.max(0, shot.la)), -2.5 * smooth(40, 8, shot.la)); look.set(A.x, shot.lh + RY, A.z); if (shot.la < 0) { look.x += b.tx * shot.la; look.z += b.tz * shot.la; }
    if (P > 0.9) look.lerp(tmp.set(X0, portrait ? 5.6 : 6.6, 0), smooth(0.9, 0.96, P)), camera.position.z = lerp(camera.position.z, -0.8 + mx * 3, smooth(0.92, 1, P));
    const ty = height(camera.position.x, camera.position.z) + 0.6; if (camera.position.y < ty && P < 0.9) camera.position.y = ty;
    camera.fov = (portrait ? shot.f + 14 : shot.f) + Math.min(1, kmh / 80) * 4; camera.updateProjectionMatrix(); camera.lookAt(look); camera.rotateZ(-ln * 0.16); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

    /* sky: afterglow at the start, deep night by the lake, gold over the city */
    const dark = smooth(0.1, 0.62, P) * 0.92 - smooth(0.8, 1, P) * 0.22, el = lerp(0.045, -0.02, smooth(0, 0.5, P)); sky.uni.dark.value = dark; sky.uni.sunD.value.set(Math.cos(AZ), el, Math.sin(AZ)).normalize();
    const ek = Math.round(dark * 4); if (ek !== envK) { envK = ek; scene.environment = sky.env(dark); } scene.environmentIntensity = lerp(0.62, 0.8, dark);
    fog.color.setRGB(lerp(0.3, 0.085, dark), lerp(0.075, 0.03, dark), lerp(0.27, 0.15, dark)); fog.near = 60; fog.far = lerp(1250, 1500, dark); ridgeU.c0.value.setRGB(lerp(0.85, 0.3, dark), lerp(0.2, 0.08, dark), lerp(0.4, 0.28, dark)); ridgeU.c1.value.setRGB(lerp(0.05, 0.014, dark), lerp(0.02, 0.01, dark), lerp(0.11, 0.05, dark));
    sun.intensity = lerp(1.5, 0.42, dark); sun.color.setRGB(1, lerp(0.36, 0.3, dark), lerp(0.42, 0.75, dark)); fill.intensity = lerp(0.9, 1.0, dark); moon.intensity = lerp(0.5, 1.25, dark); flood.forEach((p) => (p.intensity = 520 * smooth(0.24, 0.3, P) * (1 - smooth(0.48, 0.54, P))));
    const sc = tmp.copy(bike.position).lerp(camera.position, 0.2).setY(0); sc.x = Math.round(sc.x / 2) * 2; sc.z = Math.round(sc.z / 2) * 2; sun.target.position.copy(sc); sun.position.copy(sc).addScaledVector(sunDir, 210);
    shared.sunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse); shared.sunC.value.copy(sun.color).multiplyScalar(sun.intensity * 0.32);

    /* only draw nearby stretches */
    const cs = sOfX(camera.position.x); chunks.forEach((c) => { const d = cs < c.a ? c.a - cs : cs > c.b ? cs - c.b : 0; c.m.visible = d < c.far; });
    beams.forEach((m, i) => { m.rotation.set(Math.sin(time * 0.13 + i * 1.7) * 0.3, 0, Math.cos(time * 0.11 + i * 2.1) * 0.3); }); beamM.uniforms.k.value = smooth(0.42, 0.75, P) * 0.8;

    /* neon sweeping over the rider: the two nearest lights, one ahead, one behind */
    const near = [1e9, 1e9], ne: (typeof emit[number] | null)[] = [null, null]; for (const e of emit) { const d = e.s - s, i = d > 0 ? 0 : 1, q = Math.abs(d) + Math.abs(e.p.x * 0); if (q < near[i]) { near[i] = q; ne[i] = e; } }
    rim.forEach((l, i) => { const e = ne[i], k = e ? smooth(24, 2, near[i]) : 0; if (e) { const f = 1 - Math.exp(-dt * 9); l.c.lerp(e.c, f); if (l.t.distanceTo(e.p) > 40) l.t.copy(e.p); else l.t.lerp(e.p, f); } l.p.color.copy(l.c); l.p.position.copy(l.t).lerp(bike.position, 0.3); l.p.position.y = Math.max(3, l.p.position.y); l.p.intensity = 70 * k; });

    key.position.copy(camera.position).addScaledVector(camera.up, 1.6); key.position.x += b.tz * 1.5; key.intensity = 20 * smooth(60, 130, Math.abs(shot.yaw));

    /* traffic */
    const n = [0, 0, 0, 0]; let gi = 0, pi = 0; const glow = (x: number, y: number, z: number, w: number, h: number, c: string, k: number) => { M.compose(tmp.set(x, y, z), Q0, S3.set(w, h, 1)); vGlow.setMatrixAt(gi, M); vGlow.setColorAt(gi++, tc.set(c).multiplyScalar(k)); }, pool = (x: number, z: number, ry: number, w: number, l: number, c: string, k: number) => { T.position.set(x, RY + 0.05, z); T.rotation.set(0, ry, 0); T.scale.set(w, 1, l); T.updateMatrix(); vPool.setMatrixAt(pi, T.matrix); vPool.setColorAt(pi++, tc.set(c).multiplyScalar(k)); };
    traffic.forEach((v, i) => {
      const span = v.on ? SGATE - 70 : 640; v.u = (v.u + ((v.on ? -v.v : 0.8) * dt) / span + 1) % 1; const vs = v.on ? 24 + v.u * span : s + 46 + v.u * span, e = v.on ? Math.min(1, Math.min(v.u, 1 - v.u) * 60) : Math.min(1, Math.min(v.u, 1 - v.u) * 30) * (vs < SGATE - 30 ? 1 : 0); if (e <= 0.01) return;
      const p = at(vs, v.on ? 2.9 : -2.6), ry = p.ry + (v.on ? Math.PI : 0), k = v.kind; T.position.set(p.x, RY, p.z); T.rotation.set(0, ry, 0); T.scale.setScalar(e); T.updateMatrix(); vM[k].setMatrixAt(n[k], T.matrix); vM[k].setColorAt(n[k]++, tc.set(k > 1 ? '#ffffff' : v.c));
      const L = [2.05, 2.15, 1.25, 3.5][k], w = [0.62, 0.62, 0, 0.9][k], hy = [0.75, 0.85, 0.82, 0.85][k] + RY, dz = Math.sin(ry), dx = Math.cos(ry), f = v.on ? 1 : -1; for (const q of w ? [-1, 1] : [0]) glow(p.x + dz * L * f + dx * w * q, hy, p.z + dx * L * f - dz * w * q, v.on ? 4.6 : 2.2, v.on ? 1.15 : 0.55, v.on ? '#ffe6c4' : '#ff2030', e * (v.on ? 1.8 : 1.3));
      pool(p.x + dz * (v.on ? 10 : -4.5), p.z + dx * (v.on ? 10 : -4.5), ry, v.on ? 6 : 5, v.on ? 18 : 8, v.on ? '#ffdfb4' : '#ff2030', e * (v.on ? 3.6 : 2.6)); void i;
    });
    vM.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    glow(b.x - b.tx * 1.02, 0.95, b.z - b.tz * 1.02, 1.5, 0.38, '#ff2048', 1.1 + (ms < 8 && P > 0.9 ? 1 : 0)); glow(b.x + b.tx * 0.78, 1.19, b.z + b.tz * 0.78, 4.2, 1.05, '#ffe8c8', smooth(0.2, 0.9, -(b.tx * (b.x - camera.position.x) + b.tz * (b.z - camera.position.z)) / dist) * 1.8); pool(b.x - b.tx * 2.2, b.z - b.tz * 2.2, b.ry, 3, 4, '#ff2048', 2.4); pool(b.x + b.tx * 10, b.z + b.tz * 10, b.ry, 6.5, 19, '#ffe2b8', 3.2);
    vGlow.count = gi; vPool.count = pi; for (const m of [vGlow, vPool]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }

    const inTown = s < TOWN + 160; folk.forEach(({ m, a }) => { m.visible = inTown; if (!inTown) return; a.forEach((q, i) => { const u = q.v ? ((time * q.v + q.o) / q.len) % 2 : 0.5, f = u < 1, p = at(q.s + (f ? u : 2 - u) * q.len, q.off + (f ? 0 : 0.4)); T.position.set(p.x, 0.36, p.z); T.rotation.set(0, q.v ? p.ry + (f ? 0 : Math.PI) : q.ry, 0); T.scale.setScalar(q.k); T.updateMatrix(); m.setMatrixAt(i, T.matrix); }); m.instanceMatrix.needsUpdate = true; });
    const fk = smooth(0.26, 0.34, P) * (1 - smooth(0.86, 0.92, P)); flies.visible = fk > 0.01; if (flies.visible) { const wr = (v: number, c: number, R: number) => ((((v - c + R / 2) % R) + R) % R) - R / 2 + c; fo.forEach((f, i) => { const x = wr(f[0] * 1.4 + Math.sin(time * 0.4 + f[3]) * 1.5, look.x, 90), z = wr(f[2] * 1.6 + Math.cos(time * 0.33 + f[3] * 2) * 1.5, look.z, 90), y = Math.max(0, height(x, z, 20)) + 0.5 + f[1] * 3.2 + Math.sin(time * 0.8 + f[3]) * 0.4, k = fk * 0.16 * Math.pow(Math.max(0, Math.sin(time * 1.3 + f[3] * 3)), 2); M.compose(tmp.set(x, y, z), Q0, S3.set(k, k, 1)); flies.setMatrixAt(i, M); }); flies.instanceMatrix.needsUpdate = true; }

    const k = cine.k; k.exposure.value = lerp(1.0, 1.12, dark); k.bloom.value = 0.2; cine.knee = 1.0; k.vign.value = 0.5; k.sat.value = 1.14; k.contrast.value = 0.3; k.grain.value = 0.022; k.time.value = time % 60; k.aoK.value = lite ? 0 : 0.85; cine.aoRadius = 1.2; k.mist.value = 0.42; k.mistCol.value.setRGB(lerp(0.34, 0.1, dark), lerp(0.08, 0.04, dark), lerp(0.3, 0.2, dark)); k.shadowTint.value.set(0.95, 0.93, 1.16); k.lightTint.value.set(1.05, 0.98, 1.0);
    k.blurK.value = lite ? 0 : clamp((kmh - 25) / 60) * 0.05 * (Math.abs(shot.yaw) < 40 ? 1 : 0.35); k.dof.value = lite ? 0 : 0.5 * smooth(60, 85, Math.abs(shot.yaw)); k.focus.value = camera.position.distanceTo(bike.position); k.rays.value = lite ? 0 : 0.2 * (1 - dark); k.raysCol.value.setRGB(1, 0.3, 0.4);
    tmp.copy(camera.position).addScaledVector(sky.uni.sunD.value, 1000).project(camera); k.sunUv.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5); if (tmp.z > 1) k.rays.value = 0;
    renderer.info.autoReset = false; renderer.info.reset(); scene.updateMatrixWorld(); mirror.render(renderer, scene, camera);
    if (++tick % (lite ? 3 : 2) === 0 || tick < 4) renderer.shadowMap.needsUpdate = true;
    cine.render(scene, camera);
  }

  return {
    frame, resize, ready, canvas: renderer.domElement, kmh: () => kmh, road: (P: number) => (sAt(P) - S0) / (S1 - S0),
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr, s: Math.round(lastS), len: Math.round(LEN), gate: SGATE, atlas: atlas.used }),
    dispose() { dead = true; cine.dispose(); sky.dispose(); mirror.dispose(); lib.dispose(); [signT, atlas.tex, soft, flare].forEach((t) => t.dispose()); void gateL; scene.traverse((q) => { const m = q as THREE.Mesh; m.geometry?.dispose?.(); const mt = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach((x) => x.dispose()); }); renderer.dispose(); renderer.domElement.remove(); },
  };
}
