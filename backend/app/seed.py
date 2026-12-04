import os
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.config import settings
from app.models import AuditLog, Dataset, Hospital, User


def seed_initial_data(db: Session) -> None:
    if db.query(User).count() == 0:
        demo_users = [
            User(
                name="Dr. Elena Vance",
                email="researcher@clinifed.ai",
                password_hash=hash_password("clinifed123"),
                role="Researcher",
                organization="Clinifed Research Network",
            ),
            User(
                name="Marcus Chen",
                email="admin@clinifed.ai",
                password_hash=hash_password("clinifed123"),
                role="Platform Administrator",
                organization="Clinifed Core Systems",
            ),
            User(
                name="Dr. Priya Nair",
                email="hospital@clinifed.ai",
                password_hash=hash_password("clinifed123"),
                role="Hospital Administrator",
                organization="Apollo Node",
            ),
        ]
        db.add_all(demo_users)
        db.commit()

    dataset = db.query(Dataset).filter(Dataset.dataset_name == "Chest X-Ray Pneumonia (Real Partitioned)").first()
    if not dataset:
        dataset = Dataset(
            dataset_name="Chest X-Ray Pneumonia (Real Partitioned)",
            dataset_type="Chest X-Ray (Binary: NORMAL / PNEUMONIA)",
            total_samples=5840,
            class_distribution={"NORMAL": 1575, "PNEUMONIA": 4265},
            train_val_test_split={"train": 0.89, "val": 0.0, "test": 0.11},
            storage_location=os.path.join(settings.HOSPITAL_NODES_DIR, "chest_xray_partitions"),
            validated=True,
            description=(
                "Real pediatric Chest X-Ray radiographs (5,216 train images partitioned non-IID across "
                "4 isolated hospital nodes + 624 held-out test images). Raw images remain strictly "
                "inside each hospital node's local directory."
            ),
        )
        db.add(dataset)
        db.commit()
        db.refresh(dataset)

    if db.query(Hospital).count() == 0:
        hospitals = [
            Hospital(
                hospital_name="Apollo Node",
                node_identifier="hospital-node-1",
                status="active",
                is_enabled=True,
                dataset_id=dataset.id,
                distribution_label="Dataset A (500 Normal / 650 Pneumonia)",
                local_samples=1150,
                model_version="v0.1.0",
                training_progress=0.0,
                privacy_config={"dp_enabled": True, "secagg_enabled": True, "local_storage_isolated": True},
            ),
            Hospital(
                hospital_name="CityCare Node",
                node_identifier="hospital-node-2",
                status="active",
                is_enabled=True,
                dataset_id=dataset.id,
                distribution_label="Dataset B (200 Normal / 1,250 Pneumonia)",
                local_samples=1450,
                model_version="v0.1.0",
                training_progress=0.0,
                privacy_config={"dp_enabled": True, "secagg_enabled": True, "local_storage_isolated": True},
            ),
            Hospital(
                hospital_name="Metro Health",
                node_identifier="hospital-node-3",
                status="active",
                is_enabled=True,
                dataset_id=dataset.id,
                distribution_label="Dataset C (441 Normal / 1,375 Pneumonia)",
                local_samples=1816,
                model_version="v0.1.0",
                training_progress=0.0,
                privacy_config={"dp_enabled": True, "secagg_enabled": True, "local_storage_isolated": True},
            ),
            Hospital(
                hospital_name="Research Center",
                node_identifier="hospital-node-4",
                status="active",
                is_enabled=True,
                dataset_id=dataset.id,
                distribution_label="Dataset D (200 Normal / 600 Pneumonia)",
                local_samples=800,
                model_version="v0.1.0",
                training_progress=0.0,
                privacy_config={"dp_enabled": True, "secagg_enabled": True, "local_storage_isolated": True},
            ),
        ]
        db.add_all(hospitals)
        db.commit()

        for h in hospitals:
            node_dir = os.path.join(settings.HOSPITAL_NODES_DIR, h.node_identifier, "data")
            os.makedirs(node_dir, exist_ok=True)

        db.add(
            AuditLog(
                user_id=None,
                action="NETWORK_INITIALIZED",
                metadata_json={"nodes": [h.node_identifier for h in hospitals], "dataset_id": dataset.id},
            )
        )
        db.commit()
