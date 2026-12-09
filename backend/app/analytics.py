# Computes exact aggregates from SQLite. The LLM will use these as
# ground truth rather than counting transactions itself.
#
# Every function optionally accepts a (start_date, end_date) tuple so
# questions like "last month's spending" can filter at the SQL level.

from datetime import date
from sqlalchemy import func, and_
from sqlalchemy.orm import Session
from app.models import Transaction


DateRange = tuple[str, str] | None  # (start_iso, end_iso)


def _apply_date_filter(query, date_range: DateRange):
    """Add a date range filter to a query if one was provided."""
    if not date_range:
        return query
    start_iso, end_iso = date_range
    start = date.fromisoformat(start_iso)
    end = date.fromisoformat(end_iso)
    return query.filter(and_(Transaction.date >= start, Transaction.date <= end))


def get_summary(db: Session, date_range: DateRange = None) -> dict:
    """Global (or time-filtered) summary over transactions."""
    base = db.query(Transaction)
    base = _apply_date_filter(base, date_range)

    total_count = base.count()

    income_q = _apply_date_filter(
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
          .filter(Transaction.amount > 0),
        date_range,
    )
    total_income = income_q.scalar() or 0

    expense_q = _apply_date_filter(
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
          .filter(Transaction.amount < 0),
        date_range,
    )
    total_expenses = expense_q.scalar() or 0

    date_q = _apply_date_filter(
        db.query(func.min(Transaction.date), func.max(Transaction.date)),
        date_range,
    )
    date_row = date_q.first()

    return {
        "transaction_count": total_count,
        "total_income": float(total_income),
        "total_expenses": float(abs(total_expenses)),
        "net": float(total_income + total_expenses),
        "earliest_date": date_row[0].isoformat() if date_row and date_row[0] else None,
        "latest_date": date_row[1].isoformat() if date_row and date_row[1] else None,
    }


def get_top_expenses(db: Session, n: int = 10, date_range: DateRange = None) -> list[dict]:
    """The n largest expenses (most negative amounts)."""
    q = db.query(Transaction).filter(Transaction.amount < 0)
    q = _apply_date_filter(q, date_range)
    rows = q.order_by(Transaction.amount.asc()).limit(n).all()
    return [_row_to_dict(r) for r in rows]


def get_top_income(db: Session, n: int = 10, date_range: DateRange = None) -> list[dict]:
    """Top n income transactions by amount descending."""
    q = db.query(Transaction).filter(Transaction.amount > 0)
    q = _apply_date_filter(q, date_range)
    rows = q.order_by(Transaction.amount.desc()).limit(n).all()
    return [_row_to_dict(r) for r in rows]


def get_spending_by_category(db: Session, date_range: DateRange = None) -> list[dict]:
    """
    Sum of expenses grouped by category, sorted highest first.
    Essential for "what am I spending most on" questions.
    """
    q = (
        db.query(
            Transaction.category,
            func.sum(Transaction.amount).label("total"),
            func.count(Transaction.id).label("count"),
        )
        .filter(Transaction.amount < 0)
        .group_by(Transaction.category)
    )
    q = _apply_date_filter(q, date_range)
    rows = q.all()

    result = [
        {
            "category": r.category or "Other",
            "total": float(abs(r.total)),
            "count": int(r.count),
        }
        for r in rows
    ]
    result.sort(key=lambda x: x["total"], reverse=True)
    return result


def get_transactions_by_category(
    db: Session, category: str, n: int = 50, date_range: DateRange = None,
) -> list[dict]:
    """All transactions in a given category."""
    q = db.query(Transaction).filter(Transaction.category.ilike(category))
    q = _apply_date_filter(q, date_range)
    rows = q.order_by(Transaction.date.desc()).limit(n).all()
    return [_row_to_dict(r) for r in rows]


def get_all_transactions_compact(
    db: Session, limit: int = 500, date_range: DateRange = None,
) -> list[dict]:
    """All transactions (up to limit) in compact form."""
    q = db.query(Transaction)
    q = _apply_date_filter(q, date_range)
    rows = q.order_by(Transaction.date.desc()).limit(limit).all()
    return [_row_to_dict(r) for r in rows]


def get_unusual_transactions(
    db: Session, date_range: DateRange = None, threshold_multiplier: float = 2.5,
) -> list[dict]:
    """
    Simple anomaly detection: expenses whose absolute amount is
    threshold_multiplier × the average expense are flagged.
    Not statistically rigorous; good enough to surface "unusually large" items.
    """
    q = db.query(func.avg(func.abs(Transaction.amount))).filter(Transaction.amount < 0)
    q = _apply_date_filter(q, date_range)
    avg_expense = q.scalar() or 0
    if avg_expense == 0:
        return []

    threshold = float(avg_expense) * threshold_multiplier

    q2 = db.query(Transaction).filter(
        Transaction.amount < 0,
        func.abs(Transaction.amount) >= threshold,
    )
    q2 = _apply_date_filter(q2, date_range)
    rows = q2.order_by(Transaction.amount.asc()).limit(20).all()
    return [_row_to_dict(r) for r in rows]


def _row_to_dict(r: Transaction) -> dict:
    return {
        "date": r.date.isoformat(),
        "description": r.description,
        "amount": float(r.amount),
        "category": r.category,
    }