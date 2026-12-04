from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.ml.datasets import ensure_hospital_partition
from app.models import AuditLog, Hospital, User
from app.schemas import HospitalCreate, HospitalOut, HospitalUpdate

router = APIRouter(prefix="/api/hospitals", tags=["Hospitals"])


@router.get("", response_model=List[HospitalOut])
def list_hospitals(db: Session = Depends(get_db)):
    return db.query(Hospital).order_by(Hospital.id.asc()).all()


@router.post("", response_model=HospitalOut, status_code=status.HTTP_201_CREATED)
def create_hospital(
    payload: HospitalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if db.query(Hospital).filter(Hospital.node_identifier == payload.node_identifier).first():
        raise HTTPException(status_code=400, detail="Node identifier already exists")

    hospital = Hospital(
        hospital_name=payload.hospital_name,
        node_identifier=payload.node_identifier,
        dataset_id=payload.dataset_id,
        distribution_label=payload.distribution_label,
        local_samples=payload.local_samples,
        is_enabled=payload.is_enabled,
        status="active" if payload.is_enabled else "offline",
        privacy_config=payload.privacy_config,
    )
    db.add(hospital)
    db.commit()
    db.refresh(hospital)

    ensure_hospital_partition(
        node_identifier=hospital.node_identifier,
        num_samples=hospital.local_samples,
        pathology_ratio=0.45,
        seed=abs(hash(hospital.node_identifier)) % 10000,
    )

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="HOSPITAL_NODE_ADDED",
            metadata_json={"hospital_id": hospital.id, "node_identifier": hospital.node_identifier},
        )
    )
    db.commit()
    return hospital


@router.get("/{hospital_id}", response_model=HospitalOut)
def get_hospital(hospital_id: int, db: Session = Depends(get_db)):
    hospital = db.query(Hospital).filter(Hospital.id == hospital_id).first()
    if not hospital:
        raise HTTPException(status_code=404, detail="Hospital node not found")
    return hospital


@router.patch("/{hospital_id}", response_model=HospitalOut)
def update_hospital(
    hospital_id: int,
    payload: HospitalUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    hospital = db.query(Hospital).filter(Hospital.id == hospital_id).first()
    if not hospital:
        raise HTTPException(status_code=404, detail="Hospital node not found")

    update_data = payload.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(hospital, k, v)
    if "is_enabled" in update_data and "status" not in update_data:
        hospital.status = "active" if hospital.is_enabled else "offline"
    hospital.last_communication = datetime.now(timezone.utc)

    db.commit()
    db.refresh(hospital)
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="HOSPITAL_NODE_UPDATED",
            metadata_json={"hospital_id": hospital.id, "changes": update_data},
        )
    )
    db.commit()
    return hospital


@router.delete("/{hospital_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_hospital(
    hospital_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    hospital = db.query(Hospital).filter(Hospital.id == hospital_id).first()
    if not hospital:
        raise HTTPException(status_code=404, detail="Hospital node not found")
    db.delete(hospital)
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="HOSPITAL_NODE_REMOVED",
            metadata_json={"hospital_id": hospital_id},
        )
    )
    db.commit()
