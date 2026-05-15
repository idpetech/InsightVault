# Database Setup Guide for Wisdom Capture

This guide provides multiple options for setting up the database for the Wisdom Capture system.

## Quick Start Options

### Option 1: Docker PostgreSQL (Recommended)

If you have Docker installed, this is the fastest way:

```bash
# Start PostgreSQL with pgvector in Docker
cd /Users/haseebtoor/Projects/InsightVault/wisdom-capture
docker-compose -f docker-compose.db.yml up -d

# Wait for database to be ready
sleep 10

# Run database setup
source backend/.venv/bin/activate
cd backend
python setup_database.py
```

### Option 2: Local PostgreSQL with Homebrew

```bash
# Install PostgreSQL 15
brew install postgresql@15

# Start PostgreSQL service
brew services start postgresql@15

# Add PostgreSQL to PATH
echo 'export PATH="/opt/homebrew/opt/postgresql@15/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc

# Create database and user
createdb wisdom_capture

# Install pgvector extension (requires compilation)
git clone https://github.com/pgvector/pgvector.git
cd pgvector
make
make install

# Connect and enable extension
psql wisdom_capture -c "CREATE EXTENSION vector;"

# Run database setup
cd /Users/haseebtoor/Projects/InsightVault/wisdom-capture/backend
source .venv/bin/activate
python setup_database.py
```

### Option 3: Cloud PostgreSQL (Production)

For production deployment, use a managed PostgreSQL service:

1. **Railway**: Free PostgreSQL with pgvector
   - Visit railway.app
   - Create new project
   - Add PostgreSQL service
   - Copy connection URL to `.env`

2. **Supabase**: Free tier with pgvector support
   - Visit supabase.com
   - Create project
   - Enable pgvector: `CREATE EXTENSION vector;`
   - Copy connection URL to `.env`

3. **Neon**: Serverless PostgreSQL
   - Visit neon.tech
   - Create project with PostgreSQL 15
   - Install pgvector extension

## Database Configuration

### Environment Variables

Update your `.env` file in the backend directory:

```env
# Database (choose one)
DATABASE_URL=postgresql://postgres:password@localhost:5432/wisdom_capture

# OpenAI (required)
OPENAI_API_KEY=your-openai-api-key-here

# Auth
SECRET_KEY=your-super-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# CORS
CORS_ORIGINS=http://localhost:3000,http://localhost:3001

# File uploads
MAX_FILE_SIZE=52428800
UPLOAD_DIR=uploads
```

## Database Schema

The system creates these tables automatically:

- **users**: User accounts and authentication
- **captures**: Voice recordings and extracted knowledge
- **concepts**: Technical concepts mentioned in captures
- **capture_concepts**: Many-to-many relationship between captures and concepts

## Running with Real Database

Once your database is set up:

```bash
# Start the production backend (port 8001)
cd backend
source .venv/bin/activate
python main_production.py

# Test the connection
curl http://localhost:8001/health
```

The response should show:
```json
{
  "status": "healthy",
  "database": "PostgreSQL",
  "ai_processing": "enabled"
}
```

## Features Enabled with Real Database

✅ **Full Authentication**: Real user accounts and JWT tokens  
✅ **Persistent Storage**: Captures survive server restarts  
✅ **Semantic Search**: pgvector-powered similarity search  
✅ **Concept Mapping**: Automatic relationship discovery  
✅ **Multi-user Support**: Isolated user data  
✅ **Production Ready**: Scalable architecture  

## Troubleshooting

### Connection Issues
```bash
# Test PostgreSQL connection
psql postgresql://postgres:password@localhost:5432/wisdom_capture -c "SELECT version();"
```

### Permission Issues
```bash
# Fix PostgreSQL permissions
sudo chown -R $(whoami) /opt/homebrew/var/postgresql@15
```

### Extension Issues
```bash
# Check if pgvector is installed
psql wisdom_capture -c "SELECT * FROM pg_extension WHERE extname = 'vector';"
```

## Migration from Demo

Your demo data is currently in memory only. To preserve existing captures:

1. Export from demo server (API endpoint needed)
2. Import to production database
3. Update frontend to use port 8001

## Next Steps

After database setup:
1. Start production backend: `python main_production.py`
2. Update frontend to use production endpoints
3. Test voice capture with real persistence
4. Deploy to production environment