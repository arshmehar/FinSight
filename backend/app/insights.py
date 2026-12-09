# Generates AI insights from the user's transactions.
# Now with in-memory caching so rapid page reloads don't hit the LLM
# every time. Cache invalidates whenever the transaction count changes
# (i.e. after a CSV upload).

import json
import logging
import re
import time
from sqlalchemy.orm import Session
from app.analytics import (
    get_summary,
    get_spending_by_category,
    get_top_expenses,
    get_unusual_transactions,
)
from app.llm import generate

log = logging.getLogger("finsight.insights")


# --- Simple in-memory cache ---
# Keyed by the transaction count — when you upload new CSVs the count
# changes and we regenerate. Cache also expires after 15 minutes so
# long-running sessions eventually get fresh insights.

_CACHE_TTL_SECONDS = 15 * 60  # 15 minutes
_cache: dict = {"tx_count": None, "timestamp": 0, "insights": []}


def _cache_valid(tx_count: int) -> bool:
    """Is the current cached result still usable?"""
    if _cache["tx_count"] != tx_count:
        return False
    if time.time() - _cache["timestamp"] > _CACHE_TTL_SECONDS:
        return False
    return True


# --- System prompt ---

INSIGHTS_SYSTEM = """You are a data analyst producing short insights about a user's finances.

You MUST respond with ONLY a JSON array. No preamble, no explanation, no code fences.
The array must contain 3 to 4 objects. Each object must have exactly these keys:
  - "title": a 2-4 word headline (string)
  - "body": one sentence with at least one specific dollar amount or count (string)
  - "tone": exactly one of "positive", "warning", or "neutral" (string)

Example of the ONLY acceptable output format:
[{"title":"Dining is up","body":"You spent $340 on restaurants, 28% more than groceries.","tone":"warning"},{"title":"Strong saver","body":"Your net was $1,240 positive across 94 transactions.","tone":"positive"},{"title":"Subscription drag","body":"Subscriptions totaled $78 across 5 services.","tone":"neutral"}]

Do not include any text before or after the array. Do not use markdown formatting."""


async def generate_insights(db: Session) -> list[dict]:
    """Generate AI insights, using cache when possible."""
    summary = get_summary(db)
    if summary["transaction_count"] == 0:
        return []

    # Cache check — avoid re-hitting the LLM on every page reload
    if _cache_valid(summary["transaction_count"]):
        log.info("Insights served from cache")
        return _cache["insights"]

    categories = get_spending_by_category(db)
    top_expenses = get_top_expenses(db, n=5)
    unusual = get_unusual_transactions(db)

    cat_lines = "\n".join(
        f"  - {c['category']}: ${c['total']:.2f} ({c['count']} tx)"
        for c in categories[:8]
    )
    top_lines = "\n".join(
        f"  - {t['date']} {t['description']}: ${t['amount']:.2f}"
        for t in top_expenses
    )
    unusual_lines = "\n".join(
        f"  - {t['date']} {t['description']}: ${t['amount']:.2f}"
        for t in unusual[:3]
    ) or "  (none)"

    prompt = f"""USER FINANCE SNAPSHOT:

Totals:
  Transactions: {summary['transaction_count']}
  Income: ${summary['total_income']:.2f}
  Expenses: ${summary['total_expenses']:.2f}
  Net: ${summary['net']:.2f}
  Period: {summary['earliest_date']} to {summary['latest_date']}

Spending by category (top 8):
{cat_lines}

Largest expenses:
{top_lines}

Unusual (much larger than average) transactions:
{unusual_lines}

Return ONLY a JSON array of 3-4 insight objects. No other text."""

    try:
        raw = await generate(prompt=prompt, system=INSIGHTS_SYSTEM)
    except Exception as e:
        log.warning("Insights LLM call failed: %s", e)
        return []

    log.info("Insights raw LLM output (first 500 chars): %s", raw[:500])

    parsed = _robust_parse(raw)
    if parsed is None:
        log.warning("Insights JSON parse failed. Full output: %s", raw)
        return []

    valid = _validate_insights(parsed)
    log.info("Insights produced: %d valid items from %d raw", len(valid), len(parsed))

    # Update cache
    final = valid[:4]
    _cache["tx_count"] = summary["transaction_count"]
    _cache["timestamp"] = time.time()
    _cache["insights"] = final

    return final


# --- Parsing helpers (same as before, kept for robustness) ---

def _robust_parse(raw: str) -> list | None:
    text = raw.strip()

    cleaned = _strip_fences(text)
    arr = _try_json(cleaned)
    if arr is not None:
        return arr

    match = re.search(r"\[.*\]", cleaned, re.DOTALL)
    if match:
        arr = _try_json(match.group(0))
        if arr is not None:
            return arr
        no_trailing = re.sub(r",(\s*[\]}])", r"\1", match.group(0))
        arr = _try_json(no_trailing)
        if arr is not None:
            return arr

    objects = re.findall(r"\{[^{}]*\}", cleaned, re.DOTALL)
    if objects:
        items = []
        for obj_text in objects:
            parsed = _try_json(re.sub(r",(\s*\})", r"\1", obj_text))
            if isinstance(parsed, dict):
                items.append(parsed)
        if items:
            return items

    return None


def _strip_fences(text: str) -> str:
    text = re.sub(r"^```(?:json|JSON)?\s*\n?", "", text.strip())
    text = re.sub(r"\n?```\s*$", "", text)
    return text.strip()


def _try_json(s: str):
    try:
        result = json.loads(s)
        return result if isinstance(result, list) else None
    except (json.JSONDecodeError, ValueError):
        return None


def _validate_insights(items: list) -> list[dict]:
    valid = []
    for item in items:
        if not isinstance(item, dict):
            continue
        title = item.get("title")
        body = item.get("body")
        tone = item.get("tone", "neutral")

        if not isinstance(title, str) or not isinstance(body, str):
            continue
        if tone not in ("positive", "warning", "neutral"):
            tone = "neutral"

        valid.append({
            "title": title.strip(),
            "body": body.strip(),
            "tone": tone,
        })
    return valid