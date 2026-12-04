/* Trees built the way games build them: branch skeleton + alpha-cut leaf cards with crown-shaped normals, wind and back-lighting. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, lerp } from './util';
import { shared } from './mats';

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/** Bleed leaf colour under transparent pixels so mip-maps never fringe. */
const solidify = (g: CanvasRenderingContext2D, w: number, h: number, c: [number, number, number]) => { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i + 3] < 8) { a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = 1; } g.putImageData(d, 0, 0); };

export function leafTex(seed = 3) {
  const r = rng(seed);
  return canvas(512, 512, (g) => {
    const leaf = (x: number, y: number, a: number, L: number, sh: number) => {
      g.save(); g.translate(x, y); g.rotate(a); const W = L * 0.2, gr = g.createLinearGradient(0, -W, 0, W);
      const c = (k: number) => `rgb(${Math.round((150 + 40 * r()) * sh * k)},${Math.round((186 + 22 * r()) * sh * k)},${Math.round((92 + 20 * r()) * sh * k)})`;
      gr.addColorStop(0, c(0.78)); gr.addColorStop(0.49, c(0.92)); gr.addColorStop(0.51, c(1.12)); gr.addColorStop(1, c(1)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.25, -W * 1.25, L * 0.7, -W, L, 0); g.bezierCurveTo(L * 0.7, W, L * 0.25, W * 1.25, 0, 0); g.fill();
      g.strokeStyle = 'rgba(225,235,170,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.95, 0); g.stroke(); g.restore();
    };
    for (let layer = 0; layer < 3; layer++) for (let k = 0; k < 8; k++) { // twigs radiating from the card centre
      const a = (k / 8) * Math.PI * 2 + layer * 0.5 + r() * 0.4, len = 150 + r() * 65; let x = 256, y = 256;
      for (let s = 0; s < 9; s++) { const aa = a + Math.sin(s * 0.8 + k) * 0.18, nx = x + Math.cos(aa) * len / 9, ny = y + Math.sin(aa) * len / 9; g.strokeStyle = '#6a5238'; g.lineWidth = 4 - s * 0.35; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; if (s > 0) for (const sd of [-1, 1]) leaf(x, y, aa + sd * (0.6 + r() * 0.5), 36 + r() * 24, 0.5 + layer * 0.22 + r() * 0.12); }
      leaf(x, y, a, 44, 0.7 + layer * 0.15);
    }
    solidify(g, 512, 512, [104, 128, 62]);
  });
}
export function frondTex() {
  const r = rng(9);
  return canvas(256, 1024, (g) => {
    for (let i = 0; i < 92; i++) { const y = 1010 - i * 10.8, t = i / 92, L = 122 * Math.pow(Math.sin(Math.PI * (0.1 + t * 0.86)), 0.55); for (const s of [-1, 1]) { const k = 0.72 + r() * 0.4, up = 34 + t * 60; g.fillStyle = `rgb(${130 * k | 0},${168 * k | 0},${74 * k | 0})`; g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + s * L * 0.6, y - up * 0.35 - 4, 128 + s * L, y - up + r() * 16); g.quadraticCurveTo(128 + s * L * 0.55, y - up * 0.35 + 6, 128, y + 8); g.fill(); } }
    g.strokeStyle = '#c3b26a'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 1024); g.lineTo(128, 20); g.stroke(); solidify(g, 256, 1024, [92, 120, 52]);
  });
}
export function grassTex() {
  const r = rng(5);
  return canvas(256, 128, (g) => { for (let i = 0; i < 130; i++) { const x = r() * 256, h = 40 + r() * 80, b = (r() - 0.5) * 46, k = 0.55 + r() * 0.5; g.strokeStyle = `rgb(${(150 + r() * 50) * k | 0},${178 * k | 0},${88 * k | 0})`; g.lineWidth = 1.6 + r() * 1.8; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + b * 0.2, 128 - h * 0.6, x + b, 128 - h); g.stroke(); } solidify(g, 256, 128, [120, 140, 72]); });
}

export function leafMat(map: THREE.Texture, o: { sway?: number; trans?: number; alpha?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: o.alpha ?? 0.42, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, vertexColors: true, envMapIntensity: 0.75 });
  m.alphaToCoverage = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.time, uSunV: shared.sunV, uSunC: shared.sunC, uWind: shared.wind });
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uTime, uWind;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip = vec3(0.0);
      #ifdef USE_INSTANCING
        ip = instanceMatrix[3].xyz;
      #endif
      float ph = ip.x * 0.11 + ip.z * 0.13, a = uWind * ${(o.sway ?? 0.1).toFixed(3)} * clamp(transformed.y * 0.16, 0.0, 1.6);
      transformed.x += (sin(uTime * 1.3 + ph) * 0.7 + sin(uTime * 3.1 + ph + position.z * 1.7 + position.y) * 0.32) * a; transformed.z += (cos(uTime * 1.05 + ph) * 0.5 + sin(uTime * 3.7 + position.x * 1.9) * 0.3) * a; }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uSunV, uSunC;\nvoid main() {')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * uSunC * ${(o.trans ?? 0.5).toFixed(2)} * (0.12 + pow(max(dot(normalize(-vViewPosition), uSunV), 0.0), 3.0));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `leaf${o.sway}|${o.trans}`;
  return m;
}

const tube = (pts: THREE.Vector3[], r0: number, r1: number, seg: number, rad: number, col: THREE.Color, vr = 1) => {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, 1, rad), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute, c = new Float32Array(p.count * 3), cv = new THREE.CatmullRomCurve3(pts), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const t = uv.getX(i); cv.getPointAt(Math.min(1, Math.round(t * seg) / seg), q); const k = lerp(r0, r1, t); p.setXYZ(i, q.x + (p.getX(i) - q.x) * k, q.y + (p.getY(i) - q.y) * k, q.z + (p.getZ(i) - q.z) * k); const u = uv.getY(i); uv.setXY(i, u * vr, t * cv.getLength() * 0.7); c.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
};

/** Broad-leaf tree (mango / rain-tree proportions). Height ≈ 7, crown ≈ 6 across; scale per instance. */
export function treeGeo(seed: number, cards = 260, shape: { h?: number; w?: number; th?: number } = {}) {
  const r = rng(seed), H = shape.h ?? 5, W = shape.w ?? 3.1, T = shape.th ?? 2.2, wood: THREE.BufferGeometry[] = [], white = new THREE.Color('#fff'), tips: THREE.Vector3[] = [], top = new THREE.Vector3((r() - 0.5) * 0.5, H * 0.46, (r() - 0.5) * 0.5);
  wood.push(tube([new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0.06, H * 0.2, 0.04), top], 0.25, 0.15, 5, 8, white, 2));
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r() * 0.6, rr = W * (0.42 + r() * 0.34), e = new THREE.Vector3(Math.cos(a) * rr, H * 0.82 + r() * T * 0.7, Math.sin(a) * rr);
    wood.push(tube([top.clone().multiplyScalar(0.94), top.clone().lerp(e, 0.5).add(new THREE.Vector3(0, -0.2 + r() * 0.3, 0)), e], 0.11, 0.028, 4, 5, white, 1)); tips.push(e);
  }
  tips.push(new THREE.Vector3(0, H + T * 0.8, 0), new THREE.Vector3(W * 0.2, H + T * 0.45, -W * 0.2));
  const blobs = tips.map((t) => ({ c: t, s: 0.95 + r() * 0.65 }));
  const cen = new THREE.Vector3(0, H * 0.94, 0), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    const b = blobs[i % blobs.length], th = r() * 6.283, cz = r() * 1.75 - 0.75, sr = Math.sqrt(Math.max(0, 1 - cz * cz)), rad = b.s * (0.62 + 0.42 * r()) * (W / 3.1), d = new THREE.Vector3(Math.cos(th) * sr, cz * 0.78, Math.sin(th) * sr), c = b.c.clone().addScaledVector(d, rad);
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.2, r() - 0.5).multiplyScalar(1.1)).normalize());
    const roll = r() * 6.283, sz = (0.62 + r() * 0.34) * (260 / cards) ** 0.36, o = pos.length / 3, depth = c.clone().sub(cen).length() / (W * 1.15), ao = lerp(0.36, 1, Math.min(1, depth)) * lerp(0.66, 1.06, Math.min(1, Math.max(0, (c.y - H * 0.65) / (H * 0.75)))), tint = 0.9 + r() * 0.2, warm = r() * 0.1;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll), (x * y) * 0.12).multiplyScalar(sz).applyQuaternion(q).add(c); pos.push(v.x, v.y, v.z); nn.copy(v).sub(cen).normalize().lerp(d, 0.45).normalize(); nor.push(nn.x, nn.y, nn.z); uv.push((x + 1) / 2, (y + 1) / 2); col.push(ao * tint * (1 + warm), ao * tint, ao * tint * (1 - warm)); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaves.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaves.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); leaves.setIndex(idx);
  return { wood: mergeGeometries(wood)!, leaves };
}
/** Coconut palm: leaning ringed trunk, 20 arching fronds and a few coconuts. Height ≈ 8. */
export function palmGeo(seed: number, fronds = 20) {
  const r = rng(seed), H = 8, lean = 0.5 + r() * 0.9, top = new THREE.Vector3(lean, H, 0), tr = tube([new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(lean * 0.1, H * 0.3, 0), new THREE.Vector3(lean * 0.5, H * 0.7, 0.05), top], 0.19, 0.11, 14, 9, new THREE.Color('#fff'), 1);
  const p0 = tr.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p0.count; i++) { const y = p0.getY(i); if (y < 0.6) { const k = 1 + (0.6 - y) * 0.9; p0.setX(i, p0.getX(i) * k); p0.setZ(i, p0.getZ(i) * k); } }
  const nuts = Array.from({ length: 6 }, (_, i) => { const g = new THREE.SphereGeometry(0.13, 8, 6).translate(top.x + Math.cos(i) * 0.24, H - 0.22 - (i % 2) * 0.12, Math.sin(i) * 0.24), n = g.attributes.position.count, c = new Float32Array(n * 3); for (let k = 0; k < n; k++) c.set([0.5, 0.62, 0.2], k * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], S = 8;
  for (let f = 0; f < fronds; f++) {
    const a = (f * 2.39996) + r() * 0.3, tier = f / fronds, L = 2.9 + r() * 0.7, e0 = lerp(1.25, -0.25, tier), droop = lerp(1.5, 1.35, tier) + r() * 0.25, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), s = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), c = top.clone(), sh = lerp(1.08, 0.7, tier) * (0.9 + r() * 0.2), o = pos.length / 3;
    for (let i = 0; i <= S; i++) {
      const t = i / S, e = e0 - droop * t * t * 0.95, w = 0.62, tw = 0.16 + t * 0.1; if (i) c.addScaledVector(d, Math.cos(e) * L / S).y += Math.sin(e) * L / S;
      const un = new THREE.Vector3(-d.x * Math.sin(e), Math.cos(e), -d.z * Math.sin(e));
      for (const k of [-1, 0, 1]) { pos.push(c.x + s.x * k * w - un.x * Math.abs(k) * tw * 1.6, c.y - un.y * Math.abs(k) * tw * 1.6, c.z + s.z * k * w - un.z * Math.abs(k) * tw * 1.6); const nv = un.clone().addScaledVector(s, k * 0.35).normalize(); nor.push(nv.x, Math.abs(nv.y) * 0.7 + 0.3, nv.z); uv.push((k + 1) / 2, t); const q = sh * lerp(0.62, 1.05, Math.min(1, t * 2)); col.push(q * (tier > 0.9 ? 1.5 : 1), q, q * 0.95); }
      if (i < S) { const b = o + i * 3; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4); }
    }
  }
  const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaves.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaves.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); leaves.setIndex(idx);
  return { wood: mergeGeometries([tr, ...nuts])!, leaves };
}
/** Crossed cards: grass tufts and low shrubs. */
export function tuftGeo(w = 1, h = 0.5, n = 3) {
  const gs = Array.from({ length: n }, (_, i) => { const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0).rotateX(0.12).rotateY((i / n) * Math.PI); const c = g.attributes.position.count, col = new Float32Array(c * 3); for (let k = 0; k < c; k++) { const y = g.attributes.position.getY(k) / h, v = 0.55 + y * 0.5; col.set([v, v, v], k * 3); g.attributes.normal.setXYZ(k, 0, 1, 0); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; });
  return mergeGeometries(gs)!;
}
export function shrubGeo(seed: number, cards = 34) { const t = treeGeo(seed, cards, { h: 0.55, w: 0.75, th: 0.3 }); const p = t.leaves.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.55, Math.max(0, p.getY(i) * 0.55 - 0.05), p.getZ(i) * 0.55); return t.leaves; }
