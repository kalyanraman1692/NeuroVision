<div align="center">

# 🧠 NeuroVision

**AI-powered brain tumor detection and analysis platform for medical professionals**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![PyTorch](https://img.shields.io/badge/PyTorch-ResNet18-EE4C2C?logo=pytorch&logoColor=white)](https://pytorch.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-asyncpg-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

NeuroVision is a **production-ready, full-stack AI medical web application** for detecting and analyzing brain tumors from MRI scans. It equips doctors and radiologists with real-time AI predictions, Grad-CAM visual explainability, longitudinal scan comparison, batch processing, live analytics, secure patient management, and automated medical reporting — all in a multilingual, dark-themed interface.

</div>

---

## 📸 Screenshots

> _Place screenshots in `docs/screenshots/` to display them here._

| Dashboard | Grad-CAM Heatmap | PDF Report | Patient List |
|-----------|-----------------|------------|--------------|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Grad-CAM](docs/screenshots/gradcam.png) | ![Report](docs/screenshots/report.png) | ![Patients](docs/screenshots/patient-list.png) |

---

## ✨ Key Features

### 🌟 Latest Release Highlights
- **Premium Landing Page Redesign** — Sleek dark-mode hero section, high-fidelity statistics grid, clinical workflow guide, and interactive anchor-link Navigation Bar.
- **Split-Screen Glassmorphic Login** — Modern split-panel layout dividing medical AI features, compliance disclosures, and doctor/patient role-toggle credentials.
- **Dynamic Sidebar Profiles** — Live clinician profile mapping. Fetches physician initials, full name, and lead role on mount via `/auth/me` API endpoint.
- **Dynamic Patient-Report Mappings** — Replaced hardcoded patient labels with active PostgreSQL patient-scan record mappings, joining names dynamically inside the reports list.
- **Custom Global Styles** — Added bespoke, non-blocking Tailwind CSS v4 custom scrollbar utilities, shimmering text, keyframe pulse animations, and interactive glowing card overlays.
- **Bespoke 404 Page** — Premium custom theme-matching Next.js `not-found` page with clinical support indicators.

### 🔐 Security & Compliance
| Feature | Details |
|---------|---------|
| **JWT Authentication** | Secure login/signup with access + refresh tokens; token revocation on logout |
| **Password Management** | Doctors can update passwords via Settings → Security (verifies current password) |
| **At-Rest Encryption** | All uploaded MRI images are Fernet-encrypted (`.enc`) before saving to disk |
| **Rate Limiting** | API endpoints protected via `slowapi` to prevent abuse |
| **In-Memory Decryption** | Images decrypted in-memory for authorized requests — no plaintext on disk |
| **HIPAA Audit Logs** | Immutable, timestamped record of every system action (login, report download, scan access) |
| **Two-Factor Auth (2FA)** | TOTP-based 2FA via `pyotp` with QR code setup flow |
| **Security Headers** | `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` on all API responses |

### 🤖 Artificial Intelligence
| Feature | Details |
|---------|---------|
| **PyTorch Inference** | ResNet18 model (custom FC head: 512→256→4) fine-tuned on [Kaggle Brain Tumor MRI Dataset](https://www.kaggle.com/datasets/masoudnickparvar/brain-tumor-mri-dataset) (~7,023 images) |
| **96.64% Test Accuracy** | Across 4 classes: Glioma, Meningioma, Pituitary, No Tumor |
| **Monte Carlo Dropout** | 30-sample uncertainty estimation provides prediction confidence intervals |
| **Grad-CAM Heatmaps** | Visual explainability highlighting which MRI regions drove the prediction |
| **NeuroBot Chatbot** | Context-aware LLM assistant (powered by Groq) for clinical Q&A on tumor types and reports |
| **Voice Commands** | Web Speech API for hands-free navigation (e.g., "go to patients", "new scan") |
| **Text-to-Speech** | Edge-TTS reads out tumor probabilities automatically after scan results |

**Per-class test accuracy:**
| Class | Accuracy |
|-------|---------|
| Glioma Tumor | 87.80% |
| Meningioma Tumor | 99.61% |
| No Tumor | 100.00% |
| Pituitary Tumor | 99.16% |

### 🗂️ Batch Scan Queue
- **Drag-and-Drop Multi-Upload** — Drop multiple MRI files at once or click to browse
- **Sequential AI Processing** — Queue processes scans one-by-one (`Pending → Processing → Done / Failed`)
- **Patient Linking** — Optionally link each queued scan to a specific patient before processing
- **Progress Tracking** — Live progress bar, per-item status badges, and expandable prediction details
- **Queue Controls** — Start, Pause, and Clear Finished buttons for full queue management

### 🔬 Longitudinal Compare Engine
- **Side-by-Side Scan Comparison** — Select any two historical scans to view simultaneously
- **Original MRI / Grad-CAM Toggle** — Switch between raw MRI and heatmap for both scans independently
- **Delta Analysis Panel** — Time gap between scans, confidence delta (↑↓), and prediction change flags
- **Per-Class Probability Bars** — Side-by-side probability breakdown for all 4 tumor classes

### 👥 Patient Management
- **Patient Profiles** — Create and manage records: Name, DOB, Gender, Medical History
- **Drag-and-Drop CSV Import** — Bulk-import patients with real-time validation and a detailed results report (success count, row-level errors)
- **Patient Portal** — Optionally create patient login accounts during profile creation
- **Consent Management** — Record and store informed consent for each patient

### 📊 Live Analytics Dashboard
- **Real-Time Data** — Auto-refreshes every 30 seconds; manual refresh with last-updated timestamp
- **Stat Cards** — Total Scans, Tumor Detected (%), Average AI Confidence, Scans This Month
- **Monthly Scans Table** — Scan volume per month with animated progress bars and 6-month totals
- **Tumor Distribution Pie Chart** — All 4 categories always visible; zero-count categories shown as faded slices
- **Doctor Feedback Chart** — Tracks how many predictions were marked Correct / Incorrect / Uncertain
- **Scan Count Bars** — Animated per-tumor-type breakdown with exact counts and percentages

### 🌐 Multilingual Support
- **4 Languages** — English, हिन्दी (Hindi), తెలుగు (Telugu), தமிழ் (Tamil)
- **Full UI Coverage** — Language switching updates all headings, navigation, tabs, buttons, and form fields
- **Persistent Preference** — Selected language saved to `localStorage` and restored on next visit

### ⚡ Performance
- **Image Cache** — `SecureImage` component caches each MRI/heatmap URL per session (instant on revisit)
- **Debounced Resize Handler** — Sidebar state initialized from `window.innerWidth` with a 100ms debounce — eliminates layout flash
- **Stable Polling** — Analytics 30-second poll uses `useRef` pattern to register the interval exactly once
- **Lazy Image Decoding** — All MRI images use `loading="lazy"` and `decoding="async"` for non-blocking rendering

---

## 🛠️ Technology Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | Next.js 16 (App Router), React 19, Tailwind CSS v4, Framer Motion, Recharts, Axios |
| **Backend** | Python 3.10+, FastAPI, Uvicorn, Gunicorn, SQLAlchemy (async), Alembic, SlowAPI |
| **AI / CV** | PyTorch, Torchvision (ResNet18), OpenCV, Grad-CAM, Monte Carlo Dropout |
| **Auth & Security** | JWT (`python-jose`), Fernet encryption (`cryptography`), `pyotp` (TOTP 2FA), bcrypt |
| **Integrations** | Groq LLM API (NeuroBot), Edge-TTS (voice), Twilio (WhatsApp alerts), `react-i18next` (i18n) |
| **Database** | PostgreSQL with `asyncpg` async driver |
| **Reports** | ReportLab (PDF generation), DICOM support (`pydicom`) |
| **Orchestration** | Docker & Docker Compose |
| **Cloud-Native** | Kubernetes manifests (`k8s/`) and Helm chart (`helm/`) included |

> 📖 Interactive API docs available at `http://localhost:8000/docs` (Swagger UI) once the backend is running.

---

## 📁 Project Structure

```
neurovision_ai/
├── backend/                  # FastAPI backend
│   ├── core/                 # Rate limiting, auth helpers
│   ├── models/               # SQLAlchemy ORM models
│   ├── routers/              # API route handlers (auth, predict, patients, …)
│   ├── schemas/              # Pydantic request/response schemas
│   ├── services/             # Business logic services
│   ├── config.py             # Pydantic settings (reads from backend/.env)
│   ├── database.py           # Async DB engine & session factory
│   ├── main.py               # FastAPI app entry point
│   └── requirements.txt      # Python dependencies
├── frontend/                 # Next.js 16 frontend
│   ├── app/                  # App Router pages & layouts
│   ├── components/           # Reusable React components
│   ├── lib/                  # API clients, utilities, i18n config
│   └── public/               # Static assets
├── k8s/                      # Kubernetes manifests
├── helm/                     # Helm chart for K8s deployment
├── storage/                  # Encrypted MRI images & PDF reports (gitignored)
├── neurovision_ai_model/     # Model training & evaluation scripts
├── best_model.pth            # Trained ResNet18 model checkpoint
├── docker-compose.yml        # Full-stack Docker Compose config
├── backend.Dockerfile        # Backend container image
├── frontend.Dockerfile       # Frontend container image
├── start.bat                 # Windows quick-start launcher
├── start.py                  # Cross-platform quick-start launcher
└── README.md
```

---

## ✅ Prerequisites

Before running the project, ensure you have the following installed:

| Requirement | Version | Notes |
|-------------|---------|-------|
| **Python** | 3.10+ | Backend runtime |
| **Node.js** | 18+ | Frontend runtime |
| **PostgreSQL** | 14+ | Primary database (port 5432) |
| **Docker** _(optional)_ | 24+ | Required for Method 2 (Docker Compose) |

---

## ⚙️ Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in all values:

```bash
cp backend/.env.example backend/.env
```

| Variable | Required | Description | Example / Generator |
|----------|----------|-------------|---------------------|
| `SECRET_KEY` | ✅ | JWT signing key (min 32 chars) | `python -c "import secrets; print(secrets.token_hex(32))"` |
| `ALGORITHM` | — | JWT algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | — | Access token TTL | `30` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | — | Refresh token TTL | `7` |
| `FERNET_KEY` | ✅ | Fernet key for MRI at-rest encryption | `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` |
| `FERNET_KEY_ROTATION` | — | Old Fernet keys (comma-separated) for key rotation | _(empty)_ |
| `DATABASE_URL` | ✅ | PostgreSQL connection string | `postgresql+asyncpg://user:pass@localhost:5432/neurovision_db` |
| `MODEL_PATH` | — | Path to `.pth` model checkpoint | `./best_model.pth` |
| `MODEL_VERSION` | — | Model version tag (stored per scan) | `resnet18_v1.0.0` |
| `CONFIDENCE_THRESHOLD` | — | Min confidence before flagging for review (0–1) | `0.85` |
| `STORAGE_PATH` | — | Directory for encrypted MRI files and PDF reports | `./storage` |
| `MAX_FILE_SIZE_MB` | — | Maximum MRI upload size in MB | `10` |
| `CORS_ORIGINS` | — | JSON array of allowed frontend origins | `["http://localhost:3000"]` |
| `DEFAULT_CLINIC_NAME` | — | Clinic name created on first startup | `City General Hospital` |
| `GROQ_API_KEY` | — | Groq LLM API key for NeuroBot chatbot | `gsk_...` |
| `TWILIO_ACCOUNT_SID` | — | Twilio SID for WhatsApp alerts | `ACxxxxxxx` |
| `TWILIO_AUTH_TOKEN` | — | Twilio auth token | `your-token` |
| `DOCTOR_WHATSAPP` | — | Doctor's WhatsApp number | `+919999999999` |

---

## 🚀 How to Run Locally

### Method 1: Windows Quick Start (`start.bat` / `start.py`)

> ⚠️ **Windows users** use `start.bat`. **Mac/Linux users** use `python start.py`.

The launcher automatically:
1. Checks and installs missing Python dependencies via `pip`
2. Checks and installs missing Node dependencies via `npm`
3. Verifies the PostgreSQL database connection on port 5432
4. Launches the FastAPI backend (`0.0.0.0:8000`) and Next.js frontend (`localhost:3000`) with hot-reloading

**Windows:**
```cmd
.\start.bat
```

**Mac / Linux:**
```bash
python start.py
```

Open `http://localhost:3000` to access the app.

---

### Method 2: Full Docker Compose

Containerizes the entire stack (PostgreSQL, FastAPI, Next.js). Works on Windows, Mac, and Linux.

```bash
# 1. Copy environment files
cp backend/.env.example backend/.env
cp docker-compose.env.example docker-compose.env
# Edit both files — set POSTGRES_PASSWORD, SECRET_KEY, FERNET_KEY, etc.

# 2. Build and start all services
docker compose up --build

# 3. First run only — create database tables (production skips auto-create)
docker compose exec backend alembic upgrade head
```

Open `http://localhost:3000`.

To stop:
```bash
docker-compose down
```

---

### Method 3: Manual Setup (Development)

**Backend:**
```bash
# Create and activate virtual environment
python -m venv venv
.\venv\Scripts\activate        # Windows
# source venv/bin/activate     # Mac/Linux

# Install dependencies
pip install -r backend/requirements.txt

# Run database migrations
alembic upgrade head

# Start the backend
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

**Frontend** (in a separate terminal):
```bash
cd frontend
npm install
npm run dev
```

---

## 🩺 Getting Started

1. **Launch** the application and visit `http://localhost:3000`.
2. Click **Get Started** → **Sign Up** to create a Doctor account.
3. Go to **Patients** to create patient profiles or import them in bulk via CSV.
4. Open the **Dashboard**, upload an MRI scan (optionally link it to a patient), and receive an instant AI diagnosis with Grad-CAM visualization.
5. Use the **Scan Queue** tab for batch processing — drop multiple scans and process them sequentially.
6. Use **Compare** to analyze progression between two scans for the same patient.
7. Visit **Analytics** for live clinical insights auto-updated after every scan.
8. Download **PDF Reports** from the History tab for any scan.

---

## 🐛 Troubleshooting

**"Failed to fetch" / backend crash on startup:**
If FastAPI throws an `InvalidRequestError` related to SQLAlchemy mapper names, ensure all models are explicitly exported in `backend/models/__init__.py` and imported in `backend/main.py`.

**Hydration mismatch warning in Next.js:**
Caused by browser extensions (e.g., Grammarly) injecting HTML attributes. Already mitigated by `suppressHydrationWarning` on the `<body>` tag in `layout.tsx`.

**Checking database users:**
```cmd
.\venv\Scripts\python.exe inspect_users.py
```

**WhatsApp notifications not triggering:**
Ensure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `DOCTOR_WHATSAPP` are set in `backend/.env`.

**NeuroBot not responding:**
Ensure `GROQ_API_KEY` is set in `backend/.env`. Get a free key at [console.groq.com](https://console.groq.com).

**Model file not found:**
Ensure `best_model.pth` is present in the project root, or update `MODEL_PATH` in `backend/.env` to point to its location.

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before submitting a pull request.

---

## 🔒 Security

If you discover a security vulnerability, please follow the responsible disclosure process described in [SECURITY.md](SECURITY.md). **Do not open a public GitHub issue for security bugs.**

---

## 📄 License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

---

<div align="center">
  Built with ❤️ for medical professionals — helping doctors see what the eye cannot.
</div>
