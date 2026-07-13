import logging
from functools import lru_cache

import jwt
from fastapi import Depends, Header, HTTPException, status
import httpx

from app.config.settings import Settings, settings
from app.services.emotion_service import EmotionService
from app.services.gemini_service import GeminiService
from app.services.supabase_service import SupabaseService
from app.services.sarvam_service import SarvamService

logger = logging.getLogger(__name__)


@lru_cache()
def get_settings() -> Settings:
    """Return the application configuration singleton (LRU-cached)."""
    return settings


# Module-level singletons — populated during the lifespan startup event.
# Heavy resources are initialized eagerly during startup.
_emotion_service: EmotionService | None = None
_gemini_service: GeminiService | None = None
_supabase_service: SupabaseService | None = None
_sarvam_service: SarvamService | None = None


def init_emotion_service(cfg: Settings) -> EmotionService:
    """Instantiate and cache the EmotionService singleton."""
    global _emotion_service
    if _emotion_service is None:
        _emotion_service = EmotionService(
            model_path=cfg.MODEL_PATH,
            emotion_labels=cfg.EMOTION_LABELS,
        )
    return _emotion_service


def get_emotion_service(cfg: Settings = Depends(get_settings)) -> EmotionService:
    """FastAPI dependency that returns the cached EmotionService singleton."""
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
        _gemini_service = GeminiService(
            gemini_api_key=cfg.GEMINI_API_KEY,
            groq_api_key=cfg.GROQ_API_KEY,
        )
    return _gemini_service


def get_supabase_service(cfg: Settings = Depends(get_settings)) -> SupabaseService:
    """FastAPI dependency that returns the cached SupabaseService singleton."""
    global _supabase_service
    if _supabase_service is None:
        _supabase_service = SupabaseService(
            supabase_url=cfg.SUPABASE_URL,
            supabase_anon_key=cfg.SUPABASE_ANON_KEY,
        )
    return _supabase_service


def get_sarvam_service(cfg: Settings = Depends(get_settings)) -> SarvamService:
    """FastAPI dependency that returns the cached SarvamService singleton."""
    global _sarvam_service
    if _sarvam_service is None:
        _sarvam_service = SarvamService()
    return _sarvam_service


# ── JWT Authentication Helper ───────────────────────────────────────────────

class AuthUser:
    """Represents the authenticated user's credentials."""
    def __init__(self, user_id: str, token: str) -> None:
        self.id = user_id
        self.token = token


async def get_current_user(
    authorization: str = Header(..., description="Bearer JWT token from Supabase"),
    cfg: Settings = Depends(get_settings),
) -> AuthUser:
    """Dependency that extracts and validates the Supabase JWT.

    Supports:
    - Offline local decoding if SUPABASE_JWT_SECRET is set (very fast)
    - Online verification fallback against the Supabase Auth API
    """
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header format. Must be Bearer <token>",
        )

    token = authorization.split(" ")[1]

    # Option A: Offline validation (fastest)
    if cfg.SUPABASE_JWT_SECRET:
        try:
            # Supabase tokens are signed using HS256 with the JWT secret
            payload = jwt.decode(
                token,
                cfg.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                audience="authenticated",
            )
            user_id = payload.get("sub")
            if not user_id:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid token payload: subject missing.",
                )
            return AuthUser(user_id=user_id, token=token)
        except jwt.ExpiredSignatureError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token has expired.",
            )
        except jwt.InvalidTokenError as exc:
            logger.warning("Local JWT validation failed: %s. Trying online fallback...", exc)

    # Option B: Online validation (fallback)
    if not cfg.SUPABASE_URL:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase URL is not configured.",
        )

    headers = {"Authorization": f"Bearer {token}", "apikey": cfg.SUPABASE_ANON_KEY}
    url = f"{cfg.SUPABASE_URL.rstrip('/')}/auth/v1/user"

    try:
        async with httpx.AsyncClient() as client:
            res = await client.get(url, headers=headers)
            if res.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid session token.",
                )
            
            user_data = res.json()
            user_id = user_data.get("id")
            if not user_id:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid response from Supabase Auth.",
                )
            return AuthUser(user_id=user_id, token=token)
    except httpx.RequestError as exc:
        logger.error("HTTP request to Supabase Auth failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase authentication service is currently unavailable.",
        )
