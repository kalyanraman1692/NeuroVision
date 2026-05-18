# ============================================
# TEST ACCURACY CALCULATION
# ============================================

import torch
import torch.nn as nn

from torchvision import datasets, transforms, models
from torch.utils.data import DataLoader

# ============================================
# SETTINGS
# ============================================

IMG_SIZE = 224
BATCH_SIZE = 32

# ============================================
# TEST DATASET PATH
# ============================================

TEST_PATH = "Dataset/Testing"

# ============================================
# DEVICE
# ============================================

device = torch.device(
    "cuda" if torch.cuda.is_available() else "cpu"
)

print("Using Device:", device)

# ============================================
# IMAGE TRANSFORMS
# ============================================

transform = transforms.Compose([

    transforms.Resize((IMG_SIZE, IMG_SIZE)),

    transforms.ToTensor(),

    transforms.Normalize(
        mean=[0.485, 0.456, 0.406],
        std=[0.229, 0.224, 0.225]
    )
])

# ============================================
# LOAD TEST DATASET
# ============================================

test_dataset = datasets.ImageFolder(
    TEST_PATH,
    transform=transform
)

# ============================================
# TEST LOADER
# ============================================

test_loader = DataLoader(
    test_dataset,
    batch_size=BATCH_SIZE,
    shuffle=False
)

# ============================================
# CLASS NAMES
# ============================================

class_names = test_dataset.classes

print("\nClasses Found:")
print(class_names)

# ============================================
# LOAD MODEL
# MUST MATCH TRAINING ARCHITECTURE
# ============================================

model = models.resnet18(weights=None)

num_features = model.fc.in_features

model.fc = nn.Sequential(
    nn.Linear(num_features, 256),
    nn.ReLU(),
    nn.Dropout(0.4),
    nn.Linear(256, 4)
)

# ============================================
# LOAD TRAINED WEIGHTS
# ============================================

model.load_state_dict(
    torch.load(
        "best_model.pth",
        map_location=device
    )
)

model = model.to(device)

model.eval()

print("\nModel Loaded Successfully!")

# ============================================
# ACCURACY CALCULATION
# ============================================

correct = 0
total = 0

num_classes = len(class_names)

confusion_matrix = torch.zeros(
    num_classes,
    num_classes
)

with torch.no_grad():

    for images, labels in test_loader:

        images = images.to(device)

        labels = labels.to(device)

        outputs = model(images)

        _, predicted = torch.max(outputs, 1)

        total += labels.size(0)

        correct += (
            predicted == labels
        ).sum().item()

        # Update confusion matrix
        for t, p in zip(
            labels.view(-1),
            predicted.view(-1)
        ):
            confusion_matrix[
                t.long(),
                p.long()
            ] += 1

# ============================================
# FINAL ACCURACY
# ============================================

accuracy = 100 * correct / total

print("\n===================================")
print(f"Total Test Images: {total}")
print(f"Correct Predictions: {correct}")
print(f"Test Accuracy: {accuracy:.2f}%")
print("===================================")

# ============================================
# CONFUSION MATRIX
# ============================================

print("\nConfusion Matrix:")
print("Rows = True Labels")
print("Columns = Predicted Labels\n")

print(confusion_matrix)

# ============================================
# PER-CLASS METRICS
# ============================================

print("\nPer-Class Metrics:\n")

for i in range(num_classes):

    TP = confusion_matrix[i, i]

    FP = confusion_matrix[:, i].sum() - TP

    FN = confusion_matrix[i, :].sum() - TP

    precision = (
        TP / (TP + FP)
        if (TP + FP) > 0 else 0
    )

    recall = (
        TP / (TP + FN)
        if (TP + FN) > 0 else 0
    )

    f1 = (
        2 * precision * recall /
        (precision + recall)
        if (precision + recall) > 0 else 0
    )

    print(
        f"{class_names[i]}"
        f"\n  Precision: {precision:.4f}"
        f"\n  Recall:    {recall:.4f}"
        f"\n  F1-Score:  {f1:.4f}\n"
    )

print("Evaluation Complete!")