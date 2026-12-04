import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export const Environment: React.FC<{ reducedMotion?: boolean }> = ({ reducedMotion }) => {
  const particlesRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const count = 90;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 30;
      arr[i * 3 + 1] = Math.random() * 8 + 0.5;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (!reducedMotion && particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.02;
    }
  });

  return (
    <group>
      <color attach="background" args={["#080F1C"]} />
      <fog attach="fog" args={["#080F1C", 16, 42]} />

      {/* Ground plane receiving soft shadows */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#091222" roughness={0.9} metalness={0.1} />
      </mesh>

      {/* Clinical telemetry grid */}
      <gridHelper args={[36, 36, "#16304b", "#0e2036"]} position={[0, 0, 0]} />

      {/* Subtle ambient background dust */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.07} color="#38bdf8" transparent opacity={0.35} sizeAttenuation />
      </points>
    </group>
  );
};
