import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Pause, Play, Square, Terminal } from "lucide-react";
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

interface LogEntry {
  round_number: number;
  level: string;
  source: string;
  message: string;
  created_at?: string;
}

export const LiveMonitorPage: React.FC = () => {
  const { id } = useParams();
  const [experiment, setExperiment] = useState<Experiment | null>(null);
  const [rounds, setRounds] = useState<TrainingRound[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [phase, setPhase] = useState<
    "idle" | "distributing" | "local_training" | "uploading" | "aggregating"
  >("idle");

  const loadSnapshot = async (expId: string) => {
    const [expRes, rList, lList, hList] = await Promise.all([
      apiFetch<{ experiment: Experiment }>(`/api/experiments/${expId}`),
      apiFetch<TrainingRound[]>(`/api/experiments/${expId}/rounds`),
      apiFetch<LogEntry[]>(`/api/experiments/${expId}/logs`),
      apiFetch<Hospital[]>("/api/hospitals"),
    ]);
    setExperiment(expRes.experiment);
    setRounds(rList);
    setLogs(lList);
    setHospitals(hList);
  };

  useEffect(() => {
    if (!id) return;
    loadSnapshot(id);

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/api/experiments/ws/${id}`);

    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.type === "round_phase") {
        setPhase(data.phase);
      } else if (data.type === "log") {
        setLogs((prev) => [...prev, data]);
      } else if (data.type === "round_complete") {
        setRounds((prev) => [...prev, data]);
        setExperiment((prev) =>
          prev
            ? {
                ...prev,
                current_round: data.round_number,
                global_accuracy: data.global_accuracy,
                global_loss: data.global_loss,
              }
            : prev
        );
        apiFetch<Hospital[]>("/api/hospitals").then(setHospitals);
      } else if (data.type === "status") {
        setExperiment((prev) => (prev ? { ...prev, status: data.status } : prev));
        if (data.status === "completed" || data.status === "stopped") {
          setPhase("idle");
          apiFetch<Hospital[]>("/api/hospitals").then(setHospitals);
        }
      }
    };

    return () => ws.close();
  }, [id]);

  const handleControl = async (action: "pause" | "resume" | "stop") => {
    if (!id) return;
    await apiFetch(`/api/experiments/${id}/${action}`, { method: "POST" });
    loadSnapshot(id);
  };

  if (!experiment) {
    return <div className="text-sm text-slate-400">Loading experiment monitor...</div>;
  }

  const progressPct = Math.round(
    (experiment.current_round / Math.max(experiment.total_rounds, 1)) * 100
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white">{experiment.experiment_name}</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-cyan-500/15 text-cyan-300 capitalize">
              {experiment.status}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {experiment.model_architecture} · {experiment.aggregation_strategy} · Live WebSocket
            Telemetry
          </p>
        </div>

        <div className="flex items-center gap-2">
          {experiment.status === "running" && (
            <button
              onClick={() => handleControl("pause")}
              className="px-3.5 py-2 rounded-lg bg-[#142235] border border-slate-700 text-xs text-slate-200 hover:border-amber-500 flex items-center gap-1.5"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          )}
          {experiment.status === "paused" && (
            <button
              onClick={() => handleControl("resume")}
              className="px-3.5 py-2 rounded-lg bg-teal-500 text-[#0B1220] text-xs font-semibold flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Resume
            </button>
          )}
          {(experiment.status === "running" || experiment.status === "paused") && (
            <button
              onClick={() => handleControl("stop")}
              className="px-3.5 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5" /> Stop
            </button>
          )}
        </div>
      </div>

      {/* Top KPIs */}
      <div className="grid sm:grid-cols-4 gap-4">
        <div className="panel-card p-4">
          <div className="text-xs text-slate-400">Current Round</div>
          <div className="text-2xl font-bold text-white mt-1">
            {experiment.current_round} / {experiment.total_rounds}
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-teal-400 transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
        <div className="panel-card p-4">
          <div className="text-xs text-slate-400">Global Accuracy</div>
          <div className="text-2xl font-bold text-teal-400 mt-1">
            {(experiment.global_accuracy * 100).toFixed(2)}%
          </div>
        </div>
        <div className="panel-card p-4">
          <div className="text-xs text-slate-400">Training / Eval Loss</div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">
            {experiment.global_loss.toFixed(4)}
          </div>
        </div>
        <div className="panel-card p-4">
          <div className="text-xs text-slate-400">Active Hospitals</div>
          <div className="text-2xl font-bold text-white mt-1">
            {hospitals.filter((h) => h.is_enabled).length}
          </div>
        </div>
      </div>

      {/* Network Animation + Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 panel-card p-4 space-y-3">
          <div className="text-xs font-semibold text-white">Live Round Choreography</div>
          <FederatedNetworkSVG hospitals={hospitals} phase={phase} height={290} />
        </div>

        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
          <div className="panel-card p-4 space-y-2">
            <div className="text-xs font-semibold text-white">Global Accuracy vs Rounds</div>
            <div className="h-64">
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
                    stroke="#14B8A6"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel-card p-4 space-y-2">
            <div className="text-xs font-semibold text-white">Global Loss vs Rounds</div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rounds}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="round_number" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F192B",
                      borderColor: "#334155",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="global_loss"
                    stroke="#38BDF8"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Live Logs */}
      <div className="panel-card p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Terminal className="w-4 h-4 text-teal-400" />
          <span>Hospital & Aggregation Execution Logs</span>
        </div>
        <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-3 h-56 overflow-y-auto font-mono text-xs space-y-1.5">
          {logs.length === 0 ? (
            <div className="text-slate-500">Waiting for training events...</div>
          ) : (
            logs.map((l, idx) => (
              <div key={idx} className="flex items-start gap-2.5">
                <span className="text-slate-500 shrink-0">[R{String(l.round_number).padStart(2, "0")}]</span>
                <span className="text-cyan-400 shrink-0 w-32 truncate">{l.source}</span>
                <span className="text-slate-200">{l.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
