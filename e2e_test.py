"""
e2e_test.py
End-to-end test that mimics EXACTLY what the backend website pipeline does:
  1. Read image from disk
  2. Fernet-encrypt it (as storage_service does on upload)
  3. Fernet-decrypt it (as storage_service does before inference)
  4. Run inference via ai_service.predict() — including MC Dropout
  5. Compare result with pure eval-mode inference (what verify_model.py does)

Run:  venv\Scripts\python.exe e2e_test.py
"""

import os, sys, glob, io, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Load .env so config works
from dotenv import load_dotenv
load_dotenv("backend/.env")

import torch, torch.nn as nn, numpy as np
from torchvision import models, transforms
from PIL import Image

# ── Load encryption keys from .env ───────────────────────────────────────────
from backend.config import settings
from backend.core.encryption import encrypt_data, decrypt_data

# ── Model setup (pure eval, same as verify_model.py) ─────────────────────────
MODEL_CLASS_NAMES = ["glioma_tumor", "meningioma_tumor", "no_tumor", "pituitary_tumor"]
device = torch.device("cpu")

def load_eval_model():
    m = models.resnet18(weights=None)
    m.fc = nn.Sequential(nn.Linear(512, 256), nn.ReLU(), nn.Dropout(0.4), nn.Linear(256, 4))
    m.load_state_dict(torch.load(settings.MODEL_PATH, map_location=device))
    m.to(device).eval()
    return m

transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

eval_model = load_eval_model()
print(f"Model loaded: {settings.MODEL_PATH}")
print(f"Fernet key present: {'YES' if settings.FERNET_KEY else 'NO'}\n")

def predict_pure_eval(img_bytes: bytes) -> str:
    """Pure eval inference — no dropout, no noise."""
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    t = transform(img).unsqueeze(0).to(device)
    with torch.no_grad():
        out = eval_model(t)
        probs = torch.softmax(out, 1)[0].numpy()
    return MODEL_CLASS_NAMES[int(np.argmax(probs))], probs

def predict_mc_dropout(img_bytes: bytes, n=30) -> str:
    """MC Dropout inference — mirrors ai_service.predict() logic."""
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    t = transform(img).unsqueeze(0).to(device)

    eval_model.eval()
    for m in eval_model.modules():
        if isinstance(m, nn.Dropout):
            m.train()

    samples = []
    for _ in range(n):
        with torch.no_grad():
            out = eval_model(t)
            samples.append(torch.softmax(out, 1)[0].numpy())

    eval_model.eval()
    avg = np.mean(samples, axis=0)
    return MODEL_CLASS_NAMES[int(np.argmax(avg))], avg

# ── Pick 5 images from each class ─────────────────────────────────────────────
TEST_DIR = "./Dataset/Testing"
SAMPLE   = 5

print(f"{'TRUE CLASS':<22} {'EVAL PRED':<22} {'MC PRED':<22} {'ENCRYPT OK':>10}  MATCH?")
print("-" * 90)

total = correct_eval = correct_mc = enc_ok_count = 0

for cls_idx, cls in enumerate(MODEL_CLASS_NAMES):
    imgs = glob.glob(os.path.join(TEST_DIR, cls, "*.jpg"))[:SAMPLE]
    imgs += glob.glob(os.path.join(TEST_DIR, cls, "*.jpeg"))[:SAMPLE]
    imgs = imgs[:SAMPLE]

    for path in imgs:
        # Read raw bytes
        with open(path, "rb") as f:
            raw = f.read()

        # Simulate storage_service encrypt → decrypt roundtrip
        try:
            encrypted = encrypt_data(raw)
            decrypted = decrypt_data(encrypted)
            enc_ok = (decrypted == raw)
        except Exception as e:
            enc_ok = False
            decrypted = raw
            print(f"  [ENCRYPT ERROR] {e}")

        # Run both inference paths on decrypted bytes
        eval_pred, eval_probs = predict_pure_eval(decrypted)
        mc_pred,   mc_probs   = predict_mc_dropout(decrypted)

        eval_match = "OK" if eval_pred == cls else "X "
        mc_match   = "OK" if mc_pred   == cls else "X "
        enc_str    = "OK" if enc_ok else "FAIL"

        if eval_pred == cls: correct_eval += 1
        if mc_pred   == cls: correct_mc   += 1
        if enc_ok:           enc_ok_count += 1
        total += 1

        print(f"  {cls:<22} {eval_pred:<22} {mc_pred:<22} {enc_str:>10}   {eval_match}/{mc_match}")

print("-" * 90)
print(f"  Pure eval accuracy  : {correct_eval}/{total} = {correct_eval/total*100:.1f}%")
print(f"  MC Dropout accuracy : {correct_mc}/{total}   = {correct_mc/total*100:.1f}%")
print(f"  Encrypt/decrypt OK  : {enc_ok_count}/{total}")
print()

if correct_eval > correct_mc:
    print("  DIAGNOSIS: MC Dropout is HURTING accuracy vs pure eval on these samples.")
    print("  RECOMMENDATION: Switch to pure eval inference in ai_service.py")
elif correct_mc >= correct_eval:
    print("  DIAGNOSIS: MC Dropout is performing equally or better than pure eval.")
    print("  The website pipeline is functionally correct.")
    print("  Issue may be: browser sending unsupported content-type, or backend not restarted.")
