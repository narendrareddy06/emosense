from fastapi import Request
from fastapi.responses import JSONResponse
import logging

logger = logging.getLogger(__name__)


class EmoSenseException(Exception):
    """Base exception class for all EmoSense API errors."""

    def __init__(self, message: str, status_code: int = 400):
        self.message = message
        self.status_code = status_code
        super().__init__(self.message)


class EmotionDetectionError(EmoSenseException):
    """Raised when image decoding or the prediction pipeline fails unexpectedly."""

    def __init__(
        self,
        message: str = "Failed to process the image for emotion detection.",
        status_code: int = 422,
    ):
        super().__init__(message, status_code)


class NoFaceDetectedError(EmoSenseException):
    """Raised when the Haar Cascade finds no face in the uploaded image."""

    def __init__(self, message: str = "No face detected in the uploaded image."):
        super().__init__(message, status_code=400)


class ModelNotLoadedError(EmoSenseException):
    """Raised at startup when the TensorFlow model cannot be loaded from disk."""

    def __init__(
        self,
        message: str = "Emotion detection model could not be loaded. Check MODEL_PATH.",
        status_code: int = 503,
    ):
        super().__init__(message, status_code)


class GeminiAPIError(EmoSenseException):
    """Raised when Gemini API communication or reply generation fails."""

    def __init__(
        self,
        message: str = "Failed to generate AI response from Gemini.",
        status_code: int = 502,
    ):
        super().__init__(message, status_code)


async def emosense_exception_handler(
    request: Request, exc: EmoSenseException
) -> JSONResponse:
    """Catches all EmoSense exceptions and returns a structured JSON error response."""
    logger.error(
        "Error on '%s': %s (HTTP %d)", request.url.path, exc.message, exc.status_code
    )
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "message": exc.message,
            "status_code": exc.status_code,
        },
    )
