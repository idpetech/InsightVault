from openai import OpenAI
from app.core.config import settings
import tempfile
import os

class TranscriptionService:
    def __init__(self):
        self.client = OpenAI(api_key=settings.openai_api_key)
    
    async def transcribe_audio(self, audio_data: bytes) -> str:
        """Transcribe audio data using OpenAI Whisper"""
        try:
            # Create temporary file for audio data
            with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as temp_file:
                temp_file.write(audio_data)
                temp_file_path = temp_file.name
            
            try:
                # Open the file and transcribe
                with open(temp_file_path, "rb") as audio_file:
                    transcript = self.client.audio.transcriptions.create(
                        model="whisper-1",
                        file=audio_file,
                        response_format="text"
                    )
                
                return transcript
                
            finally:
                # Clean up temporary file
                os.unlink(temp_file_path)
                
        except Exception as e:
            raise Exception(f"Transcription failed: {str(e)}")