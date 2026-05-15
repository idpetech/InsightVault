from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.core.database import create_tables
from app.api.v1.api import api_router
import os

app = FastAPI(
    title="Wisdom Capture API",
    description="AI-powered knowledge capture system for preserving operational expertise",
    version="1.0.0"
)

# Create upload directory
os.makedirs(settings.upload_dir, exist_ok=True)

# CORS middleware - Development configuration
# Allows all origins for local development, mobile testing, and HTTPS tunnels
if settings.cors_origins == "*":
    # Development: Allow all origins
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,  # Must be False when allow_origins=["*"]
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    # Production: Specific origins only
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins.split(','),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Create database tables on startup
@app.on_event("startup")
async def startup_event():
    create_tables()

# Include API router
app.include_router(api_router, prefix=settings.api_v1_prefix)

# Health check endpoint
@app.get("/health")
async def health_check():
    return {"status": "healthy", "version": "1.0.0"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)