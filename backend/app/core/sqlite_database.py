"""
SQLite Database configuration for Wisdom Capture
Provides persistent storage without external database dependencies
"""
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from pathlib import Path
import os

# Create data directory if it doesn't exist
DATA_DIR = Path(__file__).parent.parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)

# SQLite database path
SQLITE_URL = f"sqlite:///{DATA_DIR}/wisdom_capture.db"

# Create SQLite engine with proper configuration
engine = create_engine(
    SQLITE_URL, 
    connect_args={"check_same_thread": False},  # Allow multi-threading
    echo=False  # Set to True for SQL debugging
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_sqlite_db():
    """Get database session for dependency injection"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def create_sqlite_tables():
    """Create all database tables"""
    # Import models to ensure they're registered with Base
    from app.models.sqlite_models import User, Capture, Concept, capture_concepts
    
    # Create all tables
    Base.metadata.create_all(bind=engine)
    print(f"✅ SQLite database created at: {DATA_DIR}/wisdom_capture.db")

def get_db_info():
    """Get database information for health checks"""
    return {
        "type": "SQLite",
        "path": str(DATA_DIR / "wisdom_capture.db"),
        "size_mb": round(os.path.getsize(DATA_DIR / "wisdom_capture.db") / 1024 / 1024, 2) if (DATA_DIR / "wisdom_capture.db").exists() else 0
    }