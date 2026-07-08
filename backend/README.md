# EmoSense Backend Foundation

This is the FastAPI backend foundation for the EmoSense AI Companion web application.

## Folder Structure

```text
backend/
├── app/
│   ├── api/          # Route handlers & endpoints
│   ├── services/     # Business logic & AI clients (TensorFlow/Gemini)
│   ├── models/       # Database models (if any)
│   ├── schemas/      # Pydantic validation schemas
│   ├── utils/        # Logger, helpers, and utilities
│   ├── config/       # Pydantic Settings configuration class
│   ├── core/         # Lifespan events, dependencies, error handling
│   └── main.py       # FastAPI application initialisation
├── model/            # Storage folder for trained models (e.g. emotion_model.h5)
├── uploads/          # Directory for temporary file/image storage
├── tests/            # Pytest test cases
├── requirements.txt  # Project package requirements
├── .env.example      # Example environment configuration
└── run.py            # Local execution script
```

## Setup Instructions

1. **Create Virtual Environment**:
   ```bash
   cd backend
   python -m venv .venv
   ```

2. **Activate Virtual Environment**:
   - **Windows (PowerShell)**:
     ```powershell
     .venv\Scripts\Activate.ps1
     ```
   - **macOS / Linux**:
     ```bash
     source .venv/bin/activate
     ```

3. **Install Requirements**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Environment Configuration**:
   Create a `.env` file based on `.env.example`:
   ```bash
   cp .env.example .env
   ```

## Running the Server

Start the local server with hot reloading enabled:
```bash
python run.py
```
Or directly using Uvicorn:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Running Tests

Run the test suite using `pytest`:
```bash
python -m pytest tests/
```

## API Endpoints

- `GET /` - Root status API check.
- `GET /health` - API server health status check.
- `POST /detect-emotion` - Accepts face images via multipart/form-data upload and returns facial emotion analysis (placeholder).
- `POST /chat` - Accepts current emotion and message and returns supportive Gemini advice (placeholder).
