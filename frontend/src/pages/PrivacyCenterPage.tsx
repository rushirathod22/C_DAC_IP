import React, { useEffect, useState } from "react";
import { AlertTriangle, Lock, ShieldCheck } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetch, Experiment } from "../lib/api";

interface PrivacyAccountantResponse {
  config: {
    differential_privacy_enabled: boolean;
    secure_aggregation_enabled: boolean;
    clipping_norm: number;
    noise_multiplier: number;
    epsilon: number;
    delta: number;
    mechanism_status: string;
  } | null;
  history: { round_number: number; epsilon_spent: number; delta: number }[];
}

export const PrivacyCenterPage: React.FC = () => {
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [privacyData, setPrivacyData] = useState<PrivacyAccountantResponse | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  useEffect(() => {
    apiFetch<Experiment[]>("/api/experiments").then((list) => {
      setExperiments(list);
      if (list.length > 0) setSelectedId(list[0].id);
    });
    apiFetch<any[]>("/api/reports/audit-logs").then(setAuditLogs);
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiFetch<PrivacyAccountantResponse>(`/api/experiments/${selectedId}/privacy/accountant`).then(
      setPrivacyData
    );
  }, [selectedId]);

  const cfg = privacyData?.config;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Privacy Protection Center</h1>
          <p className="text-sm text-slate-400 mt-1">
            Differential Privacy budget accounting, Secure Aggregation status, and data governance.
          </p>
        </div>
        <select
          value={selectedId || ""}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          className="bg-[#142235] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
        >
          {experiments.map((e) => (
            <option key={e.id} value={e.id}>
              {e.experiment_name}
            </option>
          ))}
        </select>
      </div>

      {/* Responsible Privacy Disclaimer (per PRD: no generic "100% secure" indicator) */}
      <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3 text-xs text-amber-200">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <strong>Threat Model & Scope Notice:</strong> Differential privacy (gradient clipping +
          Gaussian noise) and pairwise secure aggregation provide complementary mathematical and
          cryptographic protections under an honest-but-curious aggregator model. Neither mechanism
          guarantees absolute privacy or automatic HIPAA/GDPR regulatory compliance.
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Differential Privacy Card */}
        <div className="lg:col-span-6 panel-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-semibold text-sm">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              <span>Differential Privacy (Opacus RDP Accountant)</span>
            </div>
            <span className="text-xs px-2 py-0.5 rounded bg-teal-500/15 text-teal-300">
              {cfg?.differential_privacy_enabled ? "Enabled" : "Disabled"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
              <div className="text-slate-400">Epsilon (ε)</div>
              <div className="text-lg font-bold text-teal-400 mt-0.5">
                {cfg ? cfg.epsilon.toFixed(3) : "0.000"}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
              <div className="text-slate-400">Delta (δ)</div>
              <div className="text-lg font-bold text-cyan-400 mt-0.5">
                {cfg ? cfg.delta.toExponential(0) : "1e-5"}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
              <div className="text-slate-400">Noise (σ)</div>
              <div className="text-lg font-bold text-white mt-0.5">
                {cfg ? cfg.noise_multiplier : "—"}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
              <div className="text-slate-400">Clip Norm (C)</div>
              <div className="text-lg font-bold text-white mt-0.5">
                {cfg ? cfg.clipping_norm : "—"}
              </div>
            </div>
          </div>

          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={privacyData?.history || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="round_number" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0F192B", borderColor: "#334155", fontSize: "12px" }}
                />
                <Area
                  type="monotone"
                  dataKey="epsilon_spent"
                  name="Cumulative Epsilon"
                  stroke="#14B8A6"
                  fill="#14B8A6"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Secure Aggregation & Data Governance */}
        <div className="lg:col-span-6 space-y-6">
          <div className="panel-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <Lock className="w-4 h-4 text-cyan-400" />
                <span>Secure Aggregation Protocol</span>
              </div>
              <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                {cfg?.secure_aggregation_enabled ? "Pairwise Masking Active" : "Disabled"}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Participating hospital nodes add cancelling pairwise masks (+r_ij / -r_ij) to their
              weighted model updates before transmission. The central aggregator sums masked
              contributions so individual hospital updates are not inspected in plaintext.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs pt-1">
              <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
                <div className="text-slate-400">Local Dataset Storage</div>
                <div className="text-teal-400 font-semibold mt-0.5">Isolated Per Node</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
                <div className="text-slate-400">Raw Image Transfer</div>
                <div className="text-teal-400 font-semibold mt-0.5">Prohibited by Policy</div>
              </div>
            </div>
          </div>

          <div className="panel-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Governance Audit Logs</h3>
            <div className="max-h-44 overflow-y-auto space-y-2 text-xs">
              {auditLogs.slice(0, 12).map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg bg-[#0B1220] border border-slate-800 flex items-center justify-between"
                >
                  <span className="font-mono text-cyan-300">{log.action}</span>
                  <span className="text-slate-500">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
