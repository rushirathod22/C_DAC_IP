import React from "react";
import { SimulationStage } from "../../../store/useSimulationStore";

const STAGE_COPY: Record<SimulationStage, { title: string; desc: string; event: string }> = {
  idle: {
    title: "Ready for Federated Simulation",
    desc: "Four isolated hospital nodes are connected to the central FedAvg aggregator. Click Start Simulation to begin.",
    event: "SYSTEM_IDLE",
  },
  distributing: {
    title: "Stage 01 · Global Model Distribution",
    desc: "Distributing global model parameters to participating hospital nodes.",
    event: "GLOBAL_MODEL_DISTRIBUTED",
  },
  local_training: {
    title: "Stage 02 · Local Model Training",
    desc: "Each hospital is training independently using its locally stored medical imaging dataset.",
    event: "LOCAL_TRAINING_STARTED",
  },
  uploading: {
    title: "Stage 03 · Secure Model Update Transmission",
    desc: "Protected model updates are being transmitted. Raw medical images remain within their respective hospital environments.",
    event: "PRIVACY_TRANSFORM_APPLIED → MODEL_UPDATE_SENT",
  },
  aggregating: {
    title: "Stage 04 · Federated Averaging",
    desc: "Combining local model updates to generate an improved global model.",
    event: "FEDERATED_AGGREGATION_COMPLETED",
  },
  completed: {
    title: "Stage 05 · Global Model Updated Successfully",
    desc: "Federated round completed. The updated global model is ready for evaluation or the next training round.",
    event: "GLOBAL_MODEL_UPDATED",
  },
  failed: {
    title: "Simulation Interrupted",
    desc: "A node or coordinator error occurred during training.",
    event: "EXPERIMENT_FAILED",
  },
};

export const StageDescription: React.FC<{ stage: SimulationStage }> = ({ stage }) => {
  const info = STAGE_COPY[stage] || STAGE_COPY.idle;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
      <div>
        <span className="font-semibold text-teal-300">{info.title}: </span>
        <span className="text-slate-300">{info.desc}</span>
      </div>
      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0B1220] border border-slate-700 text-cyan-300 shrink-0">
        {info.event}
      </span>
    </div>
  );
};
