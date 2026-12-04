import React from "react";

interface NodeStatusRingProps {
  status: "idle" | "training" | "completed" | "failed" | "disconnected";
  progress: number;
  isSelected: boolean;
}

export const NodeStatusRing: React.FC<NodeStatusRingProps> = ({
  status,
  progress,
  isSelected,
}) => {
  const color =
    status === "failed"
      ? "#f43f5e"
      : status === "disconnected"
      ? "#475569"
      : status === "training"
      ? "#38bdf8"
      : "#14b8a6";

  const clamped = Math.max(0.05, Math.min(progress / 100, 1));
  const arc = clamped * Math.PI * 2;

  return (
    <group position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {/* Outer selection halo */}
      {isSelected && (
        <mesh>
          <ringGeometry args={[2.15, 2.32, 48]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} />
        </mesh>
      )}

      {/* Base track ring */}
      <mesh>
        <ringGeometry args={[1.85, 2.02, 48]} />
        <meshBasicMaterial color="#1e293b" transparent opacity={0.8} />
      </mesh>

      {/* Progress arc */}
      <mesh>
        <ringGeometry args={[1.85, 2.04, 48, 1, 0, status === "training" ? arc : Math.PI * 2]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={status === "disconnected" ? 0.35 : 0.9}
        />
      </mesh>
    </group>
  );
};
