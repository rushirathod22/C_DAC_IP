import React from "react";
import { Html } from "@react-three/drei";

interface HospitalLabelProps {
  hospitalName: string;
  nodeIdentifier: string;
  localSamples: number;
  status: string;
  modelVersion: string;
}

export const HospitalLabel: React.FC<HospitalLabelProps> = ({
  hospitalName,
  nodeIdentifier,
  localSamples,
  status,
  modelVersion,
}) => {
  const badgeColor =
    status === "training"
      ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
      : status === "completed"
      ? "bg-teal-500/20 text-teal-300 border-teal-500/40"
      : status === "failed"
      ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
      : status === "disconnected"
      ? "bg-slate-700/60 text-slate-400 border-slate-600"
      : "bg-teal-500/15 text-teal-300 border-teal-500/30";

  return (
    <Html position={[0, 3.05, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
      <div className="pointer-events-none select-none min-w-[155px] rounded-lg bg-[#0B1220]/90 backdrop-blur-md border border-slate-700/80 px-2.5 py-1.5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-white whitespace-nowrap">
            {hospitalName}
          </span>
          <span className={`text-[9px] px-1.5 py-0.5 rounded border capitalize ${badgeColor}`}>
            {status}
          </span>
        </div>
        <div className="flex items-center justify-between text-[9px] text-slate-400 mt-0.5 font-mono">
          <span>{nodeIdentifier}</span>
          <span className="text-cyan-300">{modelVersion}</span>
        </div>
        <div className="text-[9px] text-slate-300 mt-0.5">
          {localSamples.toLocaleString()} local samples
        </div>
      </div>
    </Html>
  );
};
