/* The ride's hero: a classic roadster with its rider, plus the auto-rickshaw. Forward = +z, metres. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, cut, disc, join, limb, mirror, rbox, sculpt, type F, type V } from './sculpt';

const tint = (g: THREE.BufferGeometry, c: V) => {
  const t = g.index ? g.toNonIndexed() : g, n = t.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(c, i * 3);
  t.setAttribute('color', new THREE.BufferAttribute(a, 3)); t.deleteAttribute('uv'); return t;
};
const bare = (g: THREE.BufferGeometry) => { const t = g.index ? g.toNonIndexed() : g; t.deleteAttribute('uv'); return t; };
const v3 = (p: V) => new THREE.Vector3(...p);
const pipe = (pts: V[], r: number, c: V, seg = 24) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3)), seg, r, 10), c);

/** Vertex colours above 1 become light: lamps, reflective piping, tail lights. */
export function hot<T extends THREE.MeshStandardMaterial>(m: T, gain = 1) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vRaw;\nvoid main() { vRaw = color;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vRaw;\nvoid main() {').replace('#include <emissivemap_fragment>', `float hk = step(1.02, max(vRaw.r, max(vRaw.g, vRaw.b))); totalEmissiveRadiance += vRaw * hk * ${gain.toFixed(2)}; diffuseColor.rgb *= 1.0 - hk;`);
  };
  m.customProgramCacheKey = () => 'hot' + gain;
  return m;
}

const CHROME: V = [0.78, 0.79, 0.82], BLACK: V = [0.018, 0.018, 0.022], STEEL: V = [0.2, 0.2, 0.22];

export function motoWheel() {
  const p = [tint(new THREE.TorusGeometry(0.285, 0.052, 14, 48).rotateY(Math.PI / 2).scale(1.15, 1, 1), BLACK), tint(new THREE.TorusGeometry(0.236, 0.016, 8, 48).rotateY(Math.PI / 2).scale(2.2, 1, 1), CHROME), tint(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 20).rotateZ(Math.PI / 2), CHROME), tint(new THREE.CylinderGeometry(0.115, 0.115, 0.012, 28).rotateZ(Math.PI / 2).translate(0.075, 0, 0), STEEL)];
  for (let i = 0; i < 28; i++) p.push(tint(new THREE.CylinderGeometry(0.0028, 0.0028, 0.2, 4).translate(0, 0.14, 0).rotateZ((i % 2 ? 1 : -1) * 0.16).rotateX((i / 28) * Math.PI * 2), CHROME));
  return mergeGeometries(p)!;
}

export function motoGeo() {
  /* painted bodywork: tank, side covers, lamp shell, mudguards */
  const RED: V = [0.36, 0.012, 0.05], GOLD: V = [0.85, 0.55, 0.18];
  const tank = join(0.06, limb([0, 0.885, 0.34], [0, 0.865, 0.0], 0.155, 0.1, 0.95), ball([0, 0.9, 0.22], 0.15, [0.95, 0.85, 1.35]));
  const covers = mirror(rbox([0.115, 0.63, -0.22], [0.03, 0.1, 0.14], 0.03)), shell = cut(0.01, ball([0, 0.985, 0.585], 0.115, [1, 1, 1.15]), rbox([0, 0.985, 0.76], [0.2, 0.2, 0.09], 0.01));
  const paint = sculpt((x, y, z) => Math.min(tank(x, y, z), covers(x, y, z), shell(x, y, z)), [-0.22, 0.48, -0.42], [0.22, 1.14, 0.78], 0.0155, (x, y, z) => {
    if (z < -0.02 && y < 0.78) return Math.abs(Math.hypot((z + 0.22) * 0.8, y - 0.63) - 0.07) < 0.008 ? GOLD : RED;
    if (z > 0.5) return RED;
    const l = y - 0.865 - Math.sin((z + 0.05) * 6) * 0.018; return Math.abs(l) < 0.007 ? GOLD : l < 0 ? [0.03, 0.028, 0.034] : RED;
  });
  const guard = (z: number, a0: number, a1: number) => tint(new THREE.TorusGeometry(0.365, 0.07, 10, 36, a1 - a0).rotateZ(a0).rotateY(-Math.PI / 2).scale(1.05, 1, 1).translate(0, 0.335, z), RED);
  const body = mergeGeometries([bare(paint), guard(0.72, 0.5, 2.5), guard(-0.68, 0.75, 3.1)])!;
  /* bright metal */
  const metal: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) metal.push(pipe([[s * 0.095, 0.335, 0.72], [s * 0.095, 0.7, 0.6], [s * 0.095, 1.04, 0.48]], 0.021, CHROME), pipe([[s * 0.13, 0.36, -0.68], [s * 0.145, 0.74, -0.52]], 0.032, BLACK, 4), tint(new THREE.TorusGeometry(0.04, 0.008, 6, 14).rotateX(Math.PI / 2).translate(s * 0.14, 0.5, -0.62), CHROME), tint(new THREE.TorusGeometry(0.04, 0.008, 6, 14).rotateX(Math.PI / 2).translate(s * 0.14, 0.58, -0.59), CHROME), pipe([[s * 0.11, 0.335, -0.68], [s * 0.12, 0.36, -0.2]], 0.018, STEEL, 4));
  metal.push(pipe([[-0.37, 1.07, 0.33], [-0.27, 1.1, 0.4], [-0.1, 1.03, 0.47], [0.1, 1.03, 0.47], [0.27, 1.1, 0.4], [0.37, 1.07, 0.33]], 0.013, CHROME, 40));
  metal.push(pipe([[-0.06, 0.62, 0.2], [-0.13, 0.52, 0.31], [-0.17, 0.34, 0.2], [-0.175, 0.3, -0.15], [-0.18, 0.33, -0.4]], 0.024, CHROME, 40), tint(new THREE.CylinderGeometry(0.05, 0.032, 0.6, 20).rotateX(-Math.PI / 2 + 0.1).translate(-0.185, 0.36, -0.67), CHROME));
  metal.push(tint(new THREE.TorusGeometry(0.108, 0.011, 10, 36).translate(0, 0.985, 0.672), CHROME));
  for (let i = 0; i < 9; i++) metal.push(tint(new THREE.BoxGeometry(0.2, 0.009, 0.2).rotateX(0.12).translate(0, 0.53 + i * 0.023, 0.1 + i * 0.002), i % 2 ? STEEL : CHROME));
  metal.push(tint(new THREE.BoxGeometry(0.14, 0.23, 0.14).translate(0, 0.62, 0.1), STEEL), bare(sculpt(join(0.05, disc([0, 0.43, 0.06], 0.13, 0.12, 0.03), disc([0, 0.42, -0.14], 0.105, 0.11, 0.03), rbox([0, 0.4, -0.04], [0.1, 0.09, 0.2], 0.03)), [-0.18, 0.24, -0.32], [0.18, 0.62, 0.26], 0.018, () => [0.5, 0.5, 0.53])));
  for (const s of [-1, 1]) metal.push(pipe([[s * 0.26, 1.1, 0.4], [s * 0.3, 1.2, 0.4], [s * 0.35, 1.27, 0.38]], 0.006, CHROME, 8), tint(new THREE.SphereGeometry(0.05, 16, 10).scale(1.15, 0.9, 0.3).translate(s * 0.37, 1.29, 0.38), CHROME));
  /* frame, saddle, grips, lamps, plate */
  const dark: THREE.BufferGeometry[] = [];
  dark.push(pipe([[0, 0.98, 0.46], [0, 0.6, 0.3], [0, 0.34, 0.2], [0, 0.31, -0.16], [0, 0.5, -0.3], [0, 0.76, -0.34]], 0.019, BLACK, 40), pipe([[0, 0.96, 0.44], [0, 0.78, 0.1], [0.09, 0.74, -0.3], [0.1, 0.72, -0.8]], 0.016, BLACK, 24), pipe([[0, 0.78, 0.1], [-0.09, 0.74, -0.3], [-0.1, 0.72, -0.8]], 0.016, BLACK, 24));
  dark.push(bare(sculpt(join(0.05, rbox([0, 0.82, -0.2], [0.13, 0.055, 0.17], 0.05), rbox([0, 0.855, -0.54], [0.115, 0.055, 0.2], 0.05)), [-0.2, 0.7, -0.82], [0.2, 0.98, 0.04], 0.018, (x, y) => (Math.abs(y - 0.812) < 0.006 ? [0.35, 0.27, 0.16] : [0.055, 0.026, 0.018]))));
  for (const s of [-1, 1]) dark.push(tint(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 12).rotateZ(Math.PI / 2).translate(s * 0.36, 1.072, 0.335), BLACK), tint(new THREE.SphereGeometry(0.026, 12, 8).translate(s * 0.17, 0.79, -0.88), [2.4, 0.9, 0.08]), tint(new THREE.SphereGeometry(0.026, 12, 8).translate(s * 0.19, 0.95, 0.56), [2.4, 0.9, 0.08]));
  dark.push(tint(new THREE.SphereGeometry(0.1, 24, 12).scale(1, 1, 0.3).translate(0, 0.985, 0.665), [16, 14, 11]), tint(new THREE.BoxGeometry(0.15, 0.05, 0.03).translate(0, 0.745, -0.985), [14, 0.25, 0.4]), tint(new THREE.BoxGeometry(0.19, 0.13, 0.01).translate(0, 0.635, -1.015), [0.85, 0.85, 0.8]), tint(new THREE.BoxGeometry(0.2, 0.17, 0.05).translate(0, 0.66, -0.985), BLACK));
  return { body, metal: mergeGeometries(metal)!, dark: mergeGeometries(dark)! };
}

export function riderGeo() {
  const arms = mirror(join(0.03, limb([0.19, 1.39, -0.1], [0.335, 1.16, 0.06], 0.068, 0.054), limb([0.335, 1.16, 0.06], [0.35, 1.09, 0.31], 0.052, 0.04), ball([0.355, 1.085, 0.345], 0.047, [1.2, 0.85, 1])));
  const legs = mirror(join(0.04, limb([0.1, 0.94, -0.2], [0.2, 0.83, 0.2], 0.105, 0.075), limb([0.2, 0.83, 0.2], [0.19, 0.46, -0.02], 0.07, 0.052), rbox([0.195, 0.36, 0.04], [0.048, 0.055, 0.135], 0.04, 0.12)));
  const torso = join(0.08, limb([0, 0.98, -0.25], [0, 1.22, -0.21], 0.145, 0.155, 1.18), limb([0, 1.22, -0.21], [0, 1.38, -0.12], 0.155, 0.12, 1.35), mirror(limb([0.04, 1.42, -0.11], [0.18, 1.4, -0.1], 0.065, 0.07)));
  const head = join(0.02, ball([0, 1.645, -0.015], 0.142, [0.92, 1, 1.12]), rbox([0, 1.585, 0.055], [0.075, 0.06, 0.08], 0.05), limb([0, 1.42, -0.08], [0, 1.54, -0.04], 0.06, 0.06));
  const JK: V = [0.06, 0.062, 0.095], JN: V = [0.035, 0.05, 0.1], PINK: V = [3.4, 0.28, 1.5], CY: V = [0.2, 2.1, 2.8];
  const form = join(0.025, torso, arms, legs, head), skin = (x: number, y: number) => { let z = -0.5; while (z < 0.1 && form(x, y, z) > 0.002) z += 0.003; return z; };
  const strip = (dy: number, r: number, c: V) => { const p: V[] = []; for (let i = -12; i <= 12; i++) { const x = (i / 12) * 0.185, y = 1.335 - Math.sqrt(x * x + 0.0004) * 0.5 + dy; p.push([x, y, skin(x, y)]); } return pipe(p, r, c, 60); };
  const cuff = (s: number, t: number, r: number, c: V) => { const a = v3([s * 0.19, 1.39, -0.1]), b = v3([s * 0.335, 1.16, 0.06]), g = new THREE.TorusGeometry(r, 0.0065, 8, 30); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize())); const q = a.lerp(b, t); g.translate(q.x, q.y, q.z); return tint(g, c); };
  const suit = sculpt(form, [-0.46, 0.27, -0.46], [0.46, 1.82, 0.44], 0.0175, (x, y, z): V => {
    const ax = Math.abs(x);
    if (y > 1.505) {
      if (z > 0.04 && y > 1.6 && y < 1.7 && ax < 0.115) return [0.012, 0.014, 0.02];
      if (Math.abs(ax - 0.03) < 0.009 && y > 1.62) return [0.5, 0.02, 0.14];
      return y < 1.53 ? BLACK : [0.8, 0.78, 0.74];
    }
    if (ax > 0.31 && z > 0.27) return [0.06, 0.03, 0.02];
    if (y < 0.43 && ax > 0.12) return [0.05, 0.025, 0.015];
    if (y < 0.95 && (z > -0.12 || y < 0.9)) return JN;
    return Math.abs(y - 0.99) < 0.02 ? [0.05, 0.05, 0.06] : JK;
  });
  return mergeGeometries([bare(suit), strip(0, 0.0075, PINK), strip(-0.045, 0.006, CY), cuff(1, 0.45, 0.064, PINK), cuff(-1, 0.45, 0.064, PINK)])!;
}

export function autoGeo() {
  const G: V = [0.02, 0.2, 0.08], Y: V = [0.92, 0.6, 0.05], K: V = [0.02, 0.02, 0.022];
  const nose: F = limb([0, 0.75, 0.75], [0, 0.6, 1.12], 0.42, 0.22, 1.25), tub = rbox([0, 0.62, -0.25], [0.66, 0.3, 0.95], 0.14), top = cut(0.03, rbox([0, 1.2, -0.2], [0.65, 0.56, 1.0], 0.2), rbox([0, 1.16, 0.12], [1, 0.36, 0.42], 0.08), rbox([0, 1.16, 0.2], [0.54, 0.46, 1.4], 0.1), rbox([0, 1.1, -0.2], [0.56, 0.46, 0.86], 0.1));
  const shell = sculpt(join(0.05, nose, tub, top), [-0.8, 0.22, -1.35], [0.8, 1.9, 1.5], 0.042, (x, y, z) => {
    if (z > 0.95 && Math.hypot(x, y - 0.8) < 0.11) return [9, 8, 6]; if (z < -1.1 && y > 0.62 && y < 0.76 && Math.abs(x) > 0.42) return [6, 0.2, 0.15];
    return y > 1.36 ? (y < 1.42 ? Y : K) : y > 0.86 ? Y : y > 0.8 ? [0.8, 0.8, 0.75] : G;
  });
  const seat = tint(new THREE.BoxGeometry(1.05, 0.5, 0.3).translate(0, 1, -0.85), [0.1, 0.02, 0.02]), glass = tint(new THREE.BoxGeometry(1, 0.6, 0.02).rotateX(-0.25).translate(0, 1.3, 0.72), [0.02, 0.03, 0.035]);
  const wh = [[0, 1.02], [0.56, -0.72], [-0.56, -0.72]].map(([x, z]) => tint(new THREE.TorusGeometry(0.17, 0.065, 10, 24).rotateY(Math.PI / 2).translate(x, 0.235, z), K));
  return mergeGeometries([bare(shell), seat, glass, ...wh])!;
}
