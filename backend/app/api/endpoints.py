"""
API Endpoints
=============
All HTTP route handlers for the EmoSense backend.

Routes:
    GET  /          — service identity
    GET  /health    — health check
    POST /detect-emotion  — TF emotion detection from uploaded image
    POST /chat            — Gemini conversational reply with session memory
"""

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, UploadFile, File

from app.schemas.emotion import EmotionDetectionResponse
from app.schemas.chat import ChatRequest, ChatResponse
from app.core.dependencies import get_emotion_service, get_gemini_service
from app.core.errors import EmotionDetectionError, GeminiAPIError
from app.services.emotion_service import EmotionService
from app.services.gemini_service import GeminiService

logger = logging.getLogger(__name__)
router = APIRouter()


# ---------------------------------------------------------------------------
# General
# ---------------------------------------------------------------------------

@router.get("/", tags=["General"])
async def root():
    """Root endpoint — returns service identity and link to interactive docs."""
    return {
        "success": True,
        "message": "Welcome to EmoSense API Backend Service",
        "version": "1.0.0",
        "documentation": "/docs",
    }


@router.get("/health", tags=["General"])
async def health():
    """Health check endpoint for uptime monitoring and load-balancer probes."""
    return {
        "success": True,
        "status": "healthy",
        "service": "emosense-backend",
    }


# ---------------------------------------------------------------------------
# Emotion Detection
# ---------------------------------------------------------------------------

@router.post(
    "/detect-emotion",
    response_model=EmotionDetectionResponse,
    tags=["AI Services"],
    summary="Detect facial emotion from an uploaded image",
    responses={
        400: {
            "description": "No face detected in the uploaded image.",
            "content": {
                "application/json": {
                    "example": {
                        "success": False,
                        "message": "No face detected in the uploaded image.",
                        "status_code": 400,
                    }
                }
            },
        },
        422: {"description": "Invalid or undecodable image file."},
    },
)
async def detect_emotion(
    image: UploadFile = File(
        ...,
        description="A JPEG or PNG image containing a human face.",
    ),
    emotion_service: EmotionService = Depends(get_emotion_service),
) -> EmotionDetectionResponse:
    """Analyse a face image and return the detected emotion.

    **Pipeline:**
    1. Decode uploaded image bytes.
    2. Run OpenCV Haar Cascade to detect the largest face.
    3. Preprocess face crop → (1, 48, 48, 1) float32 tensor.
    4. Pass tensor through TensorFlow model.
    5. Return top emotion label, confidence percentage, and per-class probabilities.

    **Errors:**
    - `400` – No face detected in the image.
    - `422` – File is not a valid image.
    """
    logger.info(
        "POST /detect-emotion — filename='%s' content_type='%s'",
        image.filename,
        image.content_type,
    )

    if image.filename is None or image.content_type is None:
        raise EmotionDetectionError("No image file was provided.")

    image_bytes = await image.read()
    if not image_bytes:
        raise EmotionDetectionError("The uploaded image file is empty.")

    result = emotion_service.predict_emotion(image_bytes)

    return EmotionDetectionResponse(
        success=True,
        emotion=result["emotion"],
        confidence=result["confidence"],
        probabilities=result["probabilities"],
    )


# ---------------------------------------------------------------------------
# Chat / Gemini
# ---------------------------------------------------------------------------

@router.post(
    "/chat",
    response_model=ChatResponse,
    tags=["AI Services"],
    summary="Generate an empathetic AI reply using Gemini",
    responses={
        502: {
            "description": "Gemini API call failed.",
            "content": {
                "application/json": {
                    "example": {
                        "success": False,
                        "message": "Gemini API call failed.",
                        "status_code": 502,
                    }
                }
            },
        }
    },
)
async def chat(
    request: ChatRequest,
    gemini_service: GeminiService = Depends(get_gemini_service),
) -> ChatResponse:
    """Generate an empathetic AI reply from Gemini.

    Accepts the full conversation history so Gemini maintains context across
    the session without any server-side storage.

    Send ``message: "__GREETING__"`` (with an empty history) to get the
    opening AI message immediately after emotion detection.
    """
    logger.info(
        "POST /chat — emotion='%s' confidence=%.1f message_len=%d history_turns=%d",
        request.emotion,
        request.confidence,
        len(request.message),
        len(request.history),
    )

    reply = gemini_service.generate_reply(
        emotion=request.emotion,
        confidence=request.confidence,
        message=request.message,
        history=request.history,
    )

    return ChatResponse(
        reply=reply,
        timestamp=datetime.now(timezone.utc).isoformat(),
        emotion=request.emotion,
    )
