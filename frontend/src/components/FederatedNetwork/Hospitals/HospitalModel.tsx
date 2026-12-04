import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface HospitalModelProps {
  status: "idle" | "training" | "completed" | "failed" | "disconnected";
  isUploading: boolean;
  isSelected: boolean;
  hovered: boolean;
  reducedMotion?: boolean;
}

export const HospitalModel: React.FC<HospitalModelProps> = ({
  status,
  isUploading,
  isSelected,
  hovered,
  reducedMotion,
}) => {
  const internalParticlesRef = useRef<THREE.Points>(null);
  const shieldRef = useRef<THREE.Mesh>(null);

  const isTraining = status === "training";
  const isOffline = status === "disconnected";
  const isFailed = status === "failed";

  const accentColor = isFailed
    ? "#f43f5e"
    : isOffline
    ? "#64748b"
    : isTraining
    ? "#38bdf8"
    : "#14b8a6";

  const buildingBodyColor = isOffline ? "#94a3b8" : "#e2e8f0";
  const trimColor = isOffline ? "#475569" : "#1e3a5f";

  const localParticles = useMemo(() => {
    const count = 24;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 1.4;
      arr[i * 3 + 1] = Math.random() * 1.6 + 0.4;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    if (internalParticlesRef.current && isTraining) {
      internalParticlesRef.current.rotation.y += delta * 1.5;
    }
    if (shieldRef.current && isUploading) {
      shieldRef.current.rotation.y += delta * 0.4;
    }
  });

  return (
    <group scale={hovered || isSelected ? 1.04 : 1}>
      {/* Base Foundation Platform */}
      <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.8, 0.16, 2.3]} />
        <meshStandardMaterial color="#132238" roughness={0.6} metalness={0.3} />
      </mesh>

      {/* Main Clinical Tower */}
      <mesh position={[0, 1.05, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 1.8, 1.25]} />
        <meshStandardMaterial
          color={buildingBodyColor}
          roughness={0.35}
          metalness={0.15}
          transparent={isTraining}
          opacity={isTraining ? 0.72 : 1}
        />
      </mesh>

      {/* Side Medical Wing */}
      <mesh position={[-0.95, 0.65, 0.25]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 1.0, 1.1]} />
        <meshStandardMaterial color={buildingBodyColor} roughness={0.4} metalness={0.1} />
      </mesh>

      {/* Roof Trim & Mechanical Penthouse */}
      <mesh position={[0, 2.02, -0.15]} castShadow>
        <boxGeometry args={[2.0, 0.14, 1.35]} />
        <meshStandardMaterial color={trimColor} roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 2.24, -0.15]} castShadow>
        <boxGeometry args={[0.9, 0.3, 0.7]} />
        <meshStandardMaterial color={trimColor} roughness={0.4} metalness={0.4} />
      </mesh>

      {/* Entrance Canopy */}
      <mesh position={[0.2, 0.45, 0.65]} castShadow>
        <boxGeometry args={[0.95, 0.1, 0.55]} />
        <meshStandardMaterial color="#0f2942" roughness={0.3} metalness={0.5} />
      </mesh>

      {/* Glowing Window Strips */}
      {[0.65, 1.1, 1.55].map((yPos, idx) => (
        <mesh key={idx} position={[0, yPos, 0.49]}>
          <boxGeometry args={[1.5, 0.16, 0.03]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={isOffline ? 0.1 : isTraining ? 1.1 : 0.45}
          />
        </mesh>
      ))}

      {/* Glowing Medical Cross Emblem on Front Roof */}
      <group position={[0, 2.25, 0.22]}>
        <mesh>
          <boxGeometry args={[0.36, 0.1, 0.05]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={isOffline ? 0.1 : 1.4}
          />
        </mesh>
        <mesh>
          <boxGeometry args={[0.1, 0.36, 0.05]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={isOffline ? 0.1 : 1.4}
          />
        </mesh>
      </group>

      {/* Stage 02: Internal Local Neural Training Core & Circulating Local Data Particles */}
      {isTraining && (
        <group position={[0, 1.05, -0.15]}>
          <mesh>
            <octahedronGeometry args={[0.32, 0]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#38bdf8"
              emissiveIntensity={1.6}
              wireframe
            />
          </mesh>
          <points ref={internalParticlesRef} position={[0, -1.0, 0]}>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" args={[localParticles, 3]} />
            </bufferGeometry>
            <pointsMaterial size={0.09} color="#2dd4bf" transparent opacity={0.9} />
          </points>
        </group>
      )}

      {/* Stage 03: Privacy Shield Dome (DP + Secure Aggregation) */}
      {isUploading && (
        <mesh ref={shieldRef} position={[0, 1.1, 0]}>
          <sphereGeometry args={[2.0, 20, 16]} />
          <meshStandardMaterial
            color="#10b981"
            emissive="#14b8a6"
            emissiveIntensity={0.4}
            transparent
            opacity={0.18}
            wireframe
          />
        </mesh>
      )}
    </group>
  );
};
