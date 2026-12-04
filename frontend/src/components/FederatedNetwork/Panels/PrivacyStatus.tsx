import React from "react";
import { ShieldCheck } from "lucide-react";
import { useSimulationStore } from "../../../store/useSimulationStore";

export const PrivacyStatus: React.FC = () => {
  const { dpEnabled, secAggEnabled } = useSimulationStore();

  return (
    <div className="rounded-xl bg-[#0B1220]/75 border border-slate-800 p-3.5 space-y-2 text-xs">
      <div className="flex items-center gap-2 font-semibold text-white">
        <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
        <span>Privacy Protection Status</span>
      </div>
      <div className="space-y-1.5">
        <div className="flex justify-between">
          <span className="text-slate-400">Differential Privacy</span>
          <span className={dpEnabled ? "text-teal-400 font-medium" : "text-slate-500"}>
            {dpEnabled ? "Enabled (Opacus RDP)" : "Disabled"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Secure Aggregation</span>
          <span className={secAggEnabled ? "text-teal-400 font-medium" : "text-slate-500"}>
            {secAggEnabled ? "Pairwise Masking" : "Disabled"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Raw Dataset Transfer</span>
          <span className="text-cyan-300 font-medium">None (Local Only)</span>
        </div>
      </div>
    </div>
  );
};
