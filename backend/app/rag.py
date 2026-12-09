# The RAG orchestrator with full query routing.
#
# Query types and their strategies:
#   AGGREGATE  → SQL totals + top-N lists
#   CATEGORY   → SQL group-by category + transaction list
#   COMPARISON → SQL for both sides + let LLM phrase the comparison
#   ANOMALY    → SQL-based outlier detection + list
#   BROAD      → full summary + recent transactions
#   FILTER     → semantic retrieval via ChromaDB
#
# All paths optionally filter by a time range extracted from the question.

from sqlalchemy.orm import Session
from app.vector_store import search_transactions
from app.llm import generate
from app.query_router import classify, extract_time, QueryType
from app.analytics import (
    get_summary,
    get_top_expenses,
    get_top_income,
    get_spending_by_category,
    get_transactions_by_category,
    get_all_transactions_compact,
    get_unusual_transactions,
)


SYSTEM_PROMPT = """You are FinSight, a personal finance assistant.
You answer questions based ONLY on the data provided to you.
Be concise, factual, and direct. Cite specific amounts and dates.

When the CONTEXT contains exact totals, counts, or statistics, use those numbers directly.
Do NOT recalculate or re-count — the numbers in CONTEXT are authoritative.

If the data doesn't answer the question, say so plainly.
Never invent transactions, amounts, or dates that aren't in the data."""


# ---------- Formatters ----------

def _format_transactions(transactions: list[dict]) -> str:
    if not transactions:
        return "  (none)"
    lines = []
    for t in transactions:
        desc = t["description"][:35].ljust(35)
        cat = (t.get("category") or "")[:12].ljust(12)
        amount = t["amount"]
        lines.append(f"  {t['date']} | {desc} | {cat} | {amount:>10.2f}")
    return "\n".join(lines)


def _format_categories(rows: list[dict]) -> str:
    if not rows:
        return "  (no expenses)"
    lines = []
    for r in rows:
        cat = r["category"][:15].ljust(15)
        total = r["total"]
        count = r["count"]
        lines.append(f"  {cat} | ${total:>9,.2f} | {count} transactions")
    return "\n".join(lines)


def _time_label(date_range) -> str:
    if not date_range:
        return "all time"
    return f"{date_range[0]} to {date_range[1]}"


# ---------- Prompt builders per type ----------

def _build_aggregate_prompt(question, summary, top_expenses, top_income, date_range):
    return f"""TIME RANGE: {_time_label(date_range)}

EXACT STATISTICS (use these numbers directly):
  Transactions in range: {summary['transaction_count']}
  Total income:   ${summary['total_income']:,.2f}
  Total expenses: ${summary['total_expenses']:,.2f}
  Net:            ${summary['net']:,.2f}

TOP 10 LARGEST EXPENSES:
{_format_transactions(top_expenses)}

TOP 10 INCOME TRANSACTIONS:
{_format_transactions(top_income)}

Question: {question}

Answer using the exact numbers above. Do not recalculate."""


def _build_category_prompt(question, summary, category_rows, relevant_transactions, date_range):
    return f"""TIME RANGE: {_time_label(date_range)}

SPENDING BY CATEGORY (exact totals):
{_format_categories(category_rows)}

TOTALS:
  Total income:   ${summary['total_income']:,.2f}
  Total expenses: ${summary['total_expenses']:,.2f}

RELEVANT TRANSACTIONS:
{_format_transactions(relevant_transactions)}

Question: {question}

Use the category totals above. Do not recalculate."""


def _build_comparison_prompt(question, summary, category_rows, date_range):
    return f"""TIME RANGE: {_time_label(date_range)}

SPENDING BY CATEGORY (for comparisons):
{_format_categories(category_rows)}

TOTALS:
  Income:   ${summary['total_income']:,.2f}
  Expenses: ${summary['total_expenses']:,.2f}
  Net:      ${summary['net']:,.2f}

Question: {question}

Answer using the exact numbers above. If comparing two things, cite both amounts and the difference."""


def _build_anomaly_prompt(question, summary, unusual, date_range):
    return f"""TIME RANGE: {_time_label(date_range)}

SUMMARY:
  Transactions: {summary['transaction_count']}
  Total expenses: ${summary['total_expenses']:,.2f}

UNUSUAL TRANSACTIONS (significantly larger than average expense):
{_format_transactions(unusual)}

Question: {question}

Describe the unusual items and why they stand out. Do not invent transactions."""


def _build_broad_prompt(question, summary, category_rows, sample_transactions, date_range):
    return f"""TIME RANGE: {_time_label(date_range)}

SUMMARY:
  Transactions: {summary['transaction_count']}
  Total income:   ${summary['total_income']:,.2f}
  Total expenses: ${summary['total_expenses']:,.2f}
  Net:            ${summary['net']:,.2f}

SPENDING BY CATEGORY:
{_format_categories(category_rows)}

RECENT TRANSACTIONS (sample):
{_format_transactions(sample_transactions)}

Question: {question}

Give a concise, insight-oriented answer. Reference specific numbers and notable patterns."""


def _build_filter_prompt(question, retrieved, date_range):
    return f"""TIME RANGE: {_time_label(date_range)}

RELEVANT TRANSACTIONS (found by semantic search):
{_format_transactions(retrieved)}

Question: {question}

Answer based only on the transactions above."""


# ---------- Main entry ----------

async def answer_question(question: str, db: Session, n_context: int = 15) -> dict:
    """Full RAG pipeline with query routing and time-range extraction."""
    query_type = classify(question)
    date_range = extract_time(question)

    context_used: list[dict] = []
    prompt: str

    if query_type == QueryType.AGGREGATE:
        summary = get_summary(db, date_range=date_range)
        top_expenses = get_top_expenses(db, n=10, date_range=date_range)
        top_income = get_top_income(db, n=10, date_range=date_range)
        prompt = _build_aggregate_prompt(
            question, summary, top_expenses, top_income, date_range,
        )
        context_used = top_expenses + top_income

    elif query_type == QueryType.CATEGORY:
        summary = get_summary(db, date_range=date_range)
        category_rows = get_spending_by_category(db, date_range=date_range)
        # Also retrieve the most relevant transactions semantically for context
        relevant = search_transactions(query=question, n_results=n_context)
        prompt = _build_category_prompt(
            question, summary, category_rows, relevant, date_range,
        )
        context_used = relevant

    elif query_type == QueryType.COMPARISON:
        summary = get_summary(db, date_range=date_range)
        category_rows = get_spending_by_category(db, date_range=date_range)
        prompt = _build_comparison_prompt(
            question, summary, category_rows, date_range,
        )
        # Show top categories as context
        context_used = [
            {
                "description": r["category"],
                "amount": -r["total"],
                "date": "",
                "category": r["category"],
            }
            for r in category_rows[:10]
        ]

    elif query_type == QueryType.ANOMALY:
        summary = get_summary(db, date_range=date_range)
        unusual = get_unusual_transactions(db, date_range=date_range)
        prompt = _build_anomaly_prompt(question, summary, unusual, date_range)
        context_used = unusual

    elif query_type == QueryType.BROAD:
        summary = get_summary(db, date_range=date_range)
        category_rows = get_spending_by_category(db, date_range=date_range)
        sample = get_all_transactions_compact(db, limit=30, date_range=date_range)
        prompt = _build_broad_prompt(
            question, summary, category_rows, sample, date_range,
        )
        context_used = sample[:20]

    else:  # FILTER
        retrieved = search_transactions(query=question, n_results=n_context)
        # Filter retrieved by time range if one was extracted.
        # Semantic search itself is time-unaware, so we post-filter.
        if date_range:
            start, end = date_range
            retrieved = [r for r in retrieved if start <= r["date"] <= end]
        prompt = _build_filter_prompt(question, retrieved, date_range)
        context_used = retrieved

    answer = await generate(prompt=prompt, system=SYSTEM_PROMPT)

    return {
        "question": question,
        "answer": answer,
        "query_type": query_type.value,
        "date_range": list(date_range) if date_range else None,
        "context_used": context_used,
    }