import asyncio
import copy
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import flwr as fl
import numpy as np
import torch
import torch.nn as nn
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from torch.utils.data import DataLoader, random_split

from app.config import settings
from app.database import SessionLocal
from app.ml.datasets import ensure_global_eval_dataset, load_hospital_dataset
from app.ml.models import build_model
from app.ml.privacy import (
    PrivacyAccountantTracker,
    apply_dp_to_gradients,
    apply_pairwise_secagg_mask,
)
from app.models import (
    Experiment,
    ExperimentLog,
    ExperimentNode,
    Hospital,
    ModelVersion,
    PrivacyConfiguration,
    TrainingRound,
)


class ExperimentEventHub:
    """In-memory pub/sub hub for broadcasting live training events to WebSocket clients."""

    def __init__(self) -> None:
        self._subscribers: Dict[int, List[asyncio.Queue]] = {}
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def subscribe(self, experiment_id: int) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        self._subscribers.setdefault(experiment_id, []).append(q)
        return q

    def unsubscribe(self, experiment_id: int, q: asyncio.Queue) -> None:
        subs = self._subscribers.get(experiment_id, [])
        if q in subs:
            subs.remove(q)

    def publish(self, experiment_id: int, event: Dict[str, Any]) -> None:
        subs = self._subscribers.get(experiment_id, [])
        if not subs or not self._loop:
            return
        for q in list(subs):
            self._loop.call_soon_threadsafe(q.put_nowait, event)


event_hub = ExperimentEventHub()


class ExperimentController:
    def __init__(self) -> None:
        self.pause_event = threading.Event()
        self.pause_event.set()  # set = running, clear = paused
        self.stop_event = threading.Event()


_controllers: Dict[int, ExperimentController] = {}
_executor = ThreadPoolExecutor(max_workers=2)


class ClinifedHospitalClient(fl.client.NumPyClient):
    """Flower-compatible hospital client that trains strictly on local node data."""

    def __init__(
        self,
        hospital_id: int,
        hospital_name: str,
        node_identifier: str,
        architecture: str,
        local_epochs: int,
        batch_size: int,
        learning_rate: float,
        optimizer_name: str,
        dp_enabled: bool,
        clipping_norm: float,
        noise_multiplier: float,
        proximal_mu: float = 0.0,
    ) -> None:
        self.hospital_id = hospital_id
        self.hospital_name = hospital_name
        self.node_identifier = node_identifier
        self.architecture = architecture
        self.local_epochs = local_epochs
        self.batch_size = batch_size
        self.learning_rate = learning_rate
        self.optimizer_name = optimizer_name
        self.dp_enabled = dp_enabled
        self.clipping_norm = clipping_norm
        self.noise_multiplier = noise_multiplier
        self.proximal_mu = proximal_mu
        self.dataset = load_hospital_dataset(node_identifier)

    def get_parameters(self, config: Dict[str, Any]) -> List[np.ndarray]:
        model = build_model(self.architecture)
        return [val.cpu().numpy() for _, val in model.state_dict().items()]

    def fit(
        self, parameters: List[np.ndarray], config: Dict[str, Any]
    ) -> Tuple[List[np.ndarray], int, Dict[str, float]]:
        model = build_model(self.architecture)
        keys = list(model.state_dict().keys())
        state_dict = {k: torch.tensor(v) for k, v in zip(keys, parameters)}
        model.load_state_dict(state_dict, strict=True)

        train_size = int(0.85 * len(self.dataset))
        val_size = len(self.dataset) - train_size
        train_ds, _ = random_split(
            self.dataset,
            [train_size, val_size],
            generator=torch.Generator().manual_seed(42 + self.hospital_id),
        )
        loader = DataLoader(train_ds, batch_size=self.batch_size, shuffle=True)

        if self.optimizer_name.lower() == "sgd":
            optimizer = torch.optim.SGD(model.parameters(), lr=self.learning_rate, momentum=0.9)
        else:
            optimizer = torch.optim.Adam(model.parameters(), lr=self.learning_rate)

        # Compute inverse-frequency class weights to handle non-IID NORMAL/PNEUMONIA imbalance
        _, y_all = self.dataset.tensors
        n_neg = max(1, int((y_all == 0).sum().item()))
        n_pos = max(1, int((y_all == 1).sum().item()))
        total_y = n_neg + n_pos
        class_weights = torch.tensor([total_y / (2.0 * n_neg), total_y / (2.0 * n_pos)], dtype=torch.float32)
        criterion = nn.CrossEntropyLoss(weight=class_weights)
        model.train()

        total_loss = 0.0
        total_correct = 0
        total_samples = 0
        steps = 0

        global_params_ref = [p.detach().clone() for p in model.parameters()]

        for _ in range(self.local_epochs):
            for x_batch, y_batch in loader:
                optimizer.zero_grad()
                out = model(x_batch)
                loss = criterion(out, y_batch)
                if self.proximal_mu > 0:
                    prox_term = sum(((p - gp) ** 2).sum() for p, gp in zip(model.parameters(), global_params_ref))
                    loss = loss + 0.5 * self.proximal_mu * prox_term
                loss.backward()
                if self.dp_enabled:
                    apply_dp_to_gradients(
                        model,
                        self.clipping_norm,
                        self.noise_multiplier,
                        batch_size=len(y_batch),
                    )
                optimizer.step()

                total_loss += float(loss.item()) * len(y_batch)
                preds = out.argmax(dim=1)
                total_correct += int((preds == y_batch).sum().item())
                total_samples += len(y_batch)
                steps += 1

        avg_loss = total_loss / max(total_samples, 1)
        avg_acc = total_correct / max(total_samples, 1)
        updated_params = [val.detach().cpu().numpy() for _, val in model.state_dict().items()]
        return updated_params, train_size, {"loss": avg_loss, "accuracy": avg_acc, "steps": steps}


def evaluate_global_model(model: nn.Module) -> Dict[str, Any]:
    eval_ds = ensure_global_eval_dataset()
    loader = DataLoader(eval_ds, batch_size=64, shuffle=False)
    criterion = nn.CrossEntropyLoss()
    model.eval()

    all_probs: List[float] = []
    all_preds: List[int] = []
    all_targets: List[int] = []
    total_loss = 0.0
    total_n = 0

    with torch.no_grad():
        for x_batch, y_batch in loader:
            logits = model(x_batch)
            loss = criterion(logits, y_batch)
            probs = torch.softmax(logits, dim=1)[:, 1]
            preds = logits.argmax(dim=1)

            total_loss += float(loss.item()) * len(y_batch)
            total_n += len(y_batch)
            all_probs.extend(probs.cpu().numpy().tolist())
            all_preds.extend(preds.cpu().numpy().tolist())
            all_targets.extend(y_batch.cpu().numpy().tolist())

    acc = float(accuracy_score(all_targets, all_preds))
    prec = float(precision_score(all_targets, all_preds, zero_division=0))
    rec = float(recall_score(all_targets, all_preds, zero_division=0))
    f1 = float(f1_score(all_targets, all_preds, zero_division=0))
    try:
        auc = float(roc_auc_score(all_targets, all_probs))
    except ValueError:
        auc = 0.5

    cm = confusion_matrix(all_targets, all_preds).tolist()
    fpr, tpr, _ = roc_curve(all_targets, all_probs)
    roc_points = [
        {"fpr": round(float(f), 4), "tpr": round(float(t), 4)}
        for f, t in zip(fpr[:: max(1, len(fpr) // 25)], tpr[:: max(1, len(tpr) // 25)])
    ]
    if roc_points and roc_points[-1]["fpr"] < 1.0:
        roc_points.append({"fpr": 1.0, "tpr": 1.0})

    p_curve, r_curve, _ = precision_recall_curve(all_targets, all_probs)
    pr_points = [
        {"recall": round(float(r), 4), "precision": round(float(p), 4)}
        for r, p in zip(r_curve[:: max(1, len(r_curve) // 25)], p_curve[:: max(1, len(p_curve) // 25)])
    ]

    return {
        "accuracy": round(acc, 4),
        "loss": round(total_loss / max(total_n, 1), 4),
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1_score": round(f1, 4),
        "roc_auc": round(auc, 4),
        "confusion_matrix": cm,
        "roc_curve": roc_points,
        "pr_curve": pr_points,
    }


def _log_event(
    db,
    experiment_id: int,
    round_number: int,
    source: str,
    message: str,
    level: str = "INFO",
) -> None:
    entry = ExperimentLog(
        experiment_id=experiment_id,
        round_number=round_number,
        level=level,
        source=source,
        message=message,
    )
    db.add(entry)
    db.commit()
    event_hub.publish(
        experiment_id,
        {
            "type": "log",
            "round_number": round_number,
            "level": level,
            "source": source,
            "message": message,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


def _run_federated_training(experiment_id: int) -> None:
    controller = _controllers[experiment_id]
    db = SessionLocal()
    try:
        exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
        if not exp:
            return
        privacy = db.query(PrivacyConfiguration).filter(PrivacyConfiguration.experiment_id == experiment_id).first()
        exp_nodes = db.query(ExperimentNode).filter(ExperimentNode.experiment_id == experiment_id).all()
        hospital_ids = [n.hospital_id for n in exp_nodes]
        hospitals = db.query(Hospital).filter(Hospital.id.in_(hospital_ids)).all()
        hosp_map = {h.id: h for h in hospitals}

        exp.status = "running"
        exp.started_at = datetime.now(timezone.utc)
        db.commit()

        _log_event(
            db,
            experiment_id,
            0,
            "Coordinator",
            f"Initialized {exp.model_architecture} global model for {len(hospitals)} participating hospital nodes.",
        )

        global_model = build_model(exp.model_architecture)
        keys = list(global_model.state_dict().keys())

        dp_enabled = privacy.differential_privacy_enabled if privacy else False
        secagg_enabled = privacy.secure_aggregation_enabled if privacy else False
        clip_norm = privacy.clipping_norm if privacy else 1.0
        noise_mult = privacy.noise_multiplier if privacy else 0.0
        delta = privacy.delta if privacy else 1e-5

        accountant = PrivacyAccountantTracker(
            noise_multiplier=noise_mult if dp_enabled else 1.0,
            sample_rate=min(1.0, exp.batch_size / 400.0),
            delta=delta,
        )

        prox_mu = 0.05 if (exp.aggregation_strategy or "").lower() == "fedprox" else 0.0
        clients = [
            ClinifedHospitalClient(
                hospital_id=h.id,
                hospital_name=h.hospital_name,
                node_identifier=h.node_identifier,
                architecture=exp.model_architecture,
                local_epochs=exp.local_epochs,
                batch_size=exp.batch_size,
                learning_rate=exp.learning_rate,
                optimizer_name=exp.optimizer,
                dp_enabled=dp_enabled,
                clipping_norm=clip_norm,
                noise_multiplier=noise_mult,
                proximal_mu=prox_mu,
            )
            for h in hospitals
            if h.is_enabled
        ]

        if not clients:
            exp.status = "failed"
            db.commit()
            _log_event(db, experiment_id, 0, "Coordinator", "No enabled hospital nodes available.", level="ERROR")
            return

        participating_ids = [c.hospital_id for c in clients]
        session_salt = f"exp-{experiment_id}-{int(time.time())}"

        for round_num in range(1, exp.total_rounds + 1):
            if controller.stop_event.is_set():
                exp.status = "stopped"
                db.commit()
                _log_event(db, experiment_id, round_num - 1, "Coordinator", "Experiment stopped by operator.", level="WARN")
                event_hub.publish(experiment_id, {"type": "status", "status": "stopped"})
                return

            while not controller.pause_event.is_set():
                if controller.stop_event.is_set():
                    exp.status = "stopped"
                    db.commit()
                    event_hub.publish(experiment_id, {"type": "status", "status": "stopped"})
                    return
                time.sleep(0.3)

            round_start = time.time()
            _log_event(
                db,
                experiment_id,
                round_num,
                "Coordinator",
                f"Round {round_num:02d}: Distributing global model weights (v0.{round_num}.0) to {len(clients)} nodes.",
            )
            event_hub.publish(
                experiment_id,
                {
                    "type": "round_phase",
                    "round": round_num,
                    "phase": "distributing",
                    "event": "GLOBAL_MODEL_DISTRIBUTED",
                    "model_version": f"v0.{round_num - 1}.0",
                    "participating_nodes": len(clients),
                },
            )
            time.sleep(0.7)

            # Re-check active/enabled nodes each round for fault-tolerant dropout handling
            active_clients = []
            for client in clients:
                h_check = db.query(Hospital).filter(Hospital.id == client.hospital_id).first()
                if h_check and h_check.is_enabled and h_check.status != "failed":
                    h_check.status = "training"
                    h_check.last_communication = datetime.now(timezone.utc)
                    active_clients.append(client)
                else:
                    _log_event(
                        db,
                        experiment_id,
                        round_num,
                        client.hospital_name,
                        f"Round {round_num:02d}: Node {client.hospital_name} offline/failed; continuing federation with remaining active nodes.",
                        level="WARN",
                    )
            db.commit()

            if not active_clients:
                exp.status = "failed"
                db.commit()
                _log_event(db, experiment_id, round_num, "Coordinator", "All hospital nodes disconnected.", level="ERROR")
                event_hub.publish(experiment_id, {"type": "status", "status": "failed"})
                return

            global_params = [val.detach().cpu().numpy() for _, val in global_model.state_dict().items()]
            client_results = []
            total_samples = 0

            event_hub.publish(
                experiment_id,
                {
                    "type": "round_phase",
                    "round": round_num,
                    "phase": "local_training",
                    "event": "LOCAL_TRAINING_STARTED",
                },
            )

            for client in active_clients:
                updated_params, n_samples, local_metrics = client.fit(global_params, {"round": round_num})
                total_samples += n_samples
                client_results.append((client, updated_params, n_samples, local_metrics))

                node_rec = (
                    db.query(ExperimentNode)
                    .filter(
                        ExperimentNode.experiment_id == experiment_id,
                        ExperimentNode.hospital_id == client.hospital_id,
                    )
                    .first()
                )
                if node_rec:
                    node_rec.node_status = "completed_round"
                    node_rec.samples_trained = n_samples
                    node_rec.local_accuracy = round(local_metrics["accuracy"], 4)
                    node_rec.local_loss = round(local_metrics["loss"], 4)
                    node_rec.last_update = datetime.now(timezone.utc)

                h = hosp_map[client.hospital_id]
                h.training_progress = round((round_num / exp.total_rounds) * 100.0, 1)
                h.model_version = f"v0.{round_num}.0"
                h.last_communication = datetime.now(timezone.utc)
                db.commit()

                event_hub.publish(
                    experiment_id,
                    {
                        "type": "node_event",
                        "experiment_id": f"EXP-{experiment_id:03d}",
                        "round": round_num,
                        "event": "LOCAL_TRAINING_COMPLETED",
                        "hospital_id": client.hospital_id,
                        "node_identifier": client.node_identifier,
                        "status": "completed",
                        "metrics": {
                            "training_loss": round(local_metrics["loss"], 4),
                            "local_accuracy": round(local_metrics["accuracy"], 4),
                            "samples_processed": n_samples,
                        },
                    },
                )

                _log_event(
                    db,
                    experiment_id,
                    round_num,
                    client.hospital_name,
                    f"Round {round_num:02d}: Local training completed on {client.hospital_name} "
                    f"(acc={local_metrics['accuracy']:.3f}, loss={local_metrics['loss']:.3f}).",
                )

            time.sleep(0.5)
            event_hub.publish(
                experiment_id,
                {
                    "type": "round_phase",
                    "round": round_num,
                    "phase": "uploading",
                    "event": "MODEL_UPDATE_SENT",
                    "dp_enabled": dp_enabled,
                    "secagg_enabled": secagg_enabled,
                },
            )
            time.sleep(0.8)

            # Weighted FedAvg with optional Secure Aggregation pairwise masking
            aggregated_state: Dict[str, torch.Tensor] = {
                k: torch.zeros_like(v, dtype=torch.float32) for k, v in global_model.state_dict().items()
            }

            active_ids = [c.hospital_id for c, _, _, _ in client_results]
            for client, updated_params, n_samples, _ in client_results:
                weight = n_samples / max(total_samples, 1)
                weighted_state = {
                    k: torch.tensor(arr, dtype=torch.float32) * weight
                    for k, arr in zip(keys, updated_params)
                }
                if secagg_enabled:
                    weighted_state = apply_pairwise_secagg_mask(
                        weighted_state=weighted_state,
                        node_id=client.hospital_id,
                        participating_node_ids=active_ids,
                        round_number=round_num,
                        session_salt=session_salt,
                    )
                for k in keys:
                    aggregated_state[k].add_(weighted_state[k])

            if secagg_enabled:
                _log_event(
                    db,
                    experiment_id,
                    round_num,
                    "SecureAgg",
                    f"Round {round_num:02d}: Protected updates received from {len(clients)} participating nodes; pairwise masks cancelled.",
                )

            global_model.load_state_dict(aggregated_state, strict=True)
            _log_event(
                db,
                experiment_id,
                round_num,
                "Coordinator",
                f"Round {round_num:02d}: Federated averaging (FedAvg) completed.",
            )

            event_hub.publish(
                experiment_id,
                {
                    "type": "round_phase",
                    "round": round_num,
                    "phase": "aggregating",
                    "event": "FEDERATED_AGGREGATION_COMPLETED",
                    "updates_aggregated": len(clients),
                    "total_samples": total_samples,
                    "model_version": f"v0.{round_num}.0",
                },
            )
            time.sleep(0.7)

            # Privacy accountant step
            eps_spent = 0.0
            if dp_enabled:
                avg_steps = max(1, int(np.mean([m["steps"] for _, _, _, m in client_results])))
                eps_spent = round(accountant.step(steps=avg_steps), 4)
                if privacy:
                    privacy.epsilon = eps_spent
                    privacy.mechanism_status = "Active (DP-SGD + RDP Accountant)"
                    db.commit()

            # Evaluate global model on held-out test set
            eval_res = evaluate_global_model(global_model)
            round_duration = round(time.time() - round_start, 2)

            tr = TrainingRound(
                experiment_id=experiment_id,
                round_number=round_num,
                global_accuracy=eval_res["accuracy"],
                global_loss=eval_res["loss"],
                val_accuracy=eval_res["accuracy"],
                val_loss=eval_res["loss"],
                precision=eval_res["precision"],
                recall=eval_res["recall"],
                f1_score=eval_res["f1_score"],
                roc_auc=eval_res["roc_auc"],
                participating_nodes=len(clients),
                duration=round_duration,
                epsilon_spent=eps_spent,
            )
            db.add(tr)

            exp.current_round = round_num
            exp.global_accuracy = eval_res["accuracy"]
            exp.global_loss = eval_res["loss"]

            # Save model checkpoint
            ckpt_path = os.path.join(settings.MODELS_DIR, f"exp_{experiment_id}_round_{round_num}.pt")
            torch.save(global_model.state_dict(), ckpt_path)
            mv = ModelVersion(
                experiment_id=experiment_id,
                version=f"v0.{round_num}.0",
                model_location=ckpt_path,
                evaluation_metrics={
                    "accuracy": eval_res["accuracy"],
                    "loss": eval_res["loss"],
                    "precision": eval_res["precision"],
                    "recall": eval_res["recall"],
                    "f1_score": eval_res["f1_score"],
                    "roc_auc": eval_res["roc_auc"],
                },
                confusion_matrix=eval_res["confusion_matrix"],
                roc_curve=eval_res["roc_curve"],
                pr_curve=eval_res["pr_curve"],
            )
            db.add(mv)
            db.commit()

            event_hub.publish(
                experiment_id,
                {
                    "type": "round_complete",
                    "event": "GLOBAL_MODEL_UPDATED",
                    "round_number": round_num,
                    "total_rounds": exp.total_rounds,
                    "model_version": f"v0.{round_num}.0",
                    "global_accuracy": eval_res["accuracy"],
                    "global_loss": eval_res["loss"],
                    "precision": eval_res["precision"],
                    "recall": eval_res["recall"],
                    "f1_score": eval_res["f1_score"],
                    "roc_auc": eval_res["roc_auc"],
                    "epsilon_spent": eps_spent,
                    "duration": round_duration,
                    "participating_nodes": len(clients),
                },
            )

        for h in hospitals:
            h.status = "active"
            h.last_communication = datetime.now(timezone.utc)
        exp.status = "completed"
        exp.completed_at = datetime.now(timezone.utc)
        db.commit()

        _log_event(
            db,
            experiment_id,
            exp.total_rounds,
            "Coordinator",
            f"Experiment completed. Final Global Accuracy: {exp.global_accuracy:.2%}, ROC-AUC: {eval_res['roc_auc']:.4f}.",
        )
        event_hub.publish(experiment_id, {"type": "status", "status": "completed"})
    except Exception as exc:
        exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
        if exp:
            exp.status = "failed"
            db.commit()
        _log_event(db, experiment_id, 0, "Coordinator", f"Training failed: {exc}", level="ERROR")
        event_hub.publish(experiment_id, {"type": "status", "status": "failed", "error": str(exc)})
    finally:
        db.close()


def start_experiment_async(experiment_id: int) -> None:
    _controllers[experiment_id] = ExperimentController()
    _executor.submit(_run_federated_training, experiment_id)


def pause_experiment(experiment_id: int) -> bool:
    ctrl = _controllers.get(experiment_id)
    if ctrl:
        ctrl.pause_event.clear()
        return True
    return False


def resume_experiment(experiment_id: int) -> bool:
    ctrl = _controllers.get(experiment_id)
    if ctrl:
        ctrl.pause_event.set()
        return True
    return False


def stop_experiment(experiment_id: int) -> bool:
    ctrl = _controllers.get(experiment_id)
    if ctrl:
        ctrl.stop_event.set()
        ctrl.pause_event.set()
        return True
    return False
