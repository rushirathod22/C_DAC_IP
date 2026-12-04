import React from "react";
import { Html } from "@react-three/drei";
import { SimulationStage } from "../../../store/useSimulationStore";

interface ModelVersionProps {
  version: string;
  stage: SimulationStage;
  round: number;
  totalRounds: number;
}

export const ModelVersion: React.FC<ModelVersionProps> = ({
  version,
  stage,
  round,
  totalRounds,
}) => {
  return (
    <Html position={[0, 3.65, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
      <div className="pointer-events-none select-none rounded-xl bg-[#0B1220]/90 backdrop-blur-md border border-teal-500/40 px-3 py-1.5 text-center shadow-lg shadow-teal-500/10">
        <div className="text-[11px] font-semibold text-teal-300 whitespace-nowrap">
          Global AI Aggregator
        </div>
        <div className="text-[10px] font-mono text-white mt-0.5">
          {version} · Round {round}/{totalRounds}
        </div>
        <div className="text-[9px] text-cyan-300 uppercase tracking-wider mt-0.5">
          {stage.replace("_", " ")}
        </div>
      </div>
    </Html>
  );
};
