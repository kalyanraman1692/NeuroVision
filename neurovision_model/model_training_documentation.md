# 🧠 NeuroVision — Model Training Documentation

> **Model:** ResNet18 (fine-tuned) | **Task:** Brain Tumor MRI Classification | **Classes:** 4

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Datasets Used](#datasets-used)
3. [Technologies & Libraries](#technologies--libraries)
4. [Data Preprocessing & Augmentation](#data-preprocessing--augmentation)
5. [Model Architecture](#model-architecture)
6. [Training Strategy](#training-strategy)
7. [Hyperparameters](#hyperparameters)
8. [Training Pipeline](#training-pipeline)
9. [Evaluation & Results](#evaluation--results)
10. [Output Files](#output-files)

---

## Overview

NeuroVision uses a **fine-tuned ResNet18** convolutional neural network to classify brain MRI scans into four tumor categories. The model was trained on a combined dataset aggregated from **four public Kaggle datasets**, covering over 30,000+ MRI images after merging, and achieved a final test accuracy of **96.64%**.

The training was conducted on **Kaggle's GPU environment** (NVIDIA Tesla T4) using PyTorch, following a two-phase transfer learning strategy — first training only the classification head, then fine-tuning the entire network.

---

## Datasets Used

Four public Kaggle datasets were combined to maximize data diversity and model generalization:

| # | Dataset | Source | Folder Naming |
|---|---------|--------|---------------|
| 1 | Brain Tumor MRI Data | `tombackert/brain-tumor-mri-data` | `glioma`, `meningioma`, `notumor`, `pituitary` |
| 2 | Brain Tumor Dataset | `ishans24/brain-tumor-dataset` | `glioma`, `meningioma`, `no_tumor`, `pituitary` |
| 3 | TumorTrace | `alladisaikalyanraman/tumortrace` | `glioma_tumor`, `meningioma_tumor`, `no_tumor`, `pituitary_tumor` |
| 4 | Brain Tumor Classification (MRI) | `sartajbhuvaji/brain-tumor-classification-mri` | `glioma_tumor`, `meningioma_tumor`, `no_tumor`, `pituitary_tumor` |

### Class Standardization

Since each dataset used different folder naming conventions, all class labels were remapped to a single standard:

| Raw Folder Name | Standardized Class |
|---|---|
| `glioma`, `glioma_tumor` | `glioma` |
| `meningioma`, `meningioma_tumor` | `meningioma` |
| `notumor`, `no_tumor` | `no_tumor` |
| `pituitary`, `pituitary_tumor` | `pituitary` |

### Dataset Split

| Split | Source | Size |
|---|---|---|
| Training | Datasets 1, 2, 3 (train), 4 (train) — 85% | 24,696 samples |
| Validation | 15% random split from training pool | 4,357 samples |
| Test | Datasets 3 (test) + 4 (test) — held out | 2,388 samples |

> Splits were seeded with `torch.Generator().manual_seed(42)` for full reproducibility.

---

## Technologies & Libraries

### Core Framework

| Library | Version | Purpose |
|---|---|---|
| **PyTorch** | Latest stable | Deep learning framework — model definition, training loop, inference |
| **Torchvision** | Paired with PyTorch | Pre-trained ResNet18 weights, `ImageFolder` dataset loader, image transforms |

### Data & Processing

| Library | Purpose |
|---|---|
| **torchvision.datasets.ImageFolder** | Loads images from directory structure; each subfolder = one class |
| **torchvision.transforms** | Image resizing, normalization, augmentation pipeline |
| **torch.utils.data.ConcatDataset** | Merges all four datasets into one unified training pool |
| **torch.utils.data.DataLoader** | Batches and shuffles data during training; supports multi-worker loading |
| **torch.utils.data.random_split** | Splits combined training data into train/validation sets |

### Training Utilities

| Library | Purpose |
|---|---|
| **torch.optim.Adam** | Optimizer — adaptive learning rate for both training phases |
| **torch.nn.CrossEntropyLoss** | Loss function for multi-class classification |
| **torch.optim.lr_scheduler.StepLR** | Decays learning rate by `gamma=0.1` every 5 epochs |

### Evaluation

| Library | Purpose |
|---|---|
| **sklearn.metrics.classification_report** | Per-class precision, recall, F1-score on the test set |

### Visualization

| Library | Purpose |
|---|---|
| **matplotlib** | Plots training/validation loss and accuracy curves across epochs |

### Environment

| Tool | Purpose |
|---|---|
| **Kaggle Notebooks (GPU)** | Training environment — NVIDIA Tesla T4 GPU via `torch.cuda` |
| **Python 3.10+** | Runtime |

---

## Data Preprocessing & Augmentation

All images were resized to **224×224 pixels** (required by ResNet18's ImageNet pre-training).

### Training Transform Pipeline

```python
transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.RandomHorizontalFlip(),       # Random left-right flip
    transforms.RandomRotation(15),           # ±15° rotation
    transforms.ColorJitter(                  # Brightness & contrast variation
        brightness=0.2,
        contrast=0.2
    ),
    transforms.ToTensor(),
    transforms.Normalize(                    # ImageNet mean/std normalization
        mean=[0.485, 0.456, 0.406],
        std=[0.229, 0.224, 0.225]
    ),
])
```

### Validation / Test Transform Pipeline

```python
transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(
        mean=[0.485, 0.456, 0.406],
        std=[0.229, 0.224, 0.225]
    ),
])
```

> No augmentation is applied to validation or test sets — only deterministic resizing and normalization.

### Why These Augmentations?

| Augmentation | Reason |
|---|---|
| `RandomHorizontalFlip` | MRI scans are anatomically symmetric; flipping doubles effective data |
| `RandomRotation(15)` | Accounts for slight patient head positioning differences |
| `ColorJitter` | Simulates brightness/contrast variation across different MRI scanner models |
| `Normalize (ImageNet stats)` | Required since the backbone was pre-trained on ImageNet with these statistics |

---

## Model Architecture

### Base Model

**ResNet18** with default ImageNet pre-trained weights (`ResNet18_Weights.DEFAULT`) was used as the feature extractor backbone.

### Custom Classification Head

The original ResNet18 FC layer (`512 → 1000`) was replaced with a custom head:

```
ResNet18 Backbone (frozen in Phase 1)
        │
        ▼
   [512 features]  ← output of avg pooling
        │
  Linear(512 → 256)
        │
      ReLU()
        │
    Dropout(0.4)    ← reduces overfitting
        │
  Linear(256 → 4)  ← 4 tumor classes
        │
  CrossEntropyLoss
```

### Why ResNet18?

- Lightweight enough to train quickly on Kaggle's free GPU tier
- Deep enough to learn complex MRI texture features
- ImageNet pre-training provides strong edge/texture feature extraction transferable to medical imaging
- Skip connections (residual blocks) prevent vanishing gradients during fine-tuning

---

## Training Strategy

A **two-phase transfer learning** approach was used:

### Phase 1 — Frozen Backbone (FC Head Only)

```
Epochs     : 20
Optimizer  : Adam (lr = 0.0001)
Trainable  : FC head only (backbone frozen)
Goal       : Quickly train the classifier without corrupting pre-trained features
```

All backbone parameters were frozen (`param.requires_grad = False`). Only the new FC head was trained. This prevents the pre-trained weights from being destroyed by random initialization of the new head.

### Phase 2 — Full Fine-Tuning

```
Epochs     : Up to 1033 (early stopping applies)
Optimizer  : Adam (lr = 1e-5, much lower)
Trainable  : All layers unfrozen
Goal       : Fine-tune the entire network on medical MRI data
```

All parameters were unfrozen (`param.requires_grad = True`) and the learning rate was reduced to `1e-5` to make small, careful adjustments to the pre-trained weights.

### Early Stopping

An `EarlyStopping` class monitored validation accuracy with `patience=5`:

- If validation accuracy improved → save the model as `best_model.pth`
- If no improvement for 5 consecutive epochs → stop training
- Best model checkpoint is always restored after training completes

```
Patience   : 5 epochs
Monitor    : Validation accuracy
Save path  : best_model.pth
```

---

## Hyperparameters

| Parameter | Phase 1 | Phase 2 |
|---|---|---|
| Image size | 224×224 | 224×224 |
| Batch size | 32 | 32 |
| Epochs (max) | 20 | 1033 |
| Learning rate | 0.0001 | 0.00001 |
| Optimizer | Adam | Adam |
| LR scheduler | StepLR (step=5, γ=0.1) | StepLR (step=5, γ=0.1) |
| Dropout | 0.4 | 0.4 |
| Early stopping patience | — | 5 |
| Val split | 15% | — |
| Random seed | 42 | 42 |
| Loss function | CrossEntropyLoss | CrossEntropyLoss |

---

## Training Pipeline

The full training flow from raw datasets to final model:

```
┌─────────────────────────────────────────────────────┐
│               RAW DATASETS (4 sources)              │
│  tombackert  │  ishans24  │  tumortrace  │  sartaj  │
└──────────────────────┬──────────────────────────────┘
                       │
              Class label remapping
              (all → glioma / meningioma /
               no_tumor / pituitary)
                       │
              ┌────────┴────────┐
              │  ConcatDataset  │
              │  (train pool)   │
              └────────┬────────┘
                       │
           85% train / 15% validation split
           (seed=42, reproducible)
                       │
          ┌────────────┴────────────┐
          │                         │
    Train DataLoader          Val DataLoader
    (shuffle=True)            (shuffle=False)
          │
          ▼
  ┌───────────────────┐
  │  PHASE 1 (20 ep)  │  ← FC head only, lr=1e-4
  │  Frozen backbone  │
  └────────┬──────────┘
           │ (if not early stopped)
           ▼
  ┌───────────────────┐
  │  PHASE 2 (≤1033)  │  ← Full network, lr=1e-5
  │  All layers open  │  ← Early stopping (patience=5)
  └────────┬──────────┘
           │
           ▼
     best_model.pth
     (best val acc checkpoint)
           │
           ▼
  ┌─────────────────────┐
  │  TEST EVALUATION    │
  │  (held-out sets 3+4)│
  └─────────────────────┘
           │
           ▼
  Classification Report
  (precision / recall / F1 per class)
  + Loss & Accuracy plots saved as PNG
```

---

## Evaluation & Results

### Overall Performance

| Metric | Value |
|---|---|
| **Test Accuracy** | **96.64%** |
| Validation Accuracy (best) | Tracked via early stopping |
| Evaluation set | Combined test splits of Dataset 3 + Dataset 4 |

### Per-Class Accuracy

| Class | Accuracy |
|---|---|
| Glioma | 87.80% |
| Meningioma | 99.61% |
| No Tumor | 100.00% |
| Pituitary | 99.16% |

> ⚠️ **Note:** Glioma accuracy (87.80%) is notably lower than other classes. This is likely due to higher intra-class variability in glioma MRI appearance and potential class imbalance. Future improvements could include weighted loss, oversampling, or targeted augmentation for glioma samples.

### Outputs Generated After Training

| File | Description |
|---|---|
| `best_model.pth` | PyTorch state dict of the best validation accuracy checkpoint |
| `training_loss.png` | Train vs. validation loss curve across all epochs |
| `training_accuracy.png` | Train vs. validation accuracy curve across all epochs |
| Classification report (stdout) | Per-class precision, recall, F1-score on test set |

---

## Output Files

```
neurovision_ai/
├── best_model.pth              ← Trained model weights (loaded by backend for inference)
├── neurovision_ai_model/
│   ├── train.py                ← This training script
│   ├── training_loss.png       ← Loss curve plot
│   └── training_accuracy.png  ← Accuracy curve plot
```

---

## Notes for Reproducibility

- All random operations use `seed=42` via `torch.Generator().manual_seed(42)`
- Training was run on **Kaggle GPU (CUDA)** — results may vary slightly on CPU due to floating point differences
- The `best_model.pth` saved during training is directly loaded by the FastAPI backend at startup via `MODEL_PATH` in `.env`
- To retrain: upload all four datasets to Kaggle, set paths in `DATASET*_PATH` constants, and run the script as a Kaggle notebook

---

*Documentation for NeuroVision — Brain Tumor MRI Classification Model*
