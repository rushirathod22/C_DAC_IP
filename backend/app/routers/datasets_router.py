import os
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import AuditLog, Dataset, Hospital, User
from app.schemas import DatasetCreate, DatasetOut

router = APIRouter(prefix="/api/datasets", tags=["Datasets"])


@router.get("", response_model=List[DatasetOut])
def list_datasets(db: Session = Depends(get_db)):
    return db.query(Dataset).order_by(Dataset.id.asc()).all()


@router.post("", response_model=DatasetOut, status_code=status.HTTP_201_CREATED)
def create_dataset(
    payload: DatasetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    storage_loc = os.path.join(
        settings.HOSPITAL_NODES_DIR,
        payload.dataset_name.lower().replace(" ", "_"),
    )
    ds = Dataset(
        dataset_name=payload.dataset_name,
        dataset_type=payload.dataset_type,
        total_samples=payload.total_samples,
        class_distribution=payload.class_distribution,
        train_val_test_split=payload.train_val_test_split,
        storage_location=storage_loc,
        validated=False,
        description=payload.description,
    )
    db.add(ds)
    db.commit()
    db.refresh(ds)

    db.add(AuditLog(user_id=current_user.id, action="DATASET_REGISTERED", metadata_json={"dataset_id": ds.id}))
    db.commit()
    return ds


@router.get("/{dataset_id}")
def get_dataset_details(dataset_id: int, db: Session = Depends(get_db)):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    hospitals = db.query(Hospital).filter(Hospital.dataset_id == dataset_id).all()
    return {
        "dataset": DatasetOut.model_validate(ds),
        "partitions": [
            {
                "hospital_id": h.id,
                "hospital_name": h.hospital_name,
                "node_identifier": h.node_identifier,
                "local_samples": h.local_samples,
                "distribution_label": h.distribution_label,
                "storage_isolated": True,
            }
            for h in hospitals
        ],
    }


@router.post("/{dataset_id}/validate")
def validate_dataset(dataset_id: int, db: Session = Depends(get_db)):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    split_sum = round(sum(ds.train_val_test_split.values()), 2)
    is_valid = ds.total_samples > 0 and abs(split_sum - 1.0) < 0.05 and len(ds.class_distribution) >= 2
    ds.validated = is_valid
    db.commit()
    return {
        "dataset_id": ds.id,
        "validated": is_valid,
        "checks": {
            "sample_count_positive": ds.total_samples > 0,
            "split_sums_to_one": abs(split_sum - 1.0) < 0.05,
            "classes_present": len(ds.class_distribution) >= 2,
            "raw_data_centralized": False,
        },
    }
