import { create } from "zustand";
import { Experiment, Hospital, TrainingRound } from "../lib/api";

export type SimulationStage =
  | "idle"
  | "distributing"
  | "local_training"
  | "uploading"
  | "aggregating"
  | "completed"
  | "failed";

export interface NodeLiveMetrics {
  status: "idle" | "training" | "completed" | "failed" | "disconnected";
  progress: number;
  localLoss: number;
  localAccuracy: number;
  samplesProcessed: number;
  lastUpdate: string;
}

interface SimulationState {
  hospitals: Hospital[];
  experiment: Experiment | null;
  rounds: TrainingRound[];
  stage: SimulationStage;
  isPaused: boolean;
  isStarting: boolean;
  selectedHospitalId: number | null;
  dpEnabled: boolean;
  secAggEnabled: boolean;
  use2DFallback: boolean;
  nodeMetrics: Record<number, NodeLiveMetrics>;

  setHospitals: (hospitals: Hospital[]) => void;
  setExperiment: (exp: Experiment | null) => void;
  setRounds: (rounds: TrainingRound[]) => void;
  addRound: (round: TrainingRound) => void;
  setStage: (stage: SimulationStage) => void;
  setIsPaused: (paused: boolean) => void;
  setIsStarting: (starting: boolean) => void;
  setSelectedHospitalId: (id: number | null) => void;
  setPrivacyFlags: (dp: boolean, secAgg: boolean) => void;
  setUse2DFallback: (fallback: boolean) => void;
  updateNodeMetric: (hospitalId: number, patch: Partial<NodeLiveMetrics>) => void;
  resetSimulation: () => void;
}

export const useSimulationStore = create<SimulationState>((set) => ({
  hospitals: [],
  experiment: null,
  rounds: [],
  stage: "idle",
  isPaused: false,
  isStarting: false,
  selectedHospitalId: null,
  dpEnabled: true,
  secAggEnabled: true,
  use2DFallback: false,
  nodeMetrics: {},

  setHospitals: (hospitals) =>
    set((state) => {
      const nextMetrics = { ...state.nodeMetrics };
      for (const h of hospitals) {
        if (!nextMetrics[h.id]) {
          nextMetrics[h.id] = {
            status: !h.is_enabled ? "disconnected" : h.status === "training" ? "training" : "idle",
            progress: h.training_progress,
            localLoss: 0,
            localAccuracy: 0,
            samplesProcessed: h.local_samples,
            lastUpdate: h.last_communication,
          };
        } else {
          nextMetrics[h.id] = {
            ...nextMetrics[h.id],
            status: !h.is_enabled
              ? "disconnected"
              : h.status === "failed"
              ? "failed"
              : nextMetrics[h.id].status,
            lastUpdate: h.last_communication,
          };
        }
      }
      return { hospitals, nodeMetrics: nextMetrics };
    }),

  setExperiment: (experiment) => set({ experiment }),
  setRounds: (rounds) => set({ rounds }),
  addRound: (round) =>
    set((state) => ({
      rounds: state.rounds.some((r) => r.round_number === round.round_number)
        ? state.rounds
        : [...state.rounds, round],
    })),
  setStage: (stage) => set({ stage }),
  setIsPaused: (isPaused) => set({ isPaused }),
  setIsStarting: (isStarting) => set({ isStarting }),
  setSelectedHospitalId: (selectedHospitalId) => set({ selectedHospitalId }),
  setPrivacyFlags: (dpEnabled, secAggEnabled) => set({ dpEnabled, secAggEnabled }),
  setUse2DFallback: (use2DFallback) => set({ use2DFallback }),

  updateNodeMetric: (hospitalId, patch) =>
    set((state) => ({
      nodeMetrics: {
        ...state.nodeMetrics,
        [hospitalId]: {
          ...(state.nodeMetrics[hospitalId] || {
            status: "idle",
            progress: 0,
            localLoss: 0,
            localAccuracy: 0,
            samplesProcessed: 0,
            lastUpdate: new Date().toISOString(),
          }),
          ...patch,
        },
      },
    })),

  resetSimulation: () =>
    set((state) => {
      const resetNodes: Record<number, NodeLiveMetrics> = {};
      for (const h of state.hospitals) {
        resetNodes[h.id] = {
          status: h.is_enabled ? "idle" : "disconnected",
          progress: 0,
          localLoss: 0,
          localAccuracy: 0,
          samplesProcessed: h.local_samples,
          lastUpdate: h.last_communication,
        };
      }
      return {
        stage: "idle",
        isPaused: false,
        rounds: [],
        nodeMetrics: resetNodes,
      };
    }),
}));
