from openai import OpenAI
from app.core.config import settings
import json
from typing import Dict, Any

class AIExtractionService:
    def __init__(self):
        self.client = OpenAI(api_key=settings.openai_api_key)
    
    async def extract_knowledge(self, transcript: str) -> Dict[str, Any]:
        """Extract structured operational knowledge from transcript"""
        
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

        user_prompt = f"Extract structured operational knowledge from this transcript:\n\n{transcript}"
        
        try:
            response = self.client.chat.completions.create(
                model="gpt-4-turbo-preview",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                response_format={"type": "json_object"},
                temperature=0.1
            )
            
            extracted_data = json.loads(response.choices[0].message.content)
            
            # Validate and clean the extracted data
            return self._validate_and_clean_extraction(extracted_data)
            
        except Exception as e:
            raise Exception(f"AI extraction failed: {str(e)}")
    
    def _validate_and_clean_extraction(self, data: Dict[str, Any]) -> Dict[str, Any]:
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
                # Clean and truncate each item, limit to 10 items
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