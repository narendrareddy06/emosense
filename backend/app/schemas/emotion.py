from pydantic import BaseModel, Field
from typing import Dict


class EmotionDetectionResponse(BaseModel):
    """Response schema for the POST /detect-emotion endpoint."""

    success: bool = Field(True, description="Whether the request succeeded.")
    emotion: str = Field(..., description="The detected facial expression label.")
    confidence: float = Field(
        ...,
        description="Confidence of the top emotion as a percentage (0.0–100.0).",
    )
    probabilities: Dict[str, float] = Field(
        ...,
        description=(
            "Raw softmax probability for each emotion label (values sum to ~1.0)."
        ),
    )

    model_config = {
        "json_schema_extra": {
            "example": {
                "success": True,
                "emotion": "Happy",
                "confidence": 94.23,
                "probabilities": {
                    "Angry": 0.01,
                    "Disgust": 0.00,
                    "Fear": 0.02,
                    "Happy": 0.94,
                    "Neutral": 0.02,
                    "Sad": 0.00,
                    "Surprise": 0.01,
                },
            }
        }
    }
