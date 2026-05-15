-- Initialize Wisdom Capture Database
-- This script runs automatically when the Docker container starts

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create database user if needed (already handled by environment variables)
-- The database and main user are created by the PostgreSQL Docker image

-- Set up some basic configuration
ALTER DATABASE wisdom_capture SET timezone TO 'UTC';