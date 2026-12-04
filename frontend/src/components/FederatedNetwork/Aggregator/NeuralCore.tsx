import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SimulationStage } from "../../../store/useSimulationStore";

export const NeuralCore: React.FC<{ stage: SimulationStage; reducedMotion?: boolean }> = ({
  stage,
  reducedMotion,
}) => {
  const coreRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  const isFailed = stage === "failed";
  const isAggregating = stage === "aggregating";
  const isCompleted = stage === "completed";
  const isDistributing = stage === "distributing";

  const coreColor = isFailed ? "#f43f5e" : isDistributing ? "#38bdf8" : "#14b8a6";

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const speedMult = isAggregating ? 3.5 : isCompleted ? 1.8 : 0.7;

    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.6 * speedMult;
      coreRef.current.rotation.x += delta * 0.3 * speedMult;
      const pulse =
        1 +
        Math.sin(state.clock.elapsedTime * (isCompleted || isAggregating ? 5 : 2)) *
          (isCompleted ? 0.14 : 0.06);
      coreRef.current.scale.setScalar(pulse);
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.9 * speedMult;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.x += delta * 0.75 * speedMult;
    }
  });

  return (
    <group position={[0, 1.8, 0]}>
      {/* Glowing Neural Core */}
      <mesh ref={coreRef}>
        <icosahedronGeometry args={[0.72, 1]} />
        <meshStandardMaterial
          color={coreColor}
          emissive={coreColor}
          emissiveIntensity={isCompleted ? 2.2 : isAggregating ? 1.8 : 1.1}
          wireframe
        />
      </mesh>

      {/* Inner solid energy sphere */}
      <mesh>
        <sphereGeometry args={[0.38, 24, 24]} />
        <meshStandardMaterial
          color={coreColor}
          emissive={coreColor}
          emissiveIntensity={isCompleted ? 2.5 : 1.3}
        />
      </mesh>

      {/* Rotating Model Rings */}
      <mesh ref={ring1Ref} rotation={[Math.PI / 3, 0, 0]}>
        <torusGeometry args={[1.18, 0.035, 12, 48]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={isAggregating ? 1.8 : 0.9}
        />
      </mesh>

      <mesh ref={ring2Ref} rotation={[-Math.PI / 4, Math.PI / 5, 0]}>
        <torusGeometry args={[1.4, 0.028, 12, 48]} />
        <meshStandardMaterial
          color="#14b8a6"
          emissive="#14b8a6"
          emissiveIntensity={isAggregating ? 1.8 : 0.8}
        />
      </mesh>
    </group>
  );
};
