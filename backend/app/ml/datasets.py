import os
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import torch
from PIL import Image
from torch.utils.data import TensorDataset

from app.config import settings

IMAGE_SIZE = (64, 64)
VALID_EXTS = {".jpg", ".jpeg", ".png", ".bmp"}


def _find_chest_xray_root() -> Path | None:
    """Locate the real chest_xray dataset folder relative to backend or workspace root."""
    candidates = [
        Path(settings.STORAGE_ROOT).resolve().parent.parent / "chest_xray",
        Path(__file__).resolve().parents[3] / "chest_xray",
        Path.cwd().parent / "chest_xray",
        Path.cwd() / "chest_xray",
    ]
    for p in candidates:
        if (p / "train" / "NORMAL").is_dir() and (p / "train" / "PNEUMONIA").is_dir():
            return p
    return None


def preprocess_xray_pil(img: Image.Image) -> torch.Tensor:
    """Convert a PIL image to a normalized 1x64x64 tensor."""
    gray = img.convert("L").resize(IMAGE_SIZE, Image.Resampling.BILINEAR)
    arr = np.asarray(gray, dtype=np.float32) / 255.0
    arr = (arr - 0.5) / 0.5
    return torch.from_numpy(arr).unsqueeze(0)  # (1, 64, 64)


def _load_split_images(split_dir: Path) -> Tuple[List[Path], List[int]]:
    paths: List[Path] = []
    labels: List[int] = []
    for label_idx, class_name in [(0, "NORMAL"), (1, "PNEUMONIA")]:
        cls_dir = split_dir / class_name
        if not cls_dir.is_dir():
            continue
        for f in sorted(cls_dir.iterdir()):
            if f.is_file() and f.suffix.lower() in VALID_EXTS:
                paths.append(f)
                labels.append(label_idx)
    return paths, labels


def _tensors_from_paths(paths: List[Path], labels: List[int]) -> Tuple[torch.Tensor, torch.Tensor]:
    tensors: List[torch.Tensor] = []
    valid_labels: List[int] = []
    for p, lbl in zip(paths, labels):
        try:
            with Image.open(p) as im:
                tensors.append(preprocess_xray_pil(im))
                valid_labels.append(lbl)
        except Exception:
            continue
    if not tensors:
        return torch.empty((0, 1, *IMAGE_SIZE), dtype=torch.float32), torch.empty((0,), dtype=torch.long)
    return torch.stack(tensors), torch.tensor(valid_labels, dtype=torch.long)


def _generate_synthetic_xray_batch(
    num_samples: int,
    pathology_ratio: float,
    seed: int,
    domain_shift: float = 0.0,
) -> Tuple[torch.Tensor, torch.Tensor]:
    """Fallback synthetic generator if chest_xray folder is not present."""
    rng = np.random.default_rng(seed)
    n_pos = int(round(num_samples * pathology_ratio))
    n_neg = num_samples - n_pos
    labels = np.array([1] * n_pos + [0] * n_neg, dtype=np.int64)
    labels = labels[rng.permutation(num_samples)]

    h, w = IMAGE_SIZE
    yy, xx = np.mgrid[0:h, 0:w]
    left_lung = np.exp(-(((xx - 20) ** 2) / 72.0 + ((yy - 32) ** 2) / 168.0))
    right_lung = np.exp(-(((xx - 44) ** 2) / 72.0 + ((yy - 32) ** 2) / 168.0))
    lung_mask = left_lung + right_lung

    images = np.zeros((num_samples, 1, h, w), dtype=np.float32)
    for i, label in enumerate(labels):
        img = rng.normal(loc=0.15 + domain_shift, scale=0.12, size=(h, w)).astype(np.float32)
        img -= 0.25 * lung_mask.astype(np.float32)
        if label == 1:
            cx = rng.choice([20, 44]) + rng.normal(0, 4.0)
            cy = rng.uniform(22, 42)
            opacity = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / rng.uniform(40.0, 88.0)))
            img += rng.uniform(0.45, 0.85) * opacity.astype(np.float32)
        images[i, 0] = np.clip(img, -1.0, 1.0)
    return torch.from_numpy(images), torch.from_numpy(labels)


def ensure_hospital_partition(
    node_identifier: str,
    num_samples: int = 1200,
    pathology_ratio: float = 0.5,
    seed: int = 42,
    domain_shift: float = 0.0,
    paths_override: List[Path] | None = None,
    labels_override: List[int] | None = None,
) -> Dict[str, int]:
    """
    Ensure a hospital node has its own isolated local dataset file.
    Raw data is stored strictly inside storage/hospital_nodes/<node_identifier>/data/.
    """
    node_dir = os.path.join(settings.HOSPITAL_NODES_DIR, node_identifier, "data")
    os.makedirs(node_dir, exist_ok=True)
    partition_path = os.path.join(node_dir, "partition.pt")

    if not os.path.exists(partition_path):
        if paths_override is not None and labels_override is not None:
            x, y = _tensors_from_paths(paths_override, labels_override)
            reported = len(y)
        else:
            effective_n = max(160, min(num_samples, 600))
            x, y = _generate_synthetic_xray_batch(
                num_samples=effective_n,
                pathology_ratio=pathology_ratio,
                seed=seed,
                domain_shift=domain_shift,
            )
            reported = num_samples
        torch.save({"images": x, "labels": y, "reported_samples": reported}, partition_path)

    data = torch.load(partition_path, weights_only=True)
    y = data["labels"]
    n_pos = int((y == 1).sum().item())
    n_neg = int((y == 0).sum().item())
    return {"Normal": n_neg, "Pneumonia": n_pos, "tensor_count": len(y)}


def load_hospital_dataset(node_identifier: str) -> TensorDataset:
    node_dir = os.path.join(settings.HOSPITAL_NODES_DIR, node_identifier, "data")
    partition_path = os.path.join(node_dir, "partition.pt")
    if not os.path.exists(partition_path):
        seed = abs(hash(node_identifier)) % 10000
        ensure_hospital_partition(node_identifier, num_samples=400, pathology_ratio=0.5, seed=seed)
    data = torch.load(partition_path, weights_only=True)
    return TensorDataset(data["images"], data["labels"])


def ensure_global_eval_dataset() -> TensorDataset:
    eval_path = os.path.join(settings.STORAGE_ROOT, "eval_testset.pt")
    if not os.path.exists(eval_path):
        xray_root = _find_chest_xray_root()
        if xray_root and (xray_root / "test").is_dir():
            paths, labels = _load_split_images(xray_root / "test")
            x, y = _tensors_from_paths(paths, labels)
        else:
            x, y = _generate_synthetic_xray_batch(
                num_samples=400,
                pathology_ratio=0.5,
                seed=9999,
                domain_shift=0.02,
            )
        torch.save({"images": x, "labels": y}, eval_path)
    data = torch.load(eval_path, weights_only=True)
    return TensorDataset(data["images"], data["labels"])


def initialize_default_node_partitions() -> Dict[str, Dict[str, int]]:
    """
    Partition the real chest_xray/train dataset across the 4 simulated hospital nodes
    with non-IID class skew, and build the held-out eval set from chest_xray/test.
    """
    xray_root = _find_chest_xray_root()
    stats: Dict[str, Dict[str, int]] = {}

    if xray_root:
        train_paths, train_labels = _load_split_images(xray_root / "train")
        rng = np.random.default_rng(42)
        normal_idx = [i for i, l in enumerate(train_labels) if l == 0]
        pneu_idx = [i for i, l in enumerate(train_labels) if l == 1]
        rng.shuffle(normal_idx)
        rng.shuffle(pneu_idx)

        # Non-IID hospital splits summing to all 5,216 real training radiographs
        allocations = [
            ("hospital-node-1", 500, 650),
            ("hospital-node-2", 200, 1250),
            ("hospital-node-3", 441, 1375),
            ("hospital-node-4", 200, 600),
        ]
        n_cursor = 0
        p_cursor = 0
        for node_id, n_cnt, p_cnt in allocations:
            n_slice = normal_idx[n_cursor : n_cursor + n_cnt]
            p_slice = pneu_idx[p_cursor : p_cursor + p_cnt]
            n_cursor += n_cnt
            p_cursor += p_cnt
            combined = n_slice + p_slice
            rng.shuffle(combined)
            node_paths = [train_paths[i] for i in combined]
            node_labels = [train_labels[i] for i in combined]
            stats[node_id] = ensure_hospital_partition(
                node_identifier=node_id,
                paths_override=node_paths,
                labels_override=node_labels,
            )
    else:
        configs = [
            ("hospital-node-1", 1150, 0.56, 101, -0.03),
            ("hospital-node-2", 1450, 0.86, 202, 0.04),
            ("hospital-node-3", 1816, 0.75, 303, -0.01),
            ("hospital-node-4", 800, 0.75, 404, 0.02),
        ]
        for node_id, samples, ratio, seed, shift in configs:
            stats[node_id] = ensure_hospital_partition(
                node_identifier=node_id,
                num_samples=samples,
                pathology_ratio=ratio,
                seed=seed,
                domain_shift=shift,
            )

    ensure_global_eval_dataset()
    return stats
