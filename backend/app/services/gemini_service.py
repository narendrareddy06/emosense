"""
Gemini Service — LLM Provider Chain with Native Chat Memory
=============================================================
Attempts providers in order until one succeeds:

  1. Google Gemini  (google-genai SDK — native system instruction & contents)
  2. Groq / Llama 3 (groq SDK — native structured roles & message history)
  3. Built-in FallbackEngine  (always works, template safety net)

Design decisions:
- Providers are passed structured `history` and the current `message` turns.
- They format this natively using the API's actual chat completion structures.
- This ensures **perfect, high-fidelity conversation memory** where the LLMs
  can clearly distinguish between their own previous replies and user messages.
"""

from __future__ import annotations

import logging
import random
import time
from abc import ABC, abstractmethod
from typing import List

from app.schemas.chat import HistoryMessage

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Shared system prompt (used by Gemini and Groq)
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
- Keep each reply to user in long  sentences unless the user shares something deep.
"""


# ---------------------------------------------------------------------------
# Abstract base provider
# ---------------------------------------------------------------------------

class _LLMProvider(ABC):
    """Base interface for all LLM providers in the chain."""

    @property
    @abstractmethod
    def name(self) -> str: ...

    @property
    @abstractmethod
    def available(self) -> bool:
        """True if this provider has been successfully initialised."""
        ...

    @abstractmethod
    def generate(
        self,
        emotion: str,
        confidence: float,
        message: str,
        history: List[HistoryMessage],
    ) -> str:
        """Call the underlying model with structured history and return the reply.

        Raises any exception on failure — the caller handles retrying.
        """
        ...


# ---------------------------------------------------------------------------
# Provider 1 — Google Gemini
# ---------------------------------------------------------------------------

class _GeminiProvider(_LLMProvider):
    _MODEL = "gemini-2.0-flash"

    def __init__(self, api_key: str) -> None:
        self._client = None
        if not api_key:
            logger.info("Gemini: no API key — provider disabled.")
            return
        try:
            from google import genai  # noqa: PLC0415
            self._client = genai.Client(api_key=api_key)
            logger.info("Gemini provider ready — model: %s", self._MODEL)
        except Exception as exc:
            logger.warning("Gemini provider failed to init: %s", exc)

    @property
    def name(self) -> str:
        return "Gemini"

    @property
    def available(self) -> bool:
        return self._client is not None

    def generate(
        self,
        emotion: str,
        confidence: float,
        message: str,
        history: List[HistoryMessage],
    ) -> str:
        from google.genai import types  # noqa: PLC0415

        conf_str = f"{confidence:.0f}%" if confidence > 0 else "unknown"
        is_greeting = message.strip() == "__GREETING__"

        # System prompt containing persona and session context
        system_content = (
            f"{_SYSTEM_PROMPT}\n\n"
            f"Session context: The user's initial facial expression suggests they may be feeling {emotion} "
            f"(confidence: {conf_str})."
        )

        config = types.GenerateContentConfig(
            system_instruction=system_content,
            temperature=0.7,
            max_output_tokens=256,
        )

        # Build contents structure with proper roles (user vs model)
        contents = []
        for turn in history:
            if turn.content == "__GREETING__":
                continue
            role = "user" if turn.role == "user" else "model"
            contents.append(
                types.Content(
                    role=role,
                    parts=[types.Part.from_text(text=turn.content)]
                )
            )

        if is_greeting:
            contents.append(
                types.Content(
                    role="user",
                    parts=[types.Part.from_text(
                        text=f"I have just started the session. My expression suggests I am {emotion}. "
                             "Write a warm, brief opening message to begin our conversation."
                    )]
                )
            )
        else:
            contents.append(
                types.Content(
                    role="user",
                    parts=[types.Part.from_text(text=message)]
                )
            )

        t0 = time.perf_counter()
        response = self._client.models.generate_content(
            model=self._MODEL,
            contents=contents,
            config=config,
        )
        ms = (time.perf_counter() - t0) * 1000
        reply = response.text.strip()
        logger.info("Gemini reply | words=%d | latency=%.0f ms", len(reply.split()), ms)
        return reply


# ---------------------------------------------------------------------------
# Provider 2 — Groq (Llama 3 — free tier)
# ---------------------------------------------------------------------------

class _GroqProvider(_LLMProvider):
    # Ranked by quality; falls to next if one is unavailable
    _MODELS = [
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "gemma2-9b-it",
    ]

    def __init__(self, api_key: str) -> None:
        self._client = None
        self._model: str | None = None
        if not api_key:
            logger.info("Groq: no API key — provider disabled.")
            return
        try:
            from groq import Groq  # noqa: PLC0415
            self._client = Groq(api_key=api_key)
            self._model = self._MODELS[0]
            logger.info("Groq provider ready — model: %s", self._model)
        except Exception as exc:
            logger.warning("Groq provider failed to init: %s", exc)

    @property
    def name(self) -> str:
        return f"Groq/{self._model or 'unknown'}"

    @property
    def available(self) -> bool:
        return self._client is not None

    def generate(
        self,
        emotion: str,
        confidence: float,
        message: str,
        history: List[HistoryMessage],
    ) -> str:
        conf_str = f"{confidence:.0f}%" if confidence > 0 else "unknown"
        is_greeting = message.strip() == "__GREETING__"

        # System prompt with context
        system_content = (
            f"{_SYSTEM_PROMPT}\n\n"
            f"Session context: The user's initial facial expression suggests they may be feeling {emotion} "
            f"(confidence: {conf_str})."
        )

        messages = [{"role": "system", "content": system_content}]

        # Add history turns natively
        for turn in history:
            if turn.content == "__GREETING__":
                continue
            role = "user" if turn.role == "user" else "assistant"
            messages.append({"role": role, "content": turn.content})

        # Add current message
        if is_greeting:
            messages.append({
                "role": "user",
                "content": f"I have just started the session. My expression suggests I am {emotion}. "
                           "Write a warm, brief opening message to begin our conversation."
            })
        else:
            messages.append({"role": "user", "content": message})

        last_exc: Exception | None = None

        for model in self._MODELS:
            try:
                t0 = time.perf_counter()
                completion = self._client.chat.completions.create(
                    model=model,
                    messages=messages,
                    max_tokens=256,
                    temperature=0.75,
                )
                ms = (time.perf_counter() - t0) * 1000
                reply = completion.choices[0].message.content.strip()
                self._model = model
                logger.info(
                    "Groq reply | model=%s | words=%d | latency=%.0f ms",
                    model, len(reply.split()), ms,
                )
                return reply
            except Exception as exc:
                logger.warning("Groq model '%s' failed: %s — trying next.", model, exc)
                last_exc = exc

        raise last_exc


# ---------------------------------------------------------------------------
# Provider 3 — Built-in FallbackEngine (always works, template safety net)
# ---------------------------------------------------------------------------

class _FallbackProvider(_LLMProvider):
    _GREETINGS: dict[str, list[str]] = {
        "happy": [
            "There's a warmth in your expression that's hard to miss. What's got you smiling today?",
            "Something seems to be lifting your spirits — I'd love to hear what's on your mind.",
            "You seem like you're carrying some good energy today. What's been happening?",
        ],
        "sad": [
            "It looks like today might feel a little heavy. Whenever you're ready, I'm here to listen.",
            "Sometimes just having somewhere to put your thoughts helps. Take your time — what's going on?",
            "I'm here, and there's no rush. What's been weighing on you?",
        ],
        "angry": [
            "It seems like something's been getting under your skin. Feel free to let it out — I'm listening.",
            "Frustration can build up quietly. What's been going on?",
            "Something's clearly on your mind. I won't judge — tell me what happened.",
        ],
        "fear": [
            "It seems like something might be worrying you. You don't have to face it alone — what's going on?",
            "Whatever's on your mind, this is a safe place to say it. What's troubling you?",
            "I'm right here with you. What's making you feel uneasy?",
        ],
        "neutral": [
            "Good to see you. No pressure to have anything specific to say — how's your day been?",
            "Sometimes it's nice to just have a place to think out loud. What's on your mind?",
            "You seem composed. Is there anything you'd like to talk through today?",
        ],
        "surprise": [
            "Something seems to have caught you off guard. What happened?",
            "Your expression says something unexpected is going on — care to share?",
            "Looks like life threw something interesting your way. Tell me about it.",
        ],
    }
    _DEFAULT_GREETINGS = [
        "Glad you're here. Whatever's on your mind, I'm ready to listen.",
        "Take your time — there's no wrong way to start. How are you feeling today?",
    ]

    _KEYWORD_REPLIES: list[tuple[list[str], list[str]]] = [
        (["stress", "stressed", "overwhelm"], [
            "That sounds really heavy. What part feels the most overwhelming right now?",
            "Stress has a way of blurring everything together. Is it one specific thing, or a lot piling up?",
        ]),
        (["anxious", "anxiety", "nervous", "worry", "worried"], [
            "Anxiety can feel all-consuming. Is there something specific triggering it?",
            "That restless feeling is really hard to sit with. What's your mind running through?",
        ]),
        (["sad", "upset", "cry", "crying", "down", "low"], [
            "I'm sorry you're feeling that way. Do you want to talk about what's behind it?",
            "It's okay to feel low sometimes. What's been going on?",
        ]),
        (["angry", "frustrated", "furious", "mad", "annoyed"], [
            "That frustration sounds real. What happened?",
            "It makes sense to feel that way. Tell me more — what set it off?",
        ]),
        (["happy", "great", "amazing", "excited", "wonderful"], [
            "That's great to hear! What's been going well?",
            "It sounds like something good is happening — tell me more.",
        ]),
        (["lonely", "alone", "isolated"], [
            "Feeling alone is one of the hardest things. Is there anything specific that's brought this on?",
            "I'm here, and I'm glad you reached out. How long have you been feeling this way?",
        ]),
        (["tired", "exhausted", "drained", "burnout"], [
            "It sounds like you really need some rest. Is it physical tiredness, or something deeper?",
            "Burnout creeps up slowly and then hits hard. What's been draining you the most?",
        ]),
        (["work", "job", "boss", "office"], [
            "Work stress is really common but no less draining. What's going on there?",
            "That sounds frustrating. Is it the workload, the people, or something else?",
        ]),
        (["relationship", "partner", "family", "friend"], [
            "Relationships can be complicated. What's been going on?",
            "People close to us can sometimes be the hardest to deal with. What happened?",
        ]),
        (["advice", "help", "what should", "what do i"], [
            "Happy to think through this with you. What's the situation?",
            "Let's think about this together. What are you weighing up?",
        ]),
    ]
    _GENERIC_REPLIES = [
        "I hear you. Take your time — there's no wrong way to say what you mean.",
        "That makes sense. What else is on your mind?",
        "I'm listening. What would feel helpful to talk through right now?",
        "Thanks for sharing that. How long have you been feeling this way?",
        "That sounds like a lot to carry. What do you think is at the heart of it?",
    ]
    _DEEP_REPLIES = [
        "You've shared a lot today. How are you feeling right now, compared to when we started?",
        "Is there something we haven't touched on yet that's still on your mind?",
        "It takes courage to open up like this. What do you think would help most right now?",
    ]

    @property
    def name(self) -> str:
        return "FallbackEngine"

    @property
    def available(self) -> bool:
        return True

    def generate(
        self,
        emotion: str,
        confidence: float,
        message: str,
        history: List[HistoryMessage],
    ) -> str:
        raise NotImplementedError("Use generate_greeting() or generate_reply() directly.")

    def generate_greeting(self, emotion: str) -> str:
        pool = self._GREETINGS.get(emotion.lower(), self._DEFAULT_GREETINGS)
        return random.choice(pool)

    def generate_reply(self, message: str, history: List[HistoryMessage]) -> str:
        if len(history) >= 8 and random.random() < 0.25:
            return random.choice(self._DEEP_REPLIES)
        text = message.lower()
        for keywords, replies in self._KEYWORD_REPLIES:
            if any(kw in text for kw in keywords):
                return random.choice(replies)
        return random.choice(self._GENERIC_REPLIES)


# ---------------------------------------------------------------------------
# GeminiService — public facade that walks the provider chain
# ---------------------------------------------------------------------------

class GeminiService:
    """Generates empathetic conversational replies via a provider chain.

    Tries providers in order:
        1. Gemini  → 2. Groq (Llama 3)  → 3. Built-in FallbackEngine
    """

    def __init__(self, gemini_api_key: str = "", groq_api_key: str = "") -> None:
        self._gemini  = _GeminiProvider(gemini_api_key)
        self._groq    = _GroqProvider(groq_api_key)
        self._fallback = _FallbackProvider()

        active = [p.name for p in [self._gemini, self._groq] if p.available]
        logger.info(
            "GeminiService ready | active providers: %s | fallback: always on",
            active or ["none"],
        )

    def generate_reply(
        self,
        emotion: str,
        confidence: float,
        message: str,
        history: List[HistoryMessage],
    ) -> str:
        is_greeting = message.strip() == "__GREETING__"

        # ── Try LLM providers with structured history ──────────────────
        for provider in (self._gemini, self._groq):
            if not provider.available:
                continue
            try:
                return provider.generate(emotion, confidence, message, history)
            except Exception as exc:
                logger.warning(
                    "%s unavailable (%s) — trying next provider.", provider.name, exc
                )

        # ── Fallback ───────────────────────────────────────────────────
        logger.info("All LLM providers failed — using FallbackEngine.")
        if is_greeting:
            return self._fallback.generate_greeting(emotion)
        return self._fallback.generate_reply(message, history)
