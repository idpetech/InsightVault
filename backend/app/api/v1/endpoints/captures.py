from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.database import Capture
from app.services.transcription import TranscriptionService
from app.services.ai_extraction import AIExtractionService
from app.services.embedding import EmbeddingService
from typing import List, Optional
import uuid
from datetime import datetime

router = APIRouter()

@router.post("/upload")
async def upload_capture(
    audio: UploadFile = File(...),
    user_id: str = Form(...),
    recorded_at: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    """Upload voice capture audio file"""
    try:
        # Read audio file
        audio_data = await audio.read()
        
        # Create capture record
        capture = Capture(
            user_id=uuid.UUID(user_id),
            audio_blob=audio_data,
            audio_filename=audio.filename,
            audio_mime_type=audio.content_type,
            recorded_at=datetime.fromisoformat(recorded_at) if recorded_at else datetime.utcnow(),
            sync_state="UPLOADED"
        )
        
        db.add(capture)
        db.commit()
        db.refresh(capture)
        
        # Trigger async processing
        # Note: In production, this would be handled by a background task queue
        await process_capture_async(capture.id, db)
        
        return {"id": str(capture.id), "status": "uploaded"}
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{capture_id}")
async def get_capture(capture_id: str, db: Session = Depends(get_db)):
    """Get capture by ID"""
    capture = db.query(Capture).filter(Capture.id == uuid.UUID(capture_id)).first()
    if not capture:
        raise HTTPException(status_code=404, detail="Capture not found")
    
    return capture

@router.get("/")
async def list_captures(
    user_id: str,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """List captures for a user"""
    captures = db.query(Capture).filter(
        Capture.user_id == uuid.UUID(user_id)
    ).offset(skip).limit(limit).all()
    
    return captures

@router.put("/{capture_id}/notes")
async def update_user_notes(
    capture_id: str,
    notes: str,
    db: Session = Depends(get_db)
):
    """Update user notes for a capture"""
    capture = db.query(Capture).filter(Capture.id == uuid.UUID(capture_id)).first()
    if not capture:
        raise HTTPException(status_code=404, detail="Capture not found")
    
    capture.user_notes = notes
    db.commit()
    
    return {"status": "updated"}

@router.delete("/{capture_id}")
async def delete_capture(capture_id: str, db: Session = Depends(get_db)):
    """Delete a capture"""
    capture = db.query(Capture).filter(Capture.id == uuid.UUID(capture_id)).first()
    if not capture:
        raise HTTPException(status_code=404, detail="Capture not found")
    
    db.delete(capture)
    db.commit()
    
    return {"status": "deleted"}

async def process_capture_async(capture_id: uuid.UUID, db: Session):
    """Process capture with transcription and AI extraction"""
    try:
        capture = db.query(Capture).filter(Capture.id == capture_id).first()
        if not capture:
            return
        
        # Update state to transcribing
        capture.sync_state = "TRANSCRIBING"
        db.commit()
        
        # Transcribe audio
        transcription_service = TranscriptionService()
        transcript = await transcription_service.transcribe_audio(capture.audio_blob)
        
        capture.transcript = transcript
        capture.sync_state = "TRANSCRIBED"
        db.commit()
        
        # Extract AI insights
        extraction_service = AIExtractionService()
        extracted_data = await extraction_service.extract_knowledge(transcript)
        
        # Update capture with extracted data
        capture.title = extracted_data.get("title")
        capture.summary = extracted_data.get("summary")
        capture.concepts = extracted_data.get("concepts", [])
        capture.heuristics = extracted_data.get("heuristics", [])
        capture.anti_patterns = extracted_data.get("anti_patterns", [])
        capture.diagnostic_signals = extracted_data.get("diagnostic_signals", [])
        capture.decision_rules = extracted_data.get("decision_rules", [])
        capture.tradeoffs = extracted_data.get("tradeoffs", [])
        capture.operational_risks = extracted_data.get("operational_risks", [])
        capture.related_domains = extracted_data.get("related_domains", [])
        capture.emotional_tone = extracted_data.get("emotional_tone")
        capture.confidence_score = extracted_data.get("confidence_score")
        
        capture.sync_state = "STRUCTURED"
        db.commit()
        
        # Generate embeddings
        embedding_service = EmbeddingService()
        embedding = await embedding_service.generate_embedding(transcript)
        
        capture.embedding = embedding
        capture.sync_state = "INDEXED"
        db.commit()
        
    except Exception as e:
        capture.sync_state = "FAILED"
        capture.processing_errors = {"error": str(e)}
        db.commit()