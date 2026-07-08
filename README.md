# EmoSense — AI Emotion Companion

EmoSense is a full-stack AI web application that uses real-time facial expression detection and Google Gemini to start and continue empathetic conversations.

## How it works

```
User opens app → Camera captures image → TF model detects emotion
→ Gemini generates a personalised opening message → Natural conversation continues
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, TanStack Router, Framer Motion, Vite |
| Backend | Python 3.13, FastAPI, Uvicorn |
| Emotion Detection | TensorFlow 2.21, OpenCV 4 (Haar Cascade) |
| AI Conversation | Google Gemini (`google-genai` SDK) |

---

## Project Structure

```
EmoSense-V2/
├── backend/               # FastAPI backend
│   ├── app/
│   │   ├── api/           # Route handlers
│   │   ├── config/        # Settings (loaded from .env)
│   │   ├── core/          # DI, errors
│   │   ├── schemas/       # Pydantic models
│   │   ├── services/      # EmotionService, GeminiService
│   │   └── utils/         # Logging
│   ├── model/             # emotion_model.h5 (TF Keras)
│   ├── tests/             # Integration tests
│   ├── .env.example       # ← copy to .env and fill in your key
│   └── requirements.txt
│
└── frontend/              # React frontend
    ├── src/
    │   ├── lib/api.ts     # Typed API client
    │   ├── routes/        # index, session, chat
    │   └── components/    # UI components
    └── package.json
```

---

## Getting Started

### 1. Backend

```bash
cd backend

# Create virtual environment
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — add your GEMINI_API_KEY

# Run
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

API docs available at: **http://localhost:8000/docs**

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:8080
```

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and set:

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API key — get one at [aistudio.google.com](https://aistudio.google.com/app/apikey) |
| `MODEL_PATH` | Path to the `.h5` emotion model (default: `model/emotion_model.h5`) |
| `HOST` | Server host (default: `0.0.0.0`) |
| `PORT` | Server port (default: `8000`) |

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `POST` | `/detect-emotion` | Upload image → returns emotion + confidence |
| `POST` | `/chat` | Send message + history → Gemini reply |

---

## Emotion Labels

The model detects 6 facial expressions: `Angry`, `Fear`, `Happy`, `Neutral`, `Sad`, `Surprise`

---

## Notes

- The `.env` file is **gitignored** — never commit real API keys
- Conversation history is stored in-memory only (resets on page refresh) — no database
- The TF model file (`model/emotion_model.h5`) is included in the repo
