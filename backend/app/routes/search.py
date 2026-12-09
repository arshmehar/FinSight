# The search endpoint. Exposes ChromaDB's similarity search over HTTP.

from fastapi import APIRouter, Query
from app.vector_store import search_transactions

router = APIRouter(prefix="/search", tags=["search"])


@router.get("/")
def semantic_search(
    # Query(...) with ... means "required". min_length catches empty strings.
    q: str = Query(..., min_length=1, description="Natural-language query"),
    # Default 10 results; cap at 50 so we don't return absurd amounts.
    limit: int = Query(10, ge=1, le=50),
):
    """
    Find transactions semantically similar to the query.
    Example: /search/?q=coffee+shops  might return Starbucks, Blue Bottle, etc.
    """
    results = search_transactions(query=q, n_results=limit)
    return {
        "query": q,
        "results": results,
        "count": len(results),
    }