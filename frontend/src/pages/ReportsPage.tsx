import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Eye, FileSpreadsheet, Search } from "lucide-react";
import { apiFetch } from "../lib/api";

interface ReportItem {
  experiment_id: number;
  experiment_name: string;
  model_architecture: string;
  status: string;
  total_rounds: number;
  current_round: number;
  global_accuracy: number;
  global_loss: number;
  created_at: string;
}

export const ReportsPage: React.FC = () => {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    apiFetch<ReportItem[]>("/api/reports").then(setReports);
  }, []);

  const filtered = reports.filter((r) =>
    r.experiment_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Research Reports</h1>
          <p className="text-sm text-slate-400 mt-1">
            Downloadable PDF and CSV experiment reports with metrics, privacy budgets, and
            benchmarks.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter experiments..."
            className="bg-[#142235] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-white"
          />
        </div>
      </div>

      <div className="panel-card p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="pb-2.5">Experiment</th>
              <th className="pb-2.5">Architecture</th>
              <th className="pb-2.5">Rounds</th>
              <th className="pb-2.5">Accuracy</th>
              <th className="pb-2.5">Status</th>
              <th className="pb-2.5">Date</th>
              <th className="pb-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filtered.map((r) => (
              <tr key={r.experiment_id} className="hover:bg-slate-800/30">
                <td className="py-3 font-semibold text-white">{r.experiment_name}</td>
                <td className="py-3 text-cyan-300">{r.model_architecture}</td>
                <td className="py-3 text-slate-300">
                  {r.current_round} / {r.total_rounds}
                </td>
                <td className="py-3 text-teal-400 font-medium">
                  {(r.global_accuracy * 100).toFixed(2)}%
                </td>
                <td className="py-3 capitalize text-slate-300">{r.status}</td>
                <td className="py-3 text-slate-400">
                  {new Date(r.created_at).toLocaleDateString()}
                </td>
                <td className="py-3 text-right space-x-2">
                  <Link
                    to={`/experiments/${r.experiment_id}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1220] border border-slate-700 text-slate-200 hover:border-teal-500"
                  >
                    <Eye className="w-3 h-3" /> View
                  </Link>
                  <a
                    href={`/api/reports/${r.experiment_id}/download?format=pdf`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-teal-500/15 border border-teal-500/30 text-teal-300 hover:bg-teal-500/25"
                  >
                    <Download className="w-3 h-3" /> PDF
                  </a>
                  <a
                    href={`/api/reports/${r.experiment_id}/download?format=csv`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25"
                  >
                    <FileSpreadsheet className="w-3 h-3" /> CSV
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
