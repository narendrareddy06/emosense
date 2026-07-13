"""
API Endpoints
=============
All HTTP route handlers for the EmoSense backend.

Routes:
    GET  /                — service identity
    GET  /health          — health check
    POST /detect-emotion  — TF emotion detection from uploaded image
    POST /sessions        — Create a new session (auth)
    GET  /sessions        — List all user sessions (auth)
    GET  /sessions/{id}   — Get session details, messages & insights (auth)
    POST /sessions/{id}/end — End session & generate AI insights (auth)
    POST /chat            — LLM conversation turn backed by database (auth)
"""

import logging
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status

from app.schemas.emotion import EmotionDetectionResponse
from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    SessionCreateRequest,
    SessionResponse,
    EndSessionResponse,
    HistoryMessage,
)
from app.core.dependencies import (
    get_emotion_service,
    get_gemini_service,
    get_supabase_service,
    get_sarvam_service,
    get_current_user,
    AuthUser,
)
from app.core.errors import EmotionDetectionError, GeminiAPIError
from app.services.emotion_service import EmotionService
from app.services.gemini_service import GeminiService
from app.services.supabase_service import SupabaseService
from app.services.sarvam_service import SarvamService
from pydantic import BaseModel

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
# Database Sessions
# ---------------------------------------------------------------------------

@router.post(
    "/sessions",
    response_model=SessionResponse,
    tags=["Database Sessions"],
    summary="Create a new conversation session",
)
async def create_session(
    request: SessionCreateRequest,
    user: AuthUser = Depends(get_current_user),
    supabase_service: SupabaseService = Depends(get_supabase_service),
) -> SessionResponse:
    """Create a new EmoSense chat session, saving the initial detected emotion."""
    try:
        session = supabase_service.create_session(
            user_token=user.token,
            user_id=user.id,
            emotion=request.initial_emotion,
            confidence=request.confidence,
        )
        return SessionResponse(
            id=session["id"],
            user_id=session["user_id"],
            initial_emotion=session["initial_emotion"],
            confidence=session["confidence"],
            started_at=session["started_at"],
            ended_at=session.get("ended_at"),
        )
    except Exception as exc:
        logger.error("Failed to create session in Supabase: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {exc}",
        )


@router.get(
    "/sessions",
    response_model=List[SessionResponse],
    tags=["Database Sessions"],
    summary="Retrieve all sessions for the logged-in user",
)
async def list_sessions(
    user: AuthUser = Depends(get_current_user),
    supabase_service: SupabaseService = Depends(get_supabase_service),
) -> List[SessionResponse]:
    """Get all past conversation sessions for the authenticated user."""
    try:
        sessions = supabase_service.get_sessions(user_token=user.token)
        return [
            SessionResponse(
                id=s["id"],
                user_id=s["user_id"],
                initial_emotion=s["initial_emotion"],
                confidence=s["confidence"],
                started_at=s["started_at"],
                ended_at=s.get("ended_at"),
            )
            for s in sessions
        ]
    except Exception as exc:
        logger.error("Failed to fetch sessions: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {exc}",
        )


@router.get(
    "/sessions/{session_id}",
    tags=["Database Sessions"],
    summary="Get detailed session info, messages, and insights",
)
async def get_session_details(
    session_id: str,
    user: AuthUser = Depends(get_current_user),
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    """Retrieve full details of a session including all messages and its AI insights."""
    try:
        return supabase_service.get_session(user_token=user.token, session_id=session_id)
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found or access denied.",
        )
    except Exception as exc:
        logger.error("Failed to fetch session details: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {exc}",
        )


@router.post(
    "/sessions/{session_id}/end",
    response_model=EndSessionResponse,
    tags=["Database Sessions"],
    summary="End session and generate AI insights",
)
async def end_session(
    session_id: str,
    user: AuthUser = Depends(get_current_user),
    supabase_service: SupabaseService = Depends(get_supabase_service),
    gemini_service: GeminiService = Depends(get_gemini_service),
) -> EndSessionResponse:
    """Mark the session as ended, fetch messages, and run LLM to generate insights.

    Generates:
    - Summary
    - Personal reflection
    - Gentle recommendations
    - Crisis indicator (flags true if self-harm or deep distress is detected)
    """
    try:
        # Mark session as ended
        session = supabase_service.end_session(user_token=user.token, session_id=session_id)
        
        # Fetch conversation history
        messages = supabase_service.get_messages(user_token=user.token, session_id=session_id)
        if not messages:
            # Empty session fallback
            summary = "A quiet session with no messages."
            reflection = "You took a moment to check in, which is a gentle step in itself."
            recommendations = "Take a deep breath and keep checking in with yourself."
            crisis_detected = False
        else:
            # Build history string for LLM summarization
            history_text = "\n".join(
                f"{'User' if m['sender'] == 'user' else 'EmoSense'}: {m['message']}"
                for m in messages
            )

            # Define prompt for reflection
            prompt = (
                f"You are EmoSense, an empathetic AI companion. Summarize and reflect on "
                f"this session conversation:\n\n{history_text}\n\n"
                f"Write your response as a JSON object with exactly these 4 keys:\n"
                f"- 'summary': A 1-sentence summary of what the user discussed.\n"
                f"- 'reflection': A supportive 2-3 sentence personal reflection summarizing "
                f"what they might be carrying and validating their feelings.\n"
                f"- 'recommendations': A 1-2 sentence gentle recommendation for their evening or day.\n"
                f"- 'crisis_detected': A boolean (true/false) indicating if they expressed intent "
                f"of self-harm, suicide, or severe crisis.\n\n"
                f"Output ONLY valid JSON. Do not include markdown formatting or backticks."
            )

            try:
                # We request Gemini/Groq to generate the insights JSON
                llm_reply = gemini_service.generate_reply(
                    emotion=session.get("initial_emotion", "Neutral"),
                    confidence=session.get("confidence", 0),
                    message=prompt,
                    history=[]
                )
                
                # Simple parsing fallback
                import json
                # Clean up any potential markdown wraps
                cleaned_reply = llm_reply.strip()
                if cleaned_reply.startswith("```"):
                    cleaned_reply = cleaned_reply.split("\n", 1)[1].rsplit("\n", 1)[0].strip()
                if cleaned_reply.startswith("json"):
                    cleaned_reply = cleaned_reply.split("json", 1)[1].strip()

                insights = json.loads(cleaned_reply)
                summary = insights.get("summary", "A short reflection on your session.")
                reflection = insights.get("reflection", "You shared what was on your mind.")
                recommendations = insights.get("recommendations", "Be gentle with yourself today.")
                crisis_detected = bool(insights.get("crisis_detected", False))
            except Exception as exc:
                logger.warning("Failed to parse LLM insights JSON: %s. Using default fallback.", exc)
                summary = "A session about how your day has been."
                reflection = "You took time to reflect and talk about what matters."
                recommendations = "Try a 4-minute breathing pause. Reaching out to trusted friends can help."
                crisis_detected = False

        # Save insights
        saved = supabase_service.save_insights(
            user_token=user.token,
            session_id=session_id,
            summary=summary,
            reflection=reflection,
            recommendations=recommendations,
            crisis_detected=crisis_detected,
        )

        return EndSessionResponse(
            id=session_id,
            ended_at=session["ended_at"],
            summary=saved["summary"],
            reflection=saved["reflection"],
            recommendations=saved["recommendations"],
            crisis_detected=saved["crisis_detected"],
        )
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found or access denied.",
        )
    except Exception as exc:
        logger.error("Failed to end session: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {exc}",
        )


# ---------------------------------------------------------------------------
# Chat / LLM Turn
# ---------------------------------------------------------------------------

@router.post(
    "/chat",
    response_model=ChatResponse,
    tags=["AI Services"],
    summary="Generate an empathetic AI reply using Gemini",
)
async def chat(
    request: ChatRequest,
    user: AuthUser = Depends(get_current_user),
    supabase_service: SupabaseService = Depends(get_supabase_service),
    gemini_service: GeminiService = Depends(get_gemini_service),
) -> ChatResponse:
    """Generate an empathetic AI reply.

    Retrieves conversation history directly from the Supabase database to maintain
    full session context. Saves both the user message (if not __GREETING__) and
    the AI response to the database.
    """
    logger.info(
        "POST /chat — session_id='%s' emotion='%s' message_len=%d",
        request.session_id,
        request.emotion,
        len(request.message),
    )

    is_greeting = request.message.strip() == "__GREETING__"

    try:
        # 1. Fetch current history from DB
        db_messages = supabase_service.get_messages(
            user_token=user.token, session_id=request.session_id
        )
        
        # Convert DB messages to HistoryMessage list for LLM
        history = [
            HistoryMessage(
                role="user" if m["sender"] == "user" else "assistant",
                content=m["message"],
            )
            for m in db_messages
        ]

        # 2. Save user message to database (if not a greeting check)
        if not is_greeting:
            supabase_service.save_message(
                user_token=user.token,
                session_id=request.session_id,
                sender="user",
                message=request.message,
            )

        # 3. Generate response from LLM
        reply = gemini_service.generate_reply(
            emotion=request.emotion,
            confidence=request.confidence,
            message=request.message,
            history=history,
        )

        # 4. Save AI reply to database
        supabase_service.save_message(
            user_token=user.token,
            session_id=request.session_id,
            sender="assistant",
            message=reply,
        )

        return ChatResponse(
            reply=reply,
            timestamp=datetime.now(timezone.utc).isoformat(),
            emotion=request.emotion,
        )
    except Exception as exc:
        logger.error("Error during chat processing: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Chat execution failed: {exc}",
        )

# ---------------------------------------------------------------------------
# Voice Chat (Sarvam AI)
# ---------------------------------------------------------------------------

class SynthesizeRequest(BaseModel):
    text: str
    speaker: str = "meera"

@router.post(
    "/voice/transcribe",
    tags=["Voice Chat"],
    summary="Transcribe audio to text using Sarvam AI",
)
async def transcribe_voice(
    audio: UploadFile = File(...),
    user: AuthUser = Depends(get_current_user),
    sarvam_service: SarvamService = Depends(get_sarvam_service),
):
    """Transcribe an uploaded audio file using Sarvam STT."""
    try:
        audio_bytes = await audio.read()
        text = await sarvam_service.speech_to_text(audio_bytes, filename=audio.filename)
        return {"success": True, "text": text}
    except Exception as exc:
        logger.error("Failed to transcribe audio: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


@router.post(
    "/voice/synthesize",
    tags=["Voice Chat"],
    summary="Synthesize text to speech using Sarvam AI",
)
async def synthesize_voice(
    request: SynthesizeRequest,
    user: AuthUser = Depends(get_current_user),
    sarvam_service: SarvamService = Depends(get_sarvam_service),
):
    """Convert text to speech returning base64 audio."""
    try:
        base64_audio = await sarvam_service.text_to_speech(text=request.text, speaker=request.speaker)
        return {"success": True, "audio_base64": base64_audio}
    except Exception as exc:
        logger.error("Failed to synthesize speech: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))
