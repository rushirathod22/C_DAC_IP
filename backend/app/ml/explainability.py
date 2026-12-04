import base64
import io
import numpy as np
import torch
import torch.nn as nn
from PIL import Image


def _find_last_conv(model: nn.Module) -> nn.Conv2d | None:
    last_conv = None
    for module in model.modules():
        if isinstance(module, nn.Conv2d):
            last_conv = module
    return last_conv


def generate_gradcam_overlay(
    model: nn.Module,
    input_tensor: torch.Tensor,
    original_img: Image.Image,
    target_class: int,
) -> str:
    """
    Compute Grad-CAM saliency map from the final Conv2d layer and blend it
    onto the original chest X-ray image, returning a base64 PNG data URI.
    """
    conv_layer = _find_last_conv(model)
    if conv_layer is None:
        return ""

    activations: list[torch.Tensor] = []
    gradients: list[torch.Tensor] = []

    def fwd_hook(_mod, _inp, out):
        activations.append(out.detach())

    def bwd_hook(_mod, _grad_in, grad_out):
        gradients.append(grad_out[0].detach())

    h_fwd = conv_layer.register_forward_hook(fwd_hook)
    h_bwd = conv_layer.register_full_backward_hook(bwd_hook)

    try:
        model.zero_grad()
        inp = input_tensor.clone().requires_grad_(True)
        logits = model(inp)
        score = logits[0, target_class]
        score.backward()

        act = activations[0][0]  # (C, H, W)
        grad = gradients[0][0]   # (C, H, W)
        weights = grad.mean(dim=(1, 2), keepdim=True)
        cam = torch.relu((weights * act).sum(dim=0)).cpu().numpy()

        if cam.max() > cam.min():
            cam = (cam - cam.min()) / (cam.max() - cam.min())
        else:
            cam = np.zeros_like(cam)

        # Resize CAM to 224x224 for crisp visual overlay
        vis_size = (224, 224)
        cam_img = Image.fromarray((cam * 255).astype(np.uint8)).resize(vis_size, Image.Resampling.BILINEAR)
        cam_arr = np.asarray(cam_img, dtype=np.float32) / 255.0

        # Jet-like clinical heatmap: dark blue -> cyan -> yellow -> red
        r = np.clip(1.5 - np.abs(4.0 * cam_arr - 3.0), 0.0, 1.0)
        g = np.clip(1.5 - np.abs(4.0 * cam_arr - 2.0), 0.0, 1.0)
        b = np.clip(1.5 - np.abs(4.0 * cam_arr - 1.0), 0.0, 1.0)
        heatmap = np.stack([r, g, b], axis=-1) * 255.0

        base = np.asarray(original_img.convert("RGB").resize(vis_size, Image.Resampling.BILINEAR), dtype=np.float32)
        blended = np.clip(0.58 * base + 0.42 * heatmap, 0, 255).astype(np.uint8)

        buf = io.BytesIO()
        Image.fromarray(blended).save(buf, format="PNG")
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/png;base64,{b64}"
    finally:
        h_fwd.remove()
        h_bwd.remove()
