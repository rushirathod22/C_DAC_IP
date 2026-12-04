import React from "react";
import { Line } from "@react-three/drei";
import { SimulationStage } from "../../../store/useSimulationStore";

interface ConnectionLinesProps {
  hospitalPositions: { id: number; pos: [number, number, number]; enabled: boolean }[];
  stage: SimulationStage;
}

export const ConnectionLines: React.FC<ConnectionLinesProps> = ({
  hospitalPositions,
  stage,
}) => {
  return (
    <group>
      {hospitalPositions.map((h) => {
        const isFlowing = h.enabled && (stage === "distributing" || stage === "uploading");
        const color = !h.enabled
          ? "#334155"
          : stage === "distributing"
          ? "#38bdf8"
          : stage === "uploading"
          ? "#10b981"
          : "#14b8a6";

        return (
          <Line
            key={h.id}
            points={[
              [0, 0.35, 0],
              [h.pos[0], 0.35, h.pos[2]],
            ]}
            color={color}
            lineWidth={isFlowing ? 2.5 : 1.2}
            transparent
            opacity={!h.enabled ? 0.25 : isFlowing ? 0.85 : 0.4}
            dashed={stage === "idle" || !h.enabled}
            dashScale={4}
            dashSize={0.5}
            gapSize={0.3}
          />
        );
      })}
    </group>
  );
};
