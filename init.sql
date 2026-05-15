-- Initialize Wisdom Capture database
-- This script runs when the PostgreSQL container starts

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create database (already done by POSTGRES_DB env var, but ensuring it exists)
-- Tables will be created automatically by FastAPI on startup

-- Add any additional initialization here if needed