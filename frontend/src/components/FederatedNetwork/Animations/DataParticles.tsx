import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SimulationStage } from "../../../store/useSimulationStore";

interface DataParticlesProps {
  hospitalPositions: { id: number; pos: [number, number, number]; enabled: boolean }[];
  stage: SimulationStage;
  reducedMotion?: boolean;
}

export const DataParticles: React.FC<DataParticlesProps> = ({
  hospitalPositions,
  stage,
  reducedMotion,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);

  const particlesPerNode = 5;
  const activeNodes = useMemo(
    () => hospitalPositions.filter((h) => h.enabled),
    [hospitalPositions]
  );

  const isDistributing = stage === "distributing";
  const isUploading = stage === "uploading";
  const isActiveStream = isDistributing || isUploading;

  useFrame((_, delta) => {
    if (reducedMotion || !isActiveStream || !groupRef.current) return;
    progressRef.current = (progressRef.current + delta * 0.65) % 1;

    let meshIdx = 0;
    for (const node of activeNodes) {
      for (let p = 0; p < particlesPerNode; p++) {
        const mesh = groupRef.current.children[meshIdx++] as THREE.Mesh | undefined;
        if (!mesh) continue;

        const t = (progressRef.current + p / particlesPerNode) % 1;
        // Distributing: Server (0,1.2,0) -> Hospital; Uploading: Hospital -> Server
        const frac = isDistributing ? t : 1 - t;
        const arcHeight = Math.sin(frac * Math.PI) * 1.1;
        mesh.position.set(
          node.pos[0] * frac,
          0.45 + arcHeight,
          node.pos[2] * frac
        );
      }
    }
  });

  if (!isActiveStream || reducedMotion) return null;

  const color = isDistributing ? "#38bdf8" : "#10b981";

  return (
    <group ref={groupRef}>
      {activeNodes.flatMap((node) =>
        Array.from({ length: particlesPerNode }).map((_, p) => (
          <mesh key={`${node.id}-${p}`}>
            <sphereGeometry args={[isUploading ? 0.13 : 0.11, 10, 10]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={2.0}
            />
          </mesh>
        ))
      )}
    </group>
  );
};
