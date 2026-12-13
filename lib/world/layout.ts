/* Generates every built element of MR Golden City as timed box-instances (metres; x = east, z = south). */
import { clamp, rng } from './util';

export const PH = {
  survey: [0.1, 0.22],
  wall: [0.12, 0.24],
  roads: [0.21, 0.34],
  pad: [0.33, 0.45],
  frame1: [0.42, 0.54],
  walls1: [0.48, 0.6],
  frame2: [0.55, 0.65],
  walls2: [0.59, 0.7],
  roof: [0.65, 0.75],
  paint: [0.68, 0.77],
  green: [0.7, 0.8],
} as const;
export type Phase = keyof typeof PH;
export type Mode = 'grow' | 'drop' | 'rise' | 'pop' | 'stretch';
export type Item = {
  x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number;
  phase: Phase; wave: number; mode: Mode; color?: string; level?: number; out?: number;
};
export const KEYS = [
  'asphalt', 'mark', 'kerb', 'paver', 'lawn', 'wall', 'trim', 'conc', 'stone', 'wood', 'glass', 'frame', 'tframe', 'rail', 'gate', 'scaf',
  'metal', 'solar', 'tile', 'soft', 'tank', 'lamp', 'lampHead', 'treeA', 'treeB', 'treeC', 'palmA', 'palmB', 'shrub', 'tuft', 'carA', 'carB', 'rebar', 'heap', 'finial', 'pane',
] as const;
export type Key = (typeof KEYS)[number];
export type Furn = { name: string; x: number; y: number; z: number; ry: number; s: number; level: number };

export const H_ROADS = [{ z: -78, w: 9 }, { z: -39, w: 9 }, { z: 0, w: 12 }, { z: 39, w: 9 }, { z: 78, w: 9 }];
export const V_ROADS = [{ x: -116, w: 8 }, { x: 0, w: 9 }, { x: 116, w: 8 }];
export const X0 = -122, X1 = 122, Z0 = -84, Z1 = 84;
const waveOf = (x: number, z: number) => clamp(((x - X0) / (X1 - X0)) * 0.75 + (Math.abs(z) / Z1) * 0.25);
const WALL = ['#efe6d4', '#f4efe6', '#e9d9b8', '#e8cdb8', '#d9ddd0', '#f1e2c0', '#dcd6cc', '#ead2c4', '#f5f1ea', '#cfd8d8'];
const ACC = ['#b0613c', '#8a6a52', '#5d6a63', '#a67c52', '#4f565c'];
export const CAR = ['#f2f2ef', '#c9ccd0', '#8d1a16', '#1d3554', '#f2f2ef', '#4a4e54', '#b9a88c', '#202327'];
const OFFW = '#f5f0e6', CLAY = '#a9663f', IRON = '#2b2622', ALU = '#2c2f33';

type Put = (k: Key, lx: number, y: number, lz: number, sx: number, sy: number, sz: number, ph: Phase, dw: number, m: Mode, o?: Partial<Item>) => void;

export function buildLayout() {
  const r = rng(7);
  const P = Object.fromEntries(KEYS.map((k) => [k, [] as Item[]])) as Record<Key, Item[]>;
  const lines: { w: number; p: number[] }[] = [];
  const furn: Furn[] = [];
  let hero = { x: 0, z: 0, found: false, f: 1, cx: 0, cz: 0, b: 0, fr: 0 };
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const raw = (k: Key, x: number, y: number, z: number, sx: number, sy: number, sz: number, phase: Phase, wave: number, mode: Mode, o: Partial<Item> = {}) =>
    P[k].push({ x, y, z, sx, sy, sz, ry: 0, phase, wave: clamp(wave), mode, ...o });

  const tree = (x: number, z: number, s: number, w: number) => {
    const k = s * (0.9 + r() * 0.25);
    raw(pick(['treeA', 'treeB', 'treeC'] as Key[]), x, 0, z, k, k * (0.92 + r() * 0.2), k, 'green', w, 'pop', { ry: r() * 6.28, color: pick(['#ffffff', '#eef5d8', '#e2eecb', '#fff6d4']) });
  };
  const palm = (x: number, z: number, s: number, w: number) =>
    raw(pick(['palmA', 'palmB'] as Key[]), x, 0, z, s, s * (0.88 + r() * 0.3), s, 'green', w, 'pop', { ry: r() * 6.28, color: pick(['#ffffff', '#f2f5d2']) });
  const shrub = (x: number, z: number, s: number, w: number) =>
    raw('shrub', x, 0.08, z, s, s * (0.8 + r() * 0.5), s, 'green', w, 'pop', { ry: r() * 6.28, color: pick(['#ffffff', '#dfe9c4', '#ffd9e6', '#fff0c0']) });
  const tuft = (x: number, z: number, s: number, w: number) => raw('tuft', x, 0.07, z, s, s * (0.5 + r() * 0.5), s, 'green', w, 'pop', { ry: r() * 6 });

  /* ── roads ── */
  H_ROADS.forEach((rd) => {
    raw('asphalt', 0, 0.02, rd.z, X1 - X0, 0.12, rd.w, 'roads', 0, 'stretch');
    for (const s of [-1, 1])
      for (const [a, b] of [[V_ROADS[0].x + 4, -4.5], [4.5, V_ROADS[2].x - 4]]) {
        raw('kerb', (a + b) / 2, 0.02, rd.z + s * (rd.w / 2 + 0.1), b - a, 0.24, 0.22, 'roads', 0.1, 'stretch', { color: '#d8d4cb' });
        raw('paver', (a + b) / 2, 0.02, rd.z + s * (rd.w / 2 + 0.85), b - a, 0.2, 1.3, 'roads', 0.15, 'stretch');
      }
    for (let x = X0 + 10; x < X1 - 8; x += 7) if (Math.abs(x) > 7) raw('mark', x, 0.145, rd.z, 3, 0.012, 0.13, 'roads', waveOf(x, rd.z), 'pop', { color: '#f0ece2' });
    for (const s of [-1, 1]) raw('mark', 0, 0.143, rd.z + s * (rd.w / 2 - 0.35), X1 - X0 - 20, 0.01, 0.11, 'roads', 0.25, 'stretch', { color: '#e4dfd2' });
  });
  V_ROADS.forEach((rd) => raw('asphalt', rd.x, 0.012, 0, Z1 - Z0, 0.12, rd.w, 'roads', 0.25, 'stretch', { ry: Math.PI / 2 }));
  for (const z of [-39, 0, 39])
    for (const sx of [-1, 1]) for (let k = -3; k <= 3; k++) raw('mark', sx * 7, 0.146, z + k * 0.95, 2.2, 0.012, 0.45, 'roads', 0.6, 'pop', { color: '#f4f0e6' });
  // approach road with palms
  raw('asphalt', X0 - 70, 0.02, 0, 140, 0.12, 12, 'roads', 0, 'stretch');
  for (let x = X0 - 136; x < X0 - 6; x += 7) raw('mark', x, 0.145, 0, 3, 0.012, 0.13, 'roads', 0.05, 'pop', { color: '#f0ece2' });
  for (const s of [-1, 1]) {
    raw('kerb', X0 - 70, 0.02, s * 6.1, 138, 0.24, 0.22, 'roads', 0.05, 'stretch', { color: '#d8d4cb' });
    raw('lawn', X0 - 34, 0.03, s * 9, 62, 0.1, 5.4, 'green', 0, 'stretch', { color: '#f2f7dc' });
  }
  for (let x = X0 - 62; x < X0 - 6; x += 8)
    for (const s of [-1, 1]) {
      palm(x, s * 8.4, 1.12, 0.05);
      for (let k = 0; k < 4; k++) shrub(x + 1.5 + k * 1.5, s * 7.2, 0.8, 0.1);
    }
  for (let k = 0; k < 420; k++) tuft(X0 - 4 - r() * 60, (r() > 0.5 ? 1 : -1) * (6.6 + r() * 5), 0.8, 0.1);

  /* ── compound wall: plaster, coping, stone piers ── */
  const cw = (x: number, z: number, ry: number) => {
    const w = waveOf(x, z), c = Math.cos(ry), s = Math.sin(ry);
    raw('trim', x, 0, z, 12, 2.05, 0.22, 'wall', w, 'grow', { ry, color: '#e9dfcc' });
    raw('conc', x, 2.05, z, 12.05, 0.1, 0.36, 'wall', w + 0.1, 'drop', { ry, color: CLAY });
    for (const k of [-6, -2, 2]) raw('stone', x + c * k, 0, z - s * k, 0.46, 2.4, 0.42, 'wall', w, 'grow', { ry });
  };
  for (let x = X0; x < X1 - 1; x += 12) { cw(x + 6, Z0, 0); cw(x + 6, Z1, 0); }
  for (let z = Z0; z < Z1; z += 12) { if (Math.abs(z + 6) > 12) cw(X0, z + 6, Math.PI / 2); cw(X1, z + 6, Math.PI / 2); }

  /* ── entrance arch ── */
  for (const s of [-1, 1]) {
    raw('stone', X0, 0, s * 9.2, 2.6, 5.2, 2.6, 'roads', 0.1, 'rise');
    raw('conc', X0, 5.2, s * 9.2, 2.9, 0.22, 2.9, 'roads', 0.2, 'drop', { color: CLAY });
    raw('trim', X0, 5.42, s * 9.2, 2.1, 3.9, 2.1, 'roads', 0.15, 'rise', { color: OFFW });
    raw('trim', X0, 9.3, s * 9.2, 2.6, 0.35, 2.6, 'roads', 0.25, 'drop', { color: OFFW });
    raw('stone', X0, 0, s * 13.4, 1.4, 3.2, 5.8, 'roads', 0.2, 'rise');
    raw('conc', X0, 3.2, s * 13.4, 1.8, 0.2, 6.2, 'roads', 0.25, 'drop', { color: CLAY });
    raw('metal', X0 - 1.45, 2.6, s * 9.2, 0.3, 0.8, 0.5, 'green', 0, 'pop', { color: '#22262a' });
  }
  raw('trim', X0, 8.1, 0, 1.7, 2.3, 16.6, 'roads', 0.3, 'drop', { color: OFFW });
  raw('wood', X0, 7.75, 0, 1.4, 0.36, 16.4, 'roads', 0.32, 'drop');
  raw('conc', X0, 10.4, 0, 2.5, 0.25, 17.4, 'roads', 0.36, 'drop', { color: CLAY });
  [[7.4, 0.5], [5.2, 0.55], [3, 0.6]].forEach(([w, h], i) => { raw('trim', X0, 10.65 + i * 0.6, 0, 1.5 - i * 0.2, h, w, 'roads', 0.38 + i * 0.03, 'drop', { color: OFFW }); raw('conc', X0, 10.65 + i * 0.6 + h, 0, 1.7 - i * 0.2, 0.09, w + 0.25, 'roads', 0.39 + i * 0.03, 'drop', { color: CLAY }); });
  for (const [z, y, s] of [[0, 12.54, 1.15], [-2.05, 11.9, 0.75], [2.05, 11.9, 0.75], [-9.2, 9.65, 1], [9.2, 9.65, 1]]) raw('finial', X0, y, z, s, s, s, 'roads', 0.4, 'pop');

  /* ── street lights ── */
  const lamp = (x: number, z: number, ry: number, k: number, w: number) => {
    raw('lamp', x, 0.1, z, 1, k, 1, 'green', w, 'rise', { ry });
    raw('lampHead', x, 0.1, z, 1, k, 1, 'green', w, 'rise', { ry });
  };
  for (let x = X0 - 58; x < X1 - 4; x += 20) for (const s of [-1, 1]) if (Math.abs(x - X0) > 6) lamp(x, s * 6.9, s > 0 ? Math.PI / 2 : -Math.PI / 2, 1, waveOf(Math.max(x, X0), 0));
  for (const z of [-78, -39, 39, 78]) for (let x = X0 + 20; x < X1 - 10; x += 32) lamp(x, z + 5.2, Math.PI / 2, 0.8, waveOf(x, z));

  /* ── park ── */
  const park = (xa: number, xb: number, za: number, zb: number) => {
    const cx = (xa + xb) / 2, cz = (za + zb) / 2, W = xb - xa, D = zb - za;
    raw('lawn', cx, 0.03, cz, W, 0.12, D, 'roads', 0.8, 'stretch', { color: '#f4f8de' });
    raw('paver', cx, 0.05, cz, W - 3, 0.13, 2, 'green', 0, 'stretch');
    raw('paver', cx, 0.052, cz, D - 2, 0.13, 2, 'green', 0, 'stretch', { ry: Math.PI / 2 });
    for (const s of [-1, 1]) {
      raw('paver', cx, 0.051, cz + s * (D / 2 - 2.4), W - 5, 0.13, 1.5, 'green', 0.1, 'stretch');
      raw('paver', cx + s * (W / 2 - 3.2), 0.05, cz, D - 4, 0.13, 1.5, 'green', 0.1, 'stretch', { ry: Math.PI / 2 });
    }
    raw('tank', cx, 0.1, cz, 8, 0.5, 8, 'green', 0.2, 'grow', { color: '#d9d2c4' });
    raw('tank', cx, 0.45, cz, 7.2, 0.16, 7.2, 'green', 0.25, 'grow', { color: '#3d7f8c' });
    raw('tank', cx, 0.4, cz, 1.6, 1.3, 1.6, 'green', 0.3, 'grow', { color: '#d9d2c4' });
    for (let k = 0; k < 46; k++) {
      const x = xa + 4 + r() * (W - 8), z = za + 3 + r() * (D - 6);
      if (Math.abs(x - cx) < 6 || Math.abs(z - cz) < 2.5 || Math.abs(Math.abs(z - cz) - D / 2 + 2.4) < 1.4) continue;
      if (r() > 0.32) tree(x, z, 0.75 + r() * 0.45, r()); else palm(x, z, 0.95, r());
    }
    for (let k = 0; k < 70; k++) shrub(xa + 1.2 + r() * (W - 2.4), r() > 0.5 ? za + 0.8 : zb - 0.8, 0.7 + r() * 0.4, r());
    for (const [a, b] of [[-22, 3], [22, 3], [-22, -3], [22, -3], [-10, 3], [10, -3]]) {
      raw('wood', cx + a, 0.5, cz + b * 0.55, 1.8, 0.07, 0.5, 'green', 0.5, 'pop');
      for (const s of [-1, 1]) raw('metal', cx + a + s * 0.7, 0.1, cz + b * 0.55, 0.08, 0.42, 0.42, 'green', 0.5, 'pop', { color: '#26292c' });
    }
    const px = cx + 34, pz = cz + 7;
    raw('tile', px, 0.14, pz, 11, 0.05, 7, 'green', 0.5, 'grow', { color: '#d88a5a' });
    raw('wood', px - 2, 1.5, pz, 1.8, 0.1, 1.8, 'green', 0.6, 'drop');
    raw('metal', px - 2, 3.4, pz, 2.2, 0.12, 2.2, 'green', 0.65, 'drop', { color: '#c8452c' });
    for (const a of [-1, 1]) for (const b of [-1, 1]) raw('metal', px - 2 + a * 0.85, 0.15, pz + b * 0.85, 0.1, 3.3, 0.1, 'green', 0.6, 'grow', { color: '#e0a52a' });
    for (const a of [1.4, 5]) raw('metal', px + a, 0.15, pz, 0.1, 2.6, 0.1, 'green', 0.6, 'grow', { color: '#2f7f8f' });
    raw('metal', px + 3.2, 2.7, pz, 3.8, 0.1, 0.1, 'green', 0.65, 'drop', { color: '#2f7f8f' });
  };

  /* ── villa kit ── */
  const local = (cx: number, cz: number, f: number, wave: number): Put => (k, lx, y, lz, sx, sy, sz, ph, dw, m, o = {}) =>
    raw(k, cx + f * lx, y, cz + f * lz, sx, sy, sz, ph, wave + dw, m, { ...o, ry: (f > 0 ? 0 : Math.PI) + (o.ry ?? 0) });

  /** Glazing with a room behind it, aluminium frame, plaster surround, sunshade. side ≠ 0 → on a side wall. */
  const win = (put: Put, lx: number, y: number, lz: number, w: number, h: number, side: number, ph: Phase, shade = false) => {
    const ry = side ? Math.PI / 2 : 0, dx = (d: number) => side * d, dz = (d: number) => (side ? 0 : d);
    put('glass', lx + dx(0.02), y, lz + dz(0.02), w, h, 0.07, ph, 0.35, 'pop', { ry });
    put('frame', lx + dx(0.06), y, lz + dz(0.06), w, h, 0.09, ph, 0.35, 'pop', { ry, color: ALU });
    put('tframe', lx + dx(0.09), y - 0.13, lz + dz(0.09), w + 0.26, h + 0.26, 0.24, ph, 0.3, 'pop', { ry, color: '#f7f3ea' });
    if (shade) put('trim', lx + dx(0.36), y + h + 0.16, lz + dz(0.36), w + 0.7, 0.1, 0.75, ph, 0.25, 'pop', { ry, color: '#f7f3ea' });
  };

  const yard = (put: Put, w: number, depth: number, f: number, cx: number, cz: number, wave: number, m: number, acc: string) => {
    const fz = depth / 2, gx = -m * (w / 2 - 2.3);
    put('lawn', m * 1.8, 0.04, fz - 2.2, w - 4.2, 0.1, 4, 'green', 0, 'grow', { color: '#f2f7dc' });
    put('paver', gx, 0.05, fz - 3.6, 3.4, 0.11, 7, 'green', 0, 'grow');
    put('paver', 0, 0.035, -0.5, w - 0.3, 0.06, depth - 1.2, 'pad', 0.2, 'grow', { color: '#d8cdbd' });
    put('trim', m * 1.95, 0, fz - 0.12, w - 4.1, 0.85, 0.18, 'roof', 0, 'grow', { color: '#f1e9da' });
    put('rail', m * 1.95, 0.85, fz - 0.12, w - 4.1, 0.55, 0.06, 'roof', 0.1, 'grow', { color: IRON });
    for (const x of [gx - 1.8, gx + 1.8, m * (w / 2 - 0.15)]) {
      put('stone', x, 0, fz - 0.12, 0.34, 1.6, 0.34, 'roof', 0, 'grow');
      put('trim', x, 1.6, fz - 0.12, 0.46, 0.1, 0.46, 'roof', 0.1, 'drop', { color: acc });
    }
    put('gate', gx, 0.08, fz - 0.12, 3.2, 1.45, 0.08, 'roof', 0.15, 'grow', { color: IRON });
    put('trim', m * (w / 2 - 0.08), 0, -0.2, 0.14, 1.3, depth - 0.6, 'roof', 0, 'grow', { color: '#efe7d8' });
    for (let k = 0; k < (w - 4.6) / 0.8; k++) shrub(cx + f * m * (w / 2 - 0.7 - k * 0.8), cz + f * (fz - 0.65), 0.5 + r() * 0.35, wave);
    for (let k = 0; k < 8; k++) tuft(cx + f * m * (r() * (w / 2 - 1)), cz + f * (fz - 1 - r() * 2.6), 0.45, wave);
  };

  const villa = (cx: number, cz: number, w: number, depth: number, f: number, wave: number) => {
    const put = local(cx, cz, f, wave), m = r() > 0.5 ? 1 : -1, W = w - 1.7, D = 9.2, b = -depth / 2 + 0.9, fr = b + D;
    const c = pick(WALL), acc = pick(ACC), floors = r() < 0.86 ? 2 : 1, style = Math.floor(r() * 3);
    const wl = W * 0.56, wr = W - wl, xb = m * (W / 2 - wl), cl = m * (W / 2 - wl / 2), cr = -m * (W / 2 - wr / 2), y0 = 0.5, H = 3.1;
    yard(put, w, depth, f, cx, cz, wave, m, acc);
    put('conc', 0, 0, b + D / 2, W + 0.5, y0, D + 0.5, 'pad', 0, 'grow', { color: '#b7b0a4' });
    for (let k = 0; k < 2; k++) put('stone', cr, 0, fr + 0.45 + k * 0.32, 1.9, 0.34 - k * 0.17, 0.34, 'pad', 0.4, 'grow');
    for (const x of [-W / 2 + 0.2, 0, W / 2 - 0.2])
      for (const z of [b + 0.2, b + D - 3.2, fr - 0.2])
        for (let q = 0; q < floors; q++) if (!(q && z > fr - 1)) put('conc', x, y0 + q * (H + 0.25), z, 0.3, H, 0.3, q ? 'frame2' : 'frame1', 0, 'grow', { color: '#aba498' });
    for (const x of [-W / 2 + 0.2, 0, W / 2 - 0.2]) for (const z of [b + 0.2, b + D - 3.2, fr - 0.2]) for (let q = 0; q < floors; q++) if (!(q && z > fr - 1)) put('rebar', x, y0 + q * (H + 0.25) - 0.1, z, 0.19, 1.35, 0.19, q ? 'frame1' : 'pad', q ? 0.5 : 0.45, 'grow');
    if (r() < 0.62) put('heap', m * (w / 2 - 2.2), 0, depth / 2 - 2, 2.4 + r() * 0.9, 0.95 + r() * 0.4, 2 + r() * 0.6, 'pad', 0.1, 'pop', { out: 1, color: pick(['#d9b98c', '#b9b2a8', '#c98a5e']) });
    if (r() < 0.6) for (let k = 0; k < 3; k++) put('wall', -m * (w / 2 - 1.6 - k * 1.25), 0.05, depth / 2 - 1.6, 1.05, 0.7 + r() * 0.5, 0.95, 'pad', 0.3 + k * 0.1, 'drop', { out: 1 });
    if (r() < 0.6) put('scaf', 0, 0, fr + 1.7, W + 1, floors * 3.4 + 0.8, 1.1, 'frame1', 0.3, 'grow', { out: 1, color: '#8d8478' });
    // ground floor: main block, front room, car-porch under the upper room
    put('wall', 0, y0, b + (D - 3) / 2, W, H, D - 3, 'walls1', 0, 'grow', { color: c });
    put('wall', cl, y0, fr - 1.5, wl, H, 3.02, 'walls1', 0.05, 'grow', { color: c });
    put('trim', 0, y0 + H, b + D / 2 + 0.25, W + 0.7, 0.25, D + 0.9, 'frame1', 0.25, 'drop', { color: '#f3eee4' });
    put('stone', cr - m * (wr / 2 - 0.3), 0.1, fr - 0.1, 0.5, y0 + H - 0.1, 0.5, 'frame1', 0.1, 'grow');
    win(put, cl + m * wl * 0.1, y0 + 0.85, fr, Math.min(2.4, wl * 0.46), 1.6, 0, 'walls1', style !== 1);
    put('wood', cr + m * 0.4, y0 + 0.02, fr - 2.98, 1.15, 2.3, 0.1, 'walls1', 0.35, 'pop');
    put('tframe', cr + m * 0.4, y0, fr - 2.95, 1.4, 2.42, 0.2, 'walls1', 0.35, 'pop', { color: '#f7f3ea' });
    if (wr > 3.6) win(put, cr - m * 1.1, y0 + 1, fr - 3, 0.8, 1.3, 0, 'walls1');
    for (const s of [-1, 1]) for (const z of [b + 1.8, b + 4.8]) win(put, (s * W) / 2, y0 + 1, z, 1.3, 1.25, s, 'walls1', true);
    // first floor: cantilevered room + balcony
    let top = y0 + H + 0.25;
    if (floors === 2) {
      const y = top, rc = style === 1 ? '#c9ccce' : IRON;
      put('wall', 0, y, b + (D - 3) / 2, W, H, D - 3, 'walls2', 0, 'grow', { color: c });
      put('wall', cr, y, fr - 1.15, wr, H, 3.7, 'walls2', 0.05, 'grow', { color: style === 2 ? acc : c });
      win(put, cr, y + 0.75, fr + 0.7, wr * 0.56, 1.75, 0, 'walls2', true);
      win(put, cl, y + 0.05, fr - 3, Math.min(2.6, wl * 0.5), 2.3, 0, 'walls2');
      put('wood', cr + m * wr * 0.4, y + 0.02, fr + 0.73, wr * 0.13, H - 0.05, 0.1, 'walls2', 0.4, 'pop');
      put('rail', cl, y, fr + 0.55, wl, 1.02, 0.08, 'walls2', 0.4, 'grow', { color: rc });
      put('rail', m * (W / 2 + 0.2), y, fr - 1.2, 3.5, 1.02, 0.08, 'walls2', 0.4, 'grow', { ry: Math.PI / 2, color: rc });
      if (style === 0) {
        for (let k = 0; k < 7; k++) put('wood', cl, y + H - 0.12, fr - 2.8 + k * 0.5, wl + 0.2, 0.17, 0.09, 'roof', 0.3, 'drop');
        put('trim', cl + m * (wl / 2 - 0.15), y, fr + 0.3, 0.24, H - 0.12, 0.24, 'roof', 0.2, 'grow', { color: '#f3eee4' });
      }
      for (const s of [-1, 1]) for (const z of [b + 1.8, b + 4.8]) win(put, (s * W) / 2, y + 0.95, z, 1.3, 1.3, s, 'walls2', true);
      put('stone', xb, y0 - 0.1, fr + 0.15, 0.55, 2 * H + 1.7, style === 1 ? 1.9 : 1.2, 'roof', 0, 'grow');
      put('metal', m * (W / 2 + 0.2), y + 0.5, b + 3.3, 0.34, 0.6, 0.85, 'green', 0, 'pop', { color: '#dcdcd8' });
      top = y + H;
    } else put('stone', xb, y0 - 0.1, fr + 0.15, 0.55, H + 1.3, 1, 'roof', 0, 'grow');
    // roof: slab, parapet with coping, head-room, tank, solar
    const rd = floors === 2 ? D - 3 : D, rz = b + rd / 2;
    const rf = pick(['#d8cfc2', '#c48a66', '#cbb9a4', '#bfb8ad', '#b9785a']);
    put('trim', 0, top, rz, W + 0.7, 0.2, rd + 0.6, 'roof', 0, 'drop', { color: rf });
    if (floors === 2) put('trim', cr, top + 0.004, fr - 1.0, wr + 0.6, 0.2, 4.3, 'roof', 0.05, 'drop', { color: rf });
    const p = (x: number, z: number, a: number, d: number) => {
      put('wall', x, top + 0.2, z, a, 0.85, d, 'roof', 0.15, 'grow', { color: c });
      put('trim', x, top + 1.05, z, a + 0.1, 0.08, d + 0.1, 'roof', 0.25, 'drop', { color: acc });
    };
    p(0, b + 0.05, W + 0.2, 0.16);
    for (const s of [-1, 1]) p((s * W) / 2, rz, 0.16, rd);
    if (floors === 2) {
      p(cl, b + rd, wl, 0.16); p(cr, fr + 0.6, wr, 0.16);
      p(cr - (m * wr) / 2, fr - 1.1, 0.16, 3.5); p(cr + (m * wr) / 2, fr - 1.1, 0.16, 3.5);
    } else p(0, fr, W, 0.16);
    const mx = m * (W / 2 - 1.7), mz = b + 1.7;
    put('wall', mx, top + 0.2, mz, 2.7, 2.35, 2.9, 'roof', 0.2, 'rise', { color: c });
    put('trim', mx, top + 2.55, mz, 3.3, 0.16, 3.5, 'roof', 0.3, 'drop', { color: '#f3eee4' });
    put('wood', mx, top + 0.2, mz + 1.47, 0.9, 2, 0.06, 'roof', 0.35, 'pop');
    put('tank', mx, top + 2.71, mz, 1.15, 1.25, 1.15, 'roof', 0.4, 'pop', { color: r() > 0.35 ? '#1d1e20' : '#e6e2d8' });
    if (r() > 0.45) for (let k = 0; k < 3; k++) put('solar', -m * (W / 2 - 1.1 - k * 1.15), top + 0.5, b + 2.2, 1.05, 0.06, 2, 'green', 0.1, 'pop');
    if (r() < 0.42) put(r() > 0.5 ? 'carA' : 'carB', -m * (w / 2 - 2.3), 0.16, depth / 2 - 3.2, 1, 1, 1, 'green', 0.2, 'pop', { color: pick(CAR) });
    const q = r();
    if (q > 0.72) palm(cx + f * m * (w / 2 - 1.3), cz + f * (depth / 2 - 1.8), 0.8, wave);
    else if (q > 0.3) tree(cx + f * m * (w / 2 - 1.5), cz + f * (depth / 2 - 1.9), 0.52, wave);
  };

  /* ── show home: hollow walls, real rooms, furniture. Its levels lift apart in chapter 7. ── */
  const showHome = (cx: number, cz: number, w: number, depth: number, f: number, wave: number) => {
    const put = local(cx, cz, f, wave), W = 10.2, D = 9.8, b = -depth / 2 + 0.7, fr = b + D, y0 = 0.5, H = 3, c = '#f3ecdf', acc = '#a67c52';
    const xl = -W / 2, xr = W / 2, L1 = { level: 1 }, L2 = { level: 2 }, L3 = { level: 3 };
    yard(put, w, depth, f, cx, cz, wave, 1, acc);
    type O = { at: number; w: number; y: number; h: number; door?: boolean };
    const wall = (ax: 'x' | 'z', fix: number, a: number, e: number, y: number, ph: Phase, lv: number, ops: O[] = [], out = 0, th = 0.22, shade = false) => {
      const seg = (p: number, q: number, yy: number, hh: number) => {
        if (q - p < 0.02 || hh < 0.02) return;
        const o = { color: c, level: lv };
        if (ax === 'x') put('wall', (p + q) / 2, yy, fix, q - p, hh, th, ph, 0.05, 'grow', o);
        else put('wall', fix, yy, (p + q) / 2, th, hh, q - p, ph, 0.05, 'grow', o);
      };
      let cur = a;
      for (const o of [...ops].sort((p, q) => p.at - q.at)) {
        const s = o.at - o.w / 2, n = o.at + o.w / 2;
        seg(cur, s, y, H); seg(s, n, y, o.y); seg(s, n, y + o.y + o.h, H - o.y - o.h);
        cur = n;
        if (!out) continue;
        const ry = ax === 'x' ? 0 : Math.PI / 2, X = ax === 'x' ? o.at : fix, Z = ax === 'x' ? fix : o.at, dx = ry ? out : 0, dz = ry ? 0 : out, L = { level: lv, ry };
        if (o.door) put('wood', X, y, Z, o.w - 0.1, o.h - 0.05, 0.07, ph, 0.4, 'pop', L);
        else {
          put('frame', X, y + o.y, Z, o.w, o.h, 0.1, ph, 0.35, 'pop', { ...L, color: ALU });
          put('pane', X, y + o.y, Z, o.w, o.h, 0.02, ph, 0.35, 'pop', L);
          if (shade) put('trim', X + dx * 0.45, y + o.y + o.h + 0.16, Z + dz * 0.45, o.w + 0.7, 0.1, 0.7, ph, 0.4, 'pop', { ...L, color: '#fbf8f1' });
        }
        put('tframe', X + dx * 0.1, y + o.y - (o.door ? 0 : 0.12), Z + dz * 0.1, o.w + 0.24, o.h + (o.door ? 0.12 : 0.24), 0.2, ph, 0.35, 'pop', { ...L, color: '#fbf8f1' });
      }
      seg(cur, e, y, H);
    };
    const F = (name: string, lx: number, lz: number, ry: number, s = 1, lv = 1, y = y0 + 0.03) =>
      furn.push({ name, x: cx + f * lx, y, z: cz + f * lz, ry: ry + (f > 0 ? 0 : Math.PI), s, level: lv });
    const bed = (x: number, z: number, y: number, lv: number, col: string, flip = false) => {
      const s = flip ? -1 : 1, o = { level: lv };
      put('wood', x, y + 0.04, z - s * 1.1, 1.95, 1.15, 0.1, 'walls2', 0.3, 'grow', o);
      put('wood', x, y + 0.04, z, 1.85, 0.28, 2.15, 'walls2', 0.3, 'grow', o);
      put('soft', x, y + 0.3, z, 1.75, 0.26, 2.05, 'walls2', 0.35, 'grow', { ...o, color: '#f5f1ea' });
      put('soft', x, y + 0.34, z + s * 0.42, 1.84, 0.26, 1.28, 'walls2', 0.4, 'grow', { ...o, color: col });
      for (const k of [-1, 1]) {
        put('soft', x + k * 0.44, y + 0.54, z - s * 0.72, 0.66, 0.16, 0.42, 'walls2', 0.4, 'grow', { ...o, color: '#fffdf8' });
        put('wood', x + k * 1.25, y + 0.04, z - s * 0.85, 0.44, 0.48, 0.42, 'walls2', 0.4, 'grow', o);
      }
    };
    const porch = -1.2, pz = fr - 3.1; // open porch front-left, living room front-right
    put('conc', 0, 0, b + D / 2, W + 0.6, y0 - 0.22, D + 0.6, 'pad', 0, 'grow', { color: '#b7b0a4' });
    for (let k = 0; k < 2; k++) put('stone', -2.4, 0, fr + 0.45 + k * 0.32, 2.4, 0.34 - k * 0.17, 0.34, 'pad', 0.4, 'grow');
    // ground floor
    put('conc', 0, y0 - 0.2, b + D / 2, W + 0.1, 0.17, D + 0.1, 'walls1', 0, 'grow', { ...L1, color: '#c9c2b6' });
    put('tile', 0, y0 - 0.03, b + D / 2, W - 0.1, 0.06, D - 0.1, 'walls1', 0.1, 'grow', { ...L1, color: '#f4eee2' });
    wall('x', b, xl, xr, y0, 'walls1', 1, [{ at: -3, w: 1.6, y: 1, h: 1.2 }, { at: 2.6, w: 2, y: 1, h: 1.2 }], -1);
    wall('z', xr, b, fr, y0, 'walls1', 1, [{ at: b + 2.2, w: 1.5, y: 1, h: 1.2 }, { at: b + 7, w: 2.2, y: 0.7, h: 1.6 }], 1, 0.22, true);
    wall('z', xl, b, pz, y0, 'walls1', 1, [{ at: b + 2, w: 1.4, y: 1, h: 1.2 }, { at: b + 5, w: 1.4, y: 1, h: 1.2 }], -1, 0.22, true);
    wall('x', fr, porch, xr, y0, 'walls1', 1, [{ at: 2.1, w: 3.6, y: 0.35, h: 2.1 }], 1, 0.22, true);
    wall('x', pz, xl, porch, y0, 'walls1', 1, [{ at: -2.4, w: 1.2, y: 0, h: 2.3, door: true }, { at: -4.2, w: 0.9, y: 0.8, h: 1.5 }], 1);
    wall('z', porch, pz, fr, y0, 'walls1', 1);
    wall('z', -1.4, b, b + 3.6, y0, 'walls1', 1, [{ at: b + 2.8, w: 0.9, y: 0, h: 2.1 }], 0, 0.14);
    wall('x', b + 3.6, xl, -1.4, y0, 'walls1', 1, [], 0, 0.14);
    put('stone', xl + 0.35, 0.1, fr - 0.3, 0.55, y0 + H - 0.1, 0.55, 'frame1', 0.1, 'grow', L1);
    put('soft', 2.2, y0 + 0.03, fr - 2.3, 3.6, 0.03, 2.5, 'walls2', 0, 'pop', { ...L1, color: '#b9674a' });
    F('sofa', 2.2, fr - 3.75, 0); F('coffee', 2.2, fr - 2.3, 0); F('armchair', 4.15, fr - 2.2, -Math.PI / 2);
    F('plant', 4.6, fr - 0.7, 0, 1.6); F('plant', -0.7, fr - 0.6, 1, 1.4);
    F('dtable', 2.3, b + 4, 0);
    for (const [x, z, a] of [[1.7, 3.15, 0], [2.9, 3.15, 0], [1.7, 4.85, Math.PI], [2.9, 4.85, Math.PI]]) F('dchair', x, b + z, a);
    put('wood', 1.4, y0 + 0.03, b + 0.45, 4.6, 0.86, 0.62, 'walls2', 0, 'grow', L1);
    put('soft', 1.4, y0 + 0.89, b + 0.46, 4.7, 0.05, 0.68, 'walls2', 0.1, 'grow', { ...L1, color: '#2f2d2b' });
    F('stove', 4.3, b + 0.5, 0);
    bed(-3.4, b + 1.5, y0, 1, '#56766b'); F('cabinet', -3.4, b + 4.05, 0, 0.9);
    // first floor
    const y1 = y0 + H, y2 = y1 + 0.25, bz = fr - 2.6;
    put('trim', 0, y1, b + D / 2 + 0.2, W + 0.7, 0.22, D + 0.9, 'frame1', 0.25, 'drop', { ...L2, color: '#f6f1e7' });
    put('wood', 0, y1 + 0.2, b + D / 2, W - 0.2, 0.05, D - 0.1, 'walls2', 0, 'grow', L2);
    wall('x', b, xl, xr, y2, 'walls2', 2, [{ at: -2.8, w: 1.8, y: 0.9, h: 1.3 }, { at: 2.8, w: 1.8, y: 0.9, h: 1.3 }], -1);
    wall('z', xr, b, bz, y2, 'walls2', 2, [{ at: b + 2, w: 1.5, y: 0.9, h: 1.3 }, { at: b + 5.2, w: 1.5, y: 0.9, h: 1.3 }], 1, 0.22, true);
    wall('z', xl, b, fr + 0.4, y2, 'walls2', 2, [{ at: b + 2, w: 1.5, y: 0.9, h: 1.3 }, { at: b + 7, w: 1.6, y: 0.9, h: 1.3 }], -1, 0.22, true);
    wall('x', fr + 0.4, xl, -0.6, y2, 'walls2', 2, [{ at: -2.9, w: 2.8, y: 0.5, h: 1.95 }], 1, 0.22, true);
    wall('z', -0.6, bz, fr + 0.4, y2, 'walls2', 2);
    wall('x', bz, -0.6, xr, y2, 'walls2', 2, [{ at: 2.3, w: 3, y: 0.05, h: 2.3 }], 1);
    wall('z', -0.6, b, bz, y2, 'walls2', 2, [{ at: b + 5.6, w: 0.9, y: 0, h: 2.1 }], 0, 0.14);
    wall('x', b + 4.3, xl, -0.6, y2, 'walls2', 2, [{ at: -1.4, w: 0.9, y: 0, h: 2.1 }], 0, 0.14);
    put('rail', 2.3, y2, fr + 0.5, 5.7, 1.02, 0.08, 'walls2', 0.4, 'grow', { ...L2, color: IRON });
    put('rail', xr + 0.15, y2, fr - 1.05, 3.1, 1.02, 0.08, 'walls2', 0.4, 'grow', { ...L2, ry: Math.PI / 2, color: IRON });
    bed(-3, b + 1.5, y2, 2, '#b9674a'); bed(2.4, b + 1.5, y2, 2, '#5b7391'); bed(-3, fr - 1.4, y2, 2, '#8a7a5c', true);
    F('armchair', 4.2, b + 4.9, -Math.PI / 2, 1, 2, y2); F('plant', 0.1, b + 0.6, 0, 1.4, 2, y2);
    F('plant', 4.5, fr - 0.4, 0, 1.6, 2, y2); F('plant', -0.1, fr - 0.4, 2, 1.4, 2, y2); F('armchair', 1.6, fr - 1.2, 0.3, 0.95, 2, y2);
    // roof
    const y3 = y2 + H, half = bz - b;
    put('trim', 0, y3, b + half / 2, W + 0.8, 0.22, half + 0.7, 'roof', 0, 'drop', { ...L3, color: '#f6f1e7' });
    put('trim', -2.85, y3 + 0.003, (bz + fr + 0.4) / 2, 5.4, 0.22, 3.6, 'roof', 0.05, 'drop', { ...L3, color: '#f6f1e7' });
    const p = (x: number, z: number, a: number, d: number) => {
      put('wall', x, y3 + 0.22, z, a, 0.85, d, 'roof', 0.15, 'grow', { ...L3, color: c });
      put('trim', x, y3 + 1.07, z, a + 0.1, 0.08, d + 0.1, 'roof', 0.25, 'drop', { ...L3, color: acc });
    };
    p(0, b, W + 0.2, 0.16); p(xr, b + half / 2, 0.16, half); p(xl, b + D / 2 + 0.2, 0.16, D + 0.4); p(2.3, bz, 5.8, 0.16); p(-2.85, fr + 0.4, 4.6, 0.16); p(-0.6, (bz + fr + 0.4) / 2, 0.16, 3);
    for (let k = 0; k < 6; k++) put('wood', 2.4, y3 - 0.04, bz + 0.4 + k * 0.5, 5.8, 0.17, 0.09, 'roof', 0.3, 'drop', L3);
    put('wall', 3.4, y3 + 0.22, b + 1.7, 2.8, 2.35, 3, 'roof', 0.2, 'rise', { ...L3, color: c });
    put('trim', 3.4, y3 + 2.57, b + 1.7, 3.4, 0.16, 3.6, 'roof', 0.3, 'drop', { ...L3, color: '#f6f1e7' });
    put('wood', 3.4, y3 + 0.22, b + 3.22, 0.9, 2, 0.06, 'roof', 0.35, 'pop', L3);
    put('tank', 3.4, y3 + 2.73, b + 1.7, 1.15, 1.25, 1.15, 'roof', 0.4, 'pop', { ...L3, color: '#1d1e20' });
    for (let k = 0; k < 4; k++) put('solar', -4 + k * 1.2, y3 + 0.55, b + 2.4, 1.1, 0.06, 2, 'green', 0.1, 'pop', L3);
    put('carA', -3.7, 0.16, depth / 2 - 3, 1, 1, 1, 'green', 0.2, 'pop', { color: '#f2f2ef' });
  };

  /* ── blocks → plots ── */
  for (let hi = 0; hi < 4; hi++)
    for (let vi = 0; vi < 2; vi++) {
      const za = H_ROADS[hi].z + H_ROADS[hi].w / 2 + 1.5, zb = H_ROADS[hi + 1].z - H_ROADS[hi + 1].w / 2 - 1.5;
      const xa = V_ROADS[vi].x + V_ROADS[vi].w / 2 + 0.4, xb = V_ROADS[vi + 1].x - V_ROADS[vi + 1].w / 2 - 0.4;
      if (hi === 2 && vi === 1) { park(xa, xb, za, zb); continue; }
      const depth = (zb - za) / 2;
      for (const row of [0, 1]) {
        const z0 = za + row * depth, f = row ? 1 : -1;
        let x = xa;
        while (x < xb - 8.5) {
          const isHero = !hero.found && hi === 2 && vi === 0 && row === 0 && x > -62;
          const w = isHero || r() > 0.55 ? 12 : 9.3;
          if (x + w > xb + 0.01) break;
          const cx = x + w / 2, cz = z0 + depth / 2, wave = waveOf(cx, cz), x2 = x + w, z2 = z0 + depth;
          lines.push({ w: wave, p: [x, 0.3, z0, x2, 0.3, z0, x2, 0.3, z0, x2, 0.3, z2, x2, 0.3, z2, x, 0.3, z2, x, 0.3, z2, x, 0.3, z0] });
          for (const a of [x, x2]) raw('trim', a, 0, z0, 0.16, 0.45, 0.16, 'survey', wave, 'grow', { color: '#f4f0e6' });
          if (isHero) { hero = { x: cx, z: cz - f * 1.4, found: true, f, cx, cz, b: -depth / 2 + 0.7, fr: -depth / 2 + 0.7 + 9.8 }; showHome(cx, cz, w, depth, f, wave); }
          else if (r() < 0.9) villa(cx, cz, w, depth, f, wave);
          else {
            for (let k = 0; k < 26; k++) tuft(x + r() * w, z0 + r() * depth, 0.9, wave);
            if (r() > 0.4) tree(cx, cz, 0.9, wave);
          }
          x += w;
        }
      }
    }
  for (let x = X0 + 17; x < X1; x += 10) for (const s of [-1, 1]) if (Math.abs(x) > 8 && !(s > 0 && Math.abs(x - hero.x) < 15)) tree(x, s * 7.9, 0.62, waveOf(x, 8));

  return { P, lines, furn, hero };
}
