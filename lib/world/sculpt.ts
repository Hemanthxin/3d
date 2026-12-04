/* Tiny sculpting kit: describe a form with blended solids (signed distances) and mesh it smoothly (surface nets). */
import * as THREE from 'three';
export type V = [number, number, number];
export type F = (x: number, y: number, z: number) => number;
const { hypot, max, min, abs, sqrt } = Math;
export const ball = (c: V, r: number, s: V = [1, 1, 1]): F => (x, y, z) => { const a = (x - c[0]) / s[0], b = (y - c[1]) / s[1], d = (z - c[2]) / s[2]; return (hypot(a, b, d) - r) * min(s[0], s[1], s[2]); };
export const rbox = (c: V, h: V, r: number, rx = 0): F => { const cs = Math.cos(rx), sn = Math.sin(rx); return (x, y, z) => { const X = x - c[0], y0 = y - c[1], z0 = z - c[2], Y = y0 * cs + z0 * sn, Z = -y0 * sn + z0 * cs, a = abs(X) - h[0] + r, b = abs(Y) - h[1] + r, d = abs(Z) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; }; };
/** Capsule with different end radii. */
export const limb = (a: V, b: V, ra: number, rb: number, sx = 1): F => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / L)); return hypot((x - a[0] - dx * t) / sx, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t); }; };
/** Disc across X (wheel arches, engine covers). */
export const disc = (c: V, r: number, hw: number, rd = 0.02): F => (x, y, z) => { const a = hypot(y - c[1], z - c[2]) - r + rd, b = abs(x - c[0]) - hw + rd; return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - rd; };
export const join = (k: number, ...f: F[]): F => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) { const e = f[i](x, y, z), h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * 0.25; } return d; };
export const cut = (k: number, a: F, ...b: F[]): F => (x, y, z) => { let d = a(x, y, z); for (const f of b) { const e = -f(x, y, z), h = max(k - abs(d - e), 0) / k; d = max(d, e) + h * h * k * 0.25; } return d; };
export const mirror = (f: F): F => (x, y, z) => f(abs(x), y, z);

export function sculpt(f: F, lo: V, hi: V, step: number, paint?: (x: number, y: number, z: number, n: THREE.Vector3) => V) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / step) + 1), [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz), I = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[I(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const id = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], e = step * 0.35, N = new THREE.Vector3();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, sx = 0, sy = 0, sz = 0, c = 0; const v: number[] = [];
    for (let q = 0; q < 8; q++) { const w = val[I(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; v.push(w); if (w < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) if (!(q & b)) { const A = v[q], B = v[q | b]; if (A < 0 !== B < 0) { const t = A / (A - B); sx += (q & 1) + (b === 1 ? t : 0); sy += ((q >> 1) & 1) + (b === 2 ? t : 0); sz += (q >> 2) + (b === 4 ? t : 0); c++; } }
    let x = lo[0] + (i + sx / c) * step, y = lo[1] + (j + sy / c) * step, z = lo[2] + (k + sz / c) * step;
    for (let it = 0; it < 2; it++) { const d = f(x, y, z); N.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)); const L = N.length() || 1; N.divideScalar(L); const s = Math.max(-step * 0.5, Math.min(step * 0.5, d)); x -= N.x * s; y -= N.y * s; z -= N.z * s; }
    id[I(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(N.x, N.y, N.z); if (paint) col.push(...paint(x, y, z, N));
  }
  const quad = (a: number, b: number, c: number, d: number, fl: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[I(i, j, k)] < 0;
    if (s !== val[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], !s);
    if (s !== val[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], !s);
    if (s !== val[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
void sqrt;
