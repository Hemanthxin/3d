'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SITE } from '@/lib/site';
import { clamp, pinProgress } from '@/lib/motion';

/* ════════════════════════════════════════════════════════════════════════════
   3D construction story on the REAL site.
   Ground = live satellite imagery around the plus-code location.
   Scroll drives: survey → roads → foundations → structure → finish → breakdown → dusk.
   1 world unit = 1 metre. x = east, z = south.
   ════════════════════════════════════════════════════════════════════════════ */

const CHAPTERS = [
  { at: 0.0, n: '01', title: 'The Land', body: 'Satellite view of the site at Kadripura, Sonnavadi, beside VR Gold City, just outside Mulbagal.' },
  { at: 0.1, n: '02', title: 'Survey &\nBoundary', body: 'The land is surveyed, plots are marked out, and a compound wall rises around the layout.' },
  { at: 0.22, n: '03', title: 'Roads &\nEntrance', body: '40 ft main road, 30 ft internal roads and a grand entrance arch, all laid before handover.' },
  { at: 0.34, n: '04', title: 'Site &\nFoundation', body: 'Plinths are poured plot by plot on firm red earth: the base for generations.' },
  { at: 0.5, n: '05', title: 'Structure\n& Form', body: 'Columns, slabs and walls rise floor by floor across the community.' },
  { at: 0.68, n: '06', title: 'Finish &\nGreenery', body: 'Roofs, windows, avenue trees, a park and street lights complete the picture.' },
  { at: 0.8, n: '07', title: 'Inside a\nHome', body: 'A G+1 villa broken down: foundation, ground floor, first floor and roof.' },
  { at: 0.92, n: '08', title: 'Welcome\nHome', body: 'Golden hour at MR Golden City. Gates open, lights coming on, your family home.' },
];

const PH = {
  survey: [0.1, 0.22],
  wall: [0.12, 0.24],
  roads: [0.21, 0.34],
  pad: [0.33, 0.45],
  frame1: [0.42, 0.54],
  walls1: [0.5, 0.62],
  frame2: [0.57, 0.68],
  walls2: [0.63, 0.75],
  roof: [0.69, 0.79],
  green: [0.7, 0.82],
} as const;
type Phase = keyof typeof PH;

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeBack = (t: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── Instanced parts with per-instance timing ─────────────────────────────── */
type Mode = 'grow' | 'drop' | 'rise' | 'pop' | 'stretch';
type Item = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry?: number;
  phase: Phase;
  wave: number; // 0..1 spatial delay inside the phase
  mode: Mode;
  color?: string;
  level?: number; // breakdown level for the hero villa
};

class Part {
  mesh: THREE.InstancedMesh;
  items: Item[];
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, items: Item[], shadow = true) {
    this.items = items;
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
    this.mesh.count = items.length;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    const c = new THREE.Color();
    items.forEach((it, i) => {
      if (it.color) this.mesh.setColorAt(i, c.set(it.color));
    });
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  update(P: number, explode: number, dummy: THREE.Object3D) {
    this.items.forEach((it, i) => {
      const [a, b] = PH[it.phase];
      const span = b - a;
      const start = a + it.wave * span * 0.6;
      const e = clamp((P - start) / (span * 0.4));
      const lift = (it.level ?? 0) * explode * 4.5;
      dummy.rotation.set(0, it.ry ?? 0, 0);
      if (e <= 0) {
        dummy.position.set(it.x, -50, it.z);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
      } else if (it.mode === 'grow') {
        const k = easeOut(e);
        dummy.position.set(it.x, it.y + lift, it.z);
        dummy.scale.set(it.sx, it.sy * k, it.sz);
      } else if (it.mode === 'drop') {
        const k = easeOut(e);
        dummy.position.set(it.x, it.y + lift + (1 - k) * (1 - k) * 28, it.z);
        dummy.scale.set(it.sx, it.sy, it.sz);
      } else if (it.mode === 'rise') {
        const k = easeOut(e);
        dummy.position.set(it.x, it.y + lift - (1 - k) * it.sy, it.z);
        dummy.scale.set(it.sx, it.sy, it.sz);
      } else if (it.mode === 'pop') {
        const k = Math.max(0.0001, easeBack(e));
        dummy.position.set(it.x, it.y + lift, it.z);
        dummy.scale.set(it.sx * k, it.sy * k, it.sz * k);
      } else {
        const k = easeOut(e);
        dummy.position.set(it.x, it.y, it.z);
        dummy.scale.set(it.sx * Math.max(0.0001, k), it.sy, it.sz);
      }
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ── Satellite ground from Esri World Imagery tiles ───────────────────────── */
function satelliteTexture(z: number, grid: number, onUpdate: () => void) {
  const n = 2 ** z;
  const fx = ((SITE.lng + 180) / 360) * n;
  const latR = (SITE.lat * Math.PI) / 180;
  const fy = ((1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2) * n;
  const cx = Math.floor(fx);
  const cy = Math.floor(fy);
  const half = Math.floor(grid / 2);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = grid * 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6b6a52';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, (dx + half) * 256, (dy + half) * 256);
        tex.needsUpdate = true;
        onUpdate();
      };
      img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${cy + dy}/${cx + dx}`;
    }
  }
  const tileM = (40075016.686 * Math.cos(latR)) / n;
  const size = grid * tileM;
  // offset of the exact site point from the canvas centre, in metres
  const offX = (fx - (cx - half) - grid / 2) * tileM;
  const offZ = (fy - (cy - half) - grid / 2) * tileM;
  return { tex, size, offX, offZ };
}

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 1024, 0);
  grd.addColorStop(0, '#17322c');
  grd.addColorStop(0.5, '#2f5a4c');
  grd.addColorStop(1, '#17322c');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = '#d77a4e';
  g.lineWidth = 4;
  g.strokeRect(10, 10, 1004, 140);
  g.fillStyle = grd;
  g.font = '600 92px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('MR GOLDEN CITY', 512, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Coconut-palm crown: drooping fronds radiating from the top of the trunk. */
function crownGeo() {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 9; k++) {
    const g = new THREE.BoxGeometry(0.55, 0.06, 3.3).translate(0, 0, 1.65);
    g.rotateX(0.38 + (k % 3) * 0.12);
    g.rotateY((k / 9) * Math.PI * 2);
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

/* ── Layout generation ────────────────────────────────────────────────────── */
const H_ROADS = [
  { z: -78, w: 9 },
  { z: -39, w: 9 },
  { z: 0, w: 12 },
  { z: 39, w: 9 },
  { z: 78, w: 9 },
];
const V_ROADS = [
  { x: -116, w: 8 },
  { x: 0, w: 9 },
  { x: 116, w: 8 },
];
const X0 = -122;
const X1 = 122;
const Z0 = -84;
const Z1 = 84;
const waveOf = (x: number, z: number) => clamp((x - X0) / (X1 - X0) * 0.75 + (Math.abs(z) / Z1) * 0.25);

// Kolar-style homes: pastel lime-plaster walls, white trims, flat RCC roof with parapet,
// staircase head-room ("mumty") and a water tank.
const WALL = ['#f3e2a9', '#f2cfc3', '#d3e6c9', '#c9dcec', '#f8f3e8', '#f1d3ae', '#e6d8ec', '#fbeabd'];
const ACCENT = ['#c9714a', '#c99a52', '#8fa1ad', '#b8805a', '#9bb08a', '#d9a066'];
const TRIM = '#fbfaf6';

const PART_KEYS = [
  'road', 'kerb', 'mark', 'cwall', 'arch', 'pad', 'col', 'slab', 'wall', 'win', 'door', 'shade', 'rail', 'roof', 'parapet', 'mumty', 'tank',
  'trunk', 'canopy', 'ptrunk', 'crown', 'lawn', 'pwall', 'gate', 'pole', 'bulb', 'car', 'cab',
] as const;
type PartKey = (typeof PART_KEYS)[number];

function buildLayout() {
  const r = rng(7);
  const P = Object.fromEntries(PART_KEYS.map((k) => [k, [] as Item[]])) as Record<PartKey, Item[]>;
  const plotLines: number[] = [];
  const lineWave: number[] = [];
  let hero: { x: number; z: number; top: number } | null = null;

  const GREENS = ['#6f9a4c', '#5f8d40', '#7aa556', '#56843b'];
  const tree = (x: number, z: number, s: number, wave: number) => {
    P.trunk.push({ x, y: 0, z, sx: 0.32 * s, sy: 2.6 * s, sz: 0.32 * s, phase: 'green', wave, mode: 'grow', color: '#6b5544' });
    P.canopy.push({ x, y: 3.6 * s, z, sx: 3 * s, sy: 2.6 * s, sz: 3 * s, phase: 'green', wave, mode: 'pop', color: GREENS[Math.floor(r() * 4)] });
    P.canopy.push({ x: x + 0.6 * s, y: 4.6 * s, z: z - 0.4 * s, sx: 2 * s, sy: 1.8 * s, sz: 2 * s, phase: 'green', wave: Math.min(1, wave + 0.05), mode: 'pop', color: GREENS[Math.floor(r() * 4)] });
  };
  const palm = (x: number, z: number, s: number, wave: number) => {
    const h = (6 + r() * 3) * s;
    P.ptrunk.push({ x, y: 0, z, sx: 0.32, sy: h, sz: 0.32, phase: 'green', wave, mode: 'grow', color: '#9a8a72' });
    P.crown.push({ x, y: h, z, sx: s, sy: s, sz: s, ry: r() * 6, phase: 'green', wave: Math.min(1, wave + 0.08), mode: 'pop', color: r() > 0.5 ? '#5f8d3e' : '#6e9a45' });
  };

  // Roads with footpaths
  H_ROADS.forEach((rd) => {
    P.road.push({ x: 0, y: 0.02, z: rd.z, sx: X1 - X0, sy: 0.12, sz: rd.w, phase: 'roads', wave: 0, mode: 'stretch', color: '#62666d' });
    [-1, 1].forEach((s) =>
      P.kerb.push({ x: 0, y: 0.02, z: rd.z + s * (rd.w / 2 + 0.9), sx: X1 - X0, sy: 0.22, sz: 1.8, phase: 'roads', wave: 0.1, mode: 'stretch', color: '#ddd5c6' })
    );
    for (let x = X0 + 6; x < X1 - 6; x += 9) {
      P.mark.push({ x, y: 0.16, z: rd.z, sx: 3.6, sy: 0.02, sz: 0.3, phase: 'roads', wave: waveOf(x, rd.z), mode: 'pop', color: '#f7f3ea' });
    }
  });
  V_ROADS.forEach((rd) => {
    P.road.push({ x: rd.x, y: 0.03, z: 0, sx: Z1 - Z0, sy: 0.12, sz: rd.w, ry: Math.PI / 2, phase: 'roads', wave: 0.25, mode: 'stretch', color: '#64686f' });
  });
  // entrance road to the west, lined with palms
  P.road.push({ x: X0 - 40, y: 0.02, z: 0, sx: 80, sy: 0.12, sz: 12, phase: 'roads', wave: 0, mode: 'stretch', color: '#62666d' });
  for (let x = X0 - 74; x < X0 - 4; x += 9) [-8, 8].forEach((z) => palm(x, z, 1, 0.05));

  // Compound wall
  const wallSeg = (x: number, z: number, len: number, ry: number) =>
    P.cwall.push({ x, y: 0, z, sx: len, sy: 2.2, sz: 0.35, ry, phase: 'wall', wave: waveOf(x, z), mode: 'grow', color: '#efe6d6' });
  for (let x = X0; x < X1; x += 12) {
    wallSeg(x + 6, Z0, 12, 0);
    wallSeg(x + 6, Z1, 12, 0);
  }
  for (let z = Z0; z < Z1; z += 12) {
    if (Math.abs(z + 6) > 10) wallSeg(X0, z + 6, 12, Math.PI / 2);
    wallSeg(X1, z + 6, 12, Math.PI / 2);
  }

  // Entrance arch
  [-9, 9].forEach((z) => P.arch.push({ x: X0, y: 0, z, sx: 1.8, sy: 9, sz: 1.8, phase: 'roads', wave: 0.1, mode: 'rise', color: '#f1e7d4' }));
  P.arch.push({ x: X0, y: 9, z: 0, sx: 2.2, sy: 1.8, sz: 21, phase: 'roads', wave: 0.3, mode: 'drop', color: '#f6efe2' });
  P.arch.push({ x: X0, y: 10.8, z: 0, sx: 2.6, sy: 0.35, sz: 22, phase: 'roads', wave: 0.35, mode: 'drop', color: '#d77a4e' });

  // Street lights along main road
  for (let x = X0 + 10; x < X1; x += 20) {
    [-7.2, 7.2].forEach((dz) => {
      const w = waveOf(x, 0);
      P.pole.push({ x, y: 0, z: dz, sx: 0.18, sy: 6, sz: 0.18, phase: 'green', wave: w, mode: 'rise', color: '#4a4f57' });
      P.bulb.push({ x, y: 6, z: dz, sx: 0.7, sy: 0.25, sz: 0.7, phase: 'green', wave: w, mode: 'pop' });
    });
  }

  // A few cars on the roads
  const CAR = ['#f4f4f2', '#c8ccd2', '#b5352d', '#2f4f7a', '#f4f4f2', '#7a7f87', '#e8e1d2'];
  for (let k = 0; k < 22; k++) {
    const rd = H_ROADS[Math.floor(r() * H_ROADS.length)];
    const x = X0 + 10 + r() * (X1 - X0 - 20);
    if (Math.abs(x) < 8 || Math.abs(Math.abs(x) - 116) < 8) continue;
    const dz = (r() > 0.5 ? 1 : -1) * rd.w * 0.22;
    const col = CAR[Math.floor(r() * CAR.length)];
    const wave = waveOf(x, rd.z);
    P.car.push({ x, y: 0.35, z: rd.z + dz, sx: 4.2, sy: 0.85, sz: 1.8, phase: 'green', wave, mode: 'pop', color: col });
    P.cab.push({ x: x - 0.2, y: 1.2, z: rd.z + dz, sx: 2.3, sy: 0.7, sz: 1.6, phase: 'green', wave, mode: 'pop', color: '#33404f' });
  }

  // Blocks → plots → houses
  for (let hi = 0; hi < H_ROADS.length - 1; hi++) {
    const za = H_ROADS[hi].z + H_ROADS[hi].w / 2;
    const zb = H_ROADS[hi + 1].z - H_ROADS[hi + 1].w / 2;
    for (let vi = 0; vi < V_ROADS.length - 1; vi++) {
      const xa = V_ROADS[vi].x + V_ROADS[vi].w / 2;
      const xb = V_ROADS[vi + 1].x - V_ROADS[vi + 1].w / 2;
      const isPark = hi === 2 && vi === 1;
      if (isPark) {
        const pcx = (xa + xb) / 2;
        const pcz = (za + zb) / 2;
        P.road.push({ x: pcx, y: 0.03, z: pcz, sx: xb - xa, sy: 0.1, sz: zb - za, phase: 'roads', wave: 0.8, mode: 'stretch', color: '#86b05c' });
        // cross walkways
        P.kerb.push({ x: pcx, y: 0.05, z: pcz, sx: xb - xa - 4, sy: 0.14, sz: 2.2, phase: 'green', wave: 0, mode: 'stretch', color: '#e6dccb' });
        P.kerb.push({ x: pcx, y: 0.05, z: pcz, sx: zb - za - 4, sy: 0.14, sz: 2.2, ry: Math.PI / 2, phase: 'green', wave: 0, mode: 'stretch', color: '#e6dccb' });
        for (let k = 0; k < 34; k++) {
          const x = xa + 4 + r() * (xb - xa - 8);
          const z = za + 4 + r() * (zb - za - 8);
          if (Math.abs(x - pcx) < 3 || Math.abs(z - pcz) < 3) continue;
          if (r() > 0.4) tree(x, z, 0.8 + r() * 0.6, r());
          else palm(x, z, 0.9, r());
        }
        continue;
      }
      const depth = (zb - za) / 2;
      [0, 1].forEach((row) => {
        const z0 = za + row * depth;
        const front = row === 0 ? -1 : 1; // which side faces a road
        let x = xa;
        while (x < xb - 8.5) {
          const w = r() > 0.6 ? 12 : 9;
          if (x + w > xb + 0.01) break;
          const cx = x + w / 2;
          const cz = z0 + depth / 2;
          const wave = waveOf(cx, cz);
          const pts = [
            [x, z0], [x + w, z0], [x + w, z0], [x + w, z0 + depth], [x + w, z0 + depth], [x, z0 + depth], [x, z0 + depth], [x, z0],
          ];
          pts.forEach(([px, pz]) => plotLines.push(px, 0.25, pz));
          lineWave.push(wave);

          const built = r() < 0.86;
          const frontZ = cz + front * (depth / 2 - 0.25);
          if (built) {
            const hw = w - 2.4;
            const hd = depth - 4.2;
            const hz = cz - front * 0.8;
            const floors = r() < 0.8 ? 2 : 1;
            const wallC = WALL[Math.floor(r() * WALL.length)];
            const acc = ACCENT[Math.floor(r() * ACCENT.length)];
            const isHero = !hero && hi === 2 && vi === 0 && row === 0 && cx > -60;
            const lvl = (l: number) => (isHero ? l : 0);
            if (isHero) hero = { x: cx, z: hz, top: floors * 3.4 + 1 };

            // front lawn + plot wall + gate
            P.lawn.push({ x: cx, y: 0.04, z: cz + front * (depth / 2 - 1.5), sx: w - 0.8, sy: 0.1, sz: 2.4, phase: 'green', wave, mode: 'grow', color: r() > 0.5 ? '#8db562' : '#7fa957' });
            P.pwall.push({ x: x + (w - 3.4) / 2, y: 0, z: frontZ, sx: w - 3.6, sy: 1.0, sz: 0.2, phase: 'roof', wave, mode: 'grow', color: TRIM });
            P.pwall.push({ x: x + 0.1, y: 0, z: cz, sx: 0.2, sy: 1.0, sz: depth - 0.4, phase: 'roof', wave, mode: 'grow', color: TRIM });
            P.gate.push({ x: x + w - 1.8, y: 0, z: frontZ, sx: 3.2, sy: 1.25, sz: 0.08, phase: 'roof', wave: Math.min(1, wave + 0.1), mode: 'grow', color: '#3d3a35' });

            P.pad.push({ x: cx, y: 0, z: hz, sx: hw + 0.8, sy: 0.6, sz: hd + 0.8, phase: 'pad', wave, mode: 'grow', color: '#cfc8bb', level: lvl(0) });
            for (let f = 0; f < floors; f++) {
              const y = 0.6 + f * 3.4;
              const fw = f === 0 ? hw : hw * 0.92;
              const fd = f === 0 ? hd : hd * 0.78;
              const fz = f === 0 ? hz : hz - front * (hd - fd) * 0.5; // upper floor set back → front balcony
              const L = lvl(f + 1);
              const ph: Phase = f === 0 ? 'walls1' : 'walls2';
              const wv = Math.min(1, wave + 0.3);
              const face = fz + front * (fd / 2 + 0.03);
              [-1, 1].forEach((sxn) =>
                [-1, 1].forEach((szn) =>
                  P.col.push({ x: cx + sxn * (fw / 2 - 0.2), y, z: fz + szn * (fd / 2 - 0.2), sx: 0.4, sy: 3.1, sz: 0.4, phase: f === 0 ? 'frame1' : 'frame2', wave, mode: 'grow', color: '#c4beb3', level: L })
                )
              );
              P.slab.push({ x: cx, y: y + 3.1, z: fz, sx: fw + 0.6, sy: 0.3, sz: fd + 0.6, phase: f === 0 ? 'frame1' : 'frame2', wave: Math.min(1, wave + 0.25), mode: 'drop', color: TRIM, level: L });
              P.wall.push({ x: cx, y, z: fz, sx: fw - 0.1, sy: 3.1, sz: fd - 0.1, phase: ph, wave, mode: 'grow', color: wallC, level: L });
              // front: two windows + door (GF) or a French window (FF), each window with a sunshade (chajja)
              [-0.27, 0.27].forEach((k) => {
                P.win.push({ x: cx + k * fw, y: y + 1.0, z: face, sx: fw * 0.22, sy: 1.4, sz: 0.1, phase: ph, wave: wv, mode: 'pop', level: L });
                P.shade.push({ x: cx + k * fw, y: y + 2.55, z: face + front * 0.3, sx: fw * 0.28, sy: 0.1, sz: 0.65, phase: ph, wave: wv, mode: 'pop', color: TRIM, level: L });
              });
              if (f === 0) P.door.push({ x: cx, y, z: face, sx: 1.1, sy: 2.25, sz: 0.1, phase: ph, wave: wv, mode: 'pop', color: '#6e4a31', level: L });
              else P.win.push({ x: cx, y: y + 0.2, z: face, sx: 1.4, sy: 2.1, sz: 0.1, phase: ph, wave: wv, mode: 'pop', level: L });
              // side windows
              [-1, 1].forEach((s) => {
                P.win.push({ x: cx + s * (fw / 2 + 0.03), y: y + 1.0, z: fz, sx: 0.1, sy: 1.3, sz: fd * 0.22, phase: ph, wave: wv, mode: 'pop', level: L });
                P.shade.push({ x: cx + s * (fw / 2 + 0.3), y: y + 2.55, z: fz, sx: 0.6, sy: 0.1, sz: fd * 0.3, phase: ph, wave: wv, mode: 'pop', color: TRIM, level: L });
              });
              // balcony railing on the ground-floor roof in front of the set-back first floor
              if (f === 1) {
                P.rail.push({ x: cx, y: 4.0, z: hz + front * (hd / 2 + 0.2), sx: hw + 0.5, sy: 1.0, sz: 0.12, phase: 'walls2', wave: wv, mode: 'grow', color: TRIM, level: lvl(1) });
              }
            }
            const topY = 0.6 + floors * 3.4;
            const tw = floors === 2 ? hw * 0.92 : hw;
            const td = floors === 2 ? hd * 0.78 : hd;
            const tz = floors === 2 ? hz - front * (hd - td) * 0.5 : hz;
            const LR = lvl(floors + 1);
            P.roof.push({ x: cx, y: topY, z: tz, sx: tw + 0.9, sy: 0.28, sz: td + 0.9, phase: 'roof', wave, mode: 'drop', color: acc, level: LR });
            // parapet
            const py = topY + 0.28;
            [-1, 1].forEach((s) => {
              P.parapet.push({ x: cx, y: py, z: tz + s * (td / 2 + 0.35), sx: tw + 0.9, sy: 0.9, sz: 0.2, phase: 'roof', wave: Math.min(1, wave + 0.15), mode: 'grow', color: wallC, level: LR });
              P.parapet.push({ x: cx + s * (tw / 2 + 0.35), y: py, z: tz, sx: 0.2, sy: 0.9, sz: td + 0.5, phase: 'roof', wave: Math.min(1, wave + 0.15), mode: 'grow', color: wallC, level: LR });
            });
            // staircase head-room + water tank at the back corner
            const mx = cx + (r() > 0.5 ? 1 : -1) * (tw / 2 - 1.7);
            const mz = tz - front * (td / 2 - 1.7);
            P.mumty.push({ x: mx, y: py, z: mz, sx: 2.8, sy: 2.5, sz: 2.8, phase: 'roof', wave: Math.min(1, wave + 0.2), mode: 'rise', color: wallC, level: LR });
            P.roof.push({ x: mx, y: py + 2.5, z: mz, sx: 3.3, sy: 0.2, sz: 3.3, phase: 'roof', wave: Math.min(1, wave + 0.3), mode: 'drop', color: acc, level: LR });
            P.tank.push({ x: mx, y: py + 2.7, z: mz, sx: 1.2, sy: 1.3, sz: 1.2, phase: 'roof', wave: Math.min(1, wave + 0.4), mode: 'pop', color: r() > 0.3 ? '#2d2d2d' : '#e9e3d6', level: LR });
            // garden tree / palm in front setback
            const gx = cx + (r() > 0.5 ? 1 : -1) * (w / 2 - 1.6);
            const gz = cz + front * (depth / 2 - 1.5);
            const roll = r();
            if (roll > 0.72) palm(gx, gz, 0.8, wave);
            else if (roll > 0.35) tree(gx, gz, 0.75, wave);
          } else {
            // vacant plot: boundary stones only
            [[x + 0.3, z0 + 0.3], [x + w - 0.3, z0 + 0.3], [x + 0.3, z0 + depth - 0.3], [x + w - 0.3, z0 + depth - 0.3]].forEach(([sx, sz]) =>
              P.pwall.push({ x: sx, y: 0, z: sz, sx: 0.35, sy: 0.6, sz: 0.35, phase: 'survey', wave, mode: 'grow', color: '#f1ece2' })
            );
          }
          x += w;
        }
      });
    }
  }
  // Avenue trees along main road
  for (let x = X0 + 14; x < X1; x += 10) {
    [-8.6, 8.6].forEach((dz) => tree(x + 5, dz, 1, waveOf(x, dz)));
  }
  return { P, plotLines, lineWave, hero: hero ?? { x: -40, z: 18, top: 8 } };
}

/* ── Camera path (position / target keyframes over scroll) ────────────────── */
function cameraKeys(hero: { x: number; z: number }) {
  const h = new THREE.Vector3(hero.x, 0, hero.z);
  return [
    { t: 0.0, p: new THREE.Vector3(0, 560, 120), l: new THREE.Vector3(0, 0, 0) },
    { t: 0.1, p: new THREE.Vector3(-120, 330, 230), l: new THREE.Vector3(0, 0, 0) },
    { t: 0.22, p: new THREE.Vector3(-250, 120, 120), l: new THREE.Vector3(-40, 0, 0) },
    { t: 0.34, p: new THREE.Vector3(-210, 60, 70), l: new THREE.Vector3(-60, 0, 0) },
    { t: 0.5, p: new THREE.Vector3(-90, 55, 140), l: new THREE.Vector3(-20, 4, 10) },
    { t: 0.68, p: new THREE.Vector3(120, 75, 150), l: new THREE.Vector3(10, 4, 0) },
    { t: 0.8, p: h.clone().add(new THREE.Vector3(40, 20, -44)), l: h.clone().add(new THREE.Vector3(0, 12, 0)) },
    { t: 0.9, p: h.clone().add(new THREE.Vector3(-30, 18, -48)), l: h.clone().add(new THREE.Vector3(0, 12, 0)) },
    { t: 1.0, p: new THREE.Vector3(-168, 22, -20), l: new THREE.Vector3(-60, 5, 6) },
  ];
}

export default function SiteBuild() {
  const section = useRef<HTMLElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const texts = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const labels = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sec = section.current!;
    const host = wrap.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Soft studio-style environment so painted walls, glass and cars pick up gentle reflections.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.4;

    // Sky dome: bright blue zenith fading to a hazy ivory horizon (warms to peach at golden hour).
    const skyTopDay = new THREE.Color('#8dbbe3');
    const skyHorDay = new THREE.Color('#f1f4f2');
    const skyTopGold = new THREE.Color('#b9c8e6');
    const skyHorGold = new THREE.Color('#fbe3c6');
    const skyUni = { top: { value: skyTopDay.clone() }, hor: { value: skyHorDay.clone() } };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(2600, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: skyUni,
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); gl_FragColor = vec4(mix(hor, top, pow(h, 0.55)), 1.0); }',
      })
    );
    scene.add(sky);
    scene.fog = new THREE.Fog(skyHorDay.clone(), 900, 2600);

    const camera = new THREE.PerspectiveCamera(42, 1, 1, 6000);

    // Lights
    const hemi = new THREE.HemisphereLight('#eef4ff', '#b49d82', 0.75);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff4e2', 3.0);
    sun.position.set(-160, 260, 120);
    sun.castShadow = true;
    const sm4k = renderer.capabilities.maxTextureSize >= 8192;
    sun.shadow.mapSize.set(sm4k ? 4096 : 2048, sm4k ? 4096 : 2048);
    sun.shadow.normalBias = 0.04;
    const sc = sun.shadow.camera as THREE.OrthographicCamera;
    sc.left = -170;
    sc.right = 170;
    sc.top = 130;
    sc.bottom = -130;
    sc.near = 10;
    sc.far = 700;
    sun.shadow.bias = -0.0006;
    scene.add(sun);

    // Ground: real satellite imagery (z18, 7×7 tiles ≈ 1 km square)
    let dirty = true;
    const sat = satelliteTexture(18, 7, () => (dirty = true));
    const groundMat = new THREE.MeshStandardMaterial({ map: sat.tex, roughness: 1, metalness: 0 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(sat.size, sat.size), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(-sat.offX, 0, -sat.offZ);
    ground.receiveShadow = true;
    scene.add(ground);
    // Wider low-res ring so the horizon isn't a hard edge
    const sat2 = satelliteTexture(15, 5, () => (dirty = true));
    const far = new THREE.Mesh(new THREE.PlaneGeometry(sat2.size, sat2.size), new THREE.MeshStandardMaterial({ map: sat2.tex, roughness: 1 }));
    far.rotation.x = -Math.PI / 2;
    far.position.set(-sat2.offX, -0.6, -sat2.offZ);
    scene.add(far);

    // Prepared earth over the layout (fades in after survey)
    const earthMat = new THREE.MeshStandardMaterial({ color: '#d4ab80', roughness: 1, transparent: true, opacity: 0 });
    const earth = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), earthMat);
    earth.rotation.x = -Math.PI / 2;
    earth.position.y = 0.05;
    earth.receiveShadow = true;
    scene.add(earth);

    // Layout
    const { P, plotLines, lineWave, hero } = buildLayout();
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const flatBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const sphere = new THREE.IcosahedronGeometry(0.5, 2);
    const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0);
    const crown = crownGeo();
    const std = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
    const winMat = std({ color: '#9fb6c9', emissive: new THREE.Color('#ffc477'), emissiveIntensity: 0, roughness: 0.12, metalness: 0.35 });
    const bulbMat = std({ color: '#fff3d6', emissive: new THREE.Color('#ffd28a'), emissiveIntensity: 0.2 });
    const plaster = std({ roughness: 0.92 });

    const parts: Part[] = [
      new Part(flatBox, std({ roughness: 0.95 }), P.road, false),
      new Part(flatBox, std({ roughness: 0.9 }), P.kerb, false),
      new Part(flatBox, std({ roughness: 0.6 }), P.mark, false),
      new Part(box, plaster, P.cwall),
      new Part(box, std({ roughness: 0.6 }), P.arch),
      new Part(box, std(), P.pad),
      new Part(box, std(), P.col),
      new Part(box, std({ roughness: 0.8 }), P.slab),
      new Part(box, plaster, P.wall),
      new Part(box, winMat, P.win, false),
      new Part(box, std({ roughness: 0.55 }), P.door, false),
      new Part(box, std({ roughness: 0.8 }), P.shade),
      new Part(box, std({ roughness: 0.8 }), P.rail),
      new Part(box, std({ roughness: 0.75 }), P.roof),
      new Part(box, plaster, P.parapet),
      new Part(box, plaster, P.mumty),
      new Part(cyl, std({ roughness: 0.5 }), P.tank),
      new Part(box, std(), P.trunk),
      new Part(sphere, std({ roughness: 1, flatShading: true }), P.canopy),
      new Part(box, std({ roughness: 1 }), P.ptrunk),
      new Part(crown, std({ roughness: 0.9, side: THREE.DoubleSide }), P.crown),
      new Part(flatBox, std({ roughness: 1 }), P.lawn, false),
      new Part(box, plaster, P.pwall),
      new Part(box, std({ metalness: 0.5, roughness: 0.45 }), P.gate),
      new Part(box, std({ metalness: 0.4, roughness: 0.5 }), P.pole),
      new Part(box, bulbMat, P.bulb, false),
      new Part(box, std({ metalness: 0.6, roughness: 0.3 }), P.car),
      new Part(box, std({ metalness: 0.4, roughness: 0.15 }), P.cab),
    ];
    parts.forEach((p) => scene.add(p.mesh));

    // Arch sign
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.8), new THREE.MeshBasicMaterial({ map: signTexture(), transparent: true, opacity: 0 }));
    sign.position.set(X0 - 1.2, 9.9, 0);
    sign.rotation.y = -Math.PI / 2;
    scene.add(sign);

    // Survey lines: plot outlines draw in, ordered by wave
    const order = lineWave.map((w, i) => [w, i] as const).sort((a, b) => a[0] - b[0]);
    const sorted: number[] = [];
    order.forEach(([, i]) => sorted.push(...plotLines.slice(i * 24, i * 24 + 24)));
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(sorted, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    lines.geometry.setDrawRange(0, 0);
    scene.add(lines);
    // Boundary glow loop
    const bpts = [
      new THREE.Vector3(X0, 0.4, Z0), new THREE.Vector3(X1, 0.4, Z0), new THREE.Vector3(X1, 0.4, Z1), new THREE.Vector3(X0, 0.4, Z1), new THREE.Vector3(X0, 0.4, Z0),
    ];
    const bGeo = new THREE.BufferGeometry().setFromPoints(bpts);
    const bLine = new THREE.Line(bGeo, new THREE.LineBasicMaterial({ color: '#e2784a', transparent: true }));
    scene.add(bLine);
    // Site pulse ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96), new THREE.MeshBasicMaterial({ color: '#e2784a', transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.6;
    scene.add(ring);

    // Gold highlight under the breakdown villa
    const heroRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 64),
      new THREE.MeshBasicMaterial({ color: '#e2784a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    heroRing.rotation.x = -Math.PI / 2;
    heroRing.position.set(hero.x, 0.7, hero.z);
    heroRing.scale.setScalar(9);
    scene.add(heroRing);

    // Resize
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < 700 ? 58 : 42;
      // On phones the chapter text sits at the bottom, so shift the scene up into the free space.
      if (w < 700) camera.setViewOffset(w, h, 0, h * 0.1, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      dirty = true;
    };
    resize();
    window.addEventListener('resize', resize);

    const mouse = new THREE.Vector2();
    const onMove = (e: PointerEvent) => mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    window.addEventListener('pointermove', onMove);

    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '300px' });
    io.observe(sec);

    // Camera spline
    const keys = cameraKeys(hero);
    const posCurve = new THREE.CatmullRomCurve3(keys.map((k) => k.p), false, 'centripetal');
    const lookCurve = new THREE.CatmullRomCurve3(keys.map((k) => k.l), false, 'centripetal');
    const keyT = keys.map((k) => k.t);
    const toU = (P: number) => {
      for (let i = 0; i < keyT.length - 1; i++) {
        if (P <= keyT[i + 1]) {
          const f = (P - keyT[i]) / (keyT[i + 1] - keyT[i]);
          const s = f * f * (3 - 2 * f);
          return (i + s) / (keyT.length - 1);
        }
      }
      return 1;
    };

    const chapterEls = Array.from(texts.current!.querySelectorAll<HTMLElement>('[data-ch]'));
    const labelEls = Array.from(labels.current!.querySelectorAll<HTMLElement>('[data-lv]'));
    const dummy = new THREE.Object3D();
    const look = new THREE.Vector3();
    const tmp = new THREE.Vector3();
    const camMouse = new THREE.Vector2();
    let sm = 0;
    let lastP = -1;
    let active = -1;
    let raf = 0;
    const totalVerts = sorted.length / 3;

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const target = pinProgress(sec);
      sm += (target - sm) * 0.075;
      if (Math.abs(target - sm) < 0.00005) sm = target;
      const P = sm;
      camMouse.lerp(mouse, 0.04);

      const changed = Math.abs(P - lastP) > 0.00002;
      if (changed) {
        lastP = P;
        const explode = smooth(0.8, 0.84, P) * (1 - smooth(0.885, 0.92, P));
        parts.forEach((p) => p.update(P, explode, dummy));
        (heroRing.material as THREE.MeshBasicMaterial).opacity = explode * 0.9;

        // survey lines + boundary + earth
        const sv = smooth(PH.survey[0], PH.survey[1], P);
        lines.geometry.setDrawRange(0, Math.floor((totalVerts * sv) / 2) * 2);
        lineMat.opacity = 0.95 * (1 - smooth(0.3, 0.4, P) * 0.75);
        bLine.material.opacity = smooth(0.08, 0.14, P);
        earthMat.opacity = smooth(0.14, 0.26, P) * 0.55;
        (sign.material as THREE.MeshBasicMaterial).opacity = smooth(0.28, 0.33, P);

        // golden hour (stays bright: warm low sun, peach horizon, lights just coming on)
        const dusk = smooth(0.9, 0.99, P);
        skyUni.top.value.copy(skyTopDay).lerp(skyTopGold, dusk);
        skyUni.hor.value.copy(skyHorDay).lerp(skyHorGold, dusk);
        (scene.fog as THREE.Fog).color.copy(skyUni.hor.value);
        sun.intensity = 3.0 * (1 - dusk * 0.25);
        sun.color.set('#fff4e2').lerp(new THREE.Color('#ffb46e'), dusk);
        sun.position.set(-160 - dusk * 140, 260 - dusk * 170, 120 - dusk * 40);
        hemi.intensity = 0.75 * (1 - dusk * 0.15);
        hemi.color.set('#eef4ff').lerp(new THREE.Color('#ffd9c0'), dusk);
        winMat.emissiveIntensity = dusk * 1.3;
        bulbMat.emissiveIntensity = 0.2 + dusk * 3;
        groundMat.color.setScalar(1 - dusk * 0.12);

        // camera along spline
        const u = toU(P);
        posCurve.getPoint(u, camera.position);
        lookCurve.getPoint(u, look);

        // chapters
        let ch = 0;
        CHAPTERS.forEach((c, i) => P >= c.at - 0.001 && (ch = i));
        if (ch !== active) {
          active = ch;
          chapterEls.forEach((el, i) => el.classList.toggle('is-active', i === ch));
          sec.dataset.ch = String(ch);
        }
        if (bar.current) bar.current.style.transform = `scaleY(${P})`;

        // breakdown labels
        labelEls.forEach((el) => {
          const lv = Number(el.dataset.lv);
          const y = [0.4, 2.2, 5.6, 8.2][lv] + lv * explode * 4.5;
          tmp.set(hero.x + 5.5, y, hero.z);
          tmp.project(camera);
          const sx = (tmp.x * 0.5 + 0.5) * host.clientWidth;
          const sy = (-tmp.y * 0.5 + 0.5) * host.clientHeight;
          el.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
          el.style.opacity = String(explode > 0.5 && tmp.z < 1 ? (explode - 0.5) * 2 : 0);
        });
        dirty = true;
      }

      // subtle pointer parallax + site pulse (always animating, cheap)
      camera.position.x += camMouse.x * 6;
      camera.position.y -= camMouse.y * 4;
      camera.lookAt(look);
      const pulse = (time / 1600) % 1;
      const ringOn = 1 - smooth(0.06, 0.12, P);
      ring.scale.setScalar(30 + pulse * 110);
      (ring.material as THREE.MeshBasicMaterial).opacity = (1 - pulse) * 0.8 * ringOn;
      ring.visible = ringOn > 0.01;

      if (dirty || ring.visible || camMouse.lengthSq() > 0.00001) {
        renderer.render(scene, camera);
        dirty = false;
      }
      // undo parallax so the spline stays authoritative
      camera.position.x -= camMouse.x * 6;
      camera.position.y += camMouse.y * 4;
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      renderer.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose?.();
      });
      envTex.dispose();
      pmrem.dispose();
      sat.tex.dispose();
      sat2.tex.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <section id="journey" ref={section} className="build" data-tone="light">
      <div className="build__sticky">
        <div ref={wrap} className="build__canvas" aria-hidden="true" />
        <div className="build__shade" />

        <div className="build__head">
          <p className="eyebrow">
            <i /> On the real site · Kadripura, Sonnavadi
          </p>
        </div>

        <div ref={labels} className="build__labels" aria-hidden="true">
          {['Foundation & plinth', 'Ground floor', 'First floor', 'Roof & parapet'].map((l, i) => (
            <span key={l} data-lv={i}>
              <i /> {l}
            </span>
          ))}
        </div>

        <div ref={texts} className="story__stages build__stages">
          {CHAPTERS.map((c) => (
            <article key={c.n} className="story__stage" data-ch={c.n}>
              <span className="story__n">{c.n} / 08</span>
              <h2 className="story__title">
                {c.title.split('\n').map((l) => (
                  <span key={l} className="line">
                    <span>{l}</span>
                  </span>
                ))}
              </h2>
              <p className="story__body">{c.body}</p>
            </article>
          ))}
        </div>

        <ol className="story__rail build__rail" aria-hidden="true">
          <span className="story__track">
            <span ref={bar} />
          </span>
          {CHAPTERS.map((c, i) => (
            <li key={c.n} data-i={i}>
              <b>{c.n}</b>
              <span>{c.title.replace('\n', ' ')}</span>
            </li>
          ))}
        </ol>

        <p className="build__note">Artist’s impression on actual satellite imagery of the site. Imagery © Esri, Maxar.</p>
      </div>
    </section>
  );
}
