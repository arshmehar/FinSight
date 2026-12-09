# Endpoints related to transactions.

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Transaction
from app.schemas import TransactionOut
from app.csv_parser import parse_csv
from app.vector_store import add_transactions, reset_collection

router = APIRouter(prefix="/transactions", tags=["transactions"])


@router.post("/upload")
async def upload_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="File must be a CSV")

    contents = await file.read()

    try:
        parsed = parse_csv(contents, source_file=file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    db_objects = [Transaction(**t.model_dump()) for t in parsed]
    db.add_all(db_objects)
    db.commit()

    # After commit, each db_object has its .id populated. Refresh so we can
    # read those generated IDs back into Python objects.
    for obj in db_objects:
        db.refresh(obj)

    # Populate ChromaDB with embeddings for the new transactions.
    add_transactions(db_objects)

    return {
        "inserted": len(db_objects),
        "source_file": file.filename,
        "embeddings_created": len(db_objects),
    }


@router.get("/", response_model=list[TransactionOut])
def list_transactions(
    limit: int = 100,
    db: Session = Depends(get_db),
):
    return (
        db.query(Transaction)
        .order_by(Transaction.date.desc())
        .limit(limit)
        .all()
    )


@router.delete("/")
def clear_all(db: Session = Depends(get_db)):
    """
    Wipe every transaction from SQLite AND reset the ChromaDB collection.
    Both stores must be cleared together or they go out of sync.
    """
    # Delete all rows from SQLite
    deleted_count = db.query(Transaction).delete()
    db.commit()

    # Reset the vector store so we don't have orphan vectors
    # pointing to transactions that no longer exist.
    reset_collection()

    return {"deleted": deleted_count}