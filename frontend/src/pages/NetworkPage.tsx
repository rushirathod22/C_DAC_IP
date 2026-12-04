import React, { useEffect, useRef, useState } from "react";
import { Box, Layers, Plus } from "lucide-react";
import { SimulationControls } from "../components/FederatedNetwork/Controls/SimulationControls";
import { ExperimentStatus } from "../components/FederatedNetwork/Panels/ExperimentStatus";
import { HospitalDetails } from "../components/FederatedNetwork/Panels/HospitalDetails";
import { NetworkOverview } from "../components/FederatedNetwork/Panels/NetworkOverview";
import { PrivacyStatus } from "../components/FederatedNetwork/Panels/PrivacyStatus";
import { NetworkScene } from "../components/FederatedNetwork/Scene/NetworkScene";
import { apiFetch, Dataset, Experiment, Hospital, TrainingRound } from "../lib/api";
import { useSimulationStore } from "../store/useSimulationStore";

export const NetworkPage: React.FC = () => {
  const {
    hospitals,
    experiment,
    selectedHospitalId,
    use2DFallback,
    setHospitals,
    setExperiment,
    setRounds,
    addRound,
    setStage,
    setIsPaused,
    setIsStarting,
    setPrivacyFlags,
    setUse2DFallback,
    updateNodeMetric,
    resetSimulation,
  } = useSimulationStore();

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [nodeId, setNodeId] = useState("");
  const [samples, setSamples] = useState(1200);
  const wsRef = useRef<WebSocket | null>(null);

  const loadHospitals = async () => {
    const list = await apiFetch<Hospital[]>("/api/hospitals");
    setHospitals(list);
  };

  useEffect(() => {
    loadHospitals();
    apiFetch<Experiment[]>("/api/experiments").then(async (exps) => {
      if (exps.length > 0) {
        const latest = exps[0];
        setExperiment(latest);
        const rList = await apiFetch<TrainingRound[]>(`/api/experiments/${latest.id}/rounds`);
        setRounds(rList);
        if (latest.status === "completed") setStage("completed");
      }
    });
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const connectWebSocket = (expId: number) => {
    wsRef.current?.close();
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/api/experiments/ws/${expId}`);

    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.type === "round_phase") {
        setStage(data.phase);
        if (data.phase === "distributing") {
          hospitals.forEach((h) => {
            if (h.is_enabled) updateNodeMetric(h.id, { status: "idle", progress: 15 });
          });
        } else if (data.phase === "local_training") {
          hospitals.forEach((h) => {
            if (h.is_enabled) updateNodeMetric(h.id, { status: "training", progress: 55 });
          });
        } else if (data.phase === "uploading") {
          hospitals.forEach((h) => {
            if (h.is_enabled) updateNodeMetric(h.id, { status: "completed", progress: 90 });
          });
        }
      } else if (data.type === "node_event") {
        updateNodeMetric(data.hospital_id, {
          status: "completed",
          progress: 100,
          localLoss: data.metrics?.training_loss ?? 0,
          localAccuracy: data.metrics?.local_accuracy ?? 0,
          samplesProcessed: data.metrics?.samples_processed ?? 0,
          lastUpdate: new Date().toISOString(),
        });
      } else if (data.type === "round_complete") {
        addRound(data);
        setExperiment({
          ...(useSimulationStore.getState().experiment as Experiment),
          current_round: data.round_number,
          global_accuracy: data.global_accuracy,
          global_loss: data.global_loss,
        });
        loadHospitals();
      } else if (data.type === "status") {
        const st = data.status;
        if (st === "completed") setStage("completed");
        else if (st === "failed") setStage("failed");
        setExperiment({
          ...(useSimulationStore.getState().experiment as Experiment),
          status: st,
        });
        loadHospitals();
      }
    };
    wsRef.current = ws;
  };

  const launchNewExperiment = async (roundsCount: number = 3) => {
    setIsStarting(true);
    try {
      const datasets = await apiFetch<Dataset[]>("/api/datasets");
      const enabledIds = hospitals.filter((h) => h.is_enabled).map((h) => h.id);
      if (enabledIds.length === 0 || datasets.length === 0) return;

      const created = await apiFetch<Experiment>("/api/experiments", {
        method: "POST",
        body: JSON.stringify({
          experiment_name: `3D Live Federation (${new Date().toLocaleTimeString()})`,
          model_architecture: "ClinifedCNN",
          dataset_id: datasets[0].id,
          hospital_ids: enabledIds,
          total_rounds: roundsCount,
          local_epochs: 2,
          batch_size: 32,
          learning_rate: 0.002,
          optimizer: "Adam",
          aggregation_strategy: "FedAvg",
          differential_privacy_enabled: true,
          secure_aggregation_enabled: true,
          clipping_norm: 1.0,
          noise_multiplier: 0.2,
        }),
      });

      setExperiment(created);
      setRounds([]);
      setPrivacyFlags(true, true);
      setIsPaused(false);
      connectWebSocket(created.id);
      await apiFetch(`/api/experiments/${created.id}/start`, { method: "POST" });
    } finally {
      setIsStarting(false);
    }
  };

  const handlePause = async () => {
    if (!experiment) return;
    await apiFetch(`/api/experiments/${experiment.id}/pause`, { method: "POST" });
    setIsPaused(true);
  };

  const handleResume = async () => {
    if (!experiment) return;
    await apiFetch(`/api/experiments/${experiment.id}/resume`, { method: "POST" });
    setIsPaused(false);
  };

  const handleRestart = async () => {
    if (experiment && experiment.status === "running") {
      await apiFetch(`/api/experiments/${experiment.id}/stop`, { method: "POST" });
    }
    resetSimulation();
    await launchNewExperiment(3);
  };

  const handleNextRound = async () => {
    await launchNewExperiment(1);
  };

  const handleAddHospital = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/hospitals", {
      method: "POST",
      body: JSON.stringify({
        hospital_name: name,
        node_identifier: nodeId || `hospital-node-${Date.now()}`,
        local_samples: Number(samples),
        distribution_label: "Simulated Non-IID Partition",
        dataset_id: 1,
      }),
    });
    setShowAdd(false);
    setName("");
    setNodeId("");
    loadHospitals();
  };

  const toggleNode = async (h: Hospital) => {
    await apiFetch(`/api/hospitals/${h.id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_enabled: !h.is_enabled }),
    });
    loadHospitals();
  };

  const simulateFailure = async (h: Hospital) => {
    const isFailed = h.status === "failed";
    await apiFetch(`/api/hospitals/${h.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        is_enabled: isFailed,
        status: isFailed ? "active" : "failed",
      }),
    });
    loadHospitals();
  };

  const removeNode = async (h: Hospital) => {
    await apiFetch(`/api/hospitals/${h.id}`, { method: "DELETE" });
    loadHospitals();
  };

  const selectedHospital = hospitals.find((h) => h.id === selectedHospitalId) || null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">
            Interactive 3D Federated Learning Network
          </h1>
          <p className="text-xs text-slate-400">
            Click any hospital building to inspect local node metrics. Orbit, zoom, and watch
            real-time FedAvg + DP + SecAgg choreography.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setUse2DFallback(!use2DFallback)}
            className="px-3 py-1.5 rounded-lg bg-[#142235] border border-slate-700 hover:border-cyan-500 text-xs text-slate-200 flex items-center gap-1.5"
          >
            {use2DFallback ? <Box className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
            {use2DFallback ? "Switch to 3D View" : "2D Fallback"}
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="px-3.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add Hospital Node
          </button>
        </div>
      </div>

      {/* Main 70% 3D Canvas + 30% Right Glass Panel */}
      <div className="grid lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 relative h-[520px] rounded-xl overflow-hidden border border-slate-800 bg-[#080F1C]">
          <NetworkScene />

          {/* Floating clicked hospital details card */}
          {selectedHospital && (
            <div className="absolute top-4 left-4 w-72 z-20">
              <HospitalDetails
                hospital={selectedHospital}
                onToggle={toggleNode}
                onSimulateFailure={simulateFailure}
                onRemove={removeNode}
              />
            </div>
          )}
        </div>

        <div className="lg:col-span-4 flex flex-col gap-3">
          <NetworkOverview />
          <ExperimentStatus />
          <PrivacyStatus />
        </div>
      </div>

      {/* Bottom Control Panel & 5-Stage Timeline */}
      <SimulationControls
        onStart={() => launchNewExperiment(3)}
        onPause={handlePause}
        onResume={handleResume}
        onRestart={handleRestart}
        onNextRound={handleNextRound}
      />

      {showAdd && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form onSubmit={handleAddHospital} className="panel-card p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-semibold text-white">Register Simulated Hospital Node</h3>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Hospital Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="St. Jude Medical Node"
                className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Node Identifier</label>
              <input
                required
                value={nodeId}
                onChange={(e) => setNodeId(e.target.value)}
                placeholder="hospital-node-5"
                className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Local Sample Count</label>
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
                onClick={() => setShowAdd(false)}
                className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-teal-500 text-[#0B1220] text-xs font-semibold"
              >
                Create Node
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
