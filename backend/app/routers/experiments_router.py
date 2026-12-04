import asyncio
import io
import os
from typing import List

import torch
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, WebSocket, WebSocketDisconnect, status
from PIL import Image
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.ml.benchmark import run_benchmark_suite
from app.ml.datasets import preprocess_xray_pil
from app.ml.explainability import generate_gradcam_overlay
from app.ml.fl_engine import (
    event_hub,
    pause_experiment,
    resume_experiment,
    start_experiment_async,
    stop_experiment,
)
from app.ml.models import build_model
from app.models import (
    AuditLog,
    BenchmarkResult,
    Experiment,
    ExperimentLog,
    ExperimentNode,
    Hospital,
    ModelVersion,
    PrivacyConfiguration,
    TrainingRound,
    User,
)
from app.schemas import ExperimentCreate, ExperimentOut

router = APIRouter(prefix="/api/experiments", tags=["Experiments"])


@router.get("", response_model=List[ExperimentOut])
def list_experiments(db: Session = Depends(get_db)):
    return db.query(Experiment).order_by(Experiment.created_at.desc()).all()


@router.post("", response_model=ExperimentOut, status_code=status.HTTP_201_CREATED)
def create_experiment(
    payload: ExperimentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    hospitals = db.query(Hospital).filter(Hospital.id.in_(payload.hospital_ids)).all()
    if not hospitals:
        raise HTTPException(status_code=400, detail="Select at least one valid hospital node")

    exp = Experiment(
        experiment_name=payload.experiment_name,
        model_architecture=payload.model_architecture,
        dataset_id=payload.dataset_id,
        total_rounds=payload.total_rounds,
        local_epochs=payload.local_epochs,
        batch_size=payload.batch_size,
        learning_rate=payload.learning_rate,
        optimizer=payload.optimizer,
        aggregation_strategy=payload.aggregation_strategy,
        status="created",
        created_by=current_user.id,
    )
    db.add(exp)
    db.commit()
    db.refresh(exp)

    priv = PrivacyConfiguration(
        experiment_id=exp.id,
        differential_privacy_enabled=payload.differential_privacy_enabled,
        secure_aggregation_enabled=payload.secure_aggregation_enabled,
        clipping_norm=payload.clipping_norm,
        noise_multiplier=payload.noise_multiplier,
        delta=payload.delta,
        epsilon=0.0,
        mechanism_status="Configured",
    )
    db.add(priv)

    for h in hospitals:
        db.add(
            ExperimentNode(
                experiment_id=exp.id,
                hospital_id=h.id,
                local_epochs=payload.local_epochs,
                node_status="pending",
                samples_trained=h.local_samples,
            )
        )

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="EXPERIMENT_CREATED",
            metadata_json={"experiment_id": exp.id, "name": exp.experiment_name, "hospitals": payload.hospital_ids},
        )
    )
    db.commit()
    return exp


@router.get("/{experiment_id}")
def get_experiment(experiment_id: int, db: Session = Depends(get_db)):
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    nodes = (
        db.query(ExperimentNode, Hospital)
        .join(Hospital, ExperimentNode.hospital_id == Hospital.id)
        .filter(ExperimentNode.experiment_id == experiment_id)
        .all()
    )
    latest_mv = (
        db.query(ModelVersion)
        .filter(ModelVersion.experiment_id == experiment_id)
        .order_by(ModelVersion.id.desc())
        .first()
    )
    all_mvs = (
        db.query(ModelVersion)
        .filter(ModelVersion.experiment_id == experiment_id)
        .order_by(ModelVersion.id.asc())
        .all()
    )
    return {
        "experiment": ExperimentOut.model_validate(exp),
        "privacy": exp.privacy_config,
        "nodes": [
            {
                "id": en.id,
                "hospital_id": h.id,
                "hospital_name": h.hospital_name,
                "node_identifier": h.node_identifier,
                "node_status": en.node_status,
                "samples_trained": en.samples_trained,
                "local_accuracy": en.local_accuracy,
                "local_loss": en.local_loss,
                "last_update": en.last_update,
            }
            for en, h in nodes
        ],
        "latest_model": latest_mv,
        "model_versions": [
            {"id": mv.id, "version": mv.version, "metrics": mv.evaluation_metrics, "created_at": mv.created_at}
            for mv in all_mvs
        ],
    }


@router.post("/{experiment_id}/start")
def start_experiment(experiment_id: int, db: Session = Depends(get_db)):
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    if exp.status == "running":
        return {"status": "already_running", "experiment_id": experiment_id}
    start_experiment_async(experiment_id)
    return {"status": "started", "experiment_id": experiment_id}


@router.post("/{experiment_id}/pause")
def pause_exp(experiment_id: int, db: Session = Depends(get_db)):
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    ok = pause_experiment(experiment_id)
    if ok:
        exp.status = "paused"
        db.commit()
        event_hub.publish(experiment_id, {"type": "status", "status": "paused"})
    return {"status": "paused" if ok else "not_running"}


@router.post("/{experiment_id}/resume")
def resume_exp(experiment_id: int, db: Session = Depends(get_db)):
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    ok = resume_experiment(experiment_id)
    if ok:
        exp.status = "running"
        db.commit()
        event_hub.publish(experiment_id, {"type": "status", "status": "running"})
    return {"status": "running" if ok else "not_paused"}


@router.post("/{experiment_id}/stop")
def stop_exp(experiment_id: int, db: Session = Depends(get_db)):
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    ok = stop_experiment(experiment_id)
    if ok:
        exp.status = "stopped"
        db.commit()
        event_hub.publish(experiment_id, {"type": "status", "status": "stopped"})
    return {"status": "stopped" if ok else "not_running"}


@router.get("/{experiment_id}/rounds")
def get_rounds(experiment_id: int, db: Session = Depends(get_db)):
    return (
        db.query(TrainingRound)
        .filter(TrainingRound.experiment_id == experiment_id)
        .order_by(TrainingRound.round_number.asc())
        .all()
    )


@router.get("/{experiment_id}/metrics")
def get_metrics(experiment_id: int, db: Session = Depends(get_db)):
    rounds = (
        db.query(TrainingRound)
        .filter(TrainingRound.experiment_id == experiment_id)
        .order_by(TrainingRound.round_number.asc())
        .all()
    )
    latest_mv = (
        db.query(ModelVersion)
        .filter(ModelVersion.experiment_id == experiment_id)
        .order_by(ModelVersion.id.desc())
        .first()
    )
    return {
        "rounds": rounds,
        "evaluation": latest_mv.evaluation_metrics if latest_mv else {},
        "confusion_matrix": latest_mv.confusion_matrix if latest_mv else [[0, 0], [0, 0]],
        "roc_curve": latest_mv.roc_curve if latest_mv else [],
        "pr_curve": latest_mv.pr_curve if latest_mv else [],
    }


@router.get("/{experiment_id}/logs")
def get_logs(experiment_id: int, db: Session = Depends(get_db)):
    return (
        db.query(ExperimentLog)
        .filter(ExperimentLog.experiment_id == experiment_id)
        .order_by(ExperimentLog.id.asc())
        .all()
    )


@router.get("/{experiment_id}/privacy")
def get_privacy(experiment_id: int, db: Session = Depends(get_db)):
    priv = db.query(PrivacyConfiguration).filter(PrivacyConfiguration.experiment_id == experiment_id).first()
    if not priv:
        raise HTTPException(status_code=404, detail="Privacy configuration not found")
    return priv


@router.get("/{experiment_id}/privacy/accountant")
def get_privacy_accountant(experiment_id: int, db: Session = Depends(get_db)):
    rounds = (
        db.query(TrainingRound)
        .filter(TrainingRound.experiment_id == experiment_id)
        .order_by(TrainingRound.round_number.asc())
        .all()
    )
    priv = db.query(PrivacyConfiguration).filter(PrivacyConfiguration.experiment_id == experiment_id).first()
    return {
        "config": priv,
        "history": [
            {"round_number": r.round_number, "epsilon_spent": r.epsilon_spent, "delta": priv.delta if priv else 1e-5}
            for r in rounds
        ],
    }


@router.post("/{experiment_id}/benchmark")
def trigger_benchmark(experiment_id: int, db: Session = Depends(get_db)):
    results = run_benchmark_suite(db, experiment_id)
    if not results:
        raise HTTPException(status_code=400, detail="Unable to run benchmark for this experiment")
    return results


@router.get("/{experiment_id}/benchmark")
def get_benchmark(experiment_id: int, db: Session = Depends(get_db)):
    return db.query(BenchmarkResult).filter(BenchmarkResult.experiment_id == experiment_id).all()


@router.post("/{experiment_id}/predict")
async def predict_xray(
    experiment_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    latest_mv = (
        db.query(ModelVersion)
        .filter(ModelVersion.experiment_id == experiment_id)
        .order_by(ModelVersion.id.desc())
        .first()
    )
    if not latest_mv or not os.path.exists(latest_mv.model_location):
        raise HTTPException(status_code=400, detail="No trained global model checkpoint available yet")

    raw_bytes = await file.read()
    try:
        img = Image.open(io.BytesIO(raw_bytes))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid image file")

    tensor = preprocess_xray_pil(img).unsqueeze(0)  # (1, 1, 64, 64)
    model = build_model(exp.model_architecture)
    model.load_state_dict(torch.load(latest_mv.model_location, map_location="cpu", weights_only=True))
    model.eval()

    with torch.no_grad():
        logits = model(tensor)
        probs = torch.softmax(logits, dim=1)[0].tolist()

    pred_idx = 1 if probs[1] >= probs[0] else 0
    gradcam_b64 = generate_gradcam_overlay(model, tensor, img, target_class=pred_idx)
    return {
        "experiment_id": experiment_id,
        "model_version": latest_mv.version,
        "prediction": "PNEUMONIA" if pred_idx == 1 else "NORMAL",
        "confidence": round(probs[pred_idx], 4),
        "probabilities": {
            "NORMAL": round(probs[0], 4),
            "PNEUMONIA": round(probs[1], 4),
        },
        "gradcam_base64": gradcam_b64,
        "disclaimer": "Research prototype prediction only — not for clinical diagnosis.",
    }


@router.websocket("/ws/{experiment_id}")
async def experiment_ws(websocket: WebSocket, experiment_id: int):
    await websocket.accept()
    event_hub.set_loop(asyncio.get_running_loop())
    queue = event_hub.subscribe(experiment_id)
    try:
        while True:
            event = await queue.get()
            await websocket.send_json(event)
    except WebSocketDisconnect:
        event_hub.unsubscribe(experiment_id, queue)
    except Exception:
        event_hub.unsubscribe(experiment_id, queue)
