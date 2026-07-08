from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Literal

from pydantic import BaseModel, Field


class HistoryMessage(BaseModel):
    """A single message turn in the conversation history."""

    role: Literal["user", "assistant"] = Field(
        ..., description="Who sent this message."
    )
    content: str = Field(..., description="The message text.")


class ChatRequest(BaseModel):
    """Request body for POST /chat."""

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
    history: List[HistoryMessage] = Field(
        default_factory=list,
        description="Full conversation history so far (oldest first).",
    )

    model_config = {
        "json_schema_extra": {
            "example": {
                "emotion": "Happy",
                "confidence": 94.5,
                "message": "I had a great day!",
                "history": [
                    {"role": "assistant", "content": "It's good to see you smiling!"},
                ],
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
