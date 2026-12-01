'use client';

import { useEffect } from 'react';
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei';
import Sky, { SUN_DIR } from './Sky';
import Clouds from './Clouds';
import City from './City';
import HeroTower from './HeroTower';
import CameraRig from './CameraRig';
import { sceneState } from '@/lib/scroll';

function ReadySignal() {
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      sceneState.ready = true;
      window.dispatchEvent(new Event('scene-ready'));
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return null;
}

const sunPos = SUN_DIR.clone().multiplyScalar(300);

export default function World() {
  return (
    <>
      <fog attach="fog" args={['#dce8f8', 160, 950]} />
      <Sky />

      <hemisphereLight args={['#c4d6ff', '#3a2a2e', 0.7]} />
      <directionalLight position={[sunPos.x, sunPos.y + 60, sunPos.z]} intensity={2.4} color="#ffd2a8" />

      {/* Procedural environment for glass reflections — no HDR download */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} color="#ffcf9e" position={[-6, 3, -20]} scale={[30, 5, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#9fc3ff" position={[0, 20, 0]} scale={[40, 40, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#ffffff" position={[20, 5, 10]} scale={[20, 6, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffe2c0" position={[-15, 8, 15]} scale={6} />
      </Environment>

      <Clouds />
      <City />
      <HeroTower />

      {/* Wet, reflective ground */}
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1600, 1600]} />
        <MeshReflectorMaterial
          blur={[300, 100]}
          resolution={512}
          mixBlur={1}
          mixStrength={30}
          roughness={1}
          depthScale={1.2}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#14181f"
          metalness={0.6}
          mirror={0.5}
        />
      </mesh>

      <CameraRig />
      <ReadySignal />
    </>
  );
}
