import React, { useEffect, useState } from "react";
import { Play } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetch, BenchmarkResult, Experiment } from "../lib/api";

export const BenchmarkingPage: React.FC = () => {
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [results, setResults] = useState<BenchmarkResult[]>([]);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    apiFetch<Experiment[]>("/api/experiments").then((list) => {
      setExperiments(list);
      if (list.length > 0) setSelectedId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiFetch<BenchmarkResult[]>(`/api/experiments/${selectedId}/benchmark`).then(setResults);
  }, [selectedId]);

  const handleRunBenchmark = async () => {
    if (!selectedId) return;
    setRunning(true);
    try {
      const res = await apiFetch<BenchmarkResult[]>(`/api/experiments/${selectedId}/benchmark`, {
        method: "POST",
      });
      setResults(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Benchmarking Engine</h1>
          <p className="text-sm text-slate-400 mt-1">
            Measured comparison: Single Hospital vs Independent Local vs Federated Learning.
          </p>
        </div>

        <div className="flex items-center gap-3">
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

          <button
            onClick={handleRunBenchmark}
            disabled={running || !selectedId}
            className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? "Running Benchmarks..." : "Run Measured Benchmark"}
          </button>
        </div>
      </div>

      {results.length > 0 ? (
        <>
          <div className="panel-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Generalization Comparison (Held-Out Test Set)
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={results}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="approach" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} domain={[0, 1]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0F192B", borderColor: "#334155", fontSize: "12px" }}
                  />
                  <Legend />
                  <Bar dataKey="accuracy" name="Accuracy" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="f1_score" name="F1-Score" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="roc_auc" name="ROC-AUC" fill="#818CF8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel-card p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2.5">Approach</th>
                  <th className="pb-2.5">Scope</th>
                  <th className="pb-2.5">Accuracy</th>
                  <th className="pb-2.5">Precision</th>
                  <th className="pb-2.5">Recall</th>
                  <th className="pb-2.5">F1-Score</th>
                  <th className="pb-2.5">ROC-AUC</th>
                  <th className="pb-2.5">Time (s)</th>
                  <th className="pb-2.5">Comm (MB)</th>
                  <th className="pb-2.5">Data Centralized</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {results.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 font-semibold text-white">{r.approach}</td>
                    <td className="py-3 text-slate-300">{r.hospital_name}</td>
                    <td className="py-3 text-teal-400 font-medium">{(r.accuracy * 100).toFixed(2)}%</td>
                    <td className="py-3 text-slate-200">{r.precision.toFixed(4)}</td>
                    <td className="py-3 text-slate-200">{r.recall.toFixed(4)}</td>
                    <td className="py-3 text-slate-200">{r.f1_score.toFixed(4)}</td>
                    <td className="py-3 text-cyan-300">{r.roc_auc.toFixed(4)}</td>
                    <td className="py-3 text-slate-300">{r.training_time}s</td>
                    <td className="py-3 text-slate-300">{r.comm_overhead_mb} MB</td>
                    <td className="py-3 text-teal-400">{r.data_centralized ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="panel-card p-10 text-center text-xs text-slate-400">
          Select an experiment and click <strong>Run Measured Benchmark</strong> to train Single
          Hospital and Independent Local baselines and compare them against the Federated Global
          Model.
        </div>
      )}
    </div>
  );
};
