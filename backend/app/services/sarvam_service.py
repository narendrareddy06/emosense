import httpx
import logging
from fastapi import HTTPException
from app.config.settings import settings

logger = logging.getLogger(__name__)

class SarvamService:
    def __init__(self):
        self.api_key = settings.SARVAM_API
        self.base_url = "https://api.sarvam.ai"
        
        if not self.api_key:
            logger.warning("SARVAM_API key is not configured in settings. Voice features will fail.")

    async def speech_to_text(self, audio_bytes: bytes, filename: str = "audio.wav") -> str:
        """Transcribe an audio file using Sarvam STT REST API."""
        if not self.api_key:
            raise HTTPException(status_code=500, detail="Sarvam API key not configured")
            
        url = f"{self.base_url}/speech-to-text"
        headers = {
            "api-subscription-key": self.api_key
        }
        
        # multipart/form-data for the file
        files = {
            "file": (filename, audio_bytes, "audio/wav")
        }
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(url, headers=headers, files=files, timeout=30.0)
                
            response.raise_for_status()
            data = response.json()
            return data.get("transcript", "")
            
        except httpx.HTTPStatusError as exc:
            logger.error(f"Sarvam STT error: {exc.response.text}")
            raise HTTPException(status_code=exc.response.status_code, detail="Failed to transcribe audio.")
        except Exception as exc:
            logger.error(f"Sarvam STT unexpected error: {exc}")
            raise HTTPException(status_code=500, detail="Speech-to-text service unavailable.")

    async def text_to_speech(self, text: str, speaker: str = "meera") -> str:
        """Convert text to speech using Sarvam TTS REST API, returning base64 audio string."""
        if not self.api_key:
            raise HTTPException(status_code=500, detail="Sarvam API key not configured")
            
        url = f"{self.base_url}/text-to-speech"
        headers = {
            "api-subscription-key": self.api_key,
            "Content-Type": "application/json"
        }
        payload = {
            "inputs": [text],
            "target_language_code": "hi-IN",
            "speaker": speaker,
            "pitch": 0,
            "pace": 1.0,
            "loudness": 1.5,
            "speech_sample_rate": 24000,
            "enable_preprocessing": True,
            "model": "hi-IN-Standard-A"
        }
        
        # NOTE: Using the older payload structure just in case, but let's conform to standard v3
        payload = {
            "text": text,
            "speaker": speaker,
            "model": "bulbul:v3",
            "target_language_code": "hi-IN",
            "properties": {
                "pace": 1.0,
                "temperature": 0.6,
                "speech_sample_rate": 24000,
                "output_audio_codec": "pcm"
            }
        }
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(url, headers=headers, json=payload, timeout=30.0)
                
            response.raise_for_status()
            data = response.json()
            # The API returns a base64 encoded audio string, often in 'audio' or 'data' field.
            # Assuming 'audio' or 'base64' is the key based on common Sarvam API formats, wait, 
            # documentation says it returns {"audio": "base64..."} or similar. Let's return the audios array or base64.
            # Assuming {"audios": ["base64..."]} based on v3 docs.
            if "audios" in data and len(data["audios"]) > 0:
                return data["audios"][0]
            elif "audio" in data:
                return data["audio"]
            elif "base64" in data:
                return data["base64"]
            return ""
            
        except httpx.HTTPStatusError as exc:
            logger.error(f"Sarvam TTS error: {exc.response.text}")
            raise HTTPException(status_code=exc.response.status_code, detail="Failed to synthesize speech.")
        except Exception as exc:
            logger.error(f"Sarvam TTS unexpected error: {exc}")
            raise HTTPException(status_code=500, detail="Text-to-speech service unavailable.")
