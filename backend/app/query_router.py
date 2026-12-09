# Classifies a user question to pick the right retrieval strategy.
# Six query types, plus optional time-range extraction.
#
# Ordering matters: we check more specific types first, but we also
# check for strong standalone words like "net" and "total" that
# imply aggregation even without more context.

from enum import Enum
from app.time_parser import extract_time_range


class QueryType(Enum):
    AGGREGATE = "aggregate"      # totals, counts, max, min, averages
    CATEGORY = "category"        # "how much on food", category breakdown
    COMPARISON = "comparison"    # "did I spend more on X or Y", "compare months"
    ANOMALY = "anomaly"          # "unusual spending", "big purchases"
    BROAD = "broad"              # "summarize", "how am I doing"
    FILTER = "filter"            # default: semantic retrieval


# --- Keywords ---

# Substring matches — anywhere in the question.
AGGREGATE_SUBSTRINGS = [
    "total", "sum", "how many", "count", "number of",
    "highest", "largest", "biggest", "most expensive", "top",
    "lowest", "smallest", "cheapest",
    "average", "mean", "median",
    "net worth", "net income", "net savings", "net spending",
    "overall", "altogether", "in total",
]

# Whole-word matches — only trigger if the word appears as a standalone token.
# This avoids accidental matches like "net" inside "netflix" or "cabinet".
AGGREGATE_WHOLE_WORDS = [
    "net",        # "what's my net" should aggregate
    "balance",    # "what's my balance"
    "earnings",
    "spending",   # "my spending" (without 'on') is aggregate-ish
    "income",     # "my income?"
    "expenses",   # "my expenses?"
]

CATEGORY_KEYWORDS = [
    "spent on", "spending on", "spend on",
    "how much on", "how much did i spend",
    "spending by category", "by category", "per category",
    "breakdown", "categories",
]

CATEGORY_NAMES = [
    "food", "groceries", "restaurant", "dining",
    "transport", "travel", "gas", "uber",
    "subscription", "subscriptions",
    "shopping", "amazon",
    "entertainment", "movie",
    "rent", "housing",
    "health", "medical",
    "utilities", "internet",
]

COMPARISON_KEYWORDS = [
    " vs ", " versus ", " or ",
    "compare", "comparison",
    "more than", "less than",
    "bigger than", "smaller than",
]

ANOMALY_KEYWORDS = [
    "unusual", "weird", "strange",
    "anomaly", "anomalies",
    "spike", "spikes",
    "out of place",
    "outlier", "outliers",
]

BROAD_KEYWORDS = [
    "summarize", "summary", "overview",
    "how am i doing", "how am i managing",
    "analyze", "analysis", "review my",
    "tell me about my", "what can you tell me",
]


def _contains_any(q: str, keywords: list[str]) -> bool:
    """Substring containment check."""
    return any(kw in q for kw in keywords)


def _contains_whole_word(q: str, words: list[str]) -> bool:
    """
    Whole-word containment — token-boundary aware so 'net' doesn't match
    'netflix' and 'income' doesn't match inside any composite word.
    We build a tokenized form of the question and check set membership.
    """
    # Split on anything that isn't a letter or digit. Strip basic punctuation.
    import re
    tokens = set(re.findall(r"[a-z0-9]+", q))
    return any(w in tokens for w in words)


def classify(question: str) -> QueryType:
    """
    Pick a query type based on keyword signals.
    Order: specific categories of questions first, aggregate before category
    so "net" isn't swallowed by a generic filter path.
    """
    q = question.lower()

    # Anomaly first — very distinctive vocabulary
    if _contains_any(q, ANOMALY_KEYWORDS):
        return QueryType.ANOMALY

    # Comparison — needs two things to compare, checked before category
    if _contains_any(q, COMPARISON_KEYWORDS):
        return QueryType.COMPARISON

    # Aggregate BEFORE category — "what's my total spending?" should aggregate,
    # not try to find "spending" as a category
    if _contains_any(q, AGGREGATE_SUBSTRINGS) or _contains_whole_word(q, AGGREGATE_WHOLE_WORDS):
        return QueryType.AGGREGATE

    # Category — "spent on food", "by category", or a specific category name
    if _contains_any(q, CATEGORY_KEYWORDS) or _contains_any(q, CATEGORY_NAMES):
        return QueryType.CATEGORY

    # Broad synthesis
    if _contains_any(q, BROAD_KEYWORDS):
        return QueryType.BROAD

    # Default: filter-style, handled by semantic retrieval
    return QueryType.FILTER


def extract_time(question: str) -> tuple[str, str] | None:
    """Re-export so the rag module has one place to import from."""
    return extract_time_range(question)