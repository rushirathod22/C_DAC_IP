import React from "react";
import { Building2 } from "lucide-react";
import { useSimulationStore } from "../../../store/useSimulationStore";

export const NetworkOverview: React.FC = () => {
  const { hospitals, nodeMetrics } = useSimulationStore();
  const connected = hospitals.filter((h) => h.is_enabled).length;
  const disconnected = hospitals.length - connected;
  const activeTraining = hospitals.filter(
    (h) => h.is_enabled && nodeMetrics[h.id]?.status === "training"
  ).length;

  return (
    <div className="rounded-xl bg-[#0B1220]/75 border border-slate-800 p-3.5 space-y-2.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-white">
        <Building2 className="w-3.5 h-3.5 text-teal-400" />
        <span>Network Overview</span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="p-2 rounded-lg bg-[#142235]/80">
          <div className="text-[10px] text-slate-400">Total Hospitals</div>
          <div className="text-sm font-bold text-white">{hospitals.length}</div>
        </div>
        <div className="p-2 rounded-lg bg-[#142235]/80">
          <div className="text-[10px] text-slate-400">Connected Nodes</div>
          <div className="text-sm font-bold text-teal-400">{connected}</div>
        </div>
        <div className="p-2 rounded-lg bg-[#142235]/80">
          <div className="text-[10px] text-slate-400">Training Active</div>
          <div className="text-sm font-bold text-cyan-400">{activeTraining}</div>
        </div>
        <div className="p-2 rounded-lg bg-[#142235]/80">
          <div className="text-[10px] text-slate-400">Disconnected</div>
          <div className="text-sm font-bold text-slate-400">{disconnected}</div>
        </div>
      </div>
    </div>
  );
};
