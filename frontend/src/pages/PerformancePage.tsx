import React, { useEffect, useState } from "react";
import { UploadCloud } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetch, Experiment, TrainingRound } from "../lib/api";

interface PredictionResult {
  experiment_id: number;
  model_version: string;
  prediction: "NORMAL" | "PNEUMONIA";
  confidence: number;
  probabilities: { NORMAL: number; PNEUMONIA: number };
  gradcam_base64?: string;
  disclaimer: string;
}

interface MetricsPayload {
  rounds: TrainingRound[];
  evaluation: Record<string, number>;
  confusion_matrix: number[][];
  roc_curve: { fpr: number; tpr: number }[];
  pr_curve: { recall: number; precision: number }[];
}

export const PerformancePage: React.FC = () => {
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [metrics, setMetrics] = useState<MetricsPayload | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [predResult, setPredResult] = useState<PredictionResult | null>(null);
  const [predLoading, setPredLoading] = useState(false);
  const [predError, setPredError] = useState("");

  const handlePredictFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    setPreviewUrl(URL.createObjectURL(file));
    setPredLoading(true);
    setPredError("");
    setPredResult(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const token = localStorage.getItem("clinifed_token");
      const res = await fetch(`/api/experiments/${selectedId}/predict`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Prediction failed");
      }
      setPredResult(await res.json());
    } catch (err: any) {
      setPredError(err.message || "Prediction failed");
    } finally {
      setPredLoading(false);
    }
  };

  useEffect(() => {
    apiFetch<Experiment[]>("/api/experiments").then((list) => {
      setExperiments(list);
      if (list.length > 0) setSelectedId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiFetch<MetricsPayload>(`/api/experiments/${selectedId}/metrics`).then(setMetrics);
  }, [selectedId]);

  const ev = metrics?.evaluation || {};
  const cm = metrics?.confusion_matrix || [
    [0, 0],
    [0, 0],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">AI Model Performance</h1>
          <p className="text-sm text-slate-400 mt-1">
            Held-out test evaluation, confusion matrix, ROC curve, and Precision-Recall diagnostics.
          </p>
        </div>
        <select
          value={selectedId || ""}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          className="bg-[#142235] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
        >
          {experiments.map((e) => (
            <option key={e.id} value={e.id}>
              {e.experiment_name} ({e.status})
            </option>
          ))}
        </select>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {[
          { label: "Test Accuracy", val: ev.accuracy ? `${(ev.accuracy * 100).toFixed(2)}%` : "—" },
          { label: "Precision", val: ev.precision ? ev.precision.toFixed(4) : "—" },
          { label: "Recall", val: ev.recall ? ev.recall.toFixed(4) : "—" },
          { label: "F1-Score", val: ev.f1_score ? ev.f1_score.toFixed(4) : "—" },
          { label: "ROC-AUC", val: ev.roc_auc ? ev.roc_auc.toFixed(4) : "—" },
        ].map((m) => (
          <div key={m.label} className="panel-card p-4">
            <div className="text-xs text-slate-400">{m.label}</div>
            <div className="text-xl font-bold text-teal-400 mt-1">{m.val}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Confusion Matrix */}
        <div className="lg:col-span-4 panel-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Held-Out Test Confusion Matrix</h2>
          <div className="grid grid-cols-2 gap-3 text-center pt-2">
            <div className="p-4 rounded-lg bg-teal-500/15 border border-teal-500/30">
              <div className="text-[11px] text-slate-400">True Negative (Normal)</div>
              <div className="text-2xl font-bold text-white mt-1">{cm[0]?.[0] ?? 0}</div>
            </div>
            <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/30">
              <div className="text-[11px] text-slate-400">False Positive</div>
              <div className="text-2xl font-bold text-rose-300 mt-1">{cm[0]?.[1] ?? 0}</div>
            </div>
            <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/30">
              <div className="text-[11px] text-slate-400">False Negative</div>
              <div className="text-2xl font-bold text-rose-300 mt-1">{cm[1]?.[0] ?? 0}</div>
            </div>
            <div className="p-4 rounded-lg bg-cyan-500/15 border border-cyan-500/30">
              <div className="text-[11px] text-slate-400">True Positive (Pathology)</div>
              <div className="text-2xl font-bold text-white mt-1">{cm[1]?.[1] ?? 0}</div>
            </div>
          </div>
        </div>

        {/* ROC Curve */}
        <div className="lg:col-span-4 panel-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">ROC Curve (Held-Out Test)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics?.roc_curve || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="fpr" stroke="#64748B" fontSize={11} type="number" domain={[0, 1]} />
                <YAxis stroke="#64748B" fontSize={11} domain={[0, 1]} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0F192B", borderColor: "#334155", fontSize: "12px" }}
                />
                <Line type="monotone" dataKey="tpr" stroke="#14B8A6" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Precision-Recall Curve */}
        <div className="lg:col-span-4 panel-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Precision-Recall Curve</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics?.pr_curve || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="recall" stroke="#64748B" fontSize={11} type="number" domain={[0, 1]} />
                <YAxis stroke="#64748B" fontSize={11} domain={[0, 1]} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0F192B", borderColor: "#334155", fontSize: "12px" }}
                />
                <Line
                  type="monotone"
                  dataKey="precision"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Chest X-Ray Inference Panel */}
      <div className="panel-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Test Global Model on Real Chest X-Ray
            </h2>
            <p className="text-xs text-slate-400">
              Upload any radiograph from <code className="text-cyan-300">chest_xray/test/</code> to
              run live inference on the trained federated model.
            </p>
          </div>
          <label className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] text-xs font-semibold cursor-pointer inline-flex items-center gap-2">
            <UploadCloud className="w-4 h-4" />
            <span>{predLoading ? "Analyzing..." : "Upload X-Ray Image"}</span>
            <input type="file" accept="image/*" onChange={handlePredictFile} className="hidden" />
          </label>
        </div>

        {predError && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {predError}
          </div>
        )}

        {(previewUrl || predResult) && (
          <div className="grid sm:grid-cols-12 gap-4 items-center pt-2 border-t border-slate-800">
            {previewUrl && (
              <div className="sm:col-span-3 space-y-1">
                <div className="text-[11px] text-slate-400 text-center">Original X-Ray</div>
                <img
                  src={previewUrl}
                  alt="Uploaded X-Ray"
                  className="w-full h-40 object-contain rounded-lg bg-[#0B1220] border border-slate-800"
                />
              </div>
            )}
            {predResult?.gradcam_base64 && (
              <div className="sm:col-span-3 space-y-1">
                <div className="text-[11px] text-teal-300 text-center">Grad-CAM Saliency</div>
                <img
                  src={predResult.gradcam_base64}
                  alt="Grad-CAM Heatmap"
                  className="w-full h-40 object-contain rounded-lg bg-[#0B1220] border border-teal-500/40"
                />
              </div>
            )}
            {predResult && (
              <div className={`${predResult.gradcam_base64 ? "sm:col-span-6" : "sm:col-span-9"} space-y-2 text-xs`}>
                <div className="flex items-center gap-3">
                  <span className="text-slate-400">Prediction:</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-semibold ${
                      predResult.prediction === "PNEUMONIA"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-teal-500/20 text-teal-300"
                    }`}
                  >
                    {predResult.prediction} ({(predResult.confidence * 100).toFixed(1)}% confidence)
                  </span>
                  <span className="font-mono text-cyan-300">{predResult.model_version}</span>
                </div>
                <div className="grid grid-cols-2 gap-3 max-w-sm">
                  <div className="p-2.5 rounded-lg bg-[#0B1220] border border-slate-800">
                    <div className="text-slate-400">NORMAL</div>
                    <div className="text-sm font-bold text-white">
                      {(predResult.probabilities.NORMAL * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B1220] border border-slate-800">
                    <div className="text-slate-400">PNEUMONIA</div>
                    <div className="text-sm font-bold text-white">
                      {(predResult.probabilities.PNEUMONIA * 100).toFixed(2)}%
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-500">{predResult.disclaimer}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
