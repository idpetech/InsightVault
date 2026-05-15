#!/usr/bin/env python3
"""
Database setup script for Wisdom Capture
Creates PostgreSQL database with pgvector extension and required tables
"""
import asyncpg
import asyncio
import os
from sqlalchemy import create_engine, text
from app.models.database import Base
from app.core.config import settings

async def create_database_if_not_exists():
    """Create the database if it doesn't exist"""
    # Parse database URL to get connection details
    db_url = settings.database_url
    if db_url.startswith("postgresql://"):
        db_url = db_url.replace("postgresql://", "postgres://")
    
    # Extract database name from URL
    parts = db_url.split("/")
    db_name = parts[-1]
    base_url = "/".join(parts[:-1])
    
    print(f"🔄 Checking if database '{db_name}' exists...")
    
    try:
        # Connect to postgres database to create our target database
        conn = await asyncpg.connect(f"{base_url}/postgres")
        
        # Check if database exists
        result = await conn.fetchval(
            "SELECT 1 FROM pg_database WHERE datname = $1", db_name
        )
        
        if not result:
            print(f"📦 Creating database '{db_name}'...")
            await conn.execute(f'CREATE DATABASE "{db_name}"')
            print(f"✅ Database '{db_name}' created successfully!")
        else:
            print(f"✅ Database '{db_name}' already exists")
            
        await conn.close()
        
    except Exception as e:
        print(f"❌ Error setting up database: {e}")
        print("🔧 Make sure PostgreSQL is running and credentials are correct")
        return False
    
    return True

async def setup_pgvector_extension():
    """Set up pgvector extension"""
    try:
        conn = await asyncpg.connect(settings.database_url)
        
        print("🔄 Setting up pgvector extension...")
        
        # Create vector extension
        await conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
        print("✅ pgvector extension enabled")
        
        await conn.close()
        
    except Exception as e:
        print(f"⚠️  Could not enable pgvector extension: {e}")
        print("   This is optional - semantic search will be disabled")
        return False
    
    return True

def create_tables():
    """Create all database tables"""
    try:
        print("🔄 Creating database tables...")
        
        engine = create_engine(settings.database_url)
        
        # Create all tables
        Base.metadata.create_all(bind=engine)
        print("✅ Database tables created successfully!")
        
        return True
        
    except Exception as e:
        print(f"❌ Error creating tables: {e}")
        return False

async def verify_setup():
    """Verify the database setup is working"""
    try:
        print("🔄 Verifying database setup...")
        
        conn = await asyncpg.connect(settings.database_url)
        
        # Check tables exist
        tables = await conn.fetch("""
            SELECT table_name FROM information_schema.tables 
            WHERE table_schema = 'public'
        """)
        
        table_names = [row['table_name'] for row in tables]
        expected_tables = ['users', 'captures', 'concepts', 'capture_concepts']
        
        print(f"📊 Found tables: {', '.join(table_names)}")
        
        missing_tables = set(expected_tables) - set(table_names)
        if missing_tables:
            print(f"⚠️  Missing tables: {', '.join(missing_tables)}")
        else:
            print("✅ All required tables are present")
        
        # Check pgvector
        try:
            await conn.fetchval("SELECT 1 WHERE 'vector' = ANY(SELECT extname FROM pg_extension)")
            print("✅ pgvector extension is active")
        except:
            print("⚠️  pgvector extension not found - semantic search will be limited")
        
        await conn.close()
        
        print("\n🎉 Database setup verification complete!")
        return True
        
    except Exception as e:
        print(f"❌ Database verification failed: {e}")
        return False

async def main():
    """Main setup function"""
    print("🚀 Setting up Wisdom Capture Database\n")
    print(f"📍 Database URL: {settings.database_url}")
    print(f"📍 Database Type: PostgreSQL with pgvector\n")
    
    # Step 1: Create database if needed
    if not await create_database_if_not_exists():
        return False
    
    # Step 2: Set up pgvector extension
    await setup_pgvector_extension()
    
    # Step 3: Create tables
    if not create_tables():
        return False
    
    # Step 4: Verify setup
    await verify_setup()
    
    print("\n✅ Database setup complete!")
    print("\n📋 Next steps:")
    print("   1. Start the backend: python -m app.main")
    print("   2. Test the API: http://localhost:8000/health")
    print("   3. Start the frontend: cd ../frontend && npm run dev")
    
    return True

if __name__ == "__main__":
    asyncio.run(main())