# Wisdom Capture

AI-powered knowledge capture system for preserving operational expertise, tacit knowledge, heuristics, architectural instincts, and experiential wisdom through ultra-frictionless voice capture.

## 🧠 Core Features

- **Offline-First Voice Capture**: Record thoughts without internet connectivity
- **AI Knowledge Extraction**: Automatically extract heuristics, patterns, and insights
- **Semantic Search**: Find related captures using intelligent search
- **Real-time Sync**: Background synchronization with retry logic
- **Mobile-First UI**: Optimized for mobile voice capture
- **Operational Intelligence**: Focus on preserving tacit knowledge and expertise

## 🏗 Architecture

### Frontend (Next.js)
- **Offline Storage**: IndexedDB with Dexie.js for durable local storage
- **Voice Capture**: WebRTC MediaRecorder API with mobile optimization
- **Sync Queue**: Background upload with exponential backoff retry
- **State Management**: Zustand for lightweight state management
- **UI Components**: Tailwind CSS with Radix UI primitives

### Backend (FastAPI)
- **API**: RESTful endpoints with OpenAPI documentation
- **AI Processing**: OpenAI Whisper for transcription, GPT-4 for extraction
- **Database**: PostgreSQL with pgvector for semantic search
- **Authentication**: JWT-based auth with bcrypt password hashing
- **Background Tasks**: Async processing pipeline for AI operations

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- Python 3.8+ with pip
- PostgreSQL 12+ with pgvector extension
- OpenAI API key

### 1. Backend Setup

```bash
cd backend

# Create and activate virtual environment (REQUIRED)
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install fastapi uvicorn sqlalchemy psycopg2-binary alembic openai python-multipart python-jose "passlib[bcrypt]" pydantic-settings

# Create environment file
cp .env.example .env

# Edit .env with your settings:
# - DATABASE_URL: PostgreSQL connection string
# - OPENAI_API_KEY: Your OpenAI API key
# - SECRET_KEY: Generate a secure secret key

# Start the server
uvicorn app.main:app --reload --port 8000
```

The FastAPI server will start at http://localhost:8000
- API documentation: http://localhost:8000/docs
- Health check: http://localhost:8000/health

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create environment file
cp .env.local.example .env.local

# Start development server
npm run dev
```

The Next.js app will start at http://localhost:3000

### 3. Database Setup

```sql
-- Create database
CREATE DATABASE wisdom_capture;

-- Enable pgvector extension (for semantic search)
-- Note: You may need to install pgvector first
CREATE EXTENSION IF NOT EXISTS vector;
```

The FastAPI app will automatically create tables on startup.

## 🧪 Testing the Application

### 1. Test Backend API

```bash
# Health check
curl http://localhost:8000/health

# Register a user
curl -X POST http://localhost:8000/api/v1/auth/register \
  -F "email=test@example.com" \
  -F "password=testpass123"

# The response will include an access_token for authenticated requests
```

### 2. Test Frontend

1. Open http://localhost:3000
2. Click "Enable Sync" to simulate authentication
3. Click the microphone button to start recording
4. Speak for a few seconds (e.g., "Testing the voice capture system")
5. Click stop and then "Save Capture"
6. Check the connection status indicator in the header
7. Your capture should appear in "Recent Captures"

### 3. Test Offline Functionality

1. Start the frontend without the backend running
2. Record a voice capture - it should save locally
3. Start the backend and refresh the page
4. Click "Enable Sync" - the capture should sync automatically

### 4. Test Search

1. Create multiple voice captures
2. Use the search bar to find specific captures
3. Search by concepts, keywords, or content

## 📁 Project Structure

```
wisdom-capture/
├── frontend/                    # Next.js frontend
│   ├── src/
│   │   ├── app/                # App Router pages
│   │   ├── components/         # React components
│   │   │   ├── capture/        # Voice capture components
│   │   │   └── ui/            # UI components
│   │   ├── lib/               # Client utilities
│   │   │   └── db.ts          # IndexedDB with Dexie.js
│   │   └── services/          # API clients and sync logic
│   │       └── sync.ts        # Background sync service
│   ├── package.json
│   └── .env.local.example
└── backend/                     # FastAPI backend
    ├── app/
    │   ├── api/v1/endpoints/   # API route handlers
    │   ├── core/              # Configuration and database
    │   ├── models/            # SQLAlchemy models
    │   └── services/          # Business logic (AI, transcription)
    ├── requirements.txt
    └── .env.example
```

## 🎯 Key Features in Detail

### Voice Capture Component

- **Mobile-optimized**: Large touch-friendly recording button
- **Real-time feedback**: Visual recording indicators and duration timer
- **Audio playback**: Preview recordings before saving
- **Error handling**: Graceful microphone permission handling

### Offline-First Storage

- **Durable storage**: Uses IndexedDB for persistent local storage
- **Sync states**: Tracks capture processing states (LOCAL_ONLY → QUEUED → UPLOADED → TRANSCRIBED → STRUCTURED → INDEXED)
- **Retry logic**: Exponential backoff for failed sync attempts
- **Storage management**: Automatic cleanup and storage usage tracking

### AI Processing Pipeline

1. **Audio Upload**: Secure file upload to FastAPI
2. **Transcription**: OpenAI Whisper for accurate speech-to-text
3. **Knowledge Extraction**: GPT-4 analyzes transcript for:
   - Operational heuristics and rules of thumb
   - Anti-patterns to avoid
   - Diagnostic signals and warning signs
   - Decision-making frameworks
   - Trade-offs and design considerations
4. **Embedding Generation**: Create semantic vectors for search
5. **Indexing**: Store in PostgreSQL with pgvector for retrieval

### Connection Status

- **Real-time status**: Shows online/offline state and sync progress
- **Queue indicator**: Displays pending uploads count
- **Server connectivity**: Tests backend availability
- **Offline mode**: Clear indication when working offline

## 🔧 Configuration

### Environment Variables

**Backend (.env)**:
```env
DATABASE_URL=postgresql://user:pass@localhost:5432/wisdom_capture
OPENAI_API_KEY=sk-your-openai-key
SECRET_KEY=your-secure-secret-key
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
```

**Frontend (.env.local)**:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

## 🐛 Troubleshooting

### Common Issues

1. **Microphone not working**:
   - Check browser permissions
   - Use HTTPS in production
   - Ensure microphone is not blocked by another app

2. **Backend connection failed**:
   - Verify FastAPI is running on port 8000
   - Check CORS settings in backend config
   - Ensure .env variables are set correctly

3. **Database errors**:
   - Verify PostgreSQL is running
   - Check DATABASE_URL format
   - Ensure database exists and is accessible

4. **AI processing failed**:
   - Verify OPENAI_API_KEY is valid and has credits
   - Check API rate limits
   - Review backend logs for detailed errors

5. **Sync issues**:
   - Check network connectivity
   - Verify authentication token is valid
   - Review browser console for sync errors

## 🔮 Next Steps

The MVP provides core functionality for testing API connectivity and voice capture. Future enhancements could include:

- **PWA Configuration**: Service workers and offline caching
- **Knowledge Detail Pages**: Full capture viewing with audio playback
- **Insights Dashboard**: Aggregated intelligence and patterns
- **Multi-user Support**: User management and data isolation
- **Advanced Search**: Semantic similarity and concept filtering
- **Export Features**: Data export in various formats
- **Mobile App**: Native iOS/Android applications

## 📞 Support

For issues or questions:
1. Check the troubleshooting section above
2. Review browser console and backend logs
3. Verify all prerequisites are installed
4. Test individual components (backend health, frontend offline storage)

## 🛡 Security Notes

- Never commit `.env` files to version control
- Use strong secret keys in production
- Enable HTTPS for production deployments
- Regularly rotate API keys and secrets
- Validate and sanitize all user inputs

---

Ready to capture and preserve your operational wisdom! 🧠✨