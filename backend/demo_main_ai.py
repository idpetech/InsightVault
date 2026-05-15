"""
Enhanced demo FastAPI server with real OpenAI AI processing
This version includes actual Whisper transcription and GPT-4 knowledge extraction
"""
from fastapi import FastAPI, Form, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import uuid
import json
import tempfile
import os
from datetime import datetime
from openai import OpenAI
import asyncio
from typing import Dict, Any

# Initialize OpenAI client
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY", "your-openai-api-key-here"))

app = FastAPI(
    title="Wisdom Capture API (AI-Enhanced Demo)",
    description="Demo version with real OpenAI Whisper transcription and GPT-4 knowledge extraction",
    version="1.0.0-ai-demo"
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
    return {
        "status": "healthy", 
        "version": "1.0.0-ai-demo", 
        "database": "in-memory",
        "ai_processing": "enabled",
        "whisper": "available",
        "gpt4": "available"
    }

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

async def transcribe_audio(audio_data: bytes) -> str:
    """Transcribe audio using OpenAI Whisper"""
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as temp_file:
            temp_file.write(audio_data)
            temp_file_path = temp_file.name
        
        try:
            with open(temp_file_path, "rb") as audio_file:
                transcript = client.audio.transcriptions.create(
                    model="whisper-1",
                    file=audio_file,
                    response_format="text"
                )
            return transcript
        finally:
            os.unlink(temp_file_path)
            
    except Exception as e:
        print(f"Transcription error: {e}")
        return f"[Transcription failed: {str(e)}]"

async def extract_knowledge(transcript: str) -> Dict[str, Any]:
    """Extract structured knowledge using GPT-4"""
    
    system_prompt = """You are an expert at extracting operational knowledge, tacit wisdom, and experiential insights from technical conversations and thoughts. Your goal is to identify and structure valuable operational intelligence that would otherwise be lost.

Focus on extracting:
- Tacit knowledge and operational judgment
- Experiential insights and learned behaviors
- Architecture instincts and design patterns
- Troubleshooting patterns and diagnostic approaches
- Decision-making heuristics and rules of thumb
- Anti-patterns to avoid
- Operational risks and failure modes
- Trade-offs and design decisions

Return the extracted knowledge as a JSON object with these fields:
- title: A concise, descriptive title (max 60 chars)
- summary: Brief summary of the key insight (max 200 chars)
- concepts: Array of key technical concepts mentioned
- heuristics: Array of rules of thumb or operational guidelines
- anti_patterns: Array of patterns or approaches to avoid
- diagnostic_signals: Array of warning signs or indicators to watch for
- decision_rules: Array of decision-making criteria or frameworks
- tradeoffs: Array of trade-offs or compromises discussed
- operational_risks: Array of potential failure modes or risks
- related_domains: Array of technical domains this relates to
- emotional_tone: The emotional context (confident, uncertain, frustrated, etc.)
- confidence_score: Float 0-1 indicating how confident the analysis is

Example response:
{
  "title": "Queue Backpressure Indicates Downstream Bottleneck",
  "summary": "Growing queue backlogs after wave release typically signal downstream acknowledgment latency issues in warehouse systems",
  "concepts": ["Queue Management", "SAP EWM", "WCS Integration"],
  "heuristics": ["Monitor SMQ2 after each wave release", "Backpressure often indicates downstream latency"],
  "anti_patterns": ["Synchronous queue acknowledgment", "Ignoring growing backlogs"],
  "diagnostic_signals": ["Growing SMQ2 backlog", "Delayed PLC acknowledgments"],
  "decision_rules": ["Switch to async acknowledgment for throughput > 100/min"],
  "tradeoffs": ["Async acknowledgment improves throughput but complicates recovery"],
  "operational_risks": ["Queue overflow", "System deadlock", "Data inconsistency"],
  "related_domains": ["Warehouse Management", "Enterprise Integration", "Queue Systems"],
  "emotional_tone": "experienced-cautious",
  "confidence_score": 0.85
}"""

    try:
        response = client.chat.completions.create(
            model="gpt-4-turbo",  # Using available model
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Extract structured operational knowledge from this transcript:\n\n{transcript}"}
            ],
            response_format={"type": "json_object"},
            temperature=0.1
        )
        
        extracted_data = json.loads(response.choices[0].message.content)
        return validate_and_clean_extraction(extracted_data)
        
    except Exception as e:
        print(f"Knowledge extraction error: {e}")
        return {
            "title": "AI Processing Failed",
            "summary": f"Could not extract knowledge: {str(e)}",
            "concepts": ["Error"],
            "heuristics": [],
            "anti_patterns": [],
            "diagnostic_signals": [],
            "decision_rules": [],
            "tradeoffs": [],
            "operational_risks": [],
            "related_domains": [],
            "emotional_tone": "error",
            "confidence_score": 0.0
        }

def validate_and_clean_extraction(data: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and clean extracted data"""
    cleaned = {}
    
    # String fields with max lengths
    string_fields = {
        "title": 60,
        "summary": 200,
        "emotional_tone": 50
    }
    
    for field, max_len in string_fields.items():
        value = data.get(field, "")
        cleaned[field] = str(value)[:max_len] if value else ""
    
    # Array fields
    array_fields = [
        "concepts", "heuristics", "anti_patterns", "diagnostic_signals",
        "decision_rules", "tradeoffs", "operational_risks", "related_domains"
    ]
    
    for field in array_fields:
        value = data.get(field, [])
        if isinstance(value, list):
            cleaned[field] = [str(item)[:100] for item in value[:10]]
        else:
            cleaned[field] = []
    
    # Confidence score
    confidence = data.get("confidence_score", 0.5)
    try:
        cleaned["confidence_score"] = max(0.0, min(1.0, float(confidence)))
    except (ValueError, TypeError):
        cleaned["confidence_score"] = 0.5
    
    return cleaned

@app.post("/api/v1/captures/upload")
async def upload_capture(
    audio: UploadFile = File(...),
    user_id: str = Form(...),
    recorded_at: str = Form(...)
):
    capture_id = str(uuid.uuid4())
    
    try:
        # Read audio data
        audio_data = await audio.read()
        
        # Create initial capture record
        capture = {
            "id": capture_id,
            "user_id": user_id,
            "audio_filename": audio.filename,
            "audio_mime_type": audio.content_type,
            "audio_size": len(audio_data),
            "sync_state": "UPLOADED",
            "created_at": datetime.utcnow().isoformat(),
            "recorded_at": recorded_at,
            "transcript": None,
            "title": None,
            "summary": None,
            "concepts": [],
            "heuristics": [],
            "processing_status": "Starting AI processing..."
        }
        
        demo_data["captures"][capture_id] = capture
        
        # Process asynchronously (in production, this would be a background task)
        asyncio.create_task(process_capture_async(capture_id, audio_data))
        
        return {"id": capture_id, "status": "uploaded", "message": "Processing started"}
        
    except Exception as e:
        return {"error": f"Upload failed: {str(e)}"}

async def process_capture_async(capture_id: str, audio_data: bytes):
    """Process capture with real AI"""
    try:
        capture = demo_data["captures"][capture_id]
        
        # Step 1: Transcription
        capture["sync_state"] = "TRANSCRIBING"
        capture["processing_status"] = "🎤 Transcribing with Whisper..."
        
        transcript = await transcribe_audio(audio_data)
        capture["transcript"] = transcript
        capture["sync_state"] = "TRANSCRIBED"
        
        # Step 2: Knowledge Extraction
        capture["processing_status"] = "🧠 Extracting knowledge with GPT-4..."
        capture["sync_state"] = "STRUCTURING"
        
        extracted = await extract_knowledge(transcript)
        
        # Update capture with extracted data
        capture.update(extracted)
        capture["sync_state"] = "STRUCTURED"
        capture["processing_status"] = "✅ AI processing complete!"
        
        print(f"Processed capture {capture_id}: {extracted.get('title', 'No title')}")
        
    except Exception as e:
        capture = demo_data["captures"][capture_id]
        capture["sync_state"] = "FAILED"
        capture["processing_status"] = f"❌ Processing failed: {str(e)}"
        print(f"Processing failed for {capture_id}: {e}")

@app.get("/api/v1/captures/")
async def list_captures(user_id: str, skip: int = 0, limit: int = 100):
    # Return actual processed captures
    captures = list(demo_data["captures"].values())
    
    # Add some demo captures if empty
    if not captures:
        captures = [
            {
                "id": "demo-capture-1",
                "title": "Demo Capture - Testing System",
                "summary": "This is a demonstration capture showing how the system works with real AI processing",
                "concepts": ["Demo", "Testing", "AI Processing"],
                "heuristics": ["Always test with real data", "Verify AI processing works"],
                "sync_state": "STRUCTURED",
                "processing_status": "✅ Demo data",
                "created_at": datetime.utcnow().isoformat(),
                "recorded_at": datetime.utcnow().isoformat(),
                "audio_duration": 30,
                "transcript": "This is a demo transcript showing how Whisper transcription would work."
            }
        ]
    
    return captures[-limit:] if len(captures) > limit else captures

@app.get("/api/v1/captures/{capture_id}")
async def get_capture(capture_id: str):
    capture = demo_data["captures"].get(capture_id)
    if not capture:
        return {"error": "Capture not found"}
    return capture

@app.get("/api/v1/search/")
async def search_captures(query: str, user_id: str, limit: int = 20):
    # Simple search through processed captures
    results = []
    for capture in demo_data["captures"].values():
        if (query.lower() in capture.get("transcript", "").lower() or
            query.lower() in capture.get("title", "").lower() or
            query.lower() in str(capture.get("concepts", [])).lower()):
            results.append({
                "capture": capture,
                "similarity": 0.85  # Mock similarity score
            })
    
    return {"results": results[:limit], "total": len(results)}

@app.get("/api/v1/search/insights")
async def get_insights(user_id: str):
    captures = list(demo_data["captures"].values())
    
    # Aggregate insights from real data
    all_concepts = []
    all_heuristics = []
    for capture in captures:
        all_concepts.extend(capture.get("concepts", []))
        all_heuristics.extend(capture.get("heuristics", []))
    
    concept_frequency = {}
    for concept in all_concepts:
        concept_frequency[concept] = concept_frequency.get(concept, 0) + 1
    
    top_concepts = sorted(concept_frequency.items(), key=lambda x: x[1], reverse=True)[:10]
    
    return {
        "total_captures": len(captures),
        "top_concepts": top_concepts,
        "recent_heuristics": list(set(all_heuristics))[-10:],
        "processing_enabled": True,
        "ai_features": ["whisper_transcription", "gpt4_extraction", "semantic_analysis"]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("demo_main_ai:app", host="0.0.0.0", port=8000, reload=True)