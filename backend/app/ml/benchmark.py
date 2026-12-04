import time
from typing import Dict, List

import torch
import torch.nn as nn
from torch.utils.data import DataLoader

from app.ml.datasets import load_hospital_dataset
from app.ml.fl_engine import evaluate_global_model
from app.ml.models import build_model
from app.models import BenchmarkResult, Experiment, ExperimentNode, Hospital


def _train_local_model(
    node_identifier: str,
    architecture: str,
    epochs: int,
    batch_size: int,
    learning_rate: float,
) -> Dict[str, float]:
    start = time.time()
    dataset = load_hospital_dataset(node_identifier)
    loader = DataLoader(dataset, batch_size=batch_size, shuffle=True)
    model = build_model(architecture)
    optimizer = torch.optim.Adam(model.parameters(), lr=learning_rate)
    criterion = nn.CrossEntropyLoss()

    model.train()
    for _ in range(epochs):
        for x_b, y_b in loader:
            optimizer.zero_grad()
            loss = criterion(model(x_b), y_b)
            loss.backward()
            optimizer.step()

    elapsed = round(time.time() - start, 2)
    metrics = evaluate_global_model(model)
    metrics["training_time"] = elapsed
    return metrics


def run_benchmark_suite(db, experiment_id: int) -> List[BenchmarkResult]:
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        return []

    # Clear prior benchmark results for this experiment
    db.query(BenchmarkResult).filter(BenchmarkResult.experiment_id == experiment_id).delete()
    db.commit()

    exp_nodes = db.query(ExperimentNode).filter(ExperimentNode.experiment_id == experiment_id).all()
    hospitals = db.query(Hospital).filter(Hospital.id.in_([n.hospital_id for n in exp_nodes])).all()
    if not hospitals:
        return []

    total_local_epochs = max(2, exp.total_rounds * exp.local_epochs // 2)

    # Experiment A: Single Hospital Training (first hospital)
    primary_h = hospitals[0]
    single_metrics = _train_local_model(
        node_identifier=primary_h.node_identifier,
        architecture=exp.model_architecture,
        epochs=total_local_epochs,
        batch_size=exp.batch_size,
        learning_rate=exp.learning_rate,
    )
    single_row = BenchmarkResult(
        experiment_id=experiment_id,
        approach="Single Hospital Training",
        hospital_name=primary_h.hospital_name,
        accuracy=single_metrics["accuracy"],
        precision=single_metrics["precision"],
        recall=single_metrics["recall"],
        f1_score=single_metrics["f1_score"],
        roc_auc=single_metrics["roc_auc"],
        training_time=single_metrics["training_time"],
        comm_overhead_mb=0.0,
        data_centralized=False,
    )
    db.add(single_row)

    # Experiment B: Independent Local Training (average across participating hospitals)
    indep_metrics = []
    for h in hospitals:
        m = _train_local_model(
            node_identifier=h.node_identifier,
            architecture=exp.model_architecture,
            epochs=total_local_epochs,
            batch_size=exp.batch_size,
            learning_rate=exp.learning_rate,
        )
        indep_metrics.append(m)

    indep_row = BenchmarkResult(
        experiment_id=experiment_id,
        approach="Independent Local Training",
        hospital_name=f"Mean of {len(hospitals)} Hospitals",
        accuracy=round(sum(m["accuracy"] for m in indep_metrics) / len(indep_metrics), 4),
        precision=round(sum(m["precision"] for m in indep_metrics) / len(indep_metrics), 4),
        recall=round(sum(m["recall"] for m in indep_metrics) / len(indep_metrics), 4),
        f1_score=round(sum(m["f1_score"] for m in indep_metrics) / len(indep_metrics), 4),
        roc_auc=round(sum(m["roc_auc"] for m in indep_metrics) / len(indep_metrics), 4),
        training_time=round(sum(m["training_time"] for m in indep_metrics), 2),
        comm_overhead_mb=0.0,
        data_centralized=False,
    )
    db.add(indep_row)

    # Experiment C: Federated Learning (measured from latest global model round)
    latest_round = exp.rounds[-1] if exp.rounds else None
    fl_duration = round(sum(r.duration for r in exp.rounds), 2) if exp.rounds else 0.0
    # Model size in MB (~0.18 MB per node per round * 2 directions)
    param_count = sum(p.numel() for p in build_model(exp.model_architecture).parameters())
    comm_mb = round((param_count * 4 / (1024 * 1024)) * 2 * len(hospitals) * max(1, exp.current_round), 2)

    fed_row = BenchmarkResult(
        experiment_id=experiment_id,
        approach="Federated Learning (FedAvg)",
        hospital_name="Global Collaborative Model",
        accuracy=latest_round.global_accuracy if latest_round else exp.global_accuracy,
        precision=latest_round.precision if latest_round else 0.0,
        recall=latest_round.recall if latest_round else 0.0,
        f1_score=latest_round.f1_score if latest_round else 0.0,
        roc_auc=latest_round.roc_auc if latest_round else 0.0,
        training_time=fl_duration,
        comm_overhead_mb=comm_mb,
        data_centralized=False,
    )
    db.add(fed_row)
    db.commit()

    return db.query(BenchmarkResult).filter(BenchmarkResult.experiment_id == experiment_id).all()
