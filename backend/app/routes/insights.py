# Insights endpoint. Currently regenerates on every call — good enough
# for personal use. Could add simple in-memory caching later if needed.

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.insights import generate_insights

router = APIRouter(prefix="/insights", tags=["insights"])


@router.get("/")
async def insights(db: Session = Depends(get_db)):
    """
    AI-generated observations about the user's transactions.
    Returns an empty list if generation fails, so the frontend can
    hide the insights section gracefully.
    """
    items = await generate_insights(db)
    return {"insights": items}