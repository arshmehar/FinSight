# Pydantic schemas define the shape of data *over HTTP*.
# SQLAlchemy models (models.py) = how data lives in the database.
# Pydantic schemas (this file) = how data is sent/received as JSON.
# Keeping them separate lets us evolve one without breaking the other.

from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel


# Fields common to both "create" and "read" shapes
class TransactionBase(BaseModel):
    date: date
    description: str
    amount: float
    category: Optional[str] = None


# What we accept when creating a transaction (no id yet, no timestamp)
class TransactionCreate(TransactionBase):
    source_file: Optional[str] = None


# What we return from the API — includes DB-generated fields
class TransactionOut(TransactionBase):
    id: int
    created_at: datetime

    # Tells Pydantic it's OK to read values from ORM object attributes,
    # not just dicts. Without this, reading from a SQLAlchemy object fails.
    class Config:
        from_attributes = True