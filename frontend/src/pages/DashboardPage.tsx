import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Building2,
  Database,
  FlaskConical,
  Play,
  ShieldCheck,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FederatedNetworkSVG } from "../components/FederatedNetworkSVG";
import { apiFetch, Experiment, Hospital, TrainingRound } from "../lib/api";

export const DashboardPage: React.FC = () => {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [rounds, setRounds] = useState<TrainingRound[]>([]);

  useEffect(() => {
    Promise.all([
      apiFetch<Hospital[]>("/api/hospitals"),
      apiFetch<Experiment[]>("/api/experiments"),
    ])
      .then(async ([hList, eList]) => {
        setHospitals(hList);
        setExperiments(eList);
        if (eList.length > 0) {
          const rList = await apiFetch<TrainingRound[]>(`/api/experiments/${eList[0].id}/rounds`);
          setRounds(rList);
        }
      })
      .catch(console.error);
  }, []);

  const totalSamples = hospitals.reduce((acc, h) => acc + h.local_samples, 0);
  const completedCount = experiments.filter((e) => e.status === "completed").length;
  const activeExp = experiments.find((e) => e.status === "running") || experiments[0];
  const latestAcc = activeExp ? `${(activeExp.global_accuracy * 100).toFixed(1)}%` : "—";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Healthcare Intelligence Overview
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Monitor your federated research network and collaborative AI experiments.
          </p>
        </div>
        <Link
          to="/experiments/new"
          className="px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <Play className="w-4 h-4" /> New Federated Experiment
        </Link>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="panel-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Participating Hospitals</span>
            <Building2 className="w-4 h-4 text-teal-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">{hospitals.length}</div>
          <div className="text-xs text-teal-400 mt-1">
            {hospitals.filter((h) => h.is_enabled).length} nodes online & isolated
          </div>
        </div>

        <div className="panel-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Training Samples</span>
            <Database className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">
            {totalSamples.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400 mt-1">Stored locally across nodes</div>
        </div>

        <div className="panel-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Completed Experiments</span>
            <FlaskConical className="w-4 h-4 text-teal-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">{completedCount}</div>
          <div className="text-xs text-slate-400 mt-1">{experiments.length} total registered</div>
        </div>

        <div className="panel-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Current Global Model Accuracy</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">{latestAcc}</div>
          <div className="text-xs text-cyan-400 mt-1">
            {activeExp ? activeExp.experiment_name : "No experiment run yet"}
          </div>
        </div>
      </div>

      {/* Network + Global Performance */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 panel-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Federated Hospital Network</h2>
              <p className="text-xs text-slate-400">
                Central FedAvg coordinator with isolated hospital training nodes
              </p>
            </div>
            <Link
              to="/network"
              className="text-xs text-teal-400 hover:text-teal-300 inline-flex items-center gap-1"
            >
              Inspect Network <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <FederatedNetworkSVG
            hospitals={hospitals}
            phase={activeExp?.status === "running" ? "uploading" : "idle"}
            height={300}
          />
        </div>

        <div className="lg:col-span-5 panel-card p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Global Model Accuracy vs Rounds</h2>
              <p className="text-xs text-slate-400">
                {activeExp ? activeExp.experiment_name : "Run an experiment to plot metrics"}
              </p>
            </div>
            {activeExp && (
              <Link
                to={`/experiments/${activeExp.id}`}
                className="text-xs text-cyan-400 hover:text-cyan-300"
              >
                Live Monitor →
              </Link>
            )}
          </div>

          <div className="h-56 w-full">
            {rounds.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rounds}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="round_number" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} domain={[0, 1]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F192B",
                      borderColor: "#334155",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="global_accuracy"
                    name="Accuracy"
                    stroke="#14B8A6"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="roc_auc"
                    name="ROC-AUC"
                    stroke="#38BDF8"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
                No training rounds recorded yet. Launch an experiment to view real metrics.
              </div>
            )}
          </div>

          <div className="rounded-lg bg-[#0B1220] border border-slate-800 p-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              <div className="text-xs">
                <div className="text-white font-medium">Privacy Protection Engine</div>
                <div className="text-slate-400">Opacus RDP + Pairwise Secure Aggregation</div>
              </div>
            </div>
            <Link to="/privacy" className="text-xs text-teal-400 hover:underline">
              Details
            </Link>
          </div>
        </div>
      </div>

      {/* Hospital Participation Table & Recent Experiments */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 panel-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Hospital Participation Status</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2.5 font-medium">Hospital Node</th>
                  <th className="pb-2.5 font-medium">Samples</th>
                  <th className="pb-2.5 font-medium">Distribution</th>
                  <th className="pb-2.5 font-medium">Version</th>
                  <th className="pb-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {hospitals.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-800/30">
                    <td className="py-3 font-medium text-white">{h.hospital_name}</td>
                    <td className="py-3 text-slate-300">{h.local_samples.toLocaleString()}</td>
                    <td className="py-3 text-slate-400">{h.distribution_label}</td>
                    <td className="py-3 font-mono text-cyan-300">{h.model_version}</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] capitalize ${
                          h.status === "active"
                            ? "bg-teal-500/15 text-teal-300"
                            : h.status === "training"
                            ? "bg-cyan-500/15 text-cyan-300"
                            : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        {h.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 panel-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Recent Experiments</h2>
          <div className="space-y-2.5">
            {experiments.length === 0 ? (
              <div className="text-xs text-slate-500 py-8 text-center">
                No experiments created yet.
              </div>
            ) : (
              experiments.slice(0, 5).map((e) => (
                <Link
                  key={e.id}
                  to={`/experiments/${e.id}`}
                  className="block p-3 rounded-lg bg-[#0B1220] border border-slate-800 hover:border-teal-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">{e.experiment_name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-cyan-300 capitalize">
                      {e.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between">
                    <span>
                      {e.model_architecture} · Round {e.current_round}/{e.total_rounds}
                    </span>
                    <span className="text-teal-400 font-medium">
                      Acc: {(e.global_accuracy * 100).toFixed(1)}%
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
