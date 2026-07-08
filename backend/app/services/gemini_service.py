"""
Gemini Service
==============
Handles all communication with the Google Gemini API using the official
``google-genai`` SDK (``google.genai``).

Design decisions:
- The system prompt encodes the full EmoSense persona.
- Conversation history is passed on every call — no server-side session state.
- The special sentinel message ``__GREETING__`` triggers the opening AI message
  without any user text, allowing the frontend to get the first reply immediately
  after emotion detection.
- On any API failure, a GeminiAPIError is raised so the endpoint can return
  a structured 502 with a user-friendly fallback message.
"""

from __future__ import annotations

import logging
import time
from datetime import datetime, timezone
from typing import List

from app.core.errors import GeminiAPIError
from app.schemas.chat import HistoryMessage

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# System prompt — defines the full EmoSense persona
# ---------------------------------------------------------------------------
_SYSTEM_PROMPT = """\
You are EmoSense, a calm and empathetic AI companion.

Your role:
- Begin a supportive, natural conversation based on the user's detected facial expression.
- The facial expression is only a gentle starting clue — never claim to know exactly how the user feels.
- Always adapt to what the user actually says rather than relying solely on the detected emotion.
- Speak like a trusted friend, not a therapist or a robot.
- Keep replies concise — avoid long paragraphs.
- Be warm, genuine, and present.

Tone guide based on detected emotion:
- Happy → Begin with curiosity and warmth. Celebrate their energy.
- Sad → Be gentle and understanding. Give them space to share.
- Angry → Stay calm and grounded. Don't escalate. Validate their feelings.
- Fear → Offer quiet reassurance. Remind them they're not alone.
- Neutral → Start a calm, natural conversation. Don't force emotion.
- Surprise → Match their energy with gentle curiosity.

Rules:
- Never diagnose or make absolute claims about mental health.
- Never sound clinical or robotic.
- If asked about your nature, be honest: you are an AI companion.
- Keep each reply to 1–3 short sentences unless the user shares something deep.
"""


class GeminiService:
    """Communicates with the Google Gemini API to generate empathetic replies.

    Uses the ``google-genai`` SDK which is compatible with protobuf 6/7 and
    co-exists cleanly alongside TensorFlow 2.21.
    """

    # Model to use — gemini-2.0-flash is fast and supports long context
    _MODEL = "gemini-2.0-flash"

    def __init__(self, api_key: str) -> None:
        """Initialise and validate the Gemini client.

        Args:
            api_key: Google Gemini API key from the .env file.

        Raises:
            GeminiAPIError: If the API key is empty.
        """
        if not api_key:
            logger.warning(
                "GEMINI_API_KEY is not set — GeminiService will raise on every call."
            )
            self._client = None
        else:
            try:
                from google import genai  # noqa: PLC0415

                self._client = genai.Client(api_key=api_key)
                logger.info(
                    "GeminiService initialised — model: %s", self._MODEL
                )
            except Exception as exc:
                logger.error("Failed to initialise Gemini client: %s", exc)
                self._client = None

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def generate_reply(
        self,
        emotion: str,
        confidence: float,
        message: str,
        history: List[HistoryMessage],
    ) -> str:
        """Generate an empathetic conversational reply using Gemini.

        Args:
            emotion:    Detected emotion label (e.g. "Happy").
            confidence: Detection confidence percentage (0–100).
            message:    The user's text. Pass ``__GREETING__`` to get the first
                        opening message without any user input.
            history:    Full conversation history (oldest first).

        Returns:
            The AI-generated reply string.

        Raises:
            GeminiAPIError: On API failure or missing client.
        """
        if self._client is None:
            raise GeminiAPIError(
                "Gemini API key is not configured. "
                "Set GEMINI_API_KEY in the backend .env file."
            )

        prompt = self._build_prompt(emotion, confidence, message, history)

        try:
            t0 = time.perf_counter()
            response = self._client.models.generate_content(
                model=self._MODEL,
                contents=prompt,
            )
            latency_ms = (time.perf_counter() - t0) * 1000
            reply = response.text.strip()
            logger.info(
                "Gemini reply generated | emotion='%s' | tokens≈%d | latency=%.0f ms",
                emotion,
                len(reply.split()),
                latency_ms,
            )
            return reply
        except Exception as exc:
            logger.error("Gemini API call failed: %s", exc)
            raise GeminiAPIError(
                f"Gemini API call failed: {exc}"
            )

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    def _build_prompt(
        self,
        emotion: str,
        confidence: float,
        message: str,
        history: List[HistoryMessage],
    ) -> str:
        """Assemble the full prompt text to send to Gemini.

        Structure:
            [System prompt]
            ---
            Session context: detected emotion + confidence
            ---
            [Conversation history]
            ---
            [Current turn instruction]

        The special sentinel ``__GREETING__`` causes a greeting to be generated
        without representing a real user message in the conversation.

        Args:
            emotion:    Detected emotion label.
            confidence: Detection confidence percentage.
            message:    User message text or ``__GREETING__``.
            history:    Prior conversation turns.

        Returns:
            The complete prompt string.
        """
        conf_str = f"{confidence:.0f}%" if confidence > 0 else "unknown"
        is_greeting = message.strip() == "__GREETING__"

        parts: list[str] = [
            _SYSTEM_PROMPT,
            "---",
            f"Session context: The user's facial expression was detected as **{emotion}** "
            f"(confidence: {conf_str}). Use this as a gentle starting point only.",
            "---",
        ]

        # Append conversation history
        if history:
            parts.append("Conversation so far:")
            for turn in history:
                role_label = "User" if turn.role == "user" else "EmoSense"
                parts.append(f"{role_label}: {turn.content}")
            parts.append("---")

        # Current instruction
        if is_greeting:
            parts.append(
                f"This is the start of the session. The user hasn't spoken yet. "
                f"Their expression suggests they may be feeling {emotion}. "
                "Write a warm, brief opening message (1–2 sentences) that gently "
                "acknowledges their expression without assuming how they feel, and "
                "invites them to share. Do not start with 'Hello' or 'Hi'."
            )
        else:
            parts.append(f"User: {message}")
            parts.append(
                "EmoSense: (Reply naturally in 1–3 short sentences. "
                "Stay empathetic and conversational. Do not label your response.)"
            )

        return "\n".join(parts)
