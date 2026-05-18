import io
import torch
import torch.nn as nn
from torchvision import transforms, models
from PIL import Image
import numpy as np
import cv2
import time
from backend.config import settings

# ── Class definitions ─────────────────────────────────────────────────────────
# Index order MUST match training folder alphabetical order:
#   0: glioma_tumor  1: meningioma_tumor  2: no_tumor  3: pituitary_tumor
MODEL_CLASS_NAMES = [
    'glioma_tumor',
    'meningioma_tumor',
    'no_tumor',
    'pituitary_tumor',
]

# Map training class names → DB PredictionEnum values
CLASS_NAME_MAP = {
    'glioma_tumor':    'glioma',
    'meningioma_tumor': 'meningioma',
    'no_tumor':        'no_tumor',
    'pituitary_tumor': 'pituitary',
}


class GradCAM:
    """
    Gradient-weighted Class Activation Mapping on a target conv layer.
    Hooks are registered once at init and left permanently attached.
    The predict() method runs GradCAM in a separate forward pass AFTER
    the main inference, so the hooks never interfere with inference.
    """

    def __init__(self, model: nn.Module, target_layer: nn.Module):
        self.model = model
        self.target_layer = target_layer
        self.gradients: torch.Tensor | None = None
        self.activations: torch.Tensor | None = None

        self._fwd_handle = target_layer.register_forward_hook(self._save_activation)
        self._bwd_handle = target_layer.register_full_backward_hook(self._save_gradient)

    def _save_activation(self, _module, _inp, output):
        # Detach so the stored tensor doesn't hold the computation graph
        self.activations = output.detach()

    def _save_gradient(self, _module, _grad_inp, grad_output):
        self.gradients = grad_output[0].detach()

    def remove_hooks(self):
        self._fwd_handle.remove()
        self._bwd_handle.remove()

    def __call__(self, x: torch.Tensor, class_idx: int) -> np.ndarray:
        """Return a normalised CAM heat-map (values 0–1), same spatial size as x."""
        _b, _c, h, w = x.size()

        # Fresh forward pass with gradients enabled
        self.model.zero_grad()
        output = self.model(x)
        score = output[0, class_idx]
        score.backward()

        # Weights = global-average-pooled gradients
        grads = self.gradients.cpu().numpy()[0]          # (C, H', W')
        acts  = self.activations.cpu().numpy()[0]        # (C, H', W')
        weights = grads.mean(axis=(1, 2))                # (C,)

        cam = np.einsum('c,chw->hw', weights, acts)      # weighted sum
        cam = np.maximum(cam, 0)                         # ReLU
        cam -= cam.min()
        cam /= cam.max() + 1e-8                          # normalise to [0, 1]
        cam  = cv2.resize(cam, (w, h))
        return cam


class AIService:
    """
    Singleton inference service.

    Inference strategy
    ------------------
    Pure eval-mode inference (no dropout during forward pass) matches the
    training evaluation protocol and achieves the verified 96.64% test
    accuracy.  Monte Carlo Dropout was previously used but degraded accuracy
    because averaging 30 randomly-dropped sub-networks shifts predictions
    toward the class with the highest FC bias (meningioma), producing the
    "same prediction for every image" symptom.

    Uncertainty is estimated post-hoc from the softmax entropy — no dropout
    noise needed.
    """

    def __init__(self):
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self.model   = self._load_model()
        self.transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406],
                                 std=[0.229, 0.224, 0.225]),
        ])
        if self.model is not None:
            self.gradcam = GradCAM(self.model, self.model.layer4[-1])
        else:
            self.gradcam = None

    # ── Model loading ─────────────────────────────────────────────────────────
    def _load_model(self) -> nn.Module | None:
        """
        Build ResNet18 with the EXACT FC head used during training:
            Linear(512 → 256) → ReLU → Dropout(0.4) → Linear(256 → 4)
        Dropout(0.4) matches training.  Model is kept in eval() permanently;
        dropout is never activated during inference.
        """
        try:
            model = models.resnet18(weights=None)
            model.fc = nn.Sequential(
                nn.Linear(512, 256),
                nn.ReLU(),
                nn.Dropout(0.4),   # matches training — never active in eval()
                nn.Linear(256, 4),
            )
            state = torch.load(settings.MODEL_PATH, map_location=self.device)
            model.load_state_dict(state)
            model.to(self.device)
            model.eval()          # permanent eval mode — Dropout disabled
            print(f"[AIService] ResNet18 loaded: {settings.MODEL_PATH}  device={self.device}")
            return model
        except Exception as exc:
            print(f"[AIService] Model load failed: {exc}")
            return None

    # ── Main inference ────────────────────────────────────────────────────────
    def predict(self, image_bytes: bytes) -> dict:
        if self.model is None:
            raise RuntimeError("No model loaded — check MODEL_PATH in backend/.env")

        t0  = time.time()
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        original_size = img.size   # (W, H)  — needed to resize heatmap back

        tensor = self.transform(img).unsqueeze(0).to(self.device)  # (1,3,224,224)

        # ── Step 1: pure eval-mode inference (no dropout, deterministic) ──────
        # This is identical to verify_model.py and achieves 96.64% test accuracy.
        with torch.no_grad():
            logits = self.model(tensor)                              # (1, 4)
            probs  = torch.softmax(logits, dim=1)[0].cpu().numpy()  # (4,)

        predicted_idx = int(np.argmax(probs))
        confidence    = float(probs[predicted_idx])

        # ── Step 2: uncertainty from softmax entropy (no MC needed) ──────────
        # Entropy H = -sum(p * log(p)).  Normalise by log(num_classes) → [0,1].
        eps     = 1e-9
        entropy = float(-np.sum(probs * np.log(probs + eps)) / np.log(len(probs)))

        # ── Step 3: GradCAM heatmap ───────────────────────────────────────────
        heatmap_bytes = b""
        if self.gradcam is not None:
            # Clone so the stored tensor is independent of the inference tensor
            grad_tensor = tensor.clone().requires_grad_(True)
            with torch.enable_grad():
                cam = self.gradcam(grad_tensor, predicted_idx)

            heatmap_bgr = cv2.applyColorMap(np.uint8(255 * cam), cv2.COLORMAP_JET)
            heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)
            heatmap_rgb = cv2.resize(heatmap_rgb, original_size)

            original_np = np.array(img)
            alpha   = 0.4
            blended = cv2.addWeighted(original_np, 1 - alpha, heatmap_rgb, alpha, 0)

            buf = io.BytesIO()
            Image.fromarray(blended).save(buf, format="JPEG", quality=92)
            heatmap_bytes = buf.getvalue()

        # ── Build result ──────────────────────────────────────────────────────
        raw_class  = MODEL_CLASS_NAMES[predicted_idx]
        prediction = CLASS_NAME_MAP[raw_class]

        probs_dict = {
            CLASS_NAME_MAP[MODEL_CLASS_NAMES[i]]: float(probs[i])
            for i in range(len(MODEL_CLASS_NAMES))
        }

        return {
            "prediction":        prediction,
            "confidence":        confidence,
            "uncertainty":       entropy,       # normalised entropy [0,1]
            "probabilities":     probs_dict,
            "processing_time_ms": int((time.time() - t0) * 1000),
            "heatmap_bytes":     heatmap_bytes,
            "model_version":     settings.MODEL_VERSION,
        }


# Module-level singleton — loaded once when the FastAPI worker starts
ai_service = AIService()
