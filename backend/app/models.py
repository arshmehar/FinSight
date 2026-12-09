# This file defines what our data looks like *in the database*.
# Each class here = one SQL table. SQLAlchemy handles the translation.

from sqlalchemy import Column, Integer, String, Float, Date, DateTime
from sqlalchemy.sql import func
from app.database import Base


class Transaction(Base):
    # The actual table name in SQLite
    __tablename__ = "transactions"

    # Primary key. index=True is already implicit for primary keys but explicit is fine.
    id = Column(Integer, primary_key=True, index=True)

    # We index date because we'll frequently filter by date ranges
    # ("show me March transactions", "spending this week", etc.)
    date = Column(Date, nullable=False, index=True)

    # The raw merchant/description string from the bank.
    # E.g. "STARBUCKS #1234 BOSTON MA"
    description = Column(String, nullable=False)

    # Single signed amount: negative = expense, positive = income.
    # Banks that give separate debit/credit columns get normalized in the parser.
    amount = Column(Float, nullable=False)

    # Optional category. Auto-categorization comes later.
    category = Column(String, nullable=True)

    # Track which uploaded file a row came from — useful for debugging
    # or a future "undo last upload" feature.
    source_file = Column(String, nullable=True)

    # Server-side default — SQLite fills this in at insert time.
    created_at = Column(DateTime, server_default=func.now())