import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_NAME: str = "Clinifed AI"
    VERSION: str = "1.0.0"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "clinifed-dev-secret-key-change-in-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./clinifed.db")
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    STORAGE_ROOT: str = os.getenv("STORAGE_ROOT", "./storage")
    HOSPITAL_NODES_DIR: str = os.getenv("HOSPITAL_NODES_DIR", "./storage/hospital_nodes")
    MODELS_DIR: str = os.getenv("MODELS_DIR", "./storage/models")
    REPORTS_DIR: str = os.getenv("REPORTS_DIR", "./storage/reports")

    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ]


settings = Settings()

for directory in [
    settings.STORAGE_ROOT,
    settings.HOSPITAL_NODES_DIR,
    settings.MODELS_DIR,
    settings.REPORTS_DIR,
]:
    os.makedirs(directory, exist_ok=True)
