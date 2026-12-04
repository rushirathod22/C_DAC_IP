from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AuditLog, Experiment
from app.reports import generate_csv_report, generate_pdf_report

router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.get("")
def list_reports(db: Session = Depends(get_db)):
    experiments = db.query(Experiment).order_by(Experiment.created_at.desc()).all()
    return [
        {
            "experiment_id": e.id,
            "experiment_name": e.experiment_name,
            "model_architecture": e.model_architecture,
            "status": e.status,
            "total_rounds": e.total_rounds,
            "current_round": e.current_round,
            "global_accuracy": e.global_accuracy,
            "global_loss": e.global_loss,
            "created_at": e.created_at,
            "completed_at": e.completed_at,
        }
        for e in experiments
    ]


@router.get("/{experiment_id}/download")
def download_report(
    experiment_id: int,
    format: str = Query(default="pdf", pattern="^(pdf|csv)$"),
    db: Session = Depends(get_db),
):
    try:
        if format == "csv":
            path = generate_csv_report(db, experiment_id)
            media_type = "text/csv"
            filename = f"clinifed_experiment_{experiment_id}.csv"
        else:
            path = generate_pdf_report(db, experiment_id)
            media_type = "application/pdf"
            filename = f"clinifed_experiment_{experiment_id}.pdf"
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    return FileResponse(path=path, media_type=media_type, filename=filename)


@router.get("/audit-logs")
def get_audit_logs(db: Session = Depends(get_db)):
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(100).all()
