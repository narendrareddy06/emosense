from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    PROJECT_NAME: str = "EmoSense API"
    DEBUG: bool = True
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # CORS Configuration
    ALLOWED_ORIGINS: List[str] = ["*"]

    # AI Services Configuration
    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    MODEL_PATH: str = "model/emotion_model.h5"

    # Supabase Configuration
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""

    # Sarvam AI Configuration
    SARVAM_API: str = ""


    # Emotion label mapping — index corresponds to the model's output neuron order.
    # IMPORTANT: This model has output shape (None, 6) — it was trained on a
    # 6-class variant of FER2013 that omits the "Disgust" category (which is
    # severely underrepresented in that dataset). If you swap the model file,
    # update this list to match the new model's output neurons exactly.
    EMOTION_LABELS: List[str] = [
        "Angry",    # 0
        "Fear",     # 1
        "Happy",    # 2
        "Neutral",  # 3
        "Sad",      # 4
        "Surprise", # 5
    ]


settings = Settings()
