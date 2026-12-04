import React from "react";
import { Activity } from "lucide-react";
import { useSimulationStore } from "../../../store/useSimulationStore";

export const ExperimentStatus: React.FC = () => {
  const { experiment, rounds } = useSimulationStore();
  const latestRound = rounds[rounds.length - 1];

  return (
    <div className="rounded-xl bg-[#0B1220]/75 border border-slate-800 p-3.5 space-y-2.5 text-xs">
      <div className="flex items-center gap-2 font-semibold text-white">
        <Activity className="w-3.5 h-3.5 text-cyan-400" />
        <span>Current Experiment & Global Model</span>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between">
          <span className="text-slate-400">Experiment ID</span>
          <span className="font-mono text-white">
            {experiment ? `EXP-${String(experiment.id).padStart(3, "0")}` : "—"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Round</span>
          <span className="text-white font-medium">
            {experiment ? `${experiment.current_round} / ${experiment.total_rounds}` : "0 / 0"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Architecture</span>
          <span className="text-cyan-300">{experiment?.model_architecture || "ClinifedCNN"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Aggregation</span>
          <span className="text-white">{experiment?.aggregation_strategy || "FedAvg"}</span>
        </div>
        <div className="flex justify-between pt-1.5 border-t border-slate-800">
          <span className="text-slate-400">Model Version</span>
          <span className="font-mono text-teal-300">
            v0.{experiment?.current_round ?? 0}.0
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Global Accuracy</span>
          <span className="text-teal-400 font-semibold">
            {experiment ? `${(experiment.global_accuracy * 100).toFixed(2)}%` : "—"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Global Loss</span>
          <span className="text-cyan-400 font-semibold">
            {experiment ? experiment.global_loss.toFixed(4) : "—"}
          </span>
        </div>
        {latestRound && (
          <div className="flex justify-between">
            <span className="text-slate-400">F1 / ROC-AUC</span>
            <span className="text-slate-200">
              {latestRound.f1_score.toFixed(3)} / {latestRound.roc_auc.toFixed(3)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
