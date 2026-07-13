from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class HistoryMessage(BaseModel):
    """A single message turn in the conversation history."""

    role: Literal["user", "assistant"] = Field(
        ..., description="Who sent this message."
    )
    content: str = Field(..., description="The message text.")


class ChatRequest(BaseModel):
    """Request body for POST /chat."""

    session_id: str = Field(
        ..., description="The UUID of the active database session."
    )
    emotion: str = Field(
        ..., description="The detected emotion label (e.g. 'Happy')."
    )
    confidence: float = Field(
        default=0.0,
        description="Confidence percentage of the detected emotion (0–100).",
    )
    message: str = Field(
        ...,
        description=(
            "The user's message text. "
            "Send '__GREETING__' to request the opening AI message without user input."
        ),
    )
    history: Optional[List[HistoryMessage]] = Field(
        default=None,
        description="Optional local conversation history (if not using database).",
    )

    model_config = {
        "json_schema_extra": {
            "example": {
                "session_id": "d3b07384-d113-4ec2-a5d5-0f814b41b464",
                "emotion": "Happy",
                "confidence": 94.5,
                "message": "I had a great day!",
            }
        }
    }


class ChatResponse(BaseModel):
    """Response body from POST /chat."""

    reply: str = Field(..., description="The AI-generated conversational reply.")
    timestamp: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat(),
        description="ISO 8601 UTC timestamp of when the reply was generated.",
    )
    emotion: str = Field(
        default="",
        description="Echo of the emotion that was used to generate this reply.",
    )

    model_config = {
        "json_schema_extra": {
            "example": {
                "reply": "That sounds wonderful! What made it so special?",
                "timestamp": "2026-07-09T00:00:00Z",
                "emotion": "Happy",
            }
        }
    }


class SessionCreateRequest(BaseModel):
    """Request body to create a new session."""

    initial_emotion: str = Field(..., description="The initial detected emotion.")
    confidence: float = Field(..., description="Emotion detection confidence (0-100).")


class SessionResponse(BaseModel):
    """Response schema for session metadata."""

    id: str = Field(..., description="UUID of the session.")
    user_id: str = Field(..., description="UUID of the owner.")
    initial_emotion: str = Field(..., description="Initial detected emotion.")
    confidence: float = Field(..., description="Detection confidence.")
    started_at: str = Field(..., description="Start timestamp.")
    ended_at: Optional[str] = Field(None, description="End timestamp.")


class EndSessionResponse(BaseModel):
    """Response schema returned when a session ends, containing generated insights."""

    id: str = Field(..., description="UUID of the session.")
    ended_at: str = Field(..., description="End timestamp.")
    summary: str = Field(..., description="AI generated summary of the chat.")
    reflection: str = Field(..., description="AI generated personal reflection.")
    recommendations: str = Field(..., description="AI generated gentle recommendations.")
    crisis_detected: bool = Field(False, description="Whether a crisis was detected.")
