import React, { useEffect, useState } from "react";
import { CheckCircle2, Database, Lock, Plus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch, Dataset, Hospital } from "../lib/api";

export const DatasetsPage: React.FC = () => {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [dtype, setDtype] = useState("ISIC Skin Lesion Dataset");
  const [samples, setSamples] = useState(4000);
  const [validationMsg, setValidationMsg] = useState("");

  const load = () => {
    apiFetch<Dataset[]>("/api/datasets").then(setDatasets);
    apiFetch<Hospital[]>("/api/hospitals").then(setHospitals);
  };

  useEffect(() => {
    load();
  }, []);

  const handleValidate = async (id: number) => {
    const res = await apiFetch<{ validated: boolean }>(`/api/datasets/${id}/validate`, {
      method: "POST",
    });
    setValidationMsg(
      res.validated
        ? "Dataset schema, split ratios, and node isolation verified."
        : "Dataset validation failed."
    );
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/datasets", {
      method: "POST",
      body: JSON.stringify({
        dataset_name: name,
        dataset_type: dtype,
        total_samples: Number(samples),
        class_distribution: {
          Normal: Math.round(samples * 0.6),
          Pathology: Math.round(samples * 0.4),
        },
      }),
    });
    setShowModal(false);
    setName("");
    load();
  };

  const primary = datasets[0];
  const classChartData = primary
    ? Object.entries(primary.class_distribution).map(([label, count]) => ({ label, count }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dataset Management</h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage public medical imaging benchmarks and hospital node partitioning.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] text-sm font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Register Dataset
        </button>
      </div>

      <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/30 p-4 flex items-start gap-3 text-xs text-cyan-200">
        <Lock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          <strong>Local Storage Guarantee:</strong> Raw patient images remain strictly inside each
          hospital node&apos;s local storage directory. The central dashboard displays only
          aggregate metadata and class statistics. Partitioned datasets represent simulated
          institutional distributions of public datasets, not separate real hospitals.
        </div>
      </div>

      {validationMsg && (
        <div className="p-3 rounded-lg bg-teal-500/15 border border-teal-500/30 text-xs text-teal-200">
          {validationMsg}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          {datasets.map((ds) => (
            <div key={ds.id} className="panel-card p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <Database className="w-5 h-5 text-teal-400" />
                  <div>
                    <h2 className="text-base font-semibold text-white">{ds.dataset_name}</h2>
                    <div className="text-xs text-slate-400">{ds.dataset_type}</div>
                  </div>
                </div>
                <button
                  onClick={() => handleValidate(ds.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1220] border border-slate-700 hover:border-teal-500 text-xs text-teal-300 inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {ds.validated ? "Validated" : "Validate"}
                </button>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{ds.description}</p>
              <div className="grid grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-800">
                <div>
                  <div className="text-slate-400">Total Samples</div>
                  <div className="text-white font-semibold mt-0.5">
                    {ds.total_samples.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Train / Val / Test</div>
                  <div className="text-white font-semibold mt-0.5">
                    {Math.round((ds.train_val_test_split.train || 0.7) * 100)}% /{" "}
                    {Math.round((ds.train_val_test_split.val || 0.15) * 100)}% /{" "}
                    {Math.round((ds.train_val_test_split.test || 0.15) * 100)}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Centralized Raw Images</div>
                  <div className="text-teal-400 font-semibold mt-0.5">0 (Local Only)</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="panel-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Global Class Distribution</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="label" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F192B",
                      borderColor: "#334155",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Hospital Node Partitioning</h3>
            <div className="space-y-2.5">
              {hospitals.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-lg bg-[#0B1220] border border-slate-800 text-xs flex items-center justify-between"
                >
                  <div>
                    <div className="font-medium text-white">{h.hospital_name}</div>
                    <div className="text-slate-400 text-[11px]">{h.distribution_label}</div>
                  </div>
                  <span className="font-mono text-cyan-300">
                    {h.local_samples.toLocaleString()} imgs
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form onSubmit={handleCreate} className="panel-card p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-semibold text-white">Register Public Imaging Dataset</h3>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Dataset Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ISIC Skin Lesion 2024"
                className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Dataset Type</label>
              <input
                required
                value={dtype}
                onChange={(e) => setDtype(e.target.value)}
                className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Total Samples</label>
              <input
                type="number"
                required
                value={samples}
                onChange={(e) => setSamples(Number(e.target.value))}
                className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-teal-500 text-[#0B1220] text-xs font-semibold"
              >
                Register Dataset
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
