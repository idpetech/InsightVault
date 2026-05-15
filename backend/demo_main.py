"""
Simplified demo FastAPI server for testing frontend connectivity
This version works without PostgreSQL for demonstration purposes
"""
from fastapi import FastAPI, Form
from fastapi.middleware.cors import CORSMiddleware
import uuid
from datetime import datetime

app = FastAPI(
    title="Wisdom Capture API (Demo)",
    description="Simplified demo version for testing frontend connectivity",
    version="1.0.0-demo"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory storage for demo
demo_data = {
    "users": {},
    "captures": {},
    "tokens": {}
}

@app.get("/health")
async def health_check():
    return {"status": "healthy", "version": "1.0.0-demo", "database": "in-memory"}

@app.post("/api/v1/auth/register")
async def register(email: str = Form(...), password: str = Form(...)):
    user_id = str(uuid.uuid4())
    token = f"demo-token-{user_id}"
    
    demo_data["users"][user_id] = {
        "id": user_id,
        "email": email,
        "created_at": datetime.utcnow().isoformat()
    }
    demo_data["tokens"][token] = user_id
    
    return {
        "access_token": token,
        "token_type": "bearer",
        "user_id": user_id
    }

@app.post("/api/v1/auth/login") 
async def login(email: str = Form(...), password: str = Form(...)):
    # Demo login - always succeeds
    user_id = str(uuid.uuid4())
    token = f"demo-token-{user_id}"
    
    demo_data["tokens"][token] = user_id
    
    return {
        "access_token": token,
        "token_type": "bearer",
        "user_id": user_id
    }

@app.get("/api/v1/auth/me")
async def get_current_user():
    return {
        "id": "demo-user",
        "email": "demo@example.com",
        "is_active": True,
        "created_at": datetime.utcnow().isoformat()
    }

@app.post("/api/v1/captures/upload")
async def upload_capture():
    capture_id = str(uuid.uuid4())
    
    # Simulate processing states
    capture = {
        "id": capture_id,
        "status": "uploaded",
        "sync_state": "UPLOADED",
        "created_at": datetime.utcnow().isoformat()
    }
    
    demo_data["captures"][capture_id] = capture
    
    return {"id": capture_id, "status": "uploaded"}

@app.get("/api/v1/captures/")
async def list_captures(user_id: str, skip: int = 0, limit: int = 100):
    # Return demo captures
    return [
        {
            "id": "demo-capture-1",
            "title": "Demo Capture 1",
            "summary": "This is a demonstration capture showing how the system works",
            "concepts": ["Demo", "Testing", "System"],
            "sync_state": "INDEXED",
            "created_at": datetime.utcnow().isoformat(),
            "recorded_at": datetime.utcnow().isoformat(),
            "audio_duration": 30
        },
        {
            "id": "demo-capture-2", 
            "title": "Demo Capture 2",
            "summary": "Another example capture with different concepts",
            "concepts": ["Example", "Architecture", "Patterns"],
            "sync_state": "STRUCTURED",
            "created_at": datetime.utcnow().isoformat(),
            "recorded_at": datetime.utcnow().isoformat(),
            "audio_duration": 45
        }
    ]

@app.get("/api/v1/search/")
async def search_captures(query: str, user_id: str, limit: int = 20):
    # Return demo search results
    results = [
        {
            "capture": {
                "id": "search-result-1",
                "title": f"Search result for: {query}",
                "summary": f"This capture matches your search for '{query}'",
                "concepts": ["Search", query, "Results"],
                "sync_state": "INDEXED",
                "created_at": datetime.utcnow().isoformat(),
                "recorded_at": datetime.utcnow().isoformat(),
                "audio_duration": 25
            },
            "similarity": 0.85
        }
    ]
    
    return {"results": results, "total": len(results)}

@app.get("/api/v1/search/insights")
async def get_insights(user_id: str):
    return {
        "total_captures": 2,
        "top_concepts": [("Demo", 2), ("Testing", 1), ("Architecture", 1)],
        "recent_heuristics": ["Always test your APIs", "Keep demos simple"],
        "common_risks": ["Not testing thoroughly", "Complex setup"],
        "domains": ["Development", "Testing", "Demo"]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("demo_main:app", host="0.0.0.0", port=8000, reload=True)