import csv
import os
from typing import Tuple

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.config import settings
from app.models import (
    BenchmarkResult,
    Dataset,
    Experiment,
    ExperimentNode,
    Hospital,
    PrivacyConfiguration,
)


def generate_csv_report(db, experiment_id: int) -> str:
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        raise ValueError("Experiment not found")

    out_path = os.path.join(settings.REPORTS_DIR, f"clinifed_experiment_{experiment_id}.csv")
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["Clinifed AI — Research Experiment Report"])
        writer.writerow(["Experiment ID", exp.id, "Name", exp.experiment_name])
        writer.writerow(["Architecture", exp.model_architecture, "Strategy", exp.aggregation_strategy])
        writer.writerow(["Status", exp.status, "Total Rounds", exp.total_rounds])
        writer.writerow([])
        writer.writerow(
            [
                "Round",
                "Global Accuracy",
                "Global Loss",
                "Precision",
                "Recall",
                "F1 Score",
                "ROC-AUC",
                "Participating Nodes",
                "Duration (s)",
                "Epsilon Spent",
            ]
        )
        for r in exp.rounds:
            writer.writerow(
                [
                    r.round_number,
                    r.global_accuracy,
                    r.global_loss,
                    r.precision,
                    r.recall,
                    r.f1_score,
                    r.roc_auc,
                    r.participating_nodes,
                    r.duration,
                    r.epsilon_spent,
                ]
            )

        benchmarks = db.query(BenchmarkResult).filter(BenchmarkResult.experiment_id == experiment_id).all()
        if benchmarks:
            writer.writerow([])
            writer.writerow(["Benchmark Comparison"])
            writer.writerow(["Approach", "Scope", "Accuracy", "Precision", "Recall", "F1", "ROC-AUC", "Time (s)", "Data Centralized"])
            for b in benchmarks:
                writer.writerow(
                    [
                        b.approach,
                        b.hospital_name,
                        b.accuracy,
                        b.precision,
                        b.recall,
                        b.f1_score,
                        b.roc_auc,
                        b.training_time,
                        "No" if not b.data_centralized else "Yes",
                    ]
                )
    return out_path


def generate_pdf_report(db, experiment_id: int) -> str:
    exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        raise ValueError("Experiment not found")

    dataset = db.query(Dataset).filter(Dataset.id == exp.dataset_id).first()
    privacy = db.query(PrivacyConfiguration).filter(PrivacyConfiguration.experiment_id == experiment_id).first()
    exp_nodes = db.query(ExperimentNode).filter(ExperimentNode.experiment_id == experiment_id).all()
    hospitals = db.query(Hospital).filter(Hospital.id.in_([n.hospital_id for n in exp_nodes])).all()
    benchmarks = db.query(BenchmarkResult).filter(BenchmarkResult.experiment_id == experiment_id).all()

    out_path = os.path.join(settings.REPORTS_DIR, f"clinifed_experiment_{experiment_id}.pdf")
    doc = SimpleDocTemplate(out_path, pagesize=letter, topMargin=40, bottomMargin=40)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("ClinifedTitle", parent=styles["Title"], textColor=colors.HexColor("#0B1220"), fontSize=18)
    h2_style = ParagraphStyle("ClinifedH2", parent=styles["Heading2"], textColor=colors.HexColor("#0F766E"), spaceBefore=12)

    elements = [
        Paragraph("Clinifed AI — Federated Healthcare Research Report", title_style),
        Paragraph("Intelligence Without Moving Patient Data", styles["Italic"]),
        Spacer(1, 12),
        Paragraph("1. Experiment Configuration", h2_style),
    ]

    total_duration = round(sum(r.duration for r in exp.rounds), 2)
    summary_data = [
        ["Experiment Name", exp.experiment_name, "Status", exp.status.upper()],
        ["Model Architecture", exp.model_architecture, "Aggregation", exp.aggregation_strategy],
        ["Dataset", dataset.dataset_name if dataset else "N/A", "Rounds Completed", f"{exp.current_round}/{exp.total_rounds}"],
        ["Local Epochs / Batch", f"{exp.local_epochs} / {exp.batch_size}", "Learning Rate", str(exp.learning_rate)],
        ["Final Accuracy", f"{exp.global_accuracy:.2%}", "Total Duration", f"{total_duration}s"],
    ]
    t = Table(summary_data, colWidths=[125, 165, 115, 125])
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#E2E8F0")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#E2E8F0")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(t)

    elements.append(Paragraph("2. Participating Hospital Nodes (Local Data Isolation)", h2_style))
    hosp_rows = [["Hospital Node", "Identifier", "Local Samples", "Distribution"]]
    for h in hospitals:
        hosp_rows.append([h.hospital_name, h.node_identifier, str(h.local_samples), h.distribution_label])
    ht = Table(hosp_rows, colWidths=[130, 110, 90, 200])
    ht.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#142235")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(ht)

    elements.append(Paragraph("3. Privacy Protection Configuration", h2_style))
    if privacy:
        priv_text = (
            f"Differential Privacy: {'Enabled' if privacy.differential_privacy_enabled else 'Disabled'} | "
            f"Clipping Norm: {privacy.clipping_norm} | Noise Multiplier: {privacy.noise_multiplier} | "
            f"Epsilon: {privacy.epsilon:.4f} | Delta: {privacy.delta:.1e} | "
            f"Secure Aggregation: {'Enabled (Pairwise Masking)' if privacy.secure_aggregation_enabled else 'Disabled'}"
        )
    else:
        priv_text = "No privacy configuration recorded."
    elements.append(Paragraph(priv_text, styles["Normal"]))

    elements.append(Paragraph("4. Round-by-Round Federated Metrics", h2_style))
    round_rows = [["Round", "Accuracy", "Loss", "Precision", "Recall", "F1", "ROC-AUC", "Epsilon", "Time(s)"]]
    for r in exp.rounds:
        round_rows.append(
            [
                str(r.round_number),
                f"{r.global_accuracy:.4f}",
                f"{r.global_loss:.4f}",
                f"{r.precision:.4f}",
                f"{r.recall:.4f}",
                f"{r.f1_score:.4f}",
                f"{r.roc_auc:.4f}",
                f"{r.epsilon_spent:.3f}",
                f"{r.duration:.2f}",
            ]
        )
    rt = Table(round_rows, colWidths=[45, 62, 55, 62, 55, 55, 62, 62, 55])
    rt.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F766E")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(rt)

    if benchmarks:
        elements.append(Paragraph("5. Baseline Benchmark Comparison", h2_style))
        b_rows = [["Approach", "Accuracy", "Precision", "Recall", "F1", "ROC-AUC", "Centralized"]]
        for b in benchmarks:
            b_rows.append(
                [
                    b.approach,
                    f"{b.accuracy:.4f}",
                    f"{b.precision:.4f}",
                    f"{b.recall:.4f}",
                    f"{b.f1_score:.4f}",
                    f"{b.roc_auc:.4f}",
                    "No" if not b.data_centralized else "Yes",
                ]
            )
        bt = Table(b_rows, colWidths=[160, 60, 60, 55, 55, 65, 65])
        bt.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#142235")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("PADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        elements.append(bt)

    elements.append(Paragraph("6. Limitations & Responsible AI Notice", h2_style))
    elements.append(
        Paragraph(
            "Clinifed AI is a research and engineering prototype and is not a clinically approved diagnostic system. "
            "Predictions must not be used for patient treatment decisions. Differential privacy and secure aggregation "
            "provide complementary mathematical and cryptographic protections under specific threat models, and a local "
            "multi-node simulation does not establish HIPAA/GDPR compliance.",
            styles["Normal"],
        )
    )

    doc.build(elements)
    return out_path
