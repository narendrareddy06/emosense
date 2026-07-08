"""
Emotion Detection Service
=========================
Loads a trained TensorFlow Keras model once at startup and exposes a single
public method ``predict_emotion`` that accepts raw image bytes and returns
the detected emotion label, confidence percentage, and per-class probabilities.

Preprocessing pipeline (identical to the original Streamlit app):
    1. Decode image bytes → BGR ndarray via cv2.imdecode
    2. Detect faces with OpenCV Haar Cascade (scaleFactor=1.3, minNeighbors=5)
    3. Select the largest detected face by bounding-box area
    4. Crop the face ROI from the BGR frame
    5. Convert cropped ROI → Grayscale
    6. Resize → 48×48 pixels
    7. Normalise pixel values to float32 in [0, 1]
    8. Reshape → (1, 48, 48, 1)
    9. Call model.predict() with verbose=0
"""

from __future__ import annotations

import logging
import time
from typing import Any, Dict, List

import cv2
import numpy as np

from app.core.errors import (
    EmotionDetectionError,
    ModelNotLoadedError,
    NoFaceDetectedError,
)

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Constants — must match the original Streamlit app exactly
# ---------------------------------------------------------------------------
_CASCADE_SCALE_FACTOR = 1.3
_CASCADE_MIN_NEIGHBORS = 5
_CASCADE_MIN_SIZE = (30, 30)
_FACE_TARGET_SIZE = (48, 48)


class EmotionService:
    """Handles face detection and emotion classification using a TensorFlow model.

    The model and the Haar Cascade classifier are each loaded exactly once
    during instantiation. The singleton is kept alive via dependency injection
    so every subsequent request reuses the same in-memory objects.
    """

    def __init__(self, model_path: str, emotion_labels: List[str]) -> None:
        """Load the TF model and the OpenCV face cascade.

        Args:
            model_path:      Filesystem path to the Keras .h5 model file.
            emotion_labels:  Ordered list of label strings matching model output neurons.

        Raises:
            ModelNotLoadedError: If either the model or the cascade cannot be loaded.
        """
        self.model_path = model_path
        self.emotion_labels = emotion_labels
        self.model = self._load_tf_model(model_path)
        self.face_cascade = self._load_face_cascade()

    # ------------------------------------------------------------------
    # Private — initialisation helpers
    # ------------------------------------------------------------------

    def _load_tf_model(self, model_path: str):
        """Load the Keras model from disk.

        Args:
            model_path: Path to the .h5 model file.

        Returns:
            A compiled Keras Model ready for inference.

        Raises:
            ModelNotLoadedError: On any loading failure.
        """
        try:
            # Import here to avoid a top-level TF import cost at module parse time
            import tensorflow as tf  # noqa: PLC0415

            logger.info("Loading TensorFlow model from '%s' …", model_path)
            start = time.perf_counter()
            model = tf.keras.models.load_model(model_path)
            elapsed = time.perf_counter() - start
            logger.info(
                "TensorFlow model loaded successfully in %.2f s | "
                "Input shape: %s | Output classes: %d",
                elapsed,
                model.input_shape,
                model.output_shape[-1],
            )
            # Validate that the number of labels matches the model's output neurons.
            # Catches misconfiguration early at startup instead of silently mislabelling.
            num_outputs = model.output_shape[-1]
            if len(self.emotion_labels) != num_outputs:
                raise ModelNotLoadedError(
                    f"EMOTION_LABELS has {len(self.emotion_labels)} entries but the model "
                    f"has {num_outputs} output neurons. Update EMOTION_LABELS in "
                    "settings.py to match the model exactly."
                )
            return model
        except FileNotFoundError:
            raise ModelNotLoadedError(
                f"Model file not found: '{model_path}'. "
                "Ensure MODEL_PATH in .env points to the correct location."
            )
        except Exception as exc:
            raise ModelNotLoadedError(
                f"Failed to load TensorFlow model from '{model_path}': {exc}"
            )

    def _load_face_cascade(self) -> Any:
        """Load the OpenCV Haar Cascade frontal-face detector.

        Returns:
            A loaded CascadeClassifier instance.

        Raises:
            ModelNotLoadedError: If the cascade XML file cannot be located or loaded.
        """
        try:
            cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
            cascade = cv2.CascadeClassifier(cascade_path)
            if cascade.empty():
                raise RuntimeError("CascadeClassifier.empty() returned True.")
            logger.info("OpenCV Haar Cascade loaded from '%s'.", cascade_path)
            return cascade
        except Exception as exc:
            raise ModelNotLoadedError(
                f"Failed to load Haar Cascade face detector: {exc}"
            )

    # ------------------------------------------------------------------
    # Private — image processing helpers
    # ------------------------------------------------------------------

    def _decode_image(self, image_bytes: bytes) -> np.ndarray:
        """Decode raw image bytes into a BGR ndarray.

        Args:
            image_bytes: Raw binary content of an uploaded image file.

        Returns:
            A BGR uint8 ndarray.

        Raises:
            EmotionDetectionError: If the bytes cannot be decoded as an image.
        """
        buffer = np.frombuffer(image_bytes, dtype=np.uint8)
        image_bgr = cv2.imdecode(buffer, cv2.IMREAD_COLOR)
        if image_bgr is None:
            raise EmotionDetectionError(
                "The uploaded file could not be decoded as a valid image. "
                "Please upload a JPEG or PNG file."
            )
        return image_bgr

    def _detect_largest_face(self, image_bgr: np.ndarray) -> np.ndarray:
        """Detect faces in the image and return the largest face ROI.

        Uses the same Haar Cascade parameters as the original Streamlit app:
            scaleFactor=1.3, minNeighbors=5, minSize=(30, 30)

        Args:
            image_bgr: Full-frame BGR image.

        Returns:
            A BGR crop of the largest detected face.

        Raises:
            NoFaceDetectedError: If no face is found in the image.
        """
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        faces = self.face_cascade.detectMultiScale(
            gray,
            scaleFactor=_CASCADE_SCALE_FACTOR,
            minNeighbors=_CASCADE_MIN_NEIGHBORS,
            minSize=_CASCADE_MIN_SIZE,
        )

        if len(faces) == 0:
            raise NoFaceDetectedError()

        # Select the face with the largest bounding-box area (same logic as original)
        best_x, best_y, best_w, best_h = max(
            faces, key=lambda rect: rect[2] * rect[3]
        )
        logger.debug(
            "Detected %d face(s). Largest: x=%d y=%d w=%d h=%d",
            len(faces),
            best_x,
            best_y,
            best_w,
            best_h,
        )
        face_roi = image_bgr[best_y : best_y + best_h, best_x : best_x + best_w]
        return face_roi

    def _preprocess_face(self, face_bgr: np.ndarray) -> np.ndarray:
        """Apply the exact preprocessing pipeline from the original Streamlit app.

        Steps:
            1. BGR → Grayscale
            2. Resize to 48×48
            3. Cast to float32 and normalise to [0, 1]
            4. Reshape to (1, 48, 48, 1)

        Args:
            face_bgr: Cropped BGR face region.

        Returns:
            A float32 ndarray of shape (1, 48, 48, 1) ready for model.predict().
        """
        face_gray = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2GRAY)
        face_resized = cv2.resize(face_gray, _FACE_TARGET_SIZE)
        face_normalized = face_resized.astype("float32") / 255.0
        # np.expand_dims twice: first for batch dim (axis=0), then channel dim (axis=-1)
        face_input = np.expand_dims(np.expand_dims(face_normalized, axis=0), axis=-1)
        return face_input  # shape: (1, 48, 48, 1)

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def predict_emotion(self, image_bytes: bytes) -> Dict[str, Any]:
        """Full inference pipeline: decode → detect face → preprocess → predict.

        This method is the sole entry-point used by the API endpoint and is
        designed to be consumed by the Gemini service in a later step without
        any code changes.

        Args:
            image_bytes: Raw binary content of the uploaded image.

        Returns:
            A dict with keys:
                ``emotion``       – str, e.g. "Happy"
                ``confidence``    – float, percentage 0–100, e.g. 94.23
                ``probabilities`` – Dict[str, float], raw softmax values per label

        Raises:
            EmotionDetectionError: Image decode failed or prediction pipeline error.
            NoFaceDetectedError:   No face was found in the image (HTTP 400).
        """
        # 1. Decode bytes → BGR frame
        image_bgr = self._decode_image(image_bytes)

        # 2. Detect the largest face and crop
        face_roi = self._detect_largest_face(image_bgr)

        # 3. Preprocess: Gray → 48×48 → float32/255 → (1,48,48,1)
        face_input = self._preprocess_face(face_roi)

        # 4. Run inference, measure latency
        try:
            t0 = time.perf_counter()
            raw_predictions = self.model.predict(face_input, verbose=0)
            latency_ms = (time.perf_counter() - t0) * 1000
        except Exception as exc:
            raise EmotionDetectionError(
                f"Model prediction failed unexpectedly: {exc}"
            )

        # 5. Parse results
        scores: np.ndarray = raw_predictions[0]           # shape: (7,)
        top_idx: int = int(np.argmax(scores))
        top_label: str = self.emotion_labels[top_idx]
        top_confidence: float = round(float(scores[top_idx]) * 100, 2)
        probabilities: Dict[str, float] = {
            label: round(float(scores[i]), 4)
            for i, label in enumerate(self.emotion_labels)
        }

        logger.info(
            "Emotion: %-10s | Confidence: %6.2f%% | Latency: %.1f ms",
            top_label,
            top_confidence,
            latency_ms,
        )
        return {
            "emotion": top_label,
            "confidence": top_confidence,
            "probabilities": probabilities,
        }
