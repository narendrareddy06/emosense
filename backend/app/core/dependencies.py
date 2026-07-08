from functools import lru_cache

from fastapi import Depends

from app.config.settings import Settings, settings
from app.services.emotion_service import EmotionService
from app.services.gemini_service import GeminiService


@lru_cache()
def get_settings() -> Settings:
    """Return the application configuration singleton (LRU-cached)."""
    return settings


# Module-level singletons — populated during the lifespan startup event.
# Both services are initialised eagerly (not lazily) so that heavy resources
# (TF model, Haar Cascade) are available before the first request arrives.
_emotion_service: EmotionService | None = None
_gemini_service: GeminiService | None = None


def init_emotion_service(cfg: Settings) -> EmotionService:
    """Instantiate and cache the EmotionService singleton.

    Called once during application startup (lifespan). Subsequent calls from
    FastAPI's dependency system return the already-constructed instance.

    Args:
        cfg: Application settings containing MODEL_PATH and EMOTION_LABELS.

    Returns:
        The shared EmotionService singleton.
    """
    global _emotion_service
    if _emotion_service is None:
        _emotion_service = EmotionService(
            model_path=cfg.MODEL_PATH,
            emotion_labels=cfg.EMOTION_LABELS,
        )
    return _emotion_service


def get_emotion_service(cfg: Settings = Depends(get_settings)) -> EmotionService:
    """FastAPI dependency that returns the cached EmotionService singleton.

    If the service has not yet been initialised (should not happen after
    startup), it is created on-demand as a fallback.
    """
    global _emotion_service
    if _emotion_service is None:
        _emotion_service = EmotionService(
            model_path=cfg.MODEL_PATH,
            emotion_labels=cfg.EMOTION_LABELS,
        )
    return _emotion_service


def get_gemini_service(cfg: Settings = Depends(get_settings)) -> GeminiService:
    """FastAPI dependency that returns the cached GeminiService singleton."""
    global _gemini_service
    if _gemini_service is None:
        _gemini_service = GeminiService(api_key=cfg.GEMINI_API_KEY)
    return _gemini_service
