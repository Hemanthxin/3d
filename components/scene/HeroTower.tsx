'use client';

import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const FLOORS = 34;
const FH = 1.25;
const PODIUM = 3;
export const TOWER_HEIGHT = PODIUM + FLOORS * FH;

/** A twisting glass tower — the "hero" building the camera orbits. */
export default function HeroTower() {
  const glass = useRef<THREE.InstancedMesh>(null);
  const plates = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.Mesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    for (let i = 0; i < FLOORS; i++) {
      const t = i / (FLOORS - 1);
      const s = 1 - t * 0.22 + Math.sin(t * Math.PI) * 0.08;
      const rot = i * 0.048;
      const y = PODIUM + i * FH;

      dummy.position.set(0, y + FH * 0.5, 0);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(s, 1, s);
      dummy.updateMatrix();
      glass.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(0, y + FH * 0.06, 0);
      dummy.updateMatrix();
      plates.current?.setMatrixAt(i, dummy.matrix);
    }
    if (glass.current) glass.current.instanceMatrix.needsUpdate = true;
    if (plates.current) plates.current.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(({ clock }) => {
    if (crown.current) crown.current.rotation.y = clock.elapsedTime * 0.15;
  });

  return (
    <group>
      {/* podium */}
      <mesh position={[0, PODIUM / 2, 0]}>
        <boxGeometry args={[26, PODIUM, 26]} />
        <meshStandardMaterial color="#d9d2c7" roughness={0.7} />
      </mesh>
      <mesh position={[0, PODIUM - 0.4, 0]}>
        <boxGeometry args={[26.2, 0.25, 26.2]} />
        <meshBasicMaterial color="#ffcf96" toneMapped={false} />
      </mesh>

      {/* glass floors */}
      <instancedMesh ref={glass} args={[undefined, undefined, FLOORS]}>
        <boxGeometry args={[11, FH * 0.84, 11]} />
        <meshPhysicalMaterial
          color="#8fa9c2"
          metalness={0.85}
          roughness={0.08}
          envMapIntensity={1.6}
          emissive="#ff9e5e"
          emissiveIntensity={0.12}
          clearcoat={1}
        />
      </instancedMesh>

      {/* white floor plates */}
      <instancedMesh ref={plates} args={[undefined, undefined, FLOORS]}>
        <boxGeometry args={[12, FH * 0.16, 12]} />
        <meshStandardMaterial color="#f4efe6" roughness={0.45} />
      </instancedMesh>

      {/* crown */}
      <mesh ref={crown} position={[0, TOWER_HEIGHT + 0.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[4.6, 0.18, 12, 64]} />
        <meshBasicMaterial color="#ffd8a8" toneMapped={false} />
      </mesh>
      <pointLight position={[0, PODIUM + 2, 18]} intensity={60} distance={40} color="#ffbf80" />
    </group>
  );
}
