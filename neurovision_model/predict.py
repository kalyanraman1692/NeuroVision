import os
import glob

import torch
import torch.nn as nn

from torchvision import transforms, models
from PIL import Image

# =========================================================
# CLASS NAMES
# =========================================================

classes = [
    'glioma_tumor',
    'meningioma_tumor',
    'no_tumor',
    'pituitary_tumor'
]

# =========================================================
# DEVICE
# =========================================================

DEVICE = torch.device(
    "cuda" if torch.cuda.is_available() else "cpu"
)

print("Using Device:", DEVICE)

# =========================================================
# LOAD MODEL
# =========================================================

model = models.resnet18(weights=None)

num_features = model.fc.in_features

model.fc = nn.Sequential(
    nn.Linear(num_features, 256),
    nn.ReLU(),
    nn.Dropout(0.4),
    nn.Linear(256, 4)
)

# =========================================================
# LOAD TRAINED WEIGHTS
# =========================================================

model.load_state_dict(
    torch.load(
        "best_model.pth",
        map_location=DEVICE
    )
)

model = model.to(DEVICE)

model.eval()

print("Model Loaded Successfully!")

# =========================================================
# IMAGE TRANSFORM
# =========================================================

transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(
        mean=[0.485, 0.456, 0.406],
        std=[0.229, 0.224, 0.225]
    )
])

# =========================================================
# SUPPORTED IMAGE FORMATS
# =========================================================

SUPPORTED_FORMATS = ["*.jpg", "*.jpeg", "*.png"]

# =========================================================
# IMAGE FOLDER
# Put your MRI images inside this folder
# =========================================================

IMAGE_FOLDER = "images"

# =========================================================
# FIND ALL IMAGES
# =========================================================

image_paths = []

for extension in SUPPORTED_FORMATS:

    image_paths.extend(
        glob.glob(
            os.path.join(IMAGE_FOLDER, extension)
        )
    )

# =========================================================
# CHECK IF IMAGES EXIST
# =========================================================

if len(image_paths) == 0:

    print("\nNo images found!")

    print(
        "\nPut JPG / JPEG / PNG images inside:"
    )

    print(f"\n{IMAGE_FOLDER}/")

    exit()

# =========================================================
# PREDICT EACH IMAGE
# =========================================================

print(f"\nFound {len(image_paths)} image(s)\n")

for image_path in image_paths:

    try:

        # =====================================
        # LOAD IMAGE
        # =====================================

        img = Image.open(image_path).convert("RGB")

        # =====================================
        # TRANSFORM IMAGE
        # =====================================

        img_tensor = transform(img)

        img_tensor = img_tensor.unsqueeze(0)

        img_tensor = img_tensor.to(DEVICE)

        # =====================================
        # PREDICTION
        # =====================================

        with torch.no_grad():

            outputs = model(img_tensor)

            probabilities = torch.softmax(
                outputs,
                dim=1
            )

            confidence, predicted = torch.max(
                probabilities,
                1
            )

        # =====================================
        # RESULTS
        # =====================================

        predicted_class = classes[
            predicted.item()
        ]

        confidence_score = (
            confidence.item() * 100
        )

        # =====================================
        # PRINT RESULT
        # =====================================

        print("=" * 50)

        print(f"Image: {image_path}")

        print(
            f"Prediction: {predicted_class}"
        )

        print(
            f"Confidence: {confidence_score:.2f}%"
        )

        print("=" * 50)

    except Exception as e:

        print(
            f"\nError processing {image_path}"
        )

        print(e)

print("\nPrediction Complete!")