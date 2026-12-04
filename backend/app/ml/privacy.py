from typing import Dict, List
import hashlib
import torch
from opacus.accountants import RDPAccountant


class PrivacyAccountantTracker:
    """
    Tracks Rényi Differential Privacy (RDP) budget across federated rounds
    using Opacus's RDPAccountant.
    """

    def __init__(self, noise_multiplier: float, sample_rate: float, delta: float = 1e-5):
        self.noise_multiplier = max(noise_multiplier, 1e-4)
        self.sample_rate = min(max(sample_rate, 1e-4), 1.0)
        self.delta = delta
        self.accountant = RDPAccountant()

    def step(self, steps: int = 1) -> float:
        for _ in range(steps):
            self.accountant.step(noise_multiplier=self.noise_multiplier, sample_rate=self.sample_rate)
        return float(self.accountant.get_epsilon(delta=self.delta))

    def get_epsilon(self) -> float:
        if not self.accountant.history:
            return 0.0
        return float(self.accountant.get_epsilon(delta=self.delta))


def apply_dp_to_gradients(
    model: torch.nn.Module,
    clipping_norm: float,
    noise_multiplier: float,
    batch_size: int = 32,
) -> None:
    """
    Clips batch-averaged gradients to L2 norm <= clipping_norm and adds calibrated
    DP-SGD Gaussian noise scaled by 1 / batch_size.
    """
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=clipping_norm)
    if noise_multiplier > 0:
        std = (noise_multiplier * clipping_norm) / max(batch_size, 1)
        with torch.no_grad():
            for param in model.parameters():
                if param.grad is not None:
                    noise = torch.normal(
                        mean=0.0,
                        std=std,
                        size=param.grad.shape,
                        device=param.grad.device,
                        dtype=param.grad.dtype,
                    )
                    param.grad.add_(noise)


def _pairwise_mask_for_tensor(
    shape: torch.Size,
    dtype: torch.dtype,
    seed_bytes: bytes,
) -> torch.Tensor:
    seed_int = int.from_bytes(hashlib.sha256(seed_bytes).digest()[:8], "big")
    gen = torch.Generator(device="cpu")
    gen.manual_seed(seed_int)
    return torch.randn(shape, generator=gen, dtype=torch.float32).to(dtype) * 0.05


def apply_pairwise_secagg_mask(
    weighted_state: Dict[str, torch.Tensor],
    node_id: int,
    participating_node_ids: List[int],
    round_number: int,
    session_salt: str,
) -> Dict[str, torch.Tensor]:
    """
    Simulates additive pairwise masking for Secure Aggregation.
    For every pair (i, j) with i < j, node i adds +r_{i,j} and node j adds -r_{i,j}
    to its weighted parameter contribution. When the aggregator sums all masked
    contributions, pairwise masks cancel exactly without exposing individual updates.

    Threat model assumption: Honest-but-curious central aggregator; assumes no
    node dropouts mid-round after mask commitment.
    """
    masked = {k: v.clone() for k, v in weighted_state.items()}
    for other_id in participating_node_ids:
        if other_id == node_id:
            continue
        low, high = min(node_id, other_id), max(node_id, other_id)
        sign = 1.0 if node_id < other_id else -1.0
        for name, tensor in masked.items():
            if not tensor.is_floating_point():
                continue
            seed_bytes = f"{session_salt}:{round_number}:{low}:{high}:{name}".encode("utf-8")
            mask = _pairwise_mask_for_tensor(tensor.shape, tensor.dtype, seed_bytes)
            masked[name].add_(sign * mask)
    return masked
