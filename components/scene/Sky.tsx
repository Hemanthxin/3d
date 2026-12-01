'use client';

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { sceneState } from '@/lib/scroll';

// Day palette (above the clouds) → dusk palette (below the clouds)
const DAY = {
  top: new THREE.Color('#2a64c9'),
  horizon: new THREE.Color('#d6e6ff'),
  bottom: new THREE.Color('#eef3ff'),
  sun: new THREE.Color('#fff0d2'),
};
const DUSK = {
  top: new THREE.Color('#1a2342'),
  horizon: new THREE.Color('#f0ad84'),
  bottom: new THREE.Color('#3b2c38'),
  sun: new THREE.Color('#ffae6b'),
};

export const SUN_DIR = new THREE.Vector3(-0.25, 0.06, -1).normalize();

export default function Sky() {
  const mesh = useRef<THREE.Mesh>(null);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: DAY.top.clone() },
          uHorizon: { value: DAY.horizon.clone() },
          uBottom: { value: DAY.bottom.clone() },
          uSun: { value: DAY.sun.clone() },
          uSunDir: { value: SUN_DIR.clone() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop;
          uniform vec3 uHorizon;
          uniform vec3 uBottom;
          uniform vec3 uSun;
          uniform vec3 uSunDir;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = d.y;
            vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.6, h));
            col = mix(col, uBottom, smoothstep(0.0, -0.3, h));
            float s = max(dot(d, normalize(uSunDir)), 0.0);
            col += uSun * (pow(s, 900.0) * 6.0 + pow(s, 64.0) * 0.6 + pow(s, 6.0) * 0.25);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    []
  );

  useFrame(({ camera }) => {
    if (mesh.current) mesh.current.position.copy(camera.position);
    const m = sceneState.mix;
    const u = material.uniforms;
    (u.uTop.value as THREE.Color).copy(DAY.top).lerp(DUSK.top, m);
    (u.uHorizon.value as THREE.Color).copy(DAY.horizon).lerp(DUSK.horizon, m);
    (u.uBottom.value as THREE.Color).copy(DAY.bottom).lerp(DUSK.bottom, m);
    (u.uSun.value as THREE.Color).copy(DAY.sun).lerp(DUSK.sun, m);
  });

  return (
    <mesh ref={mesh} material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[1500, 48, 24]} />
    </mesh>
  );
}
