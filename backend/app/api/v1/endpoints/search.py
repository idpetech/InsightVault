from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.database import Capture
from app.services.embedding import EmbeddingService
from typing import List, Optional
import uuid

router = APIRouter()

@router.get("/")
async def search_captures(
    query: str,
    user_id: str,
    limit: int = 20,
    threshold: float = 0.7,
    db: Session = Depends(get_db)
):
    """Search captures using semantic similarity"""
    try:
        # Generate embedding for search query
        embedding_service = EmbeddingService()
        query_embedding = await embedding_service.generate_embedding(query)
        
        # Get all captures for user with embeddings
        captures = db.query(Capture).filter(
            Capture.user_id == uuid.UUID(user_id),
            Capture.embedding.isnot(None)
        ).all()
        
        # Calculate similarities and rank results
        results = []
        for capture in captures:
            if capture.embedding:
                similarity = embedding_service.calculate_similarity(
                    query_embedding, 
                    capture.embedding
                )
                
                if similarity >= threshold:
                    results.append({
                        "capture": capture,
                        "similarity": similarity
                    })
        
        # Sort by similarity descending
        results.sort(key=lambda x: x["similarity"], reverse=True)
        
        # Return top results
        return {
            "results": results[:limit],
            "total": len(results)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/concepts")
async def search_by_concept(
    concept: str,
    user_id: str,
    limit: int = 20,
    db: Session = Depends(get_db)
):
    """Search captures by concept"""
    captures = db.query(Capture).filter(
        Capture.user_id == uuid.UUID(user_id),
        Capture.concepts.contains([concept])
    ).limit(limit).all()
    
    return {"results": captures, "total": len(captures)}

@router.get("/heuristics")
async def search_by_heuristic(
    heuristic: str,
    user_id: str,
    limit: int = 20,
    db: Session = Depends(get_db)
):
    """Search captures containing specific heuristics"""
    captures = db.query(Capture).filter(
        Capture.user_id == uuid.UUID(user_id),
        Capture.heuristics.contains([heuristic])
    ).limit(limit).all()
    
    return {"results": captures, "total": len(captures)}

@router.get("/insights")
async def get_insights(
    user_id: str,
    db: Session = Depends(get_db)
):
    """Generate insights from all user captures"""
    captures = db.query(Capture).filter(
        Capture.user_id == uuid.UUID(user_id),
        Capture.sync_state == "INDEXED"
    ).all()
    
    # Aggregate insights
    all_concepts = []
    all_heuristics = []
    all_risks = []
    concept_frequency = {}
    
    for capture in captures:
        if capture.concepts:
            all_concepts.extend(capture.concepts)
        if capture.heuristics:
            all_heuristics.extend(capture.heuristics)
        if capture.operational_risks:
            all_risks.extend(capture.operational_risks)
    
    # Count concept frequencies
    for concept in all_concepts:
        concept_frequency[concept] = concept_frequency.get(concept, 0) + 1
    
    # Sort by frequency
    top_concepts = sorted(concept_frequency.items(), key=lambda x: x[1], reverse=True)[:10]
    
    return {
        "total_captures": len(captures),
        "top_concepts": top_concepts,
        "recent_heuristics": list(set(all_heuristics))[-10:],
        "common_risks": list(set(all_risks))[-10:],
        "domains": list(set(sum([c.related_domains or [] for c in captures], [])))[:10]
    }