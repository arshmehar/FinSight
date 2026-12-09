# Structured stats endpoints for the dashboard.
# No LLM calls here — these should be fast and deterministic because
# the frontend hits them on every page load.

from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.analytics import get_spending_by_category, get_summary

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/categories")
def categories(db: Session = Depends(get_db)):
    """
    Total spending per category, highest first.
    Powers the donut chart and top-categories bar chart.
    """
    rows = get_spending_by_category(db)
    total = sum(r["total"] for r in rows) or 1  # avoid divide-by-zero

    # Add percentage so the frontend doesn't have to compute it
    return [
        {**r, "percentage": round(r["total"] / total * 100, 1)}
        for r in rows
    ]


@router.get("/monthly-comparison")
def monthly_comparison(db: Session = Depends(get_db)):
    """
    Compare current-month totals against previous-month totals.
    Returns raw numbers plus percentage change for each of income/expenses/net.
    Used for the vs-last-month indicators on summary cards.
    """
    today = date.today()

    # Current month window: 1st of this month to today
    current_start = date(today.year, today.month, 1)
    current_end = today

    # Previous month window
    if today.month == 1:
        prev_year, prev_month = today.year - 1, 12
    else:
        prev_year, prev_month = today.year, today.month - 1

    # Last day of prev month is the day before start of current month
    prev_end = current_start - timedelta(days=1)
    prev_start = date(prev_year, prev_month, 1)

    current = get_summary(db, date_range=(current_start.isoformat(), current_end.isoformat()))
    previous = get_summary(db, date_range=(prev_start.isoformat(), prev_end.isoformat()))

    def pct_change(curr: float, prev: float) -> float | None:
        """Percent change from prev to curr. None if no comparison possible."""
        if prev == 0:
            return None
        return round(((curr - prev) / prev) * 100, 1)

    return {
        "current": current,
        "previous": previous,
        "changes": {
            "income": pct_change(current["total_income"], previous["total_income"]),
            "expenses": pct_change(current["total_expenses"], previous["total_expenses"]),
            "net": pct_change(current["net"], previous["net"]),
        },
    }