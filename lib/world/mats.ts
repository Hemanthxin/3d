/* Photo-scanned PBR materials + metre-true texturing and bevels for scaled box instances. */
import * as THREE from 'three';

export const shared = { time: { value: 0 }, sunV: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color('#fff') }, night: { value: 0 }, paint: { value: 2 }, wind: { value: 1 } };

export class Lib {
  base: string; private l: THREE.TextureLoader; private c = new Map<string, THREE.Texture>(); aniso: number;
  constructor(base: string, aniso = 8, mgr?: THREE.LoadingManager) { this.base = base; this.aniso = aniso; this.l = new THREE.TextureLoader(mgr); }
  tex(name: string, srgb = false) {
    const key = name; let t = this.c.get(key);
    if (!t) { t = this.l.load(`${this.base}/tex/${name}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; this.c.set(key, t); }
    return t;
  }
  pbr(name: string, o: THREE.MeshStandardMaterialParameters = {}) {
    return new THREE.MeshStandardMaterial({ map: this.tex(name + '_d', true), normalMap: this.tex(name + '_n'), roughnessMap: this.tex(name + '_r'), roughness: 1, metalness: 0, ...o });
  }
  dispose() { this.c.forEach((t) => t.dispose()); }
}

/* Geometry whose corners are anchored in unit space (0..1 of the instance size) plus an offset in metres,
   so frames, rails, bevels and bars keep their real thickness however the instance is scaled. */
type A3 = [number, number, number];
export function anchored(boxes: { a: A3; b: A3; oa?: A3; ob?: A3 }[], bevel = 0) {
  const pos: number[] = [], off: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const { a, b, oa = [0, 0, 0], ob = [0, 0, 0] } of boxes) {
    const base = pos.length / 3, id: Record<string, number> = {};
    let n = base;
    for (let ax = 0; ax < 3; ax++) for (let c = 0; c < 8; c++) {
      const s = [c & 1 ? 1 : 0, c & 2 ? 1 : 0, c & 4 ? 1 : 0];
      for (let k = 0; k < 3; k++) { pos.push((s[k] ? b[k] : a[k]) - (k === 1 ? 0 : 0.5)); off.push((s[k] ? ob[k] : oa[k]) + (k === ax ? 0 : s[k] ? -bevel : bevel)); nor.push(k === ax ? (s[k] ? 1 : -1) : 0); }
      id[`${ax}${c}`] = n++;
    }
    const tri = (i: number, j: number, k: number, want: number[]) => {
      const P = (q: number) => [0, 1, 2].map((d) => pos[q * 3 + d] * 10 + off[q * 3 + d] * (bevel ? 1 : 1) * 3);
      const p = P(i), q = P(j), r = P(k), u = q.map((v, d) => v - p[d]), w = r.map((v, d) => v - p[d]);
      const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (x[0] * want[0] + x[1] * want[1] + x[2] * want[2] < 0) idx.push(i, k, j); else idx.push(i, j, k);
    };
    for (let ax = 0; ax < 3; ax++) for (const s of [0, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, at = (p: number, q: number) => id[`${ax}${(s << ax) | (p << u) | (q << v)}`], w = [0, 0, 0]; w[ax] = s ? 1 : -1;
      tri(at(0, 0), at(1, 0), at(1, 1), w); tri(at(0, 0), at(1, 1), at(0, 1), w);
    }
    if (bevel) {
      for (let ax = 0; ax < 3; ax++) for (const s of [0, 1]) for (const q of [0, 1]) { // edges running along axis ax
        const u = (ax + 1) % 3, v = (ax + 2) % 3, c0 = (s << u) | (q << v), c1 = c0 | (1 << ax), w = [0, 0, 0]; w[u] = s ? 1 : -1; w[v] = q ? 1 : -1;
        tri(id[`${u}${c0}`], id[`${u}${c1}`], id[`${v}${c1}`], w); tri(id[`${u}${c0}`], id[`${v}${c1}`], id[`${v}${c0}`], w);
      }
      for (let c = 0; c < 8; c++) tri(id[`0${c}`], id[`1${c}`], id[`2${c}`], [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx);
  return g;
}
export const boxGeo = (bevel = 0.03) => anchored([{ a: [0, 0, 0], b: [1, 1, 1] }], bevel);
/** Window / door frame in the XY plane: outer trim + mullions + transom. */
export const frameGeo = (t = 0.09, mull = 2, transom = 0.72) => {
  const b: Parameters<typeof anchored>[0] = [
    { a: [0, 0, 0], b: [0, 1, 1], ob: [t, 0, 0] }, { a: [1, 0, 0], b: [1, 1, 1], oa: [-t, 0, 0] },
    { a: [0, 0, 0], b: [1, 0, 1], oa: [t, 0, 0], ob: [-t, t, 0] }, { a: [0, 1, 0], b: [1, 1, 1], oa: [t, -t, 0], ob: [-t, 0, 0] },
  ];
  for (let i = 1; i <= mull; i++) { const x = i / (mull + 1); b.push({ a: [x, 0, 0.2], b: [x, 1, 0.8], oa: [-0.028, t, 0], ob: [0.028, -t, 0] }); }
  if (transom) b.push({ a: [0, transom, 0.25], b: [1, transom, 0.75], oa: [t, -0.025, 0], ob: [-t, 0.025, 0] });
  return anchored(b);
};
export const railGeo = (bars = 24) => {
  const b: Parameters<typeof anchored>[0] = [{ a: [0, 1, 0.5], b: [1, 1, 0.5], oa: [0, -0.06, -0.035], ob: [0, 0, 0.035] }, { a: [0, 0, 0.5], b: [1, 0, 0.5], oa: [0, 0.06, -0.02], ob: [0, 0.1, 0.02] }];
  for (let i = 0; i <= bars; i++) { const w = i % 6 ? 0.011 : 0.026; b.push({ a: [i / bars, 0, 0.5], b: [i / bars, 1, 0.5], oa: [-w, 0, -w], ob: [w, -0.05, w] }); }
  return anchored(b);
};
/** Steel reinforcement sticking out of a column before the next pour. */
export const rebarGeo = () => {
  const b: Parameters<typeof anchored>[0] = [], w = 0.013;
  for (const x of [0, 1]) for (const z of [0, 1]) b.push({ a: [x, 0, z], b: [x, 1, z], oa: [-w, 0, -w], ob: [w, 0, w] });
  for (const y of [0.35, 0.6, 0.85]) { for (const z of [0, 1]) b.push({ a: [0, y, z], b: [1, y, z], oa: [0, -w, -w], ob: [0, w, w] }); for (const x of [0, 1]) b.push({ a: [x, y, 0], b: [x, y, 1], oa: [-w, -w, 0], ob: [w, w, 0] }); }
  return anchored(b);
};
export const scaffoldGeo = () => {
  const b: Parameters<typeof anchored>[0] = [], w = 0.035;
  for (const x of [0, 0.25, 0.5, 0.75, 1]) for (const z of [0, 1]) b.push({ a: [x, 0, z], b: [x, 1, z], oa: [-w, 0, -w], ob: [w, 0, w] });
  for (const y of [0.24, 0.49, 0.74, 0.99]) { for (const z of [0, 1]) b.push({ a: [0, y, z], b: [1, y, z], oa: [-0.3, -w, -w], ob: [0.3, w, w] }); for (const x of [0, 0.25, 0.5, 0.75, 1]) b.push({ a: [x, y, 0], b: [x, y, 1], oa: [-w, -w, -0.2], ob: [w, w, 0.2] }); if (y < 0.9) b.push({ a: [0, y, 0.1], b: [1, y, 0.9], oa: [0, 0.04, 0], ob: [0, 0.09, 0] }); }
  return anchored(b);
};

const ISCALE = 'vec3 iS = vec3(1.0);\n#ifdef USE_INSTANCING\n iS = max(vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), vec3(1e-4));\n#endif\n';
const OFFSET = 'transformed += aOff / max(iS, abs(aOff) * 2.2 + 1e-4);\n';
export const anchorDepth = () => {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 aOff;\nvoid main() {\n' + ISCALE).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + OFFSET); };
  return m;
};

type BoxOpt = { tile?: number; grime?: number; brick?: boolean | 'raw'; glass?: boolean; flat?: boolean };
/** Adds bevels, world-metre UVs, weathering, (optionally) raw-brick → painted finish, and fake rooms behind glass. */
export function boxMat(m: THREE.MeshStandardMaterial, { tile = 2, grime = 0, brick = false, glass = false }: BoxOpt = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNight: shared.night, uPaint: shared.paint });
    s.vertexShader = s.vertexShader
      .replace('void main() {', `attribute vec3 aOff;\n${brick ? 'attribute float aWave; varying float vWave;' : ''}\nvarying vec3 vBP; varying vec3 vBN; varying vec3 vBS; varying vec3 vBV; varying float vRnd;\nvoid main() {\n` + ISCALE)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vec3 bp = position * iS + aOff; vec3 bo = vec3(0.0);
        #ifdef USE_INSTANCING
          bo = instanceMatrix[3].xyz;
        #endif
        vRnd = fract(sin(dot(floor(bo.xz * 3.0 + 0.5), vec2(12.9898, 78.233)) + floor(bo.y * 2.0)) * 43758.5453);
        vec3 an = abs(normal); vec2 buv = an.y > 0.7 ? bp.xz + bo.xz : an.x > 0.7 ? bp.zy + bo.zy : bp.xy + bo.xy;
        buv /= ${tile.toFixed(3)};
        #ifdef USE_MAP
          vMapUv = buv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = buv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = buv;
        #endif
        vBP = bp; vBN = normal; vBS = iS; ${brick ? 'vWave = aWave;' : ''}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal * iS;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + OFFSET)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { mat4 im = modelMatrix;
        #ifdef USE_INSTANCING
          im = modelMatrix * instanceMatrix;
        #endif
        vec3 wv = (im * vec4(transformed, 1.0)).xyz - cameraPosition; vBV = vec3(dot(wv, im[0].xyz / iS.x), dot(wv, im[1].xyz / iS.y), dot(wv, im[2].xyz / iS.z)); }`);
    let f = s.fragmentShader.replace('void main() {', `varying vec3 vBP; varying vec3 vBN; varying vec3 vBS; varying vec3 vBV; varying float vRnd; uniform float uNight, uPaint; ${brick ? 'varying float vWave;' : ''}
      float bh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float bn(vec2 p){ vec2 i = floor(p), q = fract(p); q = q*q*(3.0-2.0*q); return mix(mix(bh(i), bh(i+vec2(1,0)), q.x), mix(bh(i+vec2(0,1)), bh(i+vec2(1,1)), q.x), q.y); }
      void main() {`);
    if (grime || brick) f = f.replace('#include <color_fragment>', `
      #include <color_fragment>
      { vec2 q = abs(vBN.x) > 0.7 ? vBP.zy : vBP.xy; float side = 1.0 - step(0.7, abs(vBN.y));
        float st = bn(vec2(q.x * 3.2 + vRnd * 90.0, q.y * 0.35)) * bn(vec2(q.x * 9.0, q.y * 0.8 + vRnd * 9.0));
        float g = side * (smoothstep(0.7, 0.0, vBP.y) * (0.35 + 0.65 * bn(q * 2.3 + vRnd * 30.0)) * 0.75 + smoothstep(0.28, 0.62, st) * smoothstep(1.6, 0.0, vBS.y - vBP.y) * 0.8);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.53, 0.45), clamp(g, 0.0, 1.0) * ${grime.toFixed(2)});
        diffuseColor.rgb *= 0.95 + 0.1 * bn(q * 0.7 + vRnd * 50.0);
        ${brick ? `float edge = vWave + (vBP.y / 3.2) * 0.04 + (bn(q * 1.4) - 0.5) * 0.02; float pk = smoothstep(edge, edge + 0.012, uPaint);
        vec2 bq = q / vec2(0.46, 0.19); bq.x += 0.5 * mod(floor(bq.y), 2.0); vec2 bf = abs(fract(bq) - 0.5); float mortar = max(smoothstep(0.455, 0.48, bf.x), smoothstep(0.40, 0.46, bf.y)), hb = bh(floor(bq) + floor(vRnd * 99.0));
        vec3 br = mix(mix(vec3(0.40, 0.13, 0.065), vec3(0.58, 0.22, 0.11), hb), vec3(0.50, 0.46, 0.42), mortar); ${brick === 'raw' ? 'vec3 rw = vec3(0.335, 0.32, 0.295) * (0.82 + 0.36 * bn(q * 1.3 + vRnd * 20.0)) * (1.0 - 0.16 * step(0.965, fract((side > 0.5 ? q.y : vBP.x) / 0.62))); diffuseColor.rgb = mix(rw, diffuseColor.rgb, pk);' : 'diffuseColor.rgb = mix(side > 0.5 ? br : vec3(0.36, 0.345, 0.32), diffuseColor.rgb, pk);'}` : ''} }`);
    if (glass) f = f
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { bool sx = abs(vBN.x) > 0.7; vec3 rd = normalize(vBV); vec2 c = sx ? vec2(vBP.z, vBP.y) : vec2(vBP.x, vBP.y); vec3 d = sx ? vec3(rd.z, rd.y, abs(rd.x)) : vec3(rd.x, rd.y, abs(rd.z)); vec2 half2 = vec2((sx ? vBS.z : vBS.x) * 0.5, vBS.y);
        vec3 ro = vec3(c.x, c.y, 0.0), lo = vec3(-half2.x - 1.1, -0.95, 0.0), hi = vec3(half2.x + 1.1, half2.y + 0.45, 3.6);
        vec3 tt = (mix(lo, hi, step(0.0, d)) - ro) / (d + sign(d) * 1e-4 + 1e-6); float th = min(tt.x, min(tt.y, tt.z)); vec3 h = ro + d * th;
        vec3 wc = mix(vec3(0.78, 0.68, 0.55), vec3(0.62, 0.70, 0.74), vRnd); vec3 rc = th == tt.z ? wc : th == tt.x ? wc * 0.8 : (d.y > 0.0 ? vec3(0.9) : vec3(0.34, 0.22, 0.14));
        if (th == tt.z) { vec2 p = (h.xy - vec2(0.3, 1.0)) / vec2(0.55, 0.36); if (max(abs(p.x), abs(p.y)) < 1.0) rc = mix(vec3(0.24, 0.12, 0.08), vec3(0.8, 0.55, 0.3), vRnd); if (h.y < -0.15 && abs(h.x + 0.4) < 1.2) rc = mix(vec3(0.2, 0.26, 0.34), vec3(0.5, 0.2, 0.16), vRnd); }
        float lamp = 1.0 / (1.0 + 0.35 * dot(h - vec3(0.0, half2.y + 0.2, 1.8), h - vec3(0.0, half2.y + 0.2, 1.8)));
        float on = step(0.2, vRnd) * smoothstep(vRnd * 0.6, vRnd * 0.6 + 0.2, uNight);
        float cur = smoothstep(half2.x * 0.52, half2.x * 0.58, abs(c.x)); vec3 cc = mix(vec3(0.75, 0.62, 0.48), vec3(0.5, 0.2, 0.16), step(0.7, fract(vRnd * 7.0))) * (0.75 + 0.25 * sin(c.x * 42.0));
        vec3 lit = mix(rc * (0.25 + 2.6 * lamp), cc * 0.8, cur); vec3 warm = mix(vec3(1.0, 0.62, 0.28), vec3(0.95, 0.86, 0.72), step(0.75, fract(vRnd * 13.0)));
        totalEmissiveRadiance += lit * warm * on * 2.8 + mix(rc, cc * 1.6, cur) * (1.0 - uNight) * 0.085; diffuseColor.rgb *= 0.12; }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `box${tile}|${grime}|${brick}|${glass}`;
  return m;
}
