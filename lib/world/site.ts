/* MR Golden City site world: real satellite ground + scanned materials + film pipeline. Driven by scroll progress P (0..1). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Cine } from './cine';
import { Sky, sunDir } from './sky';
import { Lib, anchorDepth, anchored, boxGeo, boxMat, frameGeo, railGeo, scaffoldGeo, shared } from './mats';
import { grassTex, frondTex, leafMat, leafTex, palmGeo, shrubGeo, treeGeo, tuftGeo } from './foliage';
import { carGeo, rollerGeo, tipperGeo } from './vehicles';
import { buildLayout, CAR, H_ROADS, PH, X0, X1, Z0, Z1, type Item, type Key } from './layout';
import { clamp, lerp, rng, smooth } from './util';

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const LIFT = 6.4;

class Part {
  mesh: THREE.InstancedMesh;
  private last: Float32Array;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private items: Item[], shadow = true, depth?: THREE.Material, wave = false) {
    if (wave) geo.setAttribute('aWave', new THREE.InstancedBufferAttribute(new Float32Array(items.map((i) => PH.paint[0] + i.wave * 0.06)), 1));
    const m = (this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length)));
    m.count = items.length; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
    if (depth) m.customDepthMaterial = depth;
    const c = new THREE.Color();
    items.forEach((it, i) => m.setColorAt(i, c.set(it.color ?? '#ffffff')));
    this.last = new Float32Array(items.length).fill(-9);
  }
  update(P: number, explode: number) {
    const a = this.mesh.instanceMatrix.array as Float32Array;
    let dirty = false, live = false;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i], [s, e] = PH[it.phase], span = e - s;
      let t = clamp((P - (s + it.wave * span * 0.6)) / (span * 0.4));
      if (it.out && t > 0) t *= 1 - smooth(0.665 + it.wave * 0.04, 0.69 + it.wave * 0.04, P);
      if (t > 0) live = true;
      const key = t + (it.level ? it.level * explode * 10 : 0);
      if (Math.abs(key - this.last[i]) < 1e-6) continue;
      this.last[i] = key; dirty = true;
      let { sx, sy, sz } = it, y = it.y + (it.level ?? 0) * explode * LIFT;
      if (t <= 0) sx = sy = sz = 0;
      else if (it.mode === 'grow') sy *= easeOut(t);
      else if (it.mode === 'drop') { const k = 1 - easeOut(t); y += k * k * 14; const q = Math.min(1, t * 5); sx *= q; sz *= q; }
      else if (it.mode === 'rise') y -= (1 - easeOut(t)) * (sy > 1 ? sy : 7);
      else if (it.mode === 'pop') { const k = Math.max(1e-3, easeBack(t)); sx *= k; sy *= k; sz *= k; }
      else sx *= Math.max(1e-3, easeOut(t));
      const c = Math.cos(it.ry), n = Math.sin(it.ry), o = i * 16;
      a[o] = c * sx; a[o + 1] = 0; a[o + 2] = -n * sx; a[o + 3] = 0;
      a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = n * sz; a[o + 9] = 0; a[o + 10] = c * sz; a[o + 11] = 0;
      a[o + 12] = it.x; a[o + 13] = y; a[o + 14] = it.z; a[o + 15] = 1;
    }
    this.mesh.visible = live;
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
    return dirty;
  }
}

/* Esri World Imagery tiles stitched around the plus-code location. */
function satellite(lat: number, lng: number, z: number, grid: number) {
  const n = 2 ** z, fx = ((lng + 180) / 360) * n, la = (lat * Math.PI) / 180, fy = ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * n;
  const cx = Math.floor(fx), cy = Math.floor(fy), half = grid >> 1, cv = document.createElement('canvas');
  cv.width = cv.height = grid * 256;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#8a7a55'; g.fillRect(0, 0, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const jobs: Promise<void>[] = [];
  for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++)
    jobs.push(new Promise((res) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { g.drawImage(im, (dx + half) * 256, (dy + half) * 256); res(); };
      im.onerror = () => res();
      im.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${cy + dy}/${cx + dx}`;
    }));
  const tile = (40075016.686 * Math.cos(la)) / n, size = grid * tile;
  return { cv, g, tex, size, ox: (fx - (cx - half) - grid / 2) * tile, oz: (fy - (cy - half) - grid / 2) * tile, done: Promise.all(jobs).then(() => { tex.needsUpdate = true; }) };
}

function signTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 230;
  const g = c.getContext('2d')!;
  g.fillStyle = '#12302a'; g.fillRect(0, 0, 2048, 230);
  g.strokeStyle = '#d9a860'; g.lineWidth = 5; g.strokeRect(16, 16, 2016, 198);
  const gr = g.createLinearGradient(0, 40, 0, 190); gr.addColorStop(0, '#fff1cc'); gr.addColorStop(0.55, '#e9bd72'); gr.addColorStop(1, '#b98538');
  g.fillStyle = gr; g.font = '600 142px "Cormorant Garamond", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '14px';
  g.fillText('MR GOLDEN CITY', 1024, 124);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
const glowTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.5)'); r.addColorStop(0.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); t = new THREE.CanvasTexture(c); return t; }; })();

/* LED street light: tapered pole, curved arm reaching toward −z·local x. */
function lampGeo() {
  const strip = (g: THREE.BufferGeometry) => { const q = g.toNonIndexed(); q.deleteAttribute('uv'); return q; };
  const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 6.2, 0), new THREE.Vector3(0.08, 7, 0), new THREE.Vector3(0.6, 7.45, 0), new THREE.Vector3(1.5, 7.55, 0)]), 10, 0.045, 7);
  return {
    pole: mergeGeometries([new THREE.CylinderGeometry(0.06, 0.1, 6.3, 10).translate(0, 3.15, 0), new THREE.CylinderGeometry(0.17, 0.2, 0.5, 12).translate(0, 0.25, 0), arm, new THREE.BoxGeometry(0.75, 0.09, 0.26).translate(1.75, 7.56, 0)].map(strip))!,
    head: strip(new THREE.BoxGeometry(0.6, 0.03, 0.2).translate(1.78, 7.5, 0)),
  };
}

export type SiteWorld = ReturnType<typeof createSiteWorld>;

export function createSiteWorld(host: HTMLElement, o: { lat: number; lng: number; base?: string }) {
  const base = o.base ?? '/world';
  const lite = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
  let pr = Math.min(devicePixelRatio, lite ? 1.25 : 1.5);
  renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  host.appendChild(renderer.domElement);
  const cine = new Cine(renderer, lite), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.5, 9000);
  const lib = new Lib(base, lite ? 4 : 12);

  /* sky + light */
  const DAY = { rot: 0.456, u: 0.592, el: 46 }, EVE = { rot: 0.17, u: 0.638, el: 8 };
  const sky = new Sky(renderer, base, 'day', 'neon', { rotA: DAY.rot, rotB: EVE.rot, gainA: 1.25, gainB: 0.85, hazeA: '#c3d3e0', hazeB: '#d8a08c', tintB: '#ffe4dc' });
  scene.add(sky.mesh);
  const fog = (scene.fog = new THREE.Fog('#c3d3e0', 380, 3400));
  const sun = new THREE.DirectionalLight('#fff1dc', 3.6); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 2048 : 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.4;
  scene.add(sun, sun.target);
  const dDay = sunDir(DAY.u, DAY.el, DAY.rot), dEve = sunDir(EVE.u, EVE.el, EVE.rot), dNow = new THREE.Vector3();

  /* ground: satellite photo, sharpened up close with scanned soil */
  const near = satellite(o.lat, o.lng, 18, 7), far = satellite(o.lat, o.lng, 15, 7);
  const groundMat = (map: THREE.Texture, detail: boolean) => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, envMapIntensity: 0.6 });
    m.onBeforeCompile = (s) => {
      s.uniforms.dT = { value: lib.tex('soil_d', true) }; s.uniforms.dN = { value: lib.tex('soil_n') };
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D dT, dN; varying vec3 vW;\nvoid main() {').replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 1.02); c = pow(max(c, 0.0), vec3(1.04)) * vec3(1.0, 0.97, 0.9);
          ${detail ? 'float dk = exp(-length(vW - cameraPosition) / 190.0); vec3 d = texture2D(dT, vW.xz / 5.3).rgb * 0.6 + texture2D(dT, vW.zx / 23.0).rgb * 0.4; c *= mix(vec3(1.0), d / vec3(0.30, 0.165, 0.09), dk * 0.55);' : ''}
          diffuseColor.rgb = c; }`);
    };
    m.customProgramCacheKey = () => 'ground' + detail;
    return m;
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(near.size, near.size).rotateX(-Math.PI / 2), groundMat(near.tex, true)); ground.position.set(-near.ox, -0.14, -near.oz); ground.receiveShadow = true;
  const ground2 = new THREE.Mesh(new THREE.PlaneGeometry(far.size, far.size).rotateX(-Math.PI / 2), groundMat(far.tex, false)); ground2.position.set(-far.ox, -1.2, -far.oz);
  scene.add(ground, ground2);

  /* prepared red earth over the layout */
  const earthU = { uA: { value: 0 }, uG: { value: 0 } };
  const earthMat = lib.pbr('soil', { transparent: true, normalScale: new THREE.Vector2(1.1, 1.1), depthWrite: false });
  earthMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, earthU, { gT: { value: lib.tex('grass_d', true) } });
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW;\nvoid main() {').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz; vMapUv = vNormalMapUv = vRoughnessMapUv = vW.xz / 4.2;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D gT; uniform float uA, uG; varying vec3 vW;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      void main() {`).replace('#include <map_fragment>', `#include <map_fragment>
      { float a = n2(vW.xz * 0.06) * 0.6 + n2(vW.xz * 0.23) * 0.4; vec3 sl = mix(diffuseColor.rgb, texture2D(map, vW.zx / 17.0).rgb, 0.45) * vec3(1.55, 1.5, 1.42) * (0.82 + 0.36 * a); vec3 gr = texture2D(gT, vW.xz / 3.1).rgb * vec3(0.95, 1.18, 0.7);
        diffuseColor.rgb = mix(sl, gr, smoothstep(0.42, 0.62, a + n2(vW.xz * 1.7) * 0.16) * uG);
        vec2 e = smoothstep(vec2(${((X1 - X0) / 2).toFixed(1)}, ${((Z1 - Z0) / 2).toFixed(1)}) + 9.0, vec2(${((X1 - X0) / 2).toFixed(1)}, ${((Z1 - Z0) / 2).toFixed(1)}) - 1.0, abs(vW.xz) + (n2(vW.xz * 0.35) - 0.5) * 7.0); diffuseColor.a = uA * e.x * e.y; }`);
  };
  const earth = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 20, Z1 - Z0 + 20).rotateX(-Math.PI / 2), earthMat); earth.position.y = 0.012; earth.receiveShadow = true; earth.renderOrder = 1;
  scene.add(earth);

  /* instanced parts */
  const { P: I, lines, furn, hero } = buildLayout();
  const depth = anchorDepth(), bx = () => boxGeo(0.025), soft = boxGeo(0.07);
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...p });
  const leafT = leafTex(), frondT = frondTex(), grassT = grassTex(), cards = lite ? 120 : 250;
  const lm = leafMat(leafT, { sway: 0.07, trans: 0.42 }), pm = leafMat(frondT, { sway: 0.1, trans: 0.4, alpha: 0.35 }), gm = leafMat(grassT, { sway: 0.12, trans: 0.3, alpha: 0.35 });
  lm.color.set('#c6cba6'); pm.color.set('#d2d6b4');
  const bark = lib.pbr('bark', { vertexColors: true, color: '#b9a48c' }), pbark = lib.pbr('palmbark', { vertexColors: true, color: '#cfc3b0' });
  const parts: Part[] = [], groups: Partial<Record<Key, Part[]>> = {};
  const add = (k: Key, geo: THREE.BufferGeometry, mat: THREE.Material, p: { shadow?: boolean; depth?: boolean; wave?: boolean } = {}) => {
    if (!I[k].length) return;
    const q = new Part(geo, mat, I[k], p.shadow ?? true, p.depth ? depth : undefined, p.wave);
    parts.push(q); (groups[k] ??= []).push(q); scene.add(q.mesh);
  };
  const A = { depth: true }, N = { shadow: false };
  const asphalt = boxMat(lib.pbr('asphalt', { color: '#e4e2de', normalScale: new THREE.Vector2(0.8, 0.8) }), { tile: 3.5, grime: 0.01 });
  add('asphalt', bx(), asphalt, N);
  add('mark', bx(), boxMat(std({ roughness: 0.65 }), { tile: 1 }), N);
  add('kerb', bx(), boxMat(lib.pbr('plaster'), { tile: 2, grime: 0.2 }), N);
  add('paver', bx(), boxMat(lib.pbr('paver', { color: '#e6dccf' }), { tile: 1.5 }), N);
  add('lawn', bx(), boxMat(lib.pbr('grass', { color: '#a4d47a', normalScale: new THREE.Vector2(1.4, 1.4) }), { tile: 2.4 }), N);
  add('wall', bx(), boxMat(lib.pbr('plaster', { normalScale: new THREE.Vector2(0.7, 0.7) }), { tile: 2.2, grime: 0.28, brick: true }), { depth: true, wave: true });
  add('trim', bx(), boxMat(lib.pbr('plaster', { normalScale: new THREE.Vector2(0.6, 0.6) }), { tile: 2.2, grime: 0.2 }), A);
  add('conc', bx(), boxMat(lib.pbr('plaster', { normalScale: new THREE.Vector2(1, 1) }), { tile: 1.6, grime: 0.45 }), A);
  add('stone', bx(), boxMat(lib.pbr('stone', { color: '#f0dfc8', normalScale: new THREE.Vector2(1.2, 1.2) }), { tile: 1.3 }), A);
  add('wood', bx(), boxMat(lib.pbr('wood', { color: '#c98f5e', roughness: 0.8 }), { tile: 1.8 }), A);
  add('glass', boxGeo(0.005), boxMat(std({ color: '#aebfc6', roughness: 0.06, metalness: 0.0, envMapIntensity: 1.7 }), { tile: 1, glass: true }), N);
  add('frame', frameGeo(0.055, 2, 0.74), boxMat(std({ roughness: 0.4, metalness: 0.55 })), N);
  add('tframe', frameGeo(0.13, 0, 0), boxMat(lib.pbr('plaster'), { tile: 2 }), A);
  add('rail', railGeo(lite ? 18 : 36), boxMat(std({ roughness: 0.35, metalness: 0.7 })), A);
  add('gate', railGeo(26), boxMat(std({ roughness: 0.45, metalness: 0.6 })), A);
  add('scaf', scaffoldGeo(), boxMat(std({ roughness: 0.6, metalness: 0.4 })), A);
  add('metal', bx(), boxMat(std({ roughness: 0.42, metalness: 0.35 })), A);
  add('solar', boxGeo(0.01), boxMat(std({ color: '#16243f', roughness: 0.12, metalness: 0.5, envMapIntensity: 1.5 })), N);
  add('tile', bx(), boxMat(lib.pbr('tile', { roughness: 0.6 }), { tile: 2.4 }), N);
  add('soft', soft, boxMat(std({ roughness: 0.95 })), A);
  add('tank', new THREE.CylinderGeometry(0.5, 0.5, 1, 28).translate(0, 0.5, 0), std({ roughness: 0.5 }));
  const L = lampGeo(), headMat = std({ color: '#fff3dc', emissive: new THREE.Color('#ffc987'), emissiveIntensity: 0 });
  add('lamp', L.pole, std({ color: '#3a4046', roughness: 0.4, metalness: 0.7 })); add('lampHead', L.head, headMat, N);
  (['treeA', 'treeB', 'treeC'] as Key[]).forEach((k, i) => { const t = treeGeo(11 + i * 7, cards, [{}, { h: 5.6, w: 2.7, th: 2.9 }, { h: 4.4, w: 3.5, th: 1.7 }][i]); add(k, t.leaves, lm); add(k, t.wood, bark); });
  (['palmA', 'palmB'] as Key[]).forEach((k, i) => { const t = palmGeo(3 + i * 5); add(k, t.leaves, pm); add(k, t.wood, pbark); });
  add('shrub', shrubGeo(4, lite ? 20 : 40), lm); add('tuft', tuftGeo(1, 0.6), gm, N);
  const carM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 }), cA = carGeo(false), cB = carGeo(true);
  add('carA', cA, carM); add('carB', cB, carM);

  /* trees where the satellite photo actually shows trees */
  const wild: THREE.InstancedMesh[] = [];
  near.done.then(() => {
    if (dead) return;
    const r = rng(77), d = near.g.getImageData(0, 0, near.cv.width, near.cv.height).data, W = near.cv.width, sets: THREE.Matrix4[][] = [[], [], [], []], cap = lite ? 420 : 1300; let n = 0;
    for (let i = 0; i < 60000 && n < cap; i++) {
      const R = 95 + Math.pow(r(), 0.8) * 400, a = r() * 6.2832, x = Math.cos(a) * R * 1.15, z = Math.sin(a) * R; if (Math.abs(x) < X1 + 9 && Math.abs(z) < Z1 + 8) continue; if (x < X0 && Math.abs(z) < 15) continue;
      const px = Math.floor(((x + near.ox) / near.size + 0.5) * W), py = Math.floor(((z + near.oz) / near.size + 0.5) * W), q = (py * W + px) * 4; if (px < 0 || py < 0 || px >= W || py >= W) continue;
      const R8 = d[q], G8 = d[q + 1], B8 = d[q + 2], lum = (R8 + G8 + B8) / 3; if (!(lum < 92 && G8 >= R8 * 0.98 && G8 > B8)) continue;
      const s = 0.5 + r() * 0.75, v = r() > 0.93 ? 3 : Math.floor(r() * 3); sets[v].push(new THREE.Matrix4().compose(new THREE.Vector3(x, -0.1, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28), new THREE.Vector3(s, s * (0.85 + r() * 0.3), s))); n++;
    }
    sets.forEach((ms, i) => {
      if (!ms.length) return; const t = i === 3 ? palmGeo(21, 12) : treeGeo(40 + i, lite ? 46 : 84);
      for (const [g, m] of [[t.leaves, i === 3 ? pm : lm], [t.wood, i === 3 ? pbark : bark]] as const) { const im = new THREE.InstancedMesh(g, m, ms.length), c = new THREE.Color(); ms.forEach((mm, k) => { im.setMatrixAt(k, mm); im.setColorAt(k, c.setHSL(0.17 + r() * 0.06, 0.25, 0.72 + r() * 0.18)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); wild.push(im); }
    });
    shadowDirty = true;
  });

  /* furniture for the show home */
  const furnG = new THREE.Group(), furnItems: { o: THREE.Object3D; f: (typeof furn)[number] }[] = []; scene.add(furnG);
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  [...new Set(furn.map((f) => f.name))].forEach((name) => gl.load(`${base}/models/${name}.glb`, (g) => {
    if (dead) return;
    g.scene.traverse((m) => { const q = m as THREE.Mesh; if (q.isMesh) q.castShadow = q.receiveShadow = true; });
    furn.filter((f) => f.name === name).forEach((f) => { const c = g.scene.clone(); c.rotation.y = f.ry; c.position.set(f.x, f.y, f.z); furnG.add(c); furnItems.push({ o: c, f }); });
    lastP = -1;
  }));

  /* arch sign */
  const signT = signTexture(), signMat = new THREE.MeshStandardMaterial({ map: signT, emissiveMap: signT, emissive: '#ffffff', emissiveIntensity: 0.1, roughness: 0.45, transparent: true });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 1.72), signMat); sign.position.set(X0 - 0.87, 9.25, 0); sign.rotation.y = -Math.PI / 2; scene.add(sign);

  /* survey lines, boundary and locator pulse */
  const sorted = [...lines].sort((a, b) => a.w - b.w).flatMap((l) => l.p), lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(sorted, 3)); lg.setDrawRange(0, 0);
  const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color('#fff').multiplyScalar(2.2), transparent: true, fog: false }), survey = new THREE.LineSegments(lg, lineMat); scene.add(survey);
  const ribbon = (() => { const w = 0.5, b: Parameters<typeof anchored>[0] = []; void b; const g = new THREE.BufferGeometry(), v: number[] = [], ix: number[] = []; const c = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]; c.forEach(([x, z]) => v.push(x - Math.sign(x) * w, 0.3, z - Math.sign(z) * w, x + Math.sign(x) * w, 0.3, z + Math.sign(z) * w)); for (let i = 0; i < 4; i++) { const a = i * 2, n = ((i + 1) % 4) * 2; ix.push(a, n, a + 1, n, n + 1, a + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g; })();
  const glowC = new THREE.Color('#ff7a3c').multiplyScalar(3), bMat = new THREE.MeshBasicMaterial({ color: glowC, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }), bound = new THREE.Mesh(ribbon, bMat); scene.add(bound);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: glowC, transparent: true, depthWrite: false, fog: false })); ring.position.y = 0.6; scene.add(ring);

  /* moving traffic + construction plant */
  const r2 = rng(5), NC = lite ? 8 : 16, cars = Array.from({ length: NC }, (_, i) => { const rd = H_ROADS[i % 2 ? 2 : Math.floor(r2() * 5)], d = r2() > 0.5 ? 1 : -1; return { z: rd.z + d * rd.w * 0.24, d, u: r2(), v: 5.5 + r2() * 3, suv: r2() > 0.5, main: rd.z === 0 }; });
  const dyn = [cA, cB].map((g) => { const m = new THREE.InstancedMesh(g, carM, NC); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; });
  const lightGeo = (() => { const q = (w: number, h: number, x: number, y: number, z: number, c: number[]) => { const g = new THREE.PlaneGeometry(w, h); if (z < 0) g.rotateY(Math.PI); g.translate(x, y, z); const a = new Float32Array(12); for (let i = 0; i < 4; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }; return mergeGeometries([q(0.3, 0.13, 0.62, 0.76, 2.2, [9, 8, 6]), q(0.3, 0.13, -0.62, 0.76, 2.2, [9, 8, 6]), q(0.26, 0.16, 0.66, 0.88, -2.2, [5, 0.2, 0.12]), q(0.26, 0.16, -0.66, 0.88, -2.2, [5, 0.2, 0.12])])!; })();
  const carLights = new THREE.InstancedMesh(lightGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false }), NC); carLights.frustumCulled = false; carLights.visible = false; scene.add(carLights);
  const addMat = (c: string) => new THREE.MeshBasicMaterial({ map: glowTex(), color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const beamMat = addMat('#ffe2b0'), beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.5, 13).rotateX(-Math.PI / 2).translate(0, 0.19, 7), beamMat, NC); beams.frustumCulled = false; scene.add(beams);
  const poolMat = addMat('#ffb469'), lampItems = I.lamp, pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), poolMat, lampItems.length), halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), addMat('#ffc080'), lampItems.length); pools.frustumCulled = halos.frustumCulled = false;
  const T = new THREE.Object3D(), lampTop = lampItems.map((l) => new THREE.Vector3(l.x + Math.cos(l.ry) * 1.75, 7.5 * l.sy, l.z - Math.sin(l.ry) * 1.75));
  lampTop.forEach((p, i) => { T.position.set(p.x, 0.2, p.z); T.rotation.set(0, 0, 0); T.scale.setScalar(1); T.updateMatrix(); pools.setMatrixAt(i, T.matrix); }); scene.add(pools, halos);
  const real = [-134, -116, -100, -84].flatMap((x) => [-5, 5].map((z) => { const p = new THREE.PointLight('#ffb063', 0, 26, 1.7); p.position.set(x, 6.6, z); return p; })).slice(0, lite ? 2 : 8); scene.add(...real);
  const upl = [-9.2, 9.2].map((z) => { const p = new THREE.PointLight('#ffc27a', 0, 14, 1.6); p.position.set(X0 - 3, 1.2, z); scene.add(p); return p; });
  const plantM = std({ vertexColors: true, roughness: 0.5, metalness: 0.2 }), roller = new THREE.Mesh(rollerGeo(), plantM), tippers = [0, 1].map(() => new THREE.Mesh(tipperGeo(), plantM)); [roller, ...tippers].forEach((m) => { m.castShadow = true; m.receiveShadow = true; scene.add(m); });

  /* camera path */
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), h = V(hero.x, 0, hero.z);
  const keys = [
    { t: 0, p: V(-30, 640, 190), l: V(0, 0, 0) }, { t: 0.1, p: V(-150, 300, 250), l: V(0, 0, 0) }, { t: 0.22, p: V(-236, 92, 112), l: V(-52, 0, 0) }, { t: 0.33, p: V(-186, 26, 42), l: V(-70, 2, -2) },
    { t: 0.45, p: V(-104, 24, 46), l: V(-48, 2, 6) }, { t: 0.58, p: V(-66, 19, -32), l: V(-22, 4, 12) }, { t: 0.7, p: V(26, 30, -42), l: V(-18, 3, 10) }, { t: 0.79, p: V(h.x + 34, 17, -26), l: h.clone().setY(5) },
    { t: 0.845, p: V(h.x + 18, 44, h.z - 49), l: h.clone().setY(14) }, { t: 0.885, p: V(h.x - 16, 43, h.z - 50), l: h.clone().setY(14) }, { t: 0.94, p: V(-196, 17, 1.5), l: V(-100, 6.5, 0) }, { t: 1, p: V(-151, 5.2, -4.5), l: V(-112, 7.2, 0.6) },
  ];
  const pc = new THREE.CatmullRomCurve3(keys.map((k) => k.p), false, 'centripetal'), lc = new THREE.CatmullRomCurve3(keys.map((k) => k.l), false, 'centripetal');
  const toU = (P: number) => { for (let i = 0; i < keys.length - 1; i++) if (P <= keys[i + 1].t) { const f = (P - keys[i].t) / (keys[i + 1].t - keys[i].t); return (i + lerp(f, f * f * (3 - 2 * f), 0.35)) / (keys.length - 1); } return 1; };

  let lastP = -1, dead = false, shadowDirty = true, W = 1, H = 1, envKey = -1, explode = 0, skyOk = false, slow = 0, lastT = 0, fovB = 40, tick = 0;
  const look = V(0, 0, 0), tmp = V(0, 0, 0), m4 = new THREE.Matrix4(), shC = V(0, 0, 0); let shE = 0;
  sky.ready.then(() => { skyOk = true; envKey = -1; });

  const resize = () => {
    W = host.clientWidth || 1; H = host.clientHeight || 1; renderer.setSize(W, H, false); cine.setSize(W, H); camera.aspect = W / H; fovB = W < 700 ? 62 : 40;
    if (W < 700) camera.setViewOffset(W, H, 0, H * 0.12, W, H); else camera.setViewOffset(W, H, -W * 0.06, 0, W, H);
    lastP = -1;
  };
  resize();

  function frame(P: number, mx: number, my: number, timeMs: number) {
    if (dead || !skyOk) return;
    const time = timeMs / 1000, dt = Math.min(0.1, time - lastT); lastT = time; shared.time.value = time;
    // drop resolution gracefully on slower GPUs
    if (dt > 0.03) slow++; else slow = Math.max(0, slow - 0.5);
    if (slow > 40 && pr > 0.8) { pr = Math.max(0.8, pr - 0.2); renderer.setPixelRatio(pr); resize(); slow = 0; }

    const dusk = smooth(0.885, 0.955, P), moved = Math.abs(P - lastP) > 1e-5;
    if (moved) {
      lastP = P; explode = smooth(0.8, 0.845, P) * (1 - smooth(0.885, 0.915, P)); shared.paint.value = P;
      let ch = false; parts.forEach((p) => { if (p.update(P, explode)) ch = true; }); if (ch) shadowDirty = true;
      furnG.visible = P > 0.7; furnItems.forEach(({ o, f }) => { o.position.y = f.y + f.level * explode * LIFT; o.scale.setScalar(f.s * Math.max(0.001, easeOut(smooth(0.7, 0.76, P)))); });
      lg.setDrawRange(0, Math.floor(((sorted.length / 3) * smooth(PH.survey[0], PH.survey[1], P)) / 2) * 2); lineMat.opacity = 1 - smooth(0.3, 0.42, P); survey.visible = lineMat.opacity > 0.01;
      bMat.opacity = smooth(0.06, 0.12, P) * (1 - smooth(0.2, 0.26, P)); bound.visible = bMat.opacity > 0.01;
      earthU.uA.value = smooth(0.13, 0.25, P) * 0.97; earthU.uG.value = smooth(0.7, 0.8, P); signMat.opacity = smooth(0.315, 0.335, P); sign.visible = signMat.opacity > 0.01;
      // light: noon sun → violet-gold evening
      shared.night.value = dusk; sky.uni.mixK.value = dusk; sky.haze(fog.color); fog.near = lerp(380, 120, dusk); fog.far = lerp(3400, 1500, dusk);
      dNow.copy(dDay).lerp(dEve, smooth(0.9, 0.95, P)).normalize(); sun.color.set('#fff0da').lerp(tmpC.set('#ff9a5a'), dusk); sun.intensity = lerp(4.4, 1.5, dusk);
      scene.environmentIntensity = lerp(1.05, 0.5, dusk); headMat.emissiveIntensity = dusk * 14; signMat.emissiveIntensity = 0.12 + dusk * 1.5; signMat.emissive.setRGB(1, 0.9, 0.76);
      poolMat.opacity = dusk * 0.42; beamMat.opacity = dusk * 0.14; (halos.material as THREE.MeshBasicMaterial).opacity = dusk * 0.5; real.forEach((p) => (p.intensity = dusk * 60)); upl.forEach((p) => (p.intensity = dusk * 42)); pools.visible = halos.visible = carLights.visible = beams.visible = dusk > 0.01;
      const k = cine.k; k.exposure.value = lerp(1.02, 0.95, dusk); k.bloom.value = lerp(0.05, 0.13, dusk); k.vign.value = lerp(0.22, 0.42, dusk); k.sat.value = lerp(1.06, 1.12, dusk); k.contrast.value = lerp(0.16, 0.3, dusk); k.grain.value = 0.012; k.aoK.value = lite ? 0 : 0.95;
      k.dof.value = lite ? 0 : 0.75 * explode; k.rays.value = lite ? 0 : dusk * 0.32; cine.aoRadius = lerp(2.6, 1.3, smooth(0.2, 0.5, P));
      const ek = Math.round(dusk * 8); if (ek !== envKey) { envKey = ek; scene.environment = sky.env(dusk); }
    }
    const u = toU(P); pc.getPoint(u, camera.position); lc.getPoint(u, look);
    const d = camera.position.distanceTo(look), sw = d * 0.02; camera.position.x += mx * sw * 2 + Math.sin(time * 0.16) * sw * 0.35; camera.position.y += -my * sw * 1.2 + Math.sin(time * 0.21) * sw * 0.15; camera.position.z += Math.cos(time * 0.13) * sw * 0.3;
    camera.fov = fovB - 4 * explode; camera.near = clamp(d * 0.02, 0.4, 6); camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld();

    // shadows: fit the map to what the camera sees
    const ext = clamp(d * 0.95, 46, 176); tmp.copy(look).lerp(camera.position, 0.18).setY(0); if (ext > 170) tmp.set(0, 0, 0);
    if (tmp.distanceTo(shC) > ext * 0.06 || Math.abs(ext - shE) > shE * 0.06 || moved) { if (tmp.distanceTo(shC) > ext * 0.06 || Math.abs(ext - shE) > shE * 0.06) { shC.copy(tmp); shE = ext; } const c = sun.shadow.camera; c.left = c.bottom = -shE; c.right = c.top = shE; c.near = 10; c.far = 1100; c.updateProjectionMatrix(); sun.target.position.copy(shC); sun.position.copy(shC).addScaledVector(dNow, 480); shadowDirty = true; }

    // traffic
    const on = smooth(0.77, 0.8, P), cnt = [0, 0]; let li = 0;
    if (on > 0) cars.forEach((c, i) => { const a = c.main ? X0 - 132 : X0 + 8, b = X1 - 8, sp = b - a; c.u = (c.u + (c.v * dt) / sp) % 1; const q = c.d > 0 ? c.u : 1 - c.u, x = a + q * sp, e = Math.min(1, Math.min(c.u, 1 - c.u) * 40) * on; T.position.set(x, 0.14, c.z); T.rotation.set(0, (c.d * Math.PI) / 2, 0); T.scale.setScalar(Math.max(0.001, e)); T.updateMatrix(); const s = c.suv ? 1 : 0; dyn[s].setMatrixAt(cnt[s], T.matrix); dyn[s].setColorAt(cnt[s]++, tmpC.set(CAR[i % CAR.length])); carLights.setMatrixAt(li, T.matrix); beams.setMatrixAt(li++, T.matrix); });
    dyn.forEach((m, i) => { m.count = cnt[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); carLights.count = beams.count = li; carLights.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = true;
    if (halos.visible) { lampTop.forEach((p, i) => { m4.compose(p, camera.quaternion, tmp.setScalar(2.4)); halos.setMatrixAt(i, m4); }); halos.instanceMatrix.needsUpdate = true; }
    // plant: roller compacts the main road, tippers haul through the foundation phase
    const rw = smooth(0.215, 0.23, P) * (1 - smooth(0.4, 0.42, P)); roller.visible = rw > 0.01; if (roller.visible) { roller.scale.setScalar(rw); roller.position.set(-86 + Math.sin(time * 0.22) * 22, 0.14, 2.8); roller.rotation.y = Math.PI / 2; }
    const tw = smooth(0.25, 0.28, P) * (1 - smooth(0.66, 0.68, P)); tippers.forEach((t, i) => { t.visible = tw > 0.01; const q = (time * 0.022 + i * 0.5) % 1; t.scale.setScalar(tw * Math.max(0.001, Math.min(1, Math.min(q, 1 - q) * 30))); t.position.set(lerp(X0 - 120, X1 - 14, i ? 1 - q : q), 0.14, i ? -2.9 : 3.1); t.rotation.y = i ? -Math.PI / 2 : Math.PI / 2; });
    const pulse = (time / 2.4) % 1, rg = 1 - smooth(0.05, 0.1, P); ring.visible = rg > 0.01; ring.scale.setScalar(40 + pulse * 130); (ring.material as THREE.MeshBasicMaterial).opacity = (1 - pulse) * 0.8 * rg;

    shared.sunV.value.copy(dNow).transformDirection(camera.matrixWorldInverse); shared.sunC.value.copy(sun.color).multiplyScalar(sun.intensity * 0.3);
    tmp.copy(camera.position).addScaledVector(dNow, 1000).project(camera); cine.k.sunUv.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5); if (tmp.z > 1) cine.k.rays.value = 0;
    cine.k.focus.value = camera.position.distanceTo(look); cine.k.time.value = time % 60;
    // moving vehicles need a fresh shadow map
    if ((on > 0 || roller.visible || tw > 0.01) && (!lite || ++tick % 3 === 0)) shadowDirty = true;
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
    cine.render(scene, camera);
  }
  const tmpC = new THREE.Color();

  return {
    frame, resize, hero, canvas: renderer.domElement, ready: sky.ready,
    explode: () => explode,
    /** Screen position of a breakdown label (0 = plinth … 3 = roof). */
    label(i: number) { tmp.set(hero.x - 6.4, [0.3, 2, 5.3, 8.2][i] + i * explode * LIFT, hero.z - 5).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, ok: tmp.z < 1 }; },
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr }),
    dispose() {
      dead = true; cine.dispose(); sky.dispose(); lib.dispose(); near.tex.dispose(); far.tex.dispose(); signT.dispose();
      scene.traverse((q) => { const m = q as THREE.Mesh; m.geometry?.dispose?.(); const mt = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach((x) => x.dispose()); });
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
