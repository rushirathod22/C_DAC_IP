# Clinifed AI — Privacy-Preserving Federated Healthcare Intelligence Platform

**Tagline:** *Intelligence Without Moving Patient Data.*

Clinifed AI is a full-stack healthcare AI SaaS platform demonstrating collaborative multi-hospital federated learning using **PyTorch**, **Flower (`flwr`)**, **Opacus**, **FastAPI**, and **React + TypeScript**.

## Architecture
- **Frontend (`frontend/`)**: React 18, TypeScript, Tailwind CSS, Recharts, Framer Motion, Lucide icons.
- **Backend (`backend/`)**: FastAPI, SQLAlchemy, Pydantic, JWT Auth, WebSockets, ReportLab PDF/CSV export.
- **Federated Learning Engine (`backend/app/ml/`)**:
  - `ClinifedCNN`, `ResNetLite`, `EfficientNetLite` (GroupNorm-based, Opacus-compatible)
  - Weighted **FedAvg** (`w_global = Σ (n_k / N) * w_k`)
  - **Differential Privacy**: L2 gradient clipping + Gaussian noise + Opacus `RDPAccountant` (`ε`, `δ`)
  - **Secure Aggregation**: Additive pairwise masking protocol simulation
  - **Local Node Isolation**: Each hospital's partitioned dataset lives strictly inside `backend/storage/hospital_nodes/<node_identifier>/data/`.

## Quick Start (Local Development)

### 1. Backend
```bash
cd backend
.\.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```
API docs: http://localhost:8000/docs

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
App URL: http://localhost:5173

### Demo Credentials
- **Researcher**: `researcher@clinifed.ai` / `clinifed123`
- **Platform Admin**: `admin@clinifed.ai` / `clinifed123`
- **Hospital Admin**: `hospital@clinifed.ai` / `clinifed123`

## Docker Compose
```bash
docker compose up --build
```
