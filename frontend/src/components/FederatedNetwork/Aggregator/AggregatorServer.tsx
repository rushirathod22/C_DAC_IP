import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SimulationStage } from "../../../store/useSimulationStore";
import { ModelVersion } from "./ModelVersion";
import { NeuralCore } from "./NeuralCore";

interface AggregatorServerProps {
  stage: SimulationStage;
  version: string;
  round: number;
  totalRounds: number;
  reducedMotion?: boolean;
}

export const AggregatorServer: React.FC<AggregatorServerProps> = ({
  stage,
  version,
  round,
  totalRounds,
  reducedMotion,
}) => {
  const orbitRef = useRef<THREE.Points>(null);

  const orbitParticles = useMemo(() => {
    const count = 36;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 1.65 + (i % 3) * 0.2;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = 1.8 + Math.sin(i * 1.7) * 0.45;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (!reducedMotion && orbitRef.current) {
      orbitRef.current.rotation.y += delta * (stage === "aggregating" ? 1.8 : 0.45);
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Base Pedestal */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.65, 1.9, 0.24, 8]} />
        <meshStandardMaterial color="#101f33" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.26, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.45, 1.62, 32]} />
        <meshBasicMaterial color="#14b8a6" transparent opacity={0.75} />
      </mesh>

      {/* Transparent Glass-like Exterior Server Housing */}
      <mesh position={[0, 1.8, 0]}>
        <cylinderGeometry args={[1.1, 1.25, 2.5, 8]} />
        <meshStandardMaterial
          color="#0ea5e9"
          transparent
          opacity={0.16}
          roughness={0.15}
          metalness={0.35}
        />
      </mesh>

      {/* Glass frame edges */}
      <mesh position={[0, 1.8, 0]}>
        <cylinderGeometry args={[1.12, 1.27, 2.52, 8]} />
        <meshBasicMaterial color="#14b8a6" wireframe transparent opacity={0.22} />
      </mesh>

      {/* Glowing Neural Core + Rotating Rings */}
      <NeuralCore stage={stage} reducedMotion={reducedMotion} />

      {/* Orbiting Data Particles */}
      <points ref={orbitRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[orbitParticles, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.08} color="#38bdf8" transparent opacity={0.85} />
      </points>

      <ModelVersion version={version} stage={stage} round={round} totalRounds={totalRounds} />
    </group>
  );
};
