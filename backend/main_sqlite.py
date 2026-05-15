#!/usr/bin/env python3
"""
SQLite Production FastAPI server with persistent storage and AI processing
This version uses SQLite for immediate persistence without external database dependencies
"""
from fastapi import FastAPI, Form, File, UploadFile, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
import uuid
import json
import tempfile
import os
from datetime import datetime, timedelta
from openai import OpenAI
import asyncio
from typing import Dict, Any, List
from pathlib import Path

# Import our SQLite modules
from app.core.sqlite_database import get_sqlite_db, create_sqlite_tables, get_db_info
from app.models.sqlite_models import User, Capture, Concept, capture_concepts
from app.services.auth import create_access_token, verify_token
from app.services.ai_processing import transcribe_audio, extract_knowledge

# Load configuration from .env
from app.core.config import settings

# Initialize OpenAI client
client = OpenAI(api_key=settings.openai_api_key)

app = FastAPI(
    title="Wisdom Capture API (SQLite)",
    description="Production version with SQLite database and full AI processing",
    version="1.0.0-sqlite"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(','),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
security = HTTPBearer()

# Create uploads directory
UPLOAD_DIR = Path("data/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

@app.on_event("startup")
async def startup_event():
    """Initialize database tables"""
    create_sqlite_tables()
    print("🚀 SQLite server starting with persistent storage")
    print(f"📁 Database location: {get_db_info()['path']}")

@app.get("/health")
async def health_check():
    db_info = get_db_info()
    return {
        "status": "healthy", 
        "version": "1.0.0-sqlite", 
        "database": "SQLite",
        "database_size_mb": db_info["size_mb"],
        "database_path": db_info["path"],
        "ai_processing": "enabled",
        "whisper": "available",
        "gpt4": "available",
        "features": ["persistent_storage", "user_auth", "knowledge_extraction", "concept_mapping"]
    }

@app.post("/api/v1/auth/register")
async def register(
    email: str = Form(...), 
    password: str = Form(...),
    db: Session = Depends(get_sqlite_db)
):
    # Check if user already exists
    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="User with this email already exists"
        )
    
    # Create new user
    user = User(
        id=str(uuid.uuid4()),
        email=email,
        hashed_password=password,  # In production, hash this properly!
        is_active=True
    )
    
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Create access token
    access_token = create_access_token(data={"sub": user.email})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user.id
    }

@app.post("/api/v1/auth/login")
async def login(
    email: str = Form(...), 
    password: str = Form(...),
    db: Session = Depends(get_sqlite_db)
):
    user = db.query(User).filter(User.email == email).first()
    if not user or user.hashed_password != password:  # In production, verify hash!
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )
    
    access_token = create_access_token(data={"sub": user.email})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user.id
    }

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_sqlite_db)
):
    """Get current authenticated user"""
    token = credentials.credentials
    email = verify_token(token)
    if not email:
        raise HTTPException(
            status_code=401,
            detail="Invalid authentication credentials"
        )
    
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return user

@app.get("/api/v1/auth/me")
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "is_active": current_user.is_active,
        "created_at": current_user.created_at.isoformat()
    }

@app.post("/api/v1/captures/upload")
async def upload_capture(
    audio: UploadFile = File(...),
    user_id: str = Form(...),
    recorded_at: str = Form(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_sqlite_db)
):
    capture_id = str(uuid.uuid4())
    
    try:
        # Read audio data
        audio_data = await audio.read()
        
        # Save audio file to disk
        audio_path = UPLOAD_DIR / f"{capture_id}.webm"
        with open(audio_path, "wb") as f:
            f.write(audio_data)
        
        # Create initial capture record
        capture = Capture(
            id=capture_id,
            user_id=current_user.id,
            audio_filename=audio.filename or f"capture_{capture_id}.webm",
            audio_mime_type=audio.content_type or "audio/webm",
            audio_size=len(audio_data),
            audio_file_path=str(audio_path),
            sync_state="UPLOADED",
            recorded_at=datetime.fromisoformat(recorded_at.replace('Z', '+00:00'))
        )
        
        db.add(capture)
        db.commit()
        db.refresh(capture)
        
        # Process asynchronously
        asyncio.create_task(process_capture_async(capture_id, audio_data))
        
        return {"id": capture_id, "status": "uploaded", "message": "Processing started"}
        
    except Exception as e:
        db.rollback()
        return {"error": f"Upload failed: {str(e)}"}

async def process_capture_async(capture_id: str, audio_data: bytes):
    """Process capture with real AI and database storage"""
    db = next(get_sqlite_db())  # Get fresh session for async task
    
    try:
        capture = db.query(Capture).filter(Capture.id == capture_id).first()
        if not capture:
            return
        
        # Step 1: Transcription
        capture.sync_state = "TRANSCRIBING"
        db.commit()
        
        transcript = await transcribe_audio(audio_data, client)
        capture.transcript = transcript
        capture.sync_state = "TRANSCRIBED"
        db.commit()
        
        # Step 2: Knowledge Extraction
        capture.sync_state = "STRUCTURING"
        db.commit()
        
        extracted = await extract_knowledge(transcript, client)
        
        # Update capture with extracted data
        capture.title = extracted.get('title', '')
        capture.summary = extracted.get('summary', '')
        capture.concepts = extracted.get('concepts', [])
        capture.heuristics = extracted.get('heuristics', [])
        capture.anti_patterns = extracted.get('anti_patterns', [])
        capture.diagnostic_signals = extracted.get('diagnostic_signals', [])
        capture.decision_rules = extracted.get('decision_rules', [])
        capture.tradeoffs = extracted.get('tradeoffs', [])
        capture.operational_risks = extracted.get('operational_risks', [])
        capture.related_domains = extracted.get('related_domains', [])
        capture.emotional_tone = extracted.get('emotional_tone', '')
        capture.confidence_score = extracted.get('confidence_score', 0.0)
        
        capture.sync_state = "STRUCTURED"
        db.commit()
        
        # Step 3: Create concept relationships
        await create_concept_relationships(capture, db)
        
        capture.sync_state = "INDEXED"
        db.commit()
        
        print(f"✅ Processed capture {capture_id}: {capture.title}")
        
    except Exception as e:
        capture = db.query(Capture).filter(Capture.id == capture_id).first()
        if capture:
            capture.sync_state = "FAILED"
            capture.processing_errors = {"error": str(e)}
            db.commit()
        print(f"❌ Processing failed for {capture_id}: {e}")
    finally:
        db.close()

async def create_concept_relationships(capture: Capture, db: Session):
    """Create concept entities and relationships"""
    for concept_name in capture.concepts or []:
        # Find or create concept
        concept = db.query(Concept).filter(Concept.name == concept_name).first()
        if not concept:
            concept = Concept(name=concept_name, frequency=1)
            db.add(concept)
            db.commit()
            db.refresh(concept)
        else:
            # Increment frequency
            concept.frequency += 1
            db.commit()
        
        # Create relationship if it doesn't exist
        existing = db.execute(
            capture_concepts.select().where(
                and_(
                    capture_concepts.c.capture_id == capture.id,
                    capture_concepts.c.concept_id == concept.id
                )
            )
        ).first()
        
        if not existing:
            db.execute(
                capture_concepts.insert().values(
                    capture_id=capture.id,
                    concept_id=concept.id
                )
            )
    
    db.commit()

@app.get("/api/v1/captures/")
async def list_captures(
    skip: int = 0, 
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_sqlite_db)
):
    captures = db.query(Capture).filter(
        Capture.user_id == current_user.id
    ).order_by(Capture.created_at.desc()).offset(skip).limit(limit).all()
    
    return [
        {
            "id": c.id,
            "title": c.title,
            "summary": c.summary,
            "concepts": c.concepts,
            "heuristics": c.heuristics,
            "sync_state": c.sync_state,
            "created_at": c.created_at.isoformat(),
            "recorded_at": c.recorded_at.isoformat(),
            "confidence_score": c.confidence_score,
            "audio_duration": c.audio_duration
        }
        for c in captures
    ]

@app.get("/api/v1/captures/{capture_id}")
async def get_capture(
    capture_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_sqlite_db)
):
    capture = db.query(Capture).filter(
        and_(Capture.id == capture_id, Capture.user_id == current_user.id)
    ).first()
    
    if not capture:
        raise HTTPException(status_code=404, detail="Capture not found")
    
    return {
        "id": capture.id,
        "title": capture.title,
        "summary": capture.summary,
        "transcript": capture.transcript,
        "concepts": capture.concepts,
        "heuristics": capture.heuristics,
        "anti_patterns": capture.anti_patterns,
        "diagnostic_signals": capture.diagnostic_signals,
        "decision_rules": capture.decision_rules,
        "tradeoffs": capture.tradeoffs,
        "operational_risks": capture.operational_risks,
        "related_domains": capture.related_domains,
        "emotional_tone": capture.emotional_tone,
        "confidence_score": capture.confidence_score,
        "sync_state": capture.sync_state,
        "created_at": capture.created_at.isoformat(),
        "recorded_at": capture.recorded_at.isoformat(),
        "audio_duration": capture.audio_duration,
        "user_notes": capture.user_notes,
        "user_tags": capture.user_tags
    }

@app.get("/api/v1/search/")
async def search_captures(
    query: str,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_sqlite_db)
):
    # Search through transcripts, titles, and concepts
    captures = db.query(Capture).filter(
        and_(
            Capture.user_id == current_user.id,
            or_(
                Capture.transcript.like(f"%{query}%"),
                Capture.title.like(f"%{query}%"),
                Capture.summary.like(f"%{query}%")
            )
        )
    ).order_by(Capture.created_at.desc()).limit(limit).all()
    
    results = [
        {
            "capture": {
                "id": c.id,
                "title": c.title,
                "summary": c.summary,
                "concepts": c.concepts,
                "sync_state": c.sync_state,
                "created_at": c.created_at.isoformat(),
                "confidence_score": c.confidence_score
            },
            "similarity": 0.85  # Mock similarity for now
        }
        for c in captures
    ]
    
    return {"results": results, "total": len(results)}

@app.get("/api/v1/search/insights")
async def get_insights(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_sqlite_db)
):
    captures = db.query(Capture).filter(Capture.user_id == current_user.id).all()
    concepts = db.query(Concept).order_by(Concept.frequency.desc()).limit(10).all()
    
    # Aggregate insights
    all_concepts = []
    all_heuristics = []
    for capture in captures:
        all_concepts.extend(capture.concepts or [])
        all_heuristics.extend(capture.heuristics or [])
    
    concept_frequency = {}
    for concept in all_concepts:
        concept_frequency[concept] = concept_frequency.get(concept, 0) + 1
    
    top_concepts = sorted(concept_frequency.items(), key=lambda x: x[1], reverse=True)[:10]
    
    return {
        "total_captures": len(captures),
        "processed_captures": len([c for c in captures if c.sync_state == "INDEXED"]),
        "top_concepts": top_concepts,
        "concept_entities": [(c.name, c.frequency) for c in concepts],
        "recent_heuristics": list(set(all_heuristics))[-10:],
        "database_info": get_db_info(),
        "processing_enabled": True,
        "ai_features": ["whisper_transcription", "gpt4_extraction", "concept_mapping", "persistent_storage"]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main_sqlite:app", host="0.0.0.0", port=8002, reload=True)