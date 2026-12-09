# One-time script to assign categories to existing transactions.
# Run with: uv run python scripts/backfill_categories.py

import sys
sys.path.insert(0, ".")

from app.database import SessionLocal
from app.models import Transaction
from app.categorizer import categorize


def main():
    db = SessionLocal()
    try:
        rows = db.query(Transaction).all()
        print(f"Found {len(rows)} transactions")
        updated = 0
        for r in rows:
            new_cat = categorize(r.description, r.amount)
            if r.category != new_cat:
                r.category = new_cat
                updated += 1
        db.commit()
        print(f"Updated {updated} categories")
    finally:
        db.close()


if __name__ == "__main__":
    main()