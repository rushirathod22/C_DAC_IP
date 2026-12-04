import React from "react";
import { AlertTriangle, Building2, Lock, Power, Trash2, X } from "lucide-react";
import { Hospital } from "../../../lib/api";
import { useSimulationStore } from "../../../store/useSimulationStore";

interface HospitalDetailsProps {
  hospital: Hospital;
  onToggle: (h: Hospital) => void;
  onSimulateFailure: (h: Hospital) => void;
  onRemove: (h: Hospital) => void;
}

export const HospitalDetails: React.FC<HospitalDetailsProps> = ({
  hospital,
  onToggle,
  onSimulateFailure,
  onRemove,
}) => {
  const { nodeMetrics, setSelectedHospitalId } = useSimulationStore();
  const metrics = nodeMetrics[hospital.id];

  return (
    <div className="rounded-xl bg-[#0F192B]/95 backdrop-blur-md border border-cyan-500/40 p-4 space-y-3 shadow-2xl text-xs">
      <div className="flex items-start justify-between border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-teal-400" />
          <div>
            <div className="font-semibold text-white">{hospital.hospital_name}</div>
            <div className="text-[10px] font-mono text-slate-400">{hospital.node_identifier}</div>
          </div>
        </div>
        <button
          onClick={() => setSelectedHospitalId(null)}
          className="text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between">
          <span className="text-slate-400">Connection</span>
          <span className={hospital.is_enabled ? "text-teal-400" : "text-slate-500"}>
            {hospital.is_enabled ? "Connected" : "Disconnected"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Local Samples</span>
          <span className="text-white font-medium">{hospital.local_samples.toLocaleString()}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Distribution</span>
          <span className="text-slate-300 text-right max-w-[160px]">
            {hospital.distribution_label}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Local Training Loss</span>
          <span className="text-cyan-300 font-mono">
            {metrics?.localLoss ? metrics.localLoss.toFixed(4) : "—"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Local Accuracy</span>
          <span className="text-teal-300 font-mono">
            {metrics?.localAccuracy ? `${(metrics.localAccuracy * 100).toFixed(1)}%` : "—"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Last Update</span>
          <span className="text-slate-300">
            {new Date(hospital.last_communication).toLocaleTimeString()}
          </span>
        </div>
      </div>

      <div className="p-2 rounded-lg bg-[#0B1220] border border-slate-800 flex items-center gap-2 text-[10px] text-slate-400">
        <Lock className="w-3.5 h-3.5 text-teal-400 shrink-0" />
        <span>Raw patient images are isolated inside this node and inaccessible from outside.</span>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => onToggle(hospital)}
          className="flex-1 py-1.5 rounded-lg bg-[#0B1220] border border-slate-700 hover:border-teal-500 text-white flex items-center justify-center gap-1.5"
        >
          <Power className="w-3 h-3" />
          {hospital.is_enabled ? "Disconnect" : "Connect"}
        </button>
        <button
          onClick={() => onSimulateFailure(hospital)}
          title="Simulate Node Failure / Recovery"
          className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1 ${
            hospital.status === "failed"
              ? "bg-teal-500/15 border-teal-500/40 text-teal-300"
              : "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20"
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{hospital.status === "failed" ? "Recover" : "Fail"}</span>
        </button>
        <button
          onClick={() => onRemove(hospital)}
          className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
