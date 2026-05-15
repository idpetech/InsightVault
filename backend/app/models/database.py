from sqlalchemy import create_engine, Column, Integer, String, DateTime, Text, Float, JSON, Boolean, LargeBinary
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from datetime import datetime
import uuid

Base = declarative_base()

class Capture(Base):
    __tablename__ = "captures"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=False)
    
    # Original audio data
    audio_blob = Column(LargeBinary)
    audio_filename = Column(String)
    audio_mime_type = Column(String)
    audio_duration = Column(Float)  # in seconds
    
    # Transcription
    transcript = Column(Text)
    transcript_confidence = Column(Float)
    
    # AI extracted metadata
    title = Column(String)
    summary = Column(Text)
    concepts = Column(ARRAY(String))
    heuristics = Column(ARRAY(String))
    anti_patterns = Column(ARRAY(String))
    diagnostic_signals = Column(ARRAY(String))
    decision_rules = Column(ARRAY(String))
    tradeoffs = Column(ARRAY(String))
    operational_risks = Column(ARRAY(String))
    related_domains = Column(ARRAY(String))
    emotional_tone = Column(String)
    confidence_score = Column(Float)
    
    # Vector embeddings
    embedding = Column(ARRAY(Float))  # pgvector will be added via extension
    
    # Sync and processing state
    sync_state = Column(String, default="LOCAL_ONLY")  # LOCAL_ONLY, QUEUED, UPLOADING, UPLOADED, TRANSCRIBED, STRUCTURED, INDEXED, FAILED
    processing_errors = Column(JSON)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    recorded_at = Column(DateTime, default=datetime.utcnow)
    
    # User editable
    user_notes = Column(Text)
    user_tags = Column(ARRAY(String))
    is_archived = Column(Boolean, default=False)

class Concept(Base):
    __tablename__ = "concepts"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, unique=True, index=True)
    description = Column(Text)
    category = Column(String)
    frequency = Column(Integer, default=1)
    embedding = Column(ARRAY(Float))
    created_at = Column(DateTime, default=datetime.utcnow)

class Relationship(Base):
    __tablename__ = "relationships"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_capture_id = Column(UUID(as_uuid=True), nullable=False)
    target_capture_id = Column(UUID(as_uuid=True), nullable=False)
    relationship_type = Column(String)  # related_to, contradicts, builds_on, etc.
    confidence = Column(Float)
    reasoning = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

class User(Base):
    __tablename__ = "users"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)