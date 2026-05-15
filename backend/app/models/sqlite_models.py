"""
SQLite Database Models for Wisdom Capture
Simplified models without pgvector dependencies for persistent storage
"""
from sqlalchemy import Column, Integer, String, Text, DateTime, Float, Boolean, ForeignKey, Table, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.sqlite_database import Base
import uuid
from datetime import datetime

# Many-to-many relationship table for captures and concepts
capture_concepts = Table(
    'capture_concepts',
    Base.metadata,
    Column('capture_id', String, ForeignKey('captures.id'), primary_key=True),
    Column('concept_id', Integer, ForeignKey('concepts.id'), primary_key=True)
)

class User(Base):
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    
    # Relationships
    captures = relationship("Capture", back_populates="user")

class Capture(Base):
    __tablename__ = "captures"
    
    # Core fields
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    
    # Audio metadata
    audio_filename = Column(String, nullable=False)
    audio_mime_type = Column(String, nullable=False)
    audio_size = Column(Integer, nullable=False)
    audio_file_path = Column(String)  # Local file path
    audio_duration = Column(Float)  # Duration in seconds
    
    # Processing state
    sync_state = Column(String, default="LOCAL_ONLY")  # LOCAL_ONLY, UPLOADED, TRANSCRIBING, TRANSCRIBED, STRUCTURING, STRUCTURED, INDEXED, FAILED
    processing_errors = Column(JSON)  # Store error details
    
    # AI extracted content
    transcript = Column(Text)
    title = Column(String)
    summary = Column(Text)
    
    # Knowledge extraction (stored as JSON arrays for SQLite compatibility)
    concepts = Column(JSON)  # Array of concept strings
    heuristics = Column(JSON)  # Array of heuristic strings
    anti_patterns = Column(JSON)  # Array of anti-pattern strings
    diagnostic_signals = Column(JSON)  # Array of diagnostic signal strings
    decision_rules = Column(JSON)  # Array of decision rule strings
    tradeoffs = Column(JSON)  # Array of tradeoff strings
    operational_risks = Column(JSON)  # Array of operational risk strings
    related_domains = Column(JSON)  # Array of related domain strings
    
    # Metadata
    emotional_tone = Column(String)
    confidence_score = Column(Float)  # 0.0 to 1.0
    
    # User additions
    user_notes = Column(Text)
    user_tags = Column(JSON)  # Array of user-defined tags
    is_archived = Column(Boolean, default=False)
    
    # Timestamps
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    recorded_at = Column(DateTime, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="captures")
    concept_relationships = relationship("Concept", secondary=capture_concepts, back_populates="captures")

class Concept(Base):
    __tablename__ = "concepts"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(Text)
    category = Column(String)  # e.g., "Technology", "Process", "Domain"
    frequency = Column(Integer, default=1)  # How often this concept appears
    
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    
    # Relationships
    captures = relationship("Capture", secondary=capture_concepts, back_populates="concept_relationships")