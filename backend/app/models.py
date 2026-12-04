from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(50), default="Researcher", nullable=False)
    organization = Column(String(160), default="Clinifed Research Network")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(Integer, primary_key=True, index=True)
    dataset_name = Column(String(160), nullable=False)
    dataset_type = Column(String(80), nullable=False)
    total_samples = Column(Integer, default=0)
    class_distribution = Column(JSON, default=dict)
    train_val_test_split = Column(JSON, default=lambda: {"train": 0.7, "val": 0.15, "test": 0.15})
    storage_location = Column(String(300), nullable=False)
    validated = Column(Boolean, default=True)
    description = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    hospital_name = Column(String(160), nullable=False)
    node_identifier = Column(String(80), unique=True, index=True, nullable=False)
    status = Column(String(40), default="active")  # active, training, offline, failed
    is_enabled = Column(Boolean, default=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=True)
    distribution_label = Column(String(80), default="Dataset A")
    local_samples = Column(Integer, default=0)
    model_version = Column(String(40), default="v0.1.0")
    training_progress = Column(Float, default=0.0)
    last_communication = Column(DateTime(timezone=True), default=utcnow)
    privacy_config = Column(
        JSON,
        default=lambda: {
            "dp_enabled": True,
            "secagg_enabled": True,
            "local_storage_isolated": True,
        },
    )
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Experiment(Base):
    __tablename__ = "experiments"

    id = Column(Integer, primary_key=True, index=True)
    experiment_name = Column(String(200), nullable=False)
    model_architecture = Column(String(80), default="ClinifedCNN")
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False)
    total_rounds = Column(Integer, default=5)
    current_round = Column(Integer, default=0)
    local_epochs = Column(Integer, default=2)
    batch_size = Column(Integer, default=32)
    learning_rate = Column(Float, default=0.001)
    optimizer = Column(String(40), default="Adam")
    aggregation_strategy = Column(String(40), default="FedAvg")
    status = Column(String(40), default="created")  # created, running, paused, stopped, completed, failed
    global_accuracy = Column(Float, default=0.0)
    global_loss = Column(Float, default=0.0)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    privacy_config = relationship("PrivacyConfiguration", back_populates="experiment", uselist=False)
    rounds = relationship("TrainingRound", back_populates="experiment", order_by="TrainingRound.round_number")
    nodes = relationship("ExperimentNode", back_populates="experiment")
    model_versions = relationship("ModelVersion", back_populates="experiment")


class ExperimentNode(Base):
    __tablename__ = "experiment_nodes"

    id = Column(Integer, primary_key=True, index=True)
    experiment_id = Column(Integer, ForeignKey("experiments.id"), nullable=False)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    local_epochs = Column(Integer, default=2)
    node_status = Column(String(40), default="pending")
    samples_trained = Column(Integer, default=0)
    local_accuracy = Column(Float, default=0.0)
    local_loss = Column(Float, default=0.0)
    last_update = Column(DateTime(timezone=True), default=utcnow)

    experiment = relationship("Experiment", back_populates="nodes")
    hospital = relationship("Hospital")


class TrainingRound(Base):
    __tablename__ = "training_rounds"

    id = Column(Integer, primary_key=True, index=True)
    experiment_id = Column(Integer, ForeignKey("experiments.id"), nullable=False)
    round_number = Column(Integer, nullable=False)
    global_accuracy = Column(Float, default=0.0)
    global_loss = Column(Float, default=0.0)
    val_accuracy = Column(Float, default=0.0)
    val_loss = Column(Float, default=0.0)
    precision = Column(Float, default=0.0)
    recall = Column(Float, default=0.0)
    f1_score = Column(Float, default=0.0)
    roc_auc = Column(Float, default=0.0)
    participating_nodes = Column(Integer, default=0)
    duration = Column(Float, default=0.0)
    epsilon_spent = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    experiment = relationship("Experiment", back_populates="rounds")


class PrivacyConfiguration(Base):
    __tablename__ = "privacy_configurations"

    id = Column(Integer, primary_key=True, index=True)
    experiment_id = Column(Integer, ForeignKey("experiments.id"), unique=True, nullable=False)
    differential_privacy_enabled = Column(Boolean, default=True)
    secure_aggregation_enabled = Column(Boolean, default=True)
    clipping_norm = Column(Float, default=1.0)
    noise_multiplier = Column(Float, default=0.8)
    epsilon = Column(Float, default=0.0)
    delta = Column(Float, default=1e-5)
    mechanism_status = Column(String(80), default="Configured")

    experiment = relationship("Experiment", back_populates="privacy_config")


class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(Integer, primary_key=True, index=True)
    experiment_id = Column(Integer, ForeignKey("experiments.id"), nullable=False)
    version = Column(String(40), nullable=False)
    model_location = Column(String(300), nullable=False)
    evaluation_metrics = Column(JSON, default=dict)
    confusion_matrix = Column(JSON, default=list)
    roc_curve = Column(JSON, default=list)
    pr_curve = Column(JSON, default=list)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    experiment = relationship("Experiment", back_populates="model_versions")


class BenchmarkResult(Base):
    __tablename__ = "benchmark_results"

    id = Column(Integer, primary_key=True, index=True)
    experiment_id = Column(Integer, ForeignKey("experiments.id"), nullable=False)
    approach = Column(String(80), nullable=False)  # Single Hospital, Independent Local, Federated Learning
    hospital_name = Column(String(160), default="Global Network")
    accuracy = Column(Float, default=0.0)
    precision = Column(Float, default=0.0)
    recall = Column(Float, default=0.0)
    f1_score = Column(Float, default=0.0)
    roc_auc = Column(Float, default=0.0)
    training_time = Column(Float, default=0.0)
    comm_overhead_mb = Column(Float, default=0.0)
    data_centralized = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String(160), nullable=False)
    timestamp = Column(DateTime(timezone=True), default=utcnow)
    metadata_json = Column(JSON, default=dict)


class ExperimentLog(Base):
    __tablename__ = "experiment_logs"

    id = Column(Integer, primary_key=True, index=True)
    experiment_id = Column(Integer, ForeignKey("experiments.id"), nullable=False)
    round_number = Column(Integer, default=0)
    level = Column(String(20), default="INFO")
    source = Column(String(80), default="Coordinator")
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
