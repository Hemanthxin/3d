'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, smoothstep } from '@/lib/scroll';

const COLS = 16;
const ROWS = 32;
const CELL = 16; // px per window in the texture
const WINDOW = 3; // world units per window

/** Facade texture (map) + lit-windows texture (emissiveMap), both procedural. */
function makeFacadeTextures() {
  const w = COLS * CELL;
  const h = ROWS * CELL;
  const base = document.createElement('canvas');
  const glow = document.createElement('canvas');
  base.width = glow.width = w;
  base.height = glow.height = h;
  const b = base.getContext('2d')!;
  const e = glow.getContext('2d')!;
  b.fillStyle = '#16181f';
  b.fillRect(0, 0, w, h);
  e.fillStyle = '#000';
  e.fillRect(0, 0, w, h);

  const rng = mulberry32(3);
  const warm = ['#ffd49a', '#ffe6bf', '#ffc27a', '#fff3dc'];
  const cool = ['#cfe3ff', '#e6f0ff'];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (x === 0 || y === 0) continue; // keep (0,0) row/col as dark frame for roofs
      const px = x * CELL + 3;
      const py = y * CELL + 4;
      const lit = rng() < 0.32;
      if (lit) {
        const col = rng() < 0.8 ? warm[Math.floor(rng() * warm.length)] : cool[Math.floor(rng() * cool.length)];
        b.fillStyle = col;
        e.fillStyle = col;
        e.fillRect(px, py, CELL - 6, CELL - 7);
      } else {
        b.fillStyle = rng() < 0.5 ? '#283244' : '#1f2735';
      }
      b.fillRect(px, py, CELL - 6, CELL - 7);
    }
  }

  const make = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  return { map: make(base), emissiveMap: make(glow) };
}

/** Box whose UVs are scaled to world size so windows keep a constant size. */
function buildingGeometry(w: number, h: number, d: number, x: number, z: number, rng: () => number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const offU = (1 + Math.floor(rng() * (COLS - 1))) / COLS;
  const offV = (1 + Math.floor(rng() * (ROWS - 1))) / ROWS;
  for (let face = 0; face < 6; face++) {
    for (let v = 0; v < 4; v++) {
      const i = face * 4 + v;
      if (face === 2 || face === 3) {
        uv.setXY(i, 0.01, 0.01); // roof / floor → dark frame pixel
        continue;
      }
      const span = face < 2 ? d : w;
      const su = span / WINDOW / COLS;
      const sv = h / WINDOW / ROWS;
      uv.setXY(i, uv.getX(i) * su + offU, uv.getY(i) * sv + offV);
    }
  }
  g.translate(x, h / 2, z);
  return g;
}

export default function City() {
  const beacons = useRef<THREE.InstancedMesh>(null);
  const beaconMat = useRef<THREE.MeshBasicMaterial>(null);

  const { geometry, tops } = useMemo(() => {
    const rng = mulberry32(11);
    const geos: THREE.BufferGeometry[] = [];
    const tops: THREE.Vector3[] = [];
    const N = 15;
    const SPACING = 17;
    for (let i = -N; i <= N; i++) {
      for (let j = -N; j <= N; j++) {
        const x = i * SPACING + (rng() - 0.5) * 4;
        const z = j * SPACING + (rng() - 0.5) * 4;
        const r = Math.hypot(x, z);
        if (r < 30 || r > 255) continue;
        if (rng() < 0.16) continue; // parks / plazas
        const near = 1 - smoothstep(30, 250, r);
        const w = 6 + rng() * 6;
        const d = 6 + rng() * 6;
        let h = 6 + Math.pow(rng(), 2.2) * (12 + 46 * near);
        if (rng() < 0.05) h += 18 + 30 * near; // the odd skyscraper
        geos.push(buildingGeometry(w, h, d, x, z, rng));
        // Occasional setback tier on taller buildings
        if (h > 30 && rng() < 0.5) {
          const h2 = h * (0.25 + rng() * 0.25);
          const g2 = buildingGeometry(w * 0.6, h2, d * 0.6, x, z, rng);
          g2.translate(0, h, 0);
          geos.push(g2);
          h += h2;
        }
        tops.push(new THREE.Vector3(x, h + 0.6, z));
      }
    }
    const merged = mergeGeometries(geos, false)!;
    geos.forEach((g) => g.dispose());
    tops.sort((a, b) => b.y - a.y);
    return { geometry: merged, tops: tops.slice(0, 40) };
  }, []);

  const textures = useMemo(makeFacadeTextures, []);

  useLayoutEffect(() => {
    const m = beacons.current;
    if (!m) return;
    const dummy = new THREE.Object3D();
    tops.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [tops]);

  useFrame(({ clock }) => {
    if (beaconMat.current) {
      const t = clock.elapsedTime;
      beaconMat.current.opacity = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * 2.2)), 8);
    }
  });

  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          map={textures.map}
          emissiveMap={textures.emissiveMap}
          emissive="#ffffff"
          emissiveIntensity={1.7}
          roughness={0.55}
          metalness={0.25}
        />
      </mesh>
      <instancedMesh ref={beacons} args={[undefined, undefined, tops.length]}>
        <sphereGeometry args={[0.45, 8, 8]} />
        <meshBasicMaterial ref={beaconMat} color="#ff3b30" transparent toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
