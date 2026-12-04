import time
from fastapi.testclient import TestClient

from app.main import app


def test_full_clinifed_workflow():
    with TestClient(app) as client:
        # 1. Health check
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "healthy"

        # 2. Login with seeded demo researcher
        login_res = client.post(
            "/api/auth/login",
            json={"email": "researcher@clinifed.ai", "password": "clinifed123"},
        )
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 3. Verify 4 seeded hospitals & 1 dataset
        hospitals = client.get("/api/hospitals").json()
        assert len(hospitals) >= 4
        datasets = client.get("/api/datasets").json()
        assert len(datasets) >= 1

        # 4. Create and start a 2-round federated experiment
        exp_res = client.post(
            "/api/experiments",
            headers=headers,
            json={
                "experiment_name": "Pytest FedAvg Verification",
                "model_architecture": "ClinifedCNN",
                "dataset_id": datasets[0]["id"],
                "hospital_ids": [h["id"] for h in hospitals[:4]],
                "total_rounds": 2,
                "local_epochs": 1,
                "batch_size": 32,
                "learning_rate": 0.002,
                "optimizer": "Adam",
                "aggregation_strategy": "FedProx",
                "differential_privacy_enabled": True,
                "secure_aggregation_enabled": True,
                "clipping_norm": 1.0,
                "noise_multiplier": 0.5,
            },
        )
        assert exp_res.status_code == 201
        exp_id = exp_res.json()["id"]

        start_res = client.post(f"/api/experiments/{exp_id}/start")
        assert start_res.status_code == 200

        # Wait for the 2-round FL job to complete
        status = "running"
        for _ in range(180):
            detail = client.get(f"/api/experiments/{exp_id}").json()
            status = detail["experiment"]["status"]
            if status in ("completed", "failed"):
                break
            time.sleep(0.5)

        assert status == "completed"

        # 5. Verify rounds, privacy accountant, benchmark, and PDF/CSV reports
        rounds = client.get(f"/api/experiments/{exp_id}/rounds").json()
        assert len(rounds) == 2

        priv = client.get(f"/api/experiments/{exp_id}/privacy/accountant").json()
        assert priv["config"]["epsilon"] > 0

        bench = client.post(f"/api/experiments/{exp_id}/benchmark")
        assert bench.status_code == 200
        assert len(bench.json()) == 3

        pdf_res = client.get(f"/api/reports/{exp_id}/download?format=pdf")
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"

        csv_res = client.get(f"/api/reports/{exp_id}/download?format=csv")
        assert csv_res.status_code == 200

        # 6. Verify real X-Ray inference endpoint
        import io
        from PIL import Image

        buf = io.BytesIO()
        Image.new("L", (64, 64), color=128).save(buf, format="PNG")
        buf.seek(0)
        pred_res = client.post(
            f"/api/experiments/{exp_id}/predict",
            files={"file": ("test_xray.png", buf, "image/png")},
        )
        assert pred_res.status_code == 200
        assert pred_res.json()["prediction"] in ("NORMAL", "PNEUMONIA")
        assert pred_res.json()["gradcam_base64"].startswith("data:image/png;base64,")
