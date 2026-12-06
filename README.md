# EduAR AI — Augmented Reality Interactive Learning Platform with AI Assistant

![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![MindAR](https://img.shields.io/badge/AR-MindAR.js-8B5CF6?style=for-the-badge)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.12-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Google Gemini](https://img.shields.io/badge/AI-Google_Gemini_2.5-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)
![MongoDB](https://img.shields.io/badge/Database-MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

> **EduAR AI** is a full-stack Augmented Reality interactive STEM learning platform where students explore **animated 3D `.glb` models** in AR through their desktop or Android Chrome camera, dissect internal structures with **exploded-view controls**, upload **custom `.glb` models and markers**, converse by **voice or text with a context-aware Google Gemini AI Tutor**, take **adaptive AI-generated quizzes**, and track mastery in a **MongoDB-backed Progress Analytics Dashboard**.

---

## Screenshots

### 1. Modern Landing Page & Live 3D Hero Preview
![EduAR AI Landing Page](docs/screenshots/01-landing-page.png)

### 2. Student Dashboard & Learning KPIs
![EduAR AI Student Dashboard](docs/screenshots/02-student-dashboard.png)

### 3. Six Interactive STEM Categories with Live 3D GLB Previews
![EduAR AI 3D Learning Categories](docs/screenshots/03-categories-3d.png)

### 4. AR Learning Studio (3D & MindAR Camera + Hotspots + Voice Gemini AI Tutor)
![EduAR AI AR Studio and AI Tutor](docs/screenshots/04-ar-studio-ai-tutor.png)

### 5. Interactive AI Quiz Arena
![EduAR AI Interactive Quiz](docs/screenshots/05-interactive-quiz.png)

### 6. Progress & Performance Analytics Dashboard
![EduAR AI Progress Analytics](docs/screenshots/06-progress-analytics.png)

---

## Technology Stack & Architecture Rationale

| Layer | Technology | Role in EduAR AI |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 18 + TypeScript + Vite 6** | Type-safe SPA with fast HMR, code-split MindAR chunks, `/api` dev proxy, and optional built-in HTTPS (`@vitejs/plugin-basic-ssl`) for mobile Chrome camera AR. |
| **Styling & UI System** | **Tailwind CSS + Shadcn UI (Radix Primitives) + Framer Motion** | Accessible dark/light themed interface with responsive desktop sidebar, mobile bottom tab navigation, glassmorphic cards, dialogs, and sliders. |
| **3D Graphics Engine** | **Three.js + React Three Fiber + Drei** | Real-time PBR rendering of 6 multi-part binary `.glb` models, interactive 3D hotspot pins, procedural scientific animations, and radial exploded-view dissection. |
| **Augmented Reality** | **MindAR.js (`mind-ar`)** | Browser-native planar image tracking with live in-browser `.mind` target compilation, single- and multi-marker simultaneous tracking (up to 3 models side-by-side), touch pinch-to-scale & drag-to-rotate, and AR PNG snapshot capture. |
| **Voice & Audio** | **Web Speech API (STT + TTS)** | Hands-free microphone voice questioning (`SpeechRecognition`) and spoken AI tutor answers (`speechSynthesis`) with auto-speak toggle. |
| **Data Visualization** | **Recharts** | Interactive Subject Mastery bar charts and Quiz Score Trend area charts on the Progress Analytics dashboard. |
| **Backend API** | **Python 3.12 + FastAPI + Pydantic v2** | Async modular REST API (`auth`, `users`, `lessons`, `ai_tutor`, `quizzes`, `progress`) with OpenAPI/Swagger documentation, bcrypt password hashing, and PyJWT bearer auth. |
| **Generative AI** | **Google Gemini API (`google-genai` / `gemini-2.5-flash`)** | Structured JSON tutoring synced to the active 3D model, tapped component hotspot, and student academic grade level — plus topic-aware MCQ quiz generation and custom uploaded GLB tutoring. |
| **Database** | **MongoDB (`motor` async driver)** | Stores users, seeded 3D lessons, persistent AI chat sessions, quiz attempts, and lesson/hotspot progress. Supports MongoDB Atlas / local `mongod`, with a built-in MongoDB-compatible local dev store (`mongomock-motor` + JSON persistence) for instant zero-config local runs. |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React + TypeScript + Vite + Tailwind + Shadcn UI)"]
        UI["Landing / Auth / Dashboard / Profile"]
        R3F["3D Inspector & Live Animations (Three.js + R3F)"]
        AR["MindAR Camera Studio (Single & Multi-Marker + Custom GLB Upload)"]
        TutorUI["Gemini AI Tutor (Chat + Voice STT + TTS)"]
        QuizUI["Interactive Quiz Runner & Review"]
        Charts["Progress Analytics (Recharts)"]
    end

    subgraph Assets["Static 3D & AR Assets (frontend/public)"]
        GLB["6 Multi-Part GLB Models (/models/*.glb)"]
        MIND["6 High-Feature Marker PNGs & Printable Sheet (/markers/*)"]
    end

    subgraph Backend["Backend API (Python FastAPI)"]
        AuthAPI["/api/auth & /api/users (JWT + bcrypt)"]
        LessonAPI["/api/lessons (Catalog & Hotspots)"]
        AIAPI["/api/ai (Context-Aware Tutor & History)"]
        QuizAPI["/api/quizzes (Generate, Grade, Explain)"]
        ProgAPI["/api/progress (Analytics & Completion)"]
    end

    subgraph External["AI & Persistence"]
        Gemini["Google Gemini API (gemini-2.5-flash)"]
        Mongo["MongoDB (motor async driver)"]
    end

    R3F --> GLB
    AR --> GLB
    AR --> MIND
    UI --> AuthAPI
    AR --> LessonAPI
    TutorUI --> AIAPI
    QuizUI --> QuizAPI
    Charts --> ProgAPI

    AuthAPI --> Mongo
    LessonAPI --> Mongo
    ProgAPI --> Mongo
    AIAPI --> Gemini
    AIAPI --> Mongo
    QuizAPI --> Gemini
    QuizAPI --> Mongo
```

---

## Core Modules Explained

### 1. Authentication & Student Profile
- Secure registration and login (`bcrypt` password hashing + `HS256` JWT tokens).
- Student dashboard with curriculum completion progress, XP, study streaks, and recent quiz activity.
- Editable profile storing academic level (e.g., *High School*, *Undergraduate STEM*, *Medical / Pre-Med*), which automatically tunes Gemini AI Tutor explanations.
- Pre-seeded Demo Student account: **`demo@eduar.ai` / `student123`**.

### 2. AR Learning Studio (MindAR.js + Three.js)
- **Camera Permissions & Mobile Support**: Explicitly handles camera access with rear/front camera switching (`facingMode: "environment"`).
- **Single-Marker & Multi-Marker Tracking**: Lock onto a single lesson marker or switch to **Multi-Marker Mode** to track multiple markers side-by-side simultaneously on a desk.
- **Procedural 3D Animations & Exploded View**:
  - Live subject-accurate motion (cardiac pulse, Keplerian planetary orbits, generator armature spin & flux pulse, staged turbofan RPM, molecular vibration, DNA helix wave) with `0.25x–2.5x` speed control.
  - `0–100%` radial **Exploded View / Dissection** slider works in both 3D Studio and MindAR Camera Mode.
- **Custom `.GLB` / `.GLTF` & Marker Upload Studio**: Upload any `.glb`/`.gltf` model and custom marker image directly in the browser — auto-normalizes scale, extracts mesh nodes into clickable hotspots, compiles `.mind` targets on the fly, and supports AI tutoring on custom models.
- **AR Snapshot Capture**: Composites the live camera feed and Three.js WebGL overlay into a downloadable PNG.
- **3D Studio Fallback**: Full markerless desktop inspection with orbit controls and clickable 3D labels.

### 3. Six Built-In Interactive STEM Subjects

| Category | 3D GLB Model | Marker Code | Procedural Animation | Labeled Hotspots |
| :--- | :--- | :---: | :--- | :--- |
| **Human Anatomy** | `human-heart.glb` | `AR-ANAT-01` | 72 BPM atrial/ventricular pulse | Left/Right Ventricles, Aortic Arch, Pulmonary Artery, Superior Vena Cava |
| **Solar System** | `solar-system.glb` | `AR-ASTRO-02` | Keplerian differential orbits + Moon | The Sun, Earth & Moon, Jupiter, Saturn & Rings |
| **Physics** | `electromagnetic-generator.glb` | `AR-PHYS-03` | Rotating copper coil & B-field pulse | Stator Magnets, Copper Armature Coil, Magnetic Flux Lines, Split-Ring Commutator |
| **Chemistry** | `caffeine-molecule.glb` | `AR-CHEM-04` | Thermal molecular vibration | Carbonyl Oxygen (C=O), Pyrimidinedione Ring, Imidazole Ring, Methyl Group |
| **Engineering** | `jet-turbine.glb` | `AR-ENG-05` | Staged fan/compressor/turbine RPM | Intake Fan, Axial Compressor, Combustion Chamber, High-Pressure Turbine, Exhaust Nozzle |
| **Biology** | `dna-helix.glb` | `AR-BIO-06` | Traveling base-pair helix wave | Sugar-Phosphate Backbone, A–T Base Pair, C–G Base Pair, Phosphate Group |

### 4. Voice-Enabled Google Gemini AI Tutor
- Automatically injects the active 3D model, tapped hotspot facts, and student grade level into Gemini prompts.
- One-click pedagogical modes: **Explain Simply**, **Real-World Examples**, and **Lesson Summary**.
- Built-in microphone **Voice Input (STT)**, **Read Aloud (TTS)** per message, auto-speak toggle, and MongoDB-persisted chat history per lesson.

### 5. Interactive AI Quiz Arena
- Generates tailored multiple-choice quizzes (`Beginner`, `Intermediate`, `Advanced`; 3/5/8 questions) using Gemini structured JSON output.
- Server-side answer grading (answer keys never exposed to the client during the quiz), XP rewards, and detailed per-question explanations highlighting every incorrect and correct choice.

### 6. Progress & Performance Analytics
- Tracks completed lessons, explored hotspots per model, quiz scores, study minutes, XP, and daily streaks.
- Visualized with Recharts **Subject Mastery & Quiz Performance** bar charts and **Quiz Score Trend** area charts.

---

## REST API Overview

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/api/health` | `GET` | Service status, MongoDB mode, and Gemini configuration check |
| `/api/auth/register` | `POST` | Register a new student account and issue JWT |
| `/api/auth/login` | `POST` | Authenticate student and return JWT + profile |
| `/api/auth/me` | `GET` | Return current authenticated student profile |
| `/api/users/profile` | `PATCH` | Update display name, grade level, learning goal, theme |
| `/api/lessons` | `GET` | List all 6 seeded STEM lessons (filterable by `?category=`) |
| `/api/ai/chat` | `POST` | Ask Gemini AI Tutor (supports built-in and custom uploaded GLB context) |
| `/api/ai/history/{slug}` | `GET` / `DELETE` | Load or clear persisted AI Tutor history for a lesson |
| `/api/quizzes/generate` | `POST` | Generate a topic & difficulty-matched MCQ quiz |
| `/api/quizzes/submit` | `POST` | Grade quiz server-side, store attempt, award XP, return explanations |
| `/api/progress/lesson` | `POST` | Record explored hotspots, study time, and lesson completion |
| `/api/progress/dashboard` | `GET` | Aggregated KPIs, subject mastery analytics, and score trends |

---

## Project Structure

```text
.
├── docs/
│   └── screenshots/           # Live application screenshots embedded in README
├── frontend/                  # React 18 + TypeScript + Vite + Tailwind + Shadcn UI
│   ├── public/
│   │   ├── models/            # 6 binary glTF 2.0 (.glb) 3D models
│   │   └── markers/           # 6 MindAR PNG markers + printable-markers.html
│   ├── scripts/
│   │   ├── generate-models.mjs
│   │   └── generate-markers.mjs
│   └── src/
│       ├── components/        # ui/, layout/, three/, ar/, tutor/
│       ├── context/           # AuthContext, ThemeContext
│       ├── data/              # Catalog metadata
│       ├── lib/               # API client, 3D animations engine, Web Speech STT/TTS
│       └── pages/             # Landing, Auth, Dashboard, Categories, ARStudio, Quiz, Progress, Profile
└── backend/                   # Python FastAPI + Motor (MongoDB) + Google Gemini API
    ├── app/
    │   ├── core/              # Settings (.env) & JWT/bcrypt security
    │   ├── db/                # Async MongoDB manager + seed data
    │   ├── models/            # Pydantic v2 schemas
    │   ├── routers/           # auth, users, lessons, ai_tutor, quizzes, progress
    │   └── services/          # Gemini AI Tutor & Quiz generation service
    └── tests/                 # Automated pytest API suite
```

---

## Installation & Running Locally

### Prerequisites
- **Node.js** 18+
- **Python** 3.11+ (`uv` or `pip`)
- **Google Gemini API Key** ([Google AI Studio](https://aistudio.google.com/apikey))
- **MongoDB** (Atlas URI or local `mongod`; optional for instant local dev via `MONGODB_URI=local`)

### 1. Backend Setup (FastAPI + MongoDB + Gemini)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Add your GEMINI_API_KEY and optional MONGODB_URI in backend/.env

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- Swagger API Docs: `http://localhost:8000/docs`

### 2. Frontend Setup (React + Vite + Three.js + MindAR)
```bash
cd frontend
npm install --ignore-scripts
npm run dev
```
Open **`http://localhost:5173`** and sign in with **Demo Student** (`demo@eduar.ai` / `student123`) or create a new student account.

*(Optional: regenerate the 6 `.glb` models or 6 printable markers with `npm run generate:models` and `npm run generate:markers`.)*

---

## Testing AR on Android Chrome (Mobile Rear Camera)

Android Chrome requires **HTTPS** to enable `getUserMedia` camera access over a local Wi-Fi IP:

1. Start FastAPI on all interfaces:
   ```bash
   cd backend && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
2. Start Vite with built-in self-signed HTTPS:
   ```bash
   cd frontend && VITE_HTTPS=true npm run dev
   ```
3. On Android Chrome (same Wi-Fi), open `https://<YOUR_LAN_IP>:5173` (accept the dev certificate warning).
4. Display `/markers/printable-markers.html` on another screen (or print it), switch to **AR Camera (MindAR)** in AR Studio, choose **Single Marker** or **Multi-Marker**, and point your rear camera at the markers!

---

## Automated Verification

```bash
# Backend API & persistence tests (pytest)
cd backend && .venv/bin/pytest -v

# Frontend TypeScript check & production build
cd frontend && npm run build
```
