import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.settings import settings
from app.core.dependencies import init_emotion_service, get_settings
from app.core.errors import (
    EmoSenseException,
    ModelNotLoadedError,
    NoFaceDetectedError,
    emosense_exception_handler,
)
from app.api.endpoints import router as api_router
from app.utils.logger import setup_logging

# Configure global logger before anything else
setup_logging()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan — runs startup logic before yielding, shutdown after."""
    # ------------------------------------------------------------------ startup
    logger.info("=" * 54)
    logger.info("  EmoSense API — Starting Up")
    logger.info("=" * 54)
    logger.info("Project  : %s", settings.PROJECT_NAME)
    logger.info("Host     : %s:%d", settings.HOST, settings.PORT)
    logger.info("Debug    : %s", settings.DEBUG)
    logger.info("Model    : %s", settings.MODEL_PATH)
    logger.info("Labels   : %s", settings.EMOTION_LABELS)

    # Ensure uploads directory exists
    os.makedirs("uploads", exist_ok=True)
    logger.info("Uploads directory verified.")

    # Eagerly load the TF model + Haar Cascade so the first request is fast.
    # ModelNotLoadedError will propagate and abort startup if loading fails.
    logger.info("Loading emotion detection model …")
    init_emotion_service(get_settings())
    logger.info("Emotion detection model ready.")

    logger.info("=" * 54)
    logger.info("  EmoSense API — Startup Complete")
    logger.info("=" * 54)

    yield

    # ----------------------------------------------------------------- shutdown
    logger.info("=" * 54)
    logger.info("  EmoSense API — Shutting Down")
    logger.info("=" * 54)


app = FastAPI(
    title=settings.PROJECT_NAME,
    description=(
        "Backend API for EmoSense — real-time facial emotion detection "
        "and AI companion powered by TensorFlow and Google Gemini."
    ),
    version="1.0.0",
    lifespan=lifespan,
    debug=settings.DEBUG,
)

# ------------------------------------------------------------------ Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------- Exception handlers
# Register all EmoSense exception subclasses so they produce clean JSON errors.
app.add_exception_handler(EmoSenseException, emosense_exception_handler)
app.add_exception_handler(NoFaceDetectedError, emosense_exception_handler)
app.add_exception_handler(ModelNotLoadedError, emosense_exception_handler)

# --------------------------------------------------------------- API Routers
app.include_router(api_router)
