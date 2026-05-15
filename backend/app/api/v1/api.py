from fastapi import APIRouter
from app.api.v1.endpoints import captures, auth, search

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(captures.router, prefix="/captures", tags=["captures"])
api_router.include_router(search.router, prefix="/search", tags=["search"])