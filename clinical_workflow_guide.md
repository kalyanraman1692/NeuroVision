# 🧠 NeuroVision — Complete Technical & Clinical Workflow Blueprint

This document outlines the end-to-end technical architecture and clinical workflow of **NeuroVision**, detailing how data flows securely from patient intake up to AI-powered classification, Grad-CAM localization, LLM-generated recommendations, and automated publication-grade PDF report compile.

---

## 🗺️ System Architecture & Dataflow

Below is a comprehensive visual blueprint showing the precise interaction boundaries between clinicians, the Next.js React frontend, the FastAPI gateway, local encrypted storage, PostgreSQL database, and the PyTorch AI model.

```mermaid
graph TD
    classDef clinical fill:#0f172a,stroke:#06b6d4,stroke-width:2px,color:#fff;
    classDef security fill:#1e1b4b,stroke:#a855f7,stroke-width:2px,color:#fff;
    classDef ai fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#fff;
    classDef db fill:#172554,stroke:#3b82f6,stroke-width:2px,color:#fff;

    %% Steps
    A[Clinician Browser] -->|1. JWT Authentication / 2FA| B[FastAPI Gateway]
    B -->|2. Multi-Tenant Check| C[(PostgreSQL DB)]
    
    subgraph Data Ingestion Phase
        A -->|3. Upload Raw MRI| B
        B -->|4. AES-256 Fernet Encrypt| D["Fernet Engine (In-Memory)"]
        D -->|5. Write Blob (.enc)| E[Secure File Storage]
    end

    subgraph PyTorch Inference & Explainability
        F[Doctor Triggers Scan Analysis] -->|6. Load .enc Blob| B
        B -->|7. Decrypt In-Memory| G["Symmetric Decryption (RAM)"]
        G -->|8. Preprocess (224x224)| H[ResNet18 Model Backbone]
        H -->|9. 30 Forward Passes| I[Monte Carlo Dropout Uncertainty]
        H -->|10. Gradients layer4[-1]| J[Grad-CAM Heatmap Overlay]
    end

    subgraph Automated Medical Reporting
        I & J -->|11. Persist Model Outputs| C
        C -->|12. Fetch Metrics & History| K[Groq LLM Engine]
        K -->|13. Generate Recommendations| L[ReportLab PDF Engine]
        L -->|14. Publish Unique PDF| M[Secure Download Portal]
    end

    %% Apply Classes
    class A,F,M clinical;
    class B,D,E,G security;
    class H,I,J,K ai;
    class C db;
    class L clinical;
```

---

## 🔬 Comprehensive Phase-by-Phase Technical Walkthrough

### Phase 1: Access Control, JWT Multi-Tenancy & 2FA
1. **Multi-Tenant Architecture**: Every entity (Users, Patients, Scans, Reports, Consents) resides within a strict tenant container governed by a `clinic_id`. Standard clinicians cannot view, edit, or access patient profiles belonging to other clinics.
2. **Access Token Handshake**: 
   * On successful validation of credentials via `/api/v1/auth/login`, the backend generates a **JWT Access Token** (30-minute lifespan) and a **JWT Refresh Token** (7-day lifespan).
   * The cryptographic signature uses **HMAC SHA-256** signed with the backend's isolated `SECRET_KEY`.
3. **Refresh Token Revocation**: The SHA-256 hash of the active refresh token is persisted in the PostgreSQL `users` table. Upon logout, this database field is set to `None`, instantly invalidating all outstanding refresh tokens to prevent replay attacks.
4. **Time-Based One-Time Password (TOTP 2FA)**: 
   * If Two-Factor Authentication is enabled, PyOTP generates an RFC 6238-compliant 32-character seed.
   * Clinicians scan a generated base64-encoded QR code. Every subsequent login requires a valid 6-digit TOTP code synced from their authenticator app.

---

### Phase 2: Patient Registration & Bulk Data Ingestion
1. **Manual Onboarding**: Clinicians register new patients manually, capturing standard demographic properties (name, date of birth, gender, contact info).
2. **CSV Bulk Upload Pipeline**: 
   * Clinicians can upload a bulk CSV roster. The FastAPI backend reads the file line-by-line, parsing dates, verifying genders, and running strict validation regexes.
   * Invalid lines are isolated and reported back to the client interface as actionable validation errors, while successful records are written to PostgreSQL using bulk insertion techniques to maximize performance.
3. **Unique Patient ID Generation**: Upon registration, the system assigns a standardized clinical ID (e.g., `NV-2026-00042`) and tracks patient status (active, discharged, under analysis).
4. **Informed Consent Management**: Clinicians record patient consent directly on the platform, storing the signature timestamp, status, and terms inside the `patient_consents` schema.

---

### Phase 3: HIPAA-Compliant Encrypted MRI Scan Pipeline
1. **Single/Batch Ingestion**: The clinician uploads one or multiple MRI scans. The Next.js frontend handles chunked uploads to support high-resolution medical images seamlessly.
2. **AES-256 Fernet Symmetric Encryption**: To prevent data exposure and satisfy HIPAA security guidelines, **no raw MRI image is ever stored on disk**:
   * The uploaded raw bytes are read directly into ephemeral memory (RAM).
   * The bytes are encrypted using **Fernet Symmetric Cryptography**, which implements **128-bit AES in CBC mode** with an **HMAC-SHA256 signature** for message authentication.
   * The resulting ciphertext is written to the persistent local disk as a secure `.enc` file (e.g., `storage/scans/4a2b9f.enc`).
   * Even if a hostile actor gains root access to the filesystem, the raw MRI scans are unreadable without the base64-encoded secret key `FERNET_KEY`.

---

### Phase 4: AI Classification, Uncertainty & Grad-CAM Explainability
When a scan is dispatched for processing:
1. **In-Memory Decrypt & Transformation**: The `.enc` ciphertext is read from disk, decrypted in RAM using the Fernet key, and loaded as a standard binary image stream.
2. **Preprocessing Pipeline**: The decrypted image is resized to `224×224` pixels and normalized using ImageNet channel metrics:
   $$\mu = [0.485, 0.456, 0.406], \quad \sigma = [0.229, 0.224, 0.225]$$
3. **Fine-Tuned ResNet18 Network Inference**: The PyTorch neural network backbone classifies the MRI scan into one of 4 tumor categories: `Glioma`, `Meningioma`, `Pituitary`, or `No Tumor`.
4. **Monte Carlo Dropout Uncertainty**: 
   * To measure predictive confidence and catch out-of-distribution (OOD) errors, the model executes **30 forward passes** with dropout layers remaining *active* (`model.train()` for dropout layers).
   * It calculates the **entropy** and **variance** of the class probability distributions over all 30 passes, extracting the **epistemic uncertainty**.
   * Predictions with an uncertainty score exceeding the safe clinical limit are flagged for immediate manual review by a senior radiologist.
5. **Grad-CAM (Explainable AI)**:
   * The system extracts the features and gradients from the final convolutional block (`layer4[-1]`).
   * The gradients are global-average-pooled to determine the weight of each filter activation.
   * The weighted sum of activations is passed through a ReLU activation to generate a localized 2D heatmap.
   * The 2D heatmap is resized to `224×224`, overlaid onto the original grayscale MRI scan, and saved as a high-contrast explainability image.

---

### Phase 5: Automated Medical Reporting & LLM Insights
1. **LLM Consultation**: The AI prediction class, Monte Carlo confidence intervals, classification probabilities, and patient case history are packaged into a structured prompt.
2. **Groq Llama Inference**: The prompt is processed via the **Groq API** (configured with local fail-safes) to draft:
   * A clear, clinician-friendly summary explaining the spatial activation of the Grad-CAM heatmap.
   * Relevant diagnostic follow-up options, clinical warnings, and recommended diagnostic next steps.
3. **ReportLab PDF Compiler**: The `pdf_service` merges all patient metadata, the pre-processed grayscale MRI, the Grad-CAM heatmap overlay, probability distribution charts, and the Groq LLM summary into a publication-grade **PDF Medical Report** stamped with a unique SHA-256 fingerprint.

---

### Phase 6: Advanced Post-Analysis & Assistive Features
1. **Longitudinal Comparison Engine**: Clinicians can select any two scans of the same patient taken months apart. The system renders them side-by-side, tracking tumor growth/shrinkage and calculating delta values.
2. **NeuroBot AI Chatbot**: The clinician can chat with "NeuroBot" regarding the results. The bot is fully aware of the patient's record, scan predictions, and history, answering questions like *"What are the standard chemotherapy protocols for a Meningioma of this confidence level?"*
3. **Voice & Accessibility features**: 
   * **Text-To-Speech (Edge-TTS)**: Vocalizes predicted classes.
   * **Voice Navigation**: Recognizes commands like *"go to patients"*, *"show scan queue"*.

---

## 🔒 Security, Audit & HIPAA Logging

Every user interaction within the application triggers an immutable row entry inside the PostgreSQL `audit_logs` table:

| Column | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID` | Unique audit primary key. |
| `timestamp` | `DateTime` | Precision timestamp of the event (UTC). |
| `user_id` | `Integer` | Foreign key referencing the active clinician. |
| `action` | `String` | Enum values: `SIGNUP`, `LOGIN`, `UPLOAD_SCAN`, `GENERATE_REPORT`, `VIEW_PATIENT`. |
| `ip_address` | `String` | Host IP address of the operator. |
| `user_agent` | `String` | Browser and OS signature. |
| `detail` | `JSON` | Dynamic payload logging the exact resource mutated/viewed. |

---

## 🚀 Local Development & Startup Workflow

When you initiate the platform launcher (`start.py` or `start.bat`), the following checks execute sequentially:
1. **Port Clearing**: Searches for and kills any processes holding ports `8000` (backend) or `3000` (frontend).
2. **Package Validation**: Asserts all python libraries from `requirements.txt` are fully installed inside the `venv` shell.
3. **Database Liveness**: Executes `check_db.py` to establish an active connection to PostgreSQL.
4. **Launcher Execution**: Spawns both **FastAPI** (uvicorn on port 8000) and **Next.js** (npm dev server on port 3000) in parallel.

---

> [!NOTE]
> **Clinical CADe Classification**: This software acts as a Computer-Aided Detection (CADe) tool. It is strictly a decision support system designed to assist certified radiologists. It does not replace professional medical judgment.
