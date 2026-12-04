import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rbox, join, cut, disc, mirror, sculpt, type F, type V } from './sculpt';

const wheel = (x: number, z: number, r: number) => {
  const paint = (g: THREE.BufferGeometry, c: V) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const s = Math.sign(x), parts = [paint(new THREE.TorusGeometry(r - 0.085, 0.1, 10, 26).rotateY(Math.PI / 2), [0.02, 0.02, 0.022]), paint(new THREE.CylinderGeometry(r - 0.11, r - 0.11, 0.1, 22).rotateZ(Math.PI / 2), [0.06, 0.06, 0.065])];
  for (let k = 0; k < 5; k++) parts.push(paint(new THREE.BoxGeometry(0.03, r * 1.2, 0.055).translate(s * 0.065, 0, 0).rotateX((k / 5) * Math.PI), [0.62, 0.64, 0.67]));
  return mergeGeometries(parts)!.translate(x, r, z);
};
/** Compact SUV / hatchback, forward = +z, ≈4.2 m. White paint areas take the instance colour. */
export function carGeo(suv = false, step = 0.075) {
  const h = suv ? 0.12 : 0, len = suv ? 2.12 : 1.95, wz = suv ? 1.3 : 1.22;
  const lower = join(0.16, rbox([0, 0.62 + h * 0.5, 0], [0.86, 0.3 + h * 0.5, len], 0.2), rbox([0, 0.8 + h, 0.95], [0.78, 0.17, 0.95], 0.15, 0.07), rbox([0, 0.82 + h, -0.8], [0.8, 0.2, 1.05], 0.16));
  const cabin: F = (x, y, z) => { const t = Math.max(0, Math.min(1, (y - 0.95 - h) / 0.62)), zz = (z + 0.42) / (1 - t * 0.3) - 0.42 - t * (suv ? 0.18 : 0.02); return rbox([0, 1.12 + h, -0.42], [0.74, 0.44 + h * 0.5, suv ? 1.42 : 1.25], 0.2)(x / (1 - t * 0.14), y, zz) * 0.72; };
  const arches = mirror(join(0.01, disc([0.86, 0.34, wz], 0.41, 0.26), disc([0.86, 0.34, -wz], 0.41, 0.26)));
  const body = cut(0.05, join(0.09, lower, cabin), arches), g = sculpt(body, [-1, 0.18, -2.35], [1, 1.95, 2.35], step, (x, y, z, n) => {
    const gl: V = [0.02, 0.028, 0.035], ax = Math.abs(x), by = 1.0 + h, ty = 1.43 + h;
    if (y > by && y < ty && n.y < 0.8) { if (ax > 0.5 && Math.abs(n.x) > 0.6) { if (Math.abs(z + 0.35) > 0.06 && z < 0.62 && z > (suv ? -1.6 : -1.35)) return gl; } else if (Math.abs(n.z) > 0.3 && ax < 0.66) return gl; }
    if (z > len - 0.24 && y > 0.66 + h && y < 0.83 + h && ax > 0.48) return [2.4, 2.35, 2.1]; if (z < -len + 0.2 && y > 0.74 + h && y < 0.98 + h && ax > 0.55) return [1.1, 0.03, 0.03];
    if (z > len - 0.16 && ax < 0.45 && y > 0.45 && y < 0.8 + h) return [0.03, 0.03, 0.035]; if (y < 0.42 || (suv && y < 0.5)) return [0.04, 0.04, 0.045]; return [1, 1, 1];
  });
  return mergeGeometries([g, ...[[0.78, wz], [-0.78, wz], [0.78, -wz], [-0.78, -wz]].map(([x, z]) => wheel(x, z, 0.34))].map((q) => { const t = q.index ? q.toNonIndexed() : q; t.deleteAttribute('uv'); return t; }))!;
}
/** Road roller + tipper used while the roads are being laid. */
export function rollerGeo() {
  const tint = (g: THREE.BufferGeometry, c: V) => { const t = g.toNonIndexed(), n = t.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); t.setAttribute('color', new THREE.BufferAttribute(a, 3)); t.deleteAttribute('uv'); return t; };
  const Y: V = [0.9, 0.5, 0.03], K: V = [0.04, 0.04, 0.045], S: V = [0.42, 0.42, 0.42], s = (f: F, lo: V, hi: V, c: V) => tint(sculpt(f, lo, hi, 0.09), c), cyl = (r: number, w: number, z: number, y: number, c: V) => tint(new THREE.CylinderGeometry(r, r, w, 34).rotateZ(Math.PI / 2).translate(0, y, z), c), bx = (w: number, h: number, d: number, x: number, y: number, z: number, c: V) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  return mergeGeometries([s(rbox([0, 1.25, -1.2], [0.8, 0.48, 1.15], 0.2), [-1, 0.6, -2.6], [1, 1.9, 0.2], Y), cyl(0.72, 1.9, 1.7, 0.72, S), cyl(0.72, 0.5, -1.5, 0.72, K), bx(2.2, 0.16, 0.9, 0, 1.5, 1.7, Y), bx(0.14, 0.9, 0.2, 1.03, 1.1, 1.7, Y), bx(0.14, 0.9, 0.2, -1.03, 1.1, 1.7, Y), cyl(0.7, 0.45, -1.5, 0.72, K).translate(0.72, 0, 0), cyl(0.7, 0.45, -1.5, 0.72, K).translate(-0.72, 0, 0), bx(1.7, 0.08, 1.7, 0, 2.75, -0.1, Y), ...[[0.75, 0.65], [-0.75, 0.65], [0.75, -0.85], [-0.75, -0.85]].map(([x, z]) => bx(0.07, 1.4, 0.07, x, 2.05, z, K)), bx(0.5, 0.5, 0.5, 0, 1.6, -0.1, K), bx(0.9, 0.3, 1.2, 0, 1.2, 0.5, Y)])!;
}
export function tipperGeo() {
  const tint = (g: THREE.BufferGeometry, c: V) => { const t = g.toNonIndexed(), n = t.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); t.setAttribute('color', new THREE.BufferAttribute(a, 3)); t.deleteAttribute('uv'); return t; };
  const cab = sculpt(join(0.06, rbox([0, 1.65, 2.6], [1.12, 1.0, 0.85], 0.16), rbox([0, 0.85, 2.75], [1.15, 0.3, 0.85], 0.1)), [-1.4, 0.4, 1.5], [1.4, 2.9, 3.8], 0.09, (x, y, z, n) => (y > 1.75 && y < 2.45 && ((n.z > 0.6 && Math.abs(x) < 0.98) || (Math.abs(n.x) > 0.7 && z > 2.1 && z < 3.2)) ? [0.02, 0.03, 0.04] : z > 3.4 && y < 1 && Math.abs(x) > 0.7 ? [2, 1.9, 1.6] : [0.85, 0.3, 0.06])).toNonIndexed();
  const tub = tint(sculpt(cut(0.03, rbox([0, 1.85, -0.9], [1.2, 0.75, 2.4], 0.08), rbox([0, 2.35, -0.9], [1.1, 0.95, 2.3], 0.06)), [-1.4, 0.95, -3.5], [1.4, 2.8, 1.7], 0.1), [0.75, 0.66, 0.5]), load = tint(sculpt(join(0.5, rbox([0, 1.9, -0.9], [1.05, 0.5, 2.2], 0.2), rbox([0, 2.35, -0.7], [0.55, 0.35, 1.2], 0.3)), [-1.3, 1.2, -3.4], [1.3, 3, 1.6], 0.12), [0.2, 0.17, 0.15]), ch = tint(new THREE.BoxGeometry(0.9, 0.3, 6.4).translate(0, 0.85, 0), [0.05, 0.05, 0.05]);
  return mergeGeometries([cab, tub, load, ch, ...[2.5, -1.5, -2.6].flatMap((z) => [1, -1].map((x) => wheel(x, z, 0.5).toNonIndexed()))].map((g) => { g.deleteAttribute('uv'); return g; }))!;
}
