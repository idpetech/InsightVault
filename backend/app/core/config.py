from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    # Database
    database_url: str = "postgresql://postgres:password@localhost:5432/wisdom_capture"
    
    # OpenAI
    openai_api_key: str
    
    # Auth
    secret_key: str = "your-secret-key-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    
    # CORS - Development: Allow all origins for testing
    # TODO: Tighten CORS in production to specific domains only
    cors_origins: str = "*"  # Development only - allows localhost, LAN IPs, and HTTPS tunnels
    
    # Production CORS should be like:
    # cors_origins: str = "https://yourapp.com,https://www.yourapp.com"
    
    # API
    api_v1_prefix: str = "/api/v1"
    
    # File uploads
    max_file_size: int = 50 * 1024 * 1024  # 50MB
    upload_dir: str = "uploads"
    
    class Config:
        env_file = ".env"

settings = Settings()