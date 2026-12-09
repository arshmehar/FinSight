# Extracts date ranges from natural-language phrases.
# Handles the common phrasings people actually use:
#   "last month", "this month", "last week", "this year",
#   "in March", "March 2026", "last 7 days", "yesterday", "today".
#
# Returns (start_date, end_date) as ISO strings, or None if no time range
# is implied. None means "all time" — let the caller decide what to do.

import re
from datetime import date, timedelta
from calendar import monthrange


MONTHS = {
    "january": 1, "february": 2, "march": 3, "april": 4,
    "may": 5, "june": 6, "july": 7, "august": 8,
    "september": 9, "october": 10, "november": 11, "december": 12,
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "jun": 6, "jul": 7,
    "aug": 8, "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dec": 12,
}


def _month_range(year: int, month: int) -> tuple[date, date]:
    """Return (first_day, last_day) for a given month."""
    last_day = monthrange(year, month)[1]
    return date(year, month, 1), date(year, month, last_day)


def extract_time_range(question: str, today: date | None = None) -> tuple[str, str] | None:
    """
    Parse a natural-language question for an implied time range.
    Returns (start_iso, end_iso) or None if no time range is mentioned.
    """
    today = today or date.today()
    q = question.lower()

    # --- Relative: today / yesterday ---
    if "today" in q:
        return today.isoformat(), today.isoformat()
    if "yesterday" in q:
        y = today - timedelta(days=1)
        return y.isoformat(), y.isoformat()

    # --- Last N days ---
    m = re.search(r"last\s+(\d+)\s+days?", q)
    if m:
        n = int(m.group(1))
        start = today - timedelta(days=n)
        return start.isoformat(), today.isoformat()

    # --- This/last week ---
    if "this week" in q:
        start = today - timedelta(days=today.weekday())
        return start.isoformat(), today.isoformat()
    if "last week" in q or "past week" in q:
        start = today - timedelta(days=7)
        return start.isoformat(), today.isoformat()

    # --- This/last month ---
    if "this month" in q:
        start, end = _month_range(today.year, today.month)
        # Cap at today
        end = min(end, today)
        return start.isoformat(), end.isoformat()
    if "last month" in q or "previous month" in q:
        if today.month == 1:
            start, end = _month_range(today.year - 1, 12)
        else:
            start, end = _month_range(today.year, today.month - 1)
        return start.isoformat(), end.isoformat()

    # --- This/last year ---
    if "this year" in q:
        return date(today.year, 1, 1).isoformat(), today.isoformat()
    if "last year" in q:
        return date(today.year - 1, 1, 1).isoformat(), date(today.year - 1, 12, 31).isoformat()

    # --- Specific month: "in March", "March 2026" ---
    for month_name, month_num in MONTHS.items():
        # e.g. "in march", "during march", or just "march" standalone
        pattern = rf"\b{month_name}\b"
        m = re.search(pattern, q)
        if m:
            # Check if a year follows (e.g. "march 2026")
            year_m = re.search(rf"{month_name}\s+(\d{{4}})", q)
            year = int(year_m.group(1)) if year_m else today.year
            # If the month is in the future for the current year, assume last year
            if year == today.year and month_num > today.month:
                year -= 1
            start, end = _month_range(year, month_num)
            return start.isoformat(), end.isoformat()

    # No time range detected
    return None