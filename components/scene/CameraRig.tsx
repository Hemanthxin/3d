'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { clamp01, lerp, scroll, sceneState, smoothstep } from '@/lib/scroll';

// Camera flight path keyed to scroll progress (evenly spaced, 0 → 1).
// Above the clouds → dive through them → orbit the tower → wide aerial.
const POSITIONS: [number, number, number][] = [
  [0, 150, 260],
  [0, 112, 175],
  [14, 70, 112],
  [44, 38, 88],
  [78, 22, 12],
  [34, 12, -72],
  [-72, 34, -46],
  [-62, 46, 124],
];
const TARGETS: [number, number, number][] = [
  [0, 125, -300],
  [0, 50, -120],
  [0, 24, 0],
  [0, 24, 0],
  [0, 26, 0],
  [0, 32, 0],
  [0, 18, 0],
  [0, 12, 0],
];

const FOG_DAY = new THREE.Color('#dce8f8');
const FOG_DUSK = new THREE.Color('#b48d88');

export default function CameraRig() {
  const posCurve = useMemo(
    () => new THREE.CatmullRomCurve3(POSITIONS.map((p) => new THREE.Vector3(...p)), false, 'centripetal'),
    []
  );
  const tgtCurve = useMemo(
    () => new THREE.CatmullRomCurve3(TARGETS.map((p) => new THREE.Vector3(...p)), false, 'centripetal'),
    []
  );
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), t: new THREE.Vector3() }), []);
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useFrame((state, delta) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 3.2);

    sceneState.p += (scroll.progress - sceneState.p) * k;
    const p = clamp01(sceneState.p);
    const ptr = pointer.current;
    ptr.sx += (ptr.x - ptr.sx) * k;
    ptr.sy += (ptr.y - ptr.sy) * k;

    posCurve.getPoint(p, tmp.p);
    tgtCurve.getPoint(p, tmp.t);
    tmp.p.x += ptr.sx * 4;
    tmp.p.y -= ptr.sy * 2.5;
    cam.position.copy(tmp.p);
    cam.lookAt(tmp.t);

    // Wider lens on portrait screens
    const fov = cam.aspect < 1 ? 68 : 48;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    const m = smoothstep(0.17, 0.4, p);
    sceneState.mix = m;
    const fog = state.scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(FOG_DAY).lerp(FOG_DUSK, m);
      fog.near = lerp(160, 40, m);
      fog.far = lerp(950, 430, m);
    }
  });

  return null;
}
