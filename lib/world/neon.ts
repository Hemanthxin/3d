/* Night kit for the ride: graded sky, neon lettering, light pools, wet mirror road and water. */
import * as THREE from 'three';
import { shared, type Lib } from './mats';

/* ── sky: photographic clouds re-lit by a magenta-to-indigo afterglow ── */
const GRAD = `
uniform sampler2D tC; uniform float rot, dark, envPass; uniform vec3 sunD; varying vec3 vD;
float hs(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 skyC(vec3 d){
  float y = max(d.y, 0.0), sd = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(sunD.x, 0.0, sunD.z))), -1.0), w = 0.5 + 0.5 * sd, w2 = w * w;
  vec3 zen = mix(vec3(0.035, 0.03, 0.16), vec3(0.010, 0.012, 0.055), dark), mid = mix(vec3(0.20, 0.07, 0.42), vec3(0.06, 0.03, 0.19), dark);
  vec3 low = mix(mix(vec3(0.30, 0.10, 0.46), vec3(1.15, 0.20, 0.48), w2), mix(vec3(0.09, 0.04, 0.24), vec3(0.52, 0.10, 0.34), w2), dark), hor = mix(mix(vec3(0.36, 0.13, 0.46), vec3(2.1, 0.66, 0.30), w2 * w2), mix(vec3(0.12, 0.06, 0.28), vec3(0.95, 0.26, 0.30), w2 * w2), dark);
  vec3 c = mix(hor, low, smoothstep(0.0, 0.13, y)); c = mix(c, mid, smoothstep(0.07, 0.36, y)); c = mix(c, zen, smoothstep(0.28, 0.85, y));
  vec3 u = normalize(vec3(d.x, max(d.y, 0.01), d.z)); vec3 t = textureLod(tC, vec2(fract(atan(u.z, u.x) / 6.2831853 + 0.5 + rot), 1.0 - min(acos(u.y) / 3.14159265 / 0.5625, 0.995)), 0.0).rgb;
  float l = dot(t, vec3(0.3, 0.59, 0.11)), cl = smoothstep(0.42, 0.14, l) * smoothstep(0.02, 0.1, y);
  c *= 0.62 + 1.1 * l; c = mix(c, c * vec3(0.34, 0.26, 0.42) + low * 0.06, cl * 0.75); c += low * smoothstep(0.02, 0.2, t.r - t.b + 0.05) * 0.35 * w2 * smoothstep(0.6, 0.1, y);
  if (envPass < 0.5) {
    float m = dot(d, sunD), disc = smoothstep(0.99835, 0.99865, m); c += vec3(7.0, 1.7, 0.75) * disc * smoothstep(-0.005, 0.03, d.y) * (1.0 - dark * 0.6); c += vec3(1.0, 0.25, 0.28) * pow(max(m, 0.0), 90.0) * 0.8 * (1.0 - dark * 0.5);
    vec3 q = d * 210.0, id = floor(q); float h = hs(id); vec3 f = fract(q) - 0.5; c += step(0.9965, h) * smoothstep(0.32, 0.0, length(f)) * (0.4 + 2.2 * fract(h * 991.0)) * smoothstep(0.12, 0.5, y) * (0.35 + 0.65 * dark) * (1.0 - cl) * vec3(0.8, 0.85, 1.1);
  }
  return c;
}`;
export class NeonSky {
  mesh: THREE.Mesh; uni: Record<string, THREE.IUniform>; ready: Promise<unknown>; private sc = new THREE.Scene(); private pm: THREE.PMREMGenerator; private envs = new Map<number, THREE.WebGLRenderTarget>();
  constructor(r: THREE.WebGLRenderer, base: string, az: number) {
    this.uni = { tC: { value: null }, rot: { value: 0.638 - 0.5 - az / (Math.PI * 2) }, dark: { value: 0 }, envPass: { value: 0 }, sunD: { value: new THREE.Vector3(1, 0.05, 0) } };
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: this.uni, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }', fragmentShader: GRAD + 'void main(){ vec3 d = normalize(vD); vec3 c = skyC(vec3(d.x, max(d.y, 0.0), d.z)); if (envPass > 0.5) c = mix(c, vec3(0.03, 0.02, 0.045), smoothstep(0.0, -0.12, d.y)); gl_FragColor = vec4(c, 1.0); }' });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10; this.mesh.layers.enable(1); this.sc.add(new THREE.Mesh(this.mesh.geometry, mat)); this.pm = new THREE.PMREMGenerator(r);
    this.ready = new Promise<void>((res) => new THREE.TextureLoader().load(`${base}/sky/neon.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; this.uni.tC.value = t; res(); }, undefined, () => { this.uni.tC.value = new THREE.Texture(); res(); }));
  }
  env(k: number) { const key = Math.round(k * 4); let e = this.envs.get(key); if (!e) { const d = this.uni.dark.value; this.uni.dark.value = key / 4; this.uni.envPass.value = 1; e = this.pm.fromScene(this.sc, 0, 0.1, 100); this.uni.dark.value = d; this.uni.envPass.value = 0; this.envs.set(key, e); } return e.texture; }
  dispose() { this.envs.forEach((e) => e.dispose()); this.pm.dispose(); this.uni.tC.value?.dispose?.(); }
}

/* ── glow textures ── */
export const radial = (stops: [number, number][], w = 128, h = 128) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.scale(w / 128, h / 128); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([t, a]) => { const v = Math.round(a * 255); r.addColorStop(t, `rgb(${v},${v},${v})`); }); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
export const softTex = () => radial([[0, 1], [0.2, 0.62], [0.45, 0.25], [0.7, 0.07], [1, 0]]);
/** Lamp flare: hot core plus a thin horizontal lens streak. */
export function flareTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); g.globalCompositeOperation = 'lighter';
  const r = g.createRadialGradient(256, 64, 0, 256, 64, 62); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.12, 'rgba(255,255,255,.55)'); r.addColorStop(0.4, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 512, 128);
  g.save(); g.translate(256, 64); g.scale(1, 0.018); const s = g.createRadialGradient(0, 0, 0, 0, 0, 250); s.addColorStop(0, 'rgba(255,255,255,.8)'); s.addColorStop(0.4, 'rgba(255,255,255,.18)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(-256, -3500, 512, 7000); g.restore();
  return new THREE.CanvasTexture(c);
}
/** Light falling on a surface: multiplies what is already there, so texture shows through. */
export const poolMat = (map: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, gain: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
  vertexShader: 'varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D map; uniform float gain; varying vec2 vUv; varying vec3 vC; void main(){ gl_FragColor = vec4(texture2D(map, vUv).r * vC * gain, 1.0); }',
});
/** Camera-facing additive glows (instance = position + size). */
export const glowMat = (map: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, gain: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 vUv; varying vec3 vC; varying float vF; void main(){ vUv = uv; vC = instanceColor; vec4 p = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0); vF = exp(p.z * 0.0016); p.xyz *= 1.0 - 0.6 / max(-p.z, 1.0); p.xy += position.xy * vec2(instanceMatrix[0][0], instanceMatrix[1][1]); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform sampler2D map; uniform float gain; varying vec2 vUv; varying vec3 vC; varying float vF; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb * vC * gain * vF, 1.0); }',
});

/* ── neon lettering ── */
export type SignDef = { id: string; t: string; w: number; h: number; c: string; b?: string; font?: 'serif' | 'sans' | 'script'; sub?: string; v?: boolean; plain?: boolean };
export function signAtlas(defs: SignDef[], aniso: number) {
  const S = 2048, PPM = 78, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const uv: Record<string, [number, number, number, number]> = {}; let x = 0, y = 0, row = 0;
  for (const d of [...defs].sort((a, b) => b.h - a.h)) {
    const W = Math.min(S - 8, Math.round(d.w * PPM)), H = Math.round(d.h * PPM); if (x + W + 8 > S) { x = 0; y += row + 8; row = 0; } row = Math.max(row, H);
    g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = g.lineCap = 'round';
    const fam = d.font === 'serif' ? '"Cormorant Garamond", Georgia, serif' : d.font === 'script' ? '"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive' : '"Manrope", "Noto Sans Kannada", "Nirmala UI", "Kannada Sangam MN", sans-serif';
    const tube = (draw: () => void, c: string, lw: number) => { g.shadowColor = c; for (const [bl, w, a] of [[26, lw * 1.6, 0.55], [12, lw * 1.2, 0.8], [4, lw, 1]]) { g.shadowBlur = bl; g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; draw(); } g.shadowBlur = 0; g.globalAlpha = 0.72; g.strokeStyle = '#fff'; g.lineWidth = lw * 0.3; draw(); g.globalAlpha = 1; };
    if (!d.plain) tube(() => { g.beginPath(); g.roundRect(9, 9, W - 18, H - 18, Math.min(20, H * 0.22)); g.stroke(); }, d.b ?? d.c, 5);
    const word = (t: string, cx: number, cy: number, maxW: number, size: number, c: string) => { g.font = `${d.font === 'serif' ? 600 : 700} ${size}px ${fam}`; const m = g.measureText(t).width; if (m > maxW) g.font = g.font.replace(/[\d.]+px/, `${(size * maxW) / m}px`); g.fillStyle = c; g.globalAlpha = d.font === 'serif' ? 0.95 : 0.3; g.fillText(t, cx, cy); g.globalAlpha = 1; tube(() => g.strokeText(t, cx, cy), c, Math.max(2.4, size * (d.font === 'serif' ? 0.02 : 0.055))); };
    if (d.v) { const n = [...d.t].length; [...d.t].forEach((ch, i) => word(ch, W / 2, ((i + 0.5) / n) * (H - 44) + 24, W * 0.62, Math.min(W * 0.66, ((H - 44) / n) * 0.88), d.c)); }
    else if (d.sub) { word(d.t, W / 2, H * 0.4, W * 0.86, H * 0.42, d.c); word(d.sub, W / 2, H * 0.75, W * 0.8, H * 0.18, d.b ?? d.c); } else word(d.t, W / 2, H * 0.53, W * 0.85, H * 0.56, d.c);
    g.restore(); uv[d.id] = [x / S, 1 - (y + H) / S, W / S, H / S]; x += W + 8;
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso; return { tex, uv, used: y + row };
}
export function signMesh(atlas: ReturnType<typeof signAtlas>, list: { m: THREE.Matrix4; id: string; k?: number; fl?: number }[]) {
  const g = new THREE.PlaneGeometry(1, 1), uv = new Float32Array(list.length * 4), k = new Float32Array(list.length * 2); list.forEach((s, i) => { uv.set(atlas.uv[s.id], i * 4); k.set([s.k ?? 1, s.fl ?? 0], i * 2); });
  g.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 2));
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    uniforms: { map: { value: atlas.tex }, uTime: shared.time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 aUv; attribute vec2 aK; uniform float uTime; varying vec2 vUv; varying float vK; void main(){ vUv = aUv.xy + uv * aUv.zw; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); float t = uTime * 1.0 + aK.y * 13.0, n = fract(sin(floor(t * 13.0) * 12.9898 + aK.y * 78.0) * 43758.5); vK = aK.x * (aK.y > 0.0 && fract(t * 0.16) > 0.86 && n > 0.5 ? 0.18 : 1.0) * exp(p.z * 0.0011); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying float vK; void main(){ vec3 c = texture2D(map, vUv).rgb; gl_FragColor = vec4(c * (0.9 + 2.1 * dot(c, vec3(0.34))) * vK, 1.0); }',
  }), list.length);
  list.forEach((s, i) => m.setMatrixAt(i, s.m)); m.frustumCulled = false; m.layers.enable(1); m.renderOrder = 3; return m;
}

/* ── planar mirror shared by the rain-wet road and the lake ── */
const MIRROR_V = 'varying vec4 vRef; varying vec3 vW; uniform mat4 refM;';
export class Mirror {
  rt: THREE.WebGLRenderTarget; cam = new THREE.PerspectiveCamera(); uni = { tRef: { value: null as THREE.Texture | null }, refM: { value: new THREE.Matrix4() }, uWet: { value: 1 } }; private t = new THREE.Vector3();
  constructor(private k: number, private y = 0.2) { this.rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.uni.tRef.value = this.rt.texture; this.cam.layers.set(1); }
  size(w: number, h: number) { this.rt.setSize(Math.max(8, Math.round(w * this.k)), Math.max(8, Math.round(h * this.k))); }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, c: THREE.PerspectiveCamera) {
    const v = this.cam, y2 = this.y * 2; v.position.set(c.position.x, y2 - c.position.y, c.position.z); c.getWorldDirection(this.t); this.t.y *= -1; v.up.set(0, 1, 0).applyQuaternion(c.quaternion); v.up.y *= -1; v.lookAt(this.t.add(v.position)); v.projectionMatrix.copy(c.projectionMatrix); v.projectionMatrixInverse.copy(c.projectionMatrixInverse); v.updateMatrixWorld(true); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    this.uni.refM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, v); r.setRenderTarget(null);
  }
  /** Asphalt after rain. Geometry uv = (metres across, metres along). */
  road(lib: Lib, half: number) {
    const m = lib.pbr('asphalt', { color: '#8f8f9a', envMapIntensity: 0.12 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uni);
      s.vertexShader = s.vertexShader.replace('void main() {', `${MIRROR_V} varying vec2 vR;\nvoid main() {`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvR = uv; vMapUv = vNormalMapUv = vRoughnessMapUv = uv / 3.5;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRef = refM * vec4(vW, 1.0);');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec4 vRef; varying vec3 vW; varying vec2 vR; uniform sampler2D tRef; uniform float uWet;
        float rh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(rh(i), rh(i+vec2(1,0)), f.x), mix(rh(i+vec2(0,1)), rh(i+vec2(1,1)), f.x), f.y); }
        float pud; void main() {`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        { float tr = exp(-pow((abs(vR.x) - 2.0) * 1.2, 2.0)) * 0.22 + exp(-pow((abs(vR.x) - 4.0) * 1.2, 2.0)) * 0.2, n = rn(vR * vec2(0.5, 0.16)) * 0.6 + rn(vR * vec2(1.3, 0.5) + 9.0) * 0.28 + rn(vR * 3.1) * 0.12; pud = smoothstep(0.5, 0.66, n + tr) * uWet;
          float aw = fwidth(vR.x) + 0.004, al = fwidth(vR.y) + 0.01, wear = 0.55 + 0.45 * smoothstep(0.25, 0.6, rn(vR * vec2(9.0, 4.0)));
          float dash = smoothstep(0.07 + aw, 0.07 - aw, abs(vR.x)) * smoothstep(0.0, al / 9.0, 0.36 - abs(fract(vR.y / 9.0) - 0.5) * 1.0 - 0.16), edge = smoothstep(0.065 + aw, 0.065 - aw, abs(abs(vR.x) - ${(half - 0.45).toFixed(2)}));
          diffuseColor.rgb *= 1.0 - 0.5 * uWet - 0.2 * pud; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.55), dash * wear); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.44, 0.12), edge * wear); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.5, 0.16, pud);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, pud * 0.85));')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 vd = cameraPosition - vW; float dist = length(vd), cs = clamp(vd.y / dist, 0.0, 1.0), fr = 0.035 + 0.965 * pow(1.0 - cs, 4.0); vec2 nm = (texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0), ru = vRef.xy / vRef.w + nm * mix(0.03, 0.005, pud) * min(1.0, 14.0 / dist + 0.15);
          float str = mix(0.05, 0.012, pud) * min(1.0, 22.0 / dist + 0.12), lod = mix(3.2, 0.8, pud); vec3 rc = vec3(0.0); float ws = 0.0, jt = rh(gl_FragCoord.xy) - 0.5; for (int i = -3; i <= 3; i++) { float q = (float(i) + jt) / 3.0, w = exp(-q * q * 1.6); rc += min(textureLod(tRef, ru + vec2(0.0, q * str), lod).rgb, vec3(14.0)) * w; ws += w; }
          rc /= ws; rc /= 1.0 + 0.22 * max(rc.r, max(rc.g, rc.b)); totalEmissiveRadiance += rc * fr * mix(0.42, 0.85, pud) * uWet; }`);
    };
    m.customProgramCacheKey = () => 'wetroad'; return m;
  }
  water() {
    const m = new THREE.MeshStandardMaterial({ color: '#05060f', roughness: 0.2, metalness: 0, envMapIntensity: 0.2 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uni, { uTime: shared.time });
      s.vertexShader = s.vertexShader.replace('void main() {', `${MIRROR_V}\nvoid main() {`).replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRef = refM * vec4(vW, 1.0);');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec4 vRef; varying vec3 vW; uniform sampler2D tRef; uniform float uTime;
        float rh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(rh(i), rh(i+vec2(1,0)), f.x), mix(rh(i+vec2(0,1)), rh(i+vec2(1,1)), f.x), f.y); }\nvoid main() {`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 vd = cameraPosition - vW; float dist = length(vd), cs = clamp(vd.y / dist, 0.0, 1.0), fr = 0.04 + 0.96 * pow(1.0 - cs, 3.2); vec2 p = vW.xz; vec2 rp = vec2(rn(p * 0.9 + uTime * 0.5) + rn(p * 2.7 - uTime * 0.8) * 0.5, rn(p * vec2(0.8, 1.4) + 31.0 - uTime * 0.45) + rn(p * 3.1 + uTime) * 0.5) - 0.75;
          vec2 ru = vRef.xy / vRef.w + rp * vec2(0.012, 0.035) * min(1.0, 30.0 / dist); vec3 rc = vec3(0.0); for (int i = -2; i <= 2; i++) rc += min(textureLod(tRef, ru + vec2(0.0, float(i) * 0.006), 1.0).rgb, vec3(14.0)); totalEmissiveRadiance += rc * 0.2 * fr * 0.9; }`);
    };
    m.customProgramCacheKey = () => 'lake'; return m;
  }
  dispose() { this.rt.dispose(); }
}
