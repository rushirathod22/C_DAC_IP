import React from "react";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { useSimulationStore } from "../../../store/useSimulationStore";
import { StageDescription } from "./StageDescription";
import { TrainingTimeline } from "./TrainingTimeline";

interface SimulationControlsProps {
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onNextRound: () => void;
}

export const SimulationControls: React.FC<SimulationControlsProps> = ({
  onStart,
  onPause,
  onResume,
  onRestart,
  onNextRound,
}) => {
  const { stage, isPaused, isStarting, experiment } = useSimulationStore();
  const isRunning =
    experiment?.status === "running" ||
    stage === "distributing" ||
    stage === "local_training" ||
    stage === "uploading" ||
    stage === "aggregating";

  return (
    <div className="rounded-xl bg-[#0F192B]/90 backdrop-blur-md border border-slate-800/90 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onStart}
            disabled={isRunning || isStarting}
            className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            {isStarting ? "Starting..." : "Start Simulation"}
          </button>

          {isRunning && !isPaused && (
            <button
              onClick={onPause}
              className="px-3.5 py-2 rounded-lg bg-[#142235] border border-slate-700 hover:border-amber-400 text-xs text-slate-200 flex items-center gap-1.5"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          )}

          {isPaused && (
            <button
              onClick={onResume}
              className="px-3.5 py-2 rounded-lg bg-cyan-500 text-[#0B1220] text-xs font-semibold flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Resume
            </button>
          )}

          <button
            onClick={onRestart}
            className="px-3.5 py-2 rounded-lg bg-[#142235] border border-slate-700 hover:border-teal-500 text-xs text-slate-200 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>

          {stage === "completed" && (
            <button
              onClick={onNextRound}
              className="px-3.5 py-2 rounded-lg bg-cyan-500/20 border border-cyan-500/40 hover:bg-cyan-500/30 text-xs text-cyan-200 font-medium flex items-center gap-1.5"
            >
              <SkipForward className="w-3.5 h-3.5" /> Next Round
            </button>
          )}
        </div>

        <div className="text-[11px] text-slate-400 italic">
          &ldquo;Four Hospitals. One Shared Intelligence. Zero Centralized Patient Images.&rdquo;
        </div>
      </div>

      <TrainingTimeline stage={stage} />
      <StageDescription stage={stage} />
    </div>
  );
};
