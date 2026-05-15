"""
AI Processing services for Wisdom Capture
Handles Whisper transcription and GPT knowledge extraction
"""
import tempfile
import os
import json
from typing import Dict, Any
from openai import OpenAI

async def transcribe_audio(audio_data: bytes, client: OpenAI) -> str:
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

async def extract_knowledge(transcript: str, client: OpenAI) -> Dict[str, Any]:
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
            model="gpt-4-turbo",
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