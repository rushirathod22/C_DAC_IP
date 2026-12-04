from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: str = "Researcher"
    organization: str = "Clinifed Research Network"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    organization: str
    created_at: datetime

    class Config:
        from_attributes = True


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class HospitalCreate(BaseModel):
    hospital_name: str
    node_identifier: str
    dataset_id: Optional[int] = None
    distribution_label: str = "Dataset A"
    local_samples: int = 1000
    is_enabled: bool = True
    privacy_config: Dict[str, Any] = {
        "dp_enabled": True,
        "secagg_enabled": True,
        "local_storage_isolated": True,
    }


class HospitalUpdate(BaseModel):
    hospital_name: Optional[str] = None
    status: Optional[str] = None
    is_enabled: Optional[bool] = None
    dataset_id: Optional[int] = None
    distribution_label: Optional[str] = None
    local_samples: Optional[int] = None
    privacy_config: Optional[Dict[str, Any]] = None


class HospitalOut(BaseModel):
    id: int
    hospital_name: str
    node_identifier: str
    status: str
    is_enabled: bool
    dataset_id: Optional[int]
    distribution_label: str
    local_samples: int
    model_version: str
    training_progress: float
    last_communication: datetime
    privacy_config: Dict[str, Any]
    created_at: datetime

    class Config:
        from_attributes = True


class DatasetCreate(BaseModel):
    dataset_name: str
    dataset_type: str = "Chest X-Ray"
    total_samples: int = 9000
    class_distribution: Dict[str, int] = {"Normal": 5400, "Pneumonia": 3600}
    train_val_test_split: Dict[str, float] = {"train": 0.7, "val": 0.15, "test": 0.15}
    description: str = ""


class DatasetOut(BaseModel):
    id: int
    dataset_name: str
    dataset_type: str
    total_samples: int
    class_distribution: Dict[str, int]
    train_val_test_split: Dict[str, float]
    storage_location: str
    validated: bool
    description: str
    created_at: datetime

    class Config:
        from_attributes = True


class ExperimentCreate(BaseModel):
    experiment_name: str
    model_architecture: str = "ClinifedCNN"
    dataset_id: int
    hospital_ids: List[int]
    total_rounds: int = Field(default=5, ge=1, le=50)
    local_epochs: int = Field(default=2, ge=1, le=20)
    batch_size: int = Field(default=32, ge=8, le=256)
    learning_rate: float = Field(default=0.001, gt=0.0, le=0.5)
    optimizer: str = "Adam"
    aggregation_strategy: str = "FedAvg"
    differential_privacy_enabled: bool = True
    secure_aggregation_enabled: bool = True
    clipping_norm: float = Field(default=1.0, gt=0.0)
    noise_multiplier: float = Field(default=0.8, ge=0.0)
    delta: float = Field(default=1e-5, gt=0.0)


class ExperimentOut(BaseModel):
    id: int
    experiment_name: str
    model_architecture: str
    dataset_id: int
    total_rounds: int
    current_round: int
    local_epochs: int
    batch_size: int
    learning_rate: float
    optimizer: str
    aggregation_strategy: str
    status: str
    global_accuracy: float
    global_loss: float
    created_at: datetime
    started_at: Optional[datetime]
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True
