export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  organization: string;
  created_at: string;
}

export interface Hospital {
  id: number;
  hospital_name: string;
  node_identifier: string;
  status: "active" | "training" | "offline" | "failed";
  is_enabled: boolean;
  dataset_id: number | null;
  distribution_label: string;
  local_samples: number;
  model_version: string;
  training_progress: number;
  last_communication: string;
  privacy_config: Record<string, boolean>;
  created_at: string;
}

export interface Dataset {
  id: number;
  dataset_name: string;
  dataset_type: string;
  total_samples: number;
  class_distribution: Record<string, number>;
  train_val_test_split: Record<string, number>;
  storage_location: string;
  validated: boolean;
  description: string;
  created_at: string;
}

export interface Experiment {
  id: number;
  experiment_name: string;
  model_architecture: string;
  dataset_id: number;
  total_rounds: number;
  current_round: number;
  local_epochs: number;
  batch_size: number;
  learning_rate: number;
  optimizer: string;
  aggregation_strategy: string;
  status: string;
  global_accuracy: number;
  global_loss: number;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface TrainingRound {
  id: number;
  experiment_id: number;
  round_number: number;
  global_accuracy: number;
  global_loss: number;
  val_accuracy: number;
  val_loss: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  participating_nodes: number;
  duration: number;
  epsilon_spent: number;
}

export interface BenchmarkResult {
  id: number;
  experiment_id: number;
  approach: string;
  hospital_name: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  training_time: number;
  comm_overhead_mb: number;
  data_centralized: boolean;
}

const API_BASE = "";

function getToken(): string | null {
  return localStorage.getItem("clinifed_token");
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.detail || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}
