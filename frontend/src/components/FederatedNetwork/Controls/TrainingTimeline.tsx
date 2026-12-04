import React from "react";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { SimulationStage } from "../../../store/useSimulationStore";

const STAGES: { key: SimulationStage; label: string }[] = [
  { key: "distributing", label: "Model Distribution" },
  { key: "local_training", label: "Local Training" },
  { key: "uploading", label: "Protected Updates" },
  { key: "aggregating", label: "Aggregation" },
  { key: "completed", label: "Global Model Update" },
];

const stageOrder: Record<SimulationStage, number> = {
  idle: -1,
  distributing: 0,
  local_training: 1,
  uploading: 2,
  aggregating: 3,
  completed: 4,
  failed: -1,
};

export const TrainingTimeline: React.FC<{ stage: SimulationStage }> = ({ stage }) => {
  const currentIdx = stageOrder[stage] ?? -1;

  return (
    <div className="grid grid-cols-5 gap-2">
      {STAGES.map((s, idx) => {
        const isDone = stage === "completed" ? true : idx < currentIdx;
        const isActive = stage !== "completed" && idx === currentIdx;

        return (
          <div
            key={s.key}
            className={`px-2.5 py-2 rounded-lg border text-xs flex items-center gap-2 transition-colors ${
              isActive
                ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-200"
                : isDone
                ? "bg-teal-500/15 border-teal-500/40 text-teal-200"
                : "bg-[#0B1220]/70 border-slate-800 text-slate-500"
            }`}
          >
            {isDone ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            ) : isActive ? (
              <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin shrink-0" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-[10px] font-mono opacity-75">0{idx + 1}</div>
              <div className="font-medium truncate text-[11px]">{s.label}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
