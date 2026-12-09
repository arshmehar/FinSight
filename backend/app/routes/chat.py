# The /chat endpoint. Accepts a natural-language question and returns
# an AI-generated answer grounded in the user's transactions.

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.database import get_db
from app.rag import answer_question

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1, description="The user's question")
    n_context: int = Field(15, ge=1, le=50)


@router.post("/")
async def chat(req: ChatRequest, db: Session = Depends(get_db)):
    """
    Answer a natural-language question about the user's transactions.
    Uses query routing to pick the best retrieval strategy.
    """
    result = await answer_question(
        question=req.question,
        db=db,
        n_context=req.n_context,
    )
    return result