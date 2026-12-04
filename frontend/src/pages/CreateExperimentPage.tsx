import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Play, ShieldAlert } from "lucide-react";
import { apiFetch, Dataset, Experiment, Hospital } from "../lib/api";

const steps = [
  "Select Dataset",
  "Model Architecture",
  "Participating Hospitals",
  "Federated Learning",
  "Privacy Protection",
  "Review & Start",
];

export const CreateExperimentPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [expName, setExpName] = useState("NIH Chest X-Ray FedAvg Run");
  const [datasetId, setDatasetId] = useState<number>(1);
  const [architecture, setArchitecture] = useState("ClinifedCNN");
  const [selectedHospitals, setSelectedHospitals] = useState<number[]>([]);
  const [totalRounds, setTotalRounds] = useState(5);
  const [localEpochs, setLocalEpochs] = useState(2);
  const [batchSize, setBatchSize] = useState(32);
  const [learningRate, setLearningRate] = useState(0.001);
  const [optimizer, setOptimizer] = useState("Adam");
  const [aggregationStrategy, setAggregationStrategy] = useState("FedAvg");
  const [dpEnabled, setDpEnabled] = useState(true);
  const [secAggEnabled, setSecAggEnabled] = useState(true);
  const [clippingNorm, setClippingNorm] = useState(1.0);
  const [noiseMultiplier, setNoiseMultiplier] = useState(0.6);

  useEffect(() => {
    apiFetch<Dataset[]>("/api/datasets").then((d) => {
      setDatasets(d);
      if (d.length > 0) setDatasetId(d[0].id);
    });
    apiFetch<Hospital[]>("/api/hospitals").then((h) => {
      setHospitals(h);
      setSelectedHospitals(h.filter((x) => x.is_enabled).map((x) => x.id));
    });
  }, []);

  const toggleHospital = (id: number) => {
    setSelectedHospitals((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleLaunch = async () => {
    setSubmitting(true);
    try {
      const exp = await apiFetch<Experiment>("/api/experiments", {
        method: "POST",
        body: JSON.stringify({
          experiment_name: expName,
          model_architecture: architecture,
          dataset_id: datasetId,
          hospital_ids: selectedHospitals,
          total_rounds: Number(totalRounds),
          local_epochs: Number(localEpochs),
          batch_size: Number(batchSize),
          learning_rate: Number(learningRate),
          optimizer,
          aggregation_strategy: aggregationStrategy,
          differential_privacy_enabled: dpEnabled,
          secure_aggregation_enabled: secAggEnabled,
          clipping_norm: Number(clippingNorm),
          noise_multiplier: Number(noiseMultiplier),
          delta: 1e-5,
        }),
      });
      await apiFetch(`/api/experiments/${exp.id}/start`, { method: "POST" });
      navigate(`/experiments/${exp.id}`);
    } catch (err) {
      console.error(err);
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Create Federated Experiment</h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure dataset partitioning, model architecture, FedAvg parameters, and privacy engine.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {steps.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(i)}
            className={`p-2.5 rounded-lg border text-left transition-colors ${
              i === step
                ? "bg-teal-500/15 border-teal-500 text-teal-300"
                : i < step
                ? "bg-[#142235] border-teal-500/30 text-slate-200"
                : "bg-[#142235]/60 border-slate-800 text-slate-500"
            }`}
          >
            <div className="text-[10px] font-mono">STEP 0{i + 1}</div>
            <div className="text-xs font-medium truncate mt-0.5">{label}</div>
          </button>
        ))}
      </div>

      <div className="panel-card p-6 space-y-6 min-h-[340px]">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white">Step 1: Select Dataset</h2>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Experiment Name</label>
              <input
                value={expName}
                onChange={(e) => setExpName(e.target.value)}
                className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {datasets.map((d) => (
                <div
                  key={d.id}
                  onClick={() => setDatasetId(d.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                    datasetId === d.id
                      ? "bg-teal-500/10 border-teal-500"
                      : "bg-[#0B1220] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="font-semibold text-sm text-white">{d.dataset_name}</div>
                  <div className="text-xs text-slate-400 mt-1">{d.dataset_type}</div>
                  <div className="text-xs text-cyan-400 mt-2">
                    {d.total_samples.toLocaleString()} partitioned samples
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white">Step 2: Select Model Architecture</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              {[
                {
                  id: "ClinifedCNN",
                  desc: "3-block GroupNorm CNN optimized for Opacus DP-SGD and fast CPU/GPU rounds.",
                },
                {
                  id: "ResNetLite",
                  desc: "Residual skip-connection network with GroupNorm for deeper feature extraction.",
                },
                {
                  id: "EfficientNetLite",
                  desc: "Depthwise-separable convolutional architecture with low communication overhead.",
                },
              ].map((arch) => (
                <div
                  key={arch.id}
                  onClick={() => setArchitecture(arch.id)}
                  className={`p-4 rounded-xl border cursor-pointer ${
                    architecture === arch.id
                      ? "bg-teal-500/10 border-teal-500"
                      : "bg-[#0B1220] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="font-semibold text-sm text-white">{arch.id}</div>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">{arch.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white">
              Step 3: Select Participating Hospitals
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {hospitals.map((h) => {
                const checked = selectedHospitals.includes(h.id);
                return (
                  <div
                    key={h.id}
                    onClick={() => h.is_enabled && toggleHospital(h.id)}
                    className={`p-4 rounded-xl border flex items-center justify-between cursor-pointer ${
                      !h.is_enabled
                        ? "opacity-45 cursor-not-allowed bg-[#0B1220] border-slate-800"
                        : checked
                        ? "bg-teal-500/10 border-teal-500"
                        : "bg-[#0B1220] border-slate-800"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{h.hospital_name}</div>
                      <div className="text-xs text-slate-400">
                        {h.local_samples.toLocaleString()} samples · {h.distribution_label}
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center border ${
                        checked ? "bg-teal-500 border-teal-500 text-[#0B1220]" : "border-slate-600"
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white">
              Step 4: Configure Federated Learning
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Federated Rounds</label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={totalRounds}
                  onChange={(e) => setTotalRounds(Number(e.target.value))}
                  className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Local Epochs per Round</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={localEpochs}
                  onChange={(e) => setLocalEpochs(Number(e.target.value))}
                  className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Batch Size</label>
                <input
                  type="number"
                  value={batchSize}
                  onChange={(e) => setBatchSize(Number(e.target.value))}
                  className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Learning Rate</label>
                <input
                  type="number"
                  step="0.0005"
                  value={learningRate}
                  onChange={(e) => setLearningRate(Number(e.target.value))}
                  className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Optimizer</label>
                <select
                  value={optimizer}
                  onChange={(e) => setOptimizer(e.target.value)}
                  className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="Adam">Adam</option>
                  <option value="SGD">SGD (Momentum 0.9)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Aggregation Strategy</label>
                <select
                  value={aggregationStrategy}
                  onChange={(e) => setAggregationStrategy(e.target.value)}
                  className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="FedAvg">FedAvg (Weighted Averaging)</option>
                  <option value="FedProx">FedProx (Proximal μ=0.05 for Non-IID)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <h2 className="text-base font-semibold text-white">
              Step 5: Configure Privacy Protection
            </h2>
            <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 space-y-4">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-white">
                    Differential Privacy (Opacus RDP Accountant)
                  </div>
                  <div className="text-xs text-slate-400">
                    Clips local gradients and adds calibrated Gaussian noise
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={dpEnabled}
                  onChange={(e) => setDpEnabled(e.target.checked)}
                  className="w-4 h-4 accent-teal-500"
                />
              </label>

              {dpEnabled && (
                <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Gradient Clipping Norm (C)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={clippingNorm}
                      onChange={(e) => setClippingNorm(Number(e.target.value))}
                      className="w-full bg-[#142235] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Noise Multiplier (σ)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={noiseMultiplier}
                      onChange={(e) => setNoiseMultiplier(Number(e.target.value))}
                      className="w-full bg-[#142235] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-white">
                    Secure Aggregation (Pairwise Masking Protocol)
                  </div>
                  <div className="text-xs text-slate-400">
                    Masks individual hospital parameter updates so aggregator only observes sum
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={secAggEnabled}
                  onChange={(e) => setSecAggEnabled(e.target.checked)}
                  className="w-4 h-4 accent-teal-500"
                />
              </label>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white">Step 6: Review & Start Experiment</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs bg-[#0B1220] p-4 rounded-xl border border-slate-800">
              <div>
                <span className="text-slate-400">Experiment:</span>{" "}
                <span className="text-white font-medium">{expName}</span>
              </div>
              <div>
                <span className="text-slate-400">Architecture:</span>{" "}
                <span className="text-cyan-300 font-medium">{architecture}</span>
              </div>
              <div>
                <span className="text-slate-400">Participating Nodes:</span>{" "}
                <span className="text-white font-medium">{selectedHospitals.length} hospitals</span>
              </div>
              <div>
                <span className="text-slate-400">Schedule:</span>{" "}
                <span className="text-white font-medium">
                  {totalRounds} rounds × {localEpochs} local epochs
                </span>
              </div>
              <div>
                <span className="text-slate-400">Differential Privacy:</span>{" "}
                <span className="text-teal-400 font-medium">
                  {dpEnabled ? `Enabled (σ=${noiseMultiplier}, C=${clippingNorm})` : "Disabled"}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Secure Aggregation:</span>{" "}
                <span className="text-teal-400 font-medium">
                  {secAggEnabled ? "Enabled (Pairwise Masking)" : "Disabled"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => setStep((s) => s - 1)}
          className="px-4 py-2 rounded-lg bg-[#142235] border border-slate-700 text-xs text-slate-200 disabled:opacity-40 flex items-center gap-1.5"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>

        {step < steps.length - 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s + 1)}
            className="px-5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] text-xs font-semibold flex items-center gap-1.5"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="px-6 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] text-sm font-semibold flex items-center gap-2"
          >
            <Play className="w-4 h-4" /> Start Federated Training
          </button>
        )}
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="panel-card p-6 w-full max-w-md space-y-4">
            <div className="flex items-center gap-2.5 text-teal-400">
              <ShieldAlert className="w-5 h-5" />
              <h3 className="text-base font-semibold text-white">Confirm Federated Training</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This will launch local PyTorch training across{" "}
              <strong>{selectedHospitals.length}</strong> isolated hospital nodes for{" "}
              <strong>{totalRounds}</strong> FedAvg rounds. Raw patient data remains local to each
              node.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleLaunch}
                className="px-4 py-2 rounded-lg bg-teal-500 text-[#0B1220] text-xs font-semibold"
              >
                {submitting ? "Launching..." : "Confirm & Start"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
