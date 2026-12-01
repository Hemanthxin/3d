'use client';

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mulberry32, sceneState } from '@/lib/scroll';

/** Soft, lumpy cloud puff drawn on a canvas — no image assets required. */
function makePuffTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const rng = mulberry32(42);
  const mid = size / 2;
  for (let i = 0; i < 22; i++) {
    const x = mid + (rng() - 0.5) * 90;
    const y = mid + (rng() - 0.5) * 50;
    const r = 30 + rng() * 44;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.42)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type Puff = { pos: [number, number, number]; s: number };

const WHITE = new THREE.Color('#ffffff');
const DUSK_TINT = new THREE.Color('#e3b2a4');

export default function Clouds() {
  const group = useRef<THREE.Group>(null);

  const material = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: makePuffTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.95,
      }),
    []
  );

  const puffs = useMemo<Puff[]>(() => {
    const rng = mulberry32(7);
    const centers: [number, number, number][] = [];
    for (let i = 0; i < 80; i++) {
      centers.push([(rng() - 0.5) * 1200, 58 + rng() * 12, -720 + rng() * 1050]);
    }
    // Make sure the camera flies through a cloud bank on its way down.
    centers.push([10, 66, 128], [-28, 62, 100], [46, 64, 70], [0, 68, 40], [-60, 63, 30]);

    const out: Puff[] = [];
    for (const [cx, cy, cz] of centers) {
      const n = 5 + Math.floor(rng() * 5);
      for (let j = 0; j < n; j++) {
        out.push({
          pos: [cx + (rng() - 0.5) * 70, cy + (rng() - 0.5) * 10, cz + (rng() - 0.5) * 50],
          s: 50 + rng() * 70,
        });
      }
    }
    return out;
  }, []);

  useFrame(({ clock }) => {
    if (group.current) group.current.position.x = Math.sin(clock.elapsedTime * 0.03) * 25;
    material.color.copy(WHITE).lerp(DUSK_TINT, sceneState.mix);
  });

  return (
    <group ref={group}>
      {puffs.map((p, i) => (
        <sprite key={i} material={material} position={p.pos} scale={[p.s, p.s * 0.55, 1]} />
      ))}
    </group>
  );
}
