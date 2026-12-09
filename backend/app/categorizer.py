# Auto-categorizes transactions based on description keywords.
# Rule-based rather than LLM-based because:
#   1. Speed: labels 1000 rows in milliseconds, vs. minutes via LLM
#   2. Determinism: same input always produces same category
#   3. Debuggability: easy to see WHY a row got a category
#   4. Cost: no model calls on upload
#
# The trade-off: we need to maintain the keyword lists.
# For anything the rules don't match, we fall back to "Other".

import re


# Ordered list of (category, keyword patterns) — first match wins.
# Keywords are case-insensitive and matched as substrings of the description.
# Some specificity matters: put specific before general (e.g. "whole foods"
# before "food" so we don't accidentally match "food" in a random string).
CATEGORY_RULES: list[tuple[str, list[str]]] = [
    ("Housing", [
        "rent", "mortgage", "landlord", "apartment",
        "hoa", "property tax",
    ]),
    ("Groceries", [
        "whole foods", "trader joe", "safeway", "kroger", "aldi",
        "costco", "walmart grocery", "wegmans", "publix", "sprouts",
        "instacart", "supermarket", "grocery",
    ]),
    ("Restaurants", [
        "chipotle", "starbucks", "mcdonald", "burger king", "subway",
        "taco bell", "panera", "chick-fil-a", "domino", "pizza",
        "restaurant", "cafe", "coffee", "dining", "doordash",
        "uber eats", "grubhub", "seamless", "postmates",
    ]),
    ("Transport", [
        "uber", "lyft", "taxi", "shell", "chevron", "exxon", "bp ",
        "mobil", "gas station", "parking", "mta", "subway fare",
        "amtrak", "transit", "toll",
    ]),
    ("Travel", [
        "airline", "airways", "delta air", "united air", "american air",
        "southwest", "jetblue", "hotel", "marriott", "hilton", "airbnb",
        "expedia", "booking.com", "kayak",
    ]),
    ("Subscriptions", [
        "netflix", "spotify", "hulu", "disney+", "disney plus", "hbo",
        "apple music", "apple tv", "youtube premium", "prime video",
        "paramount+", "peacock", "patreon", "substack",
        "icloud", "dropbox", "google one", "chatgpt", "openai",
    ]),
    ("Shopping", [
        "amazon", "ebay", "etsy", "target", "best buy", "ikea",
        "macy", "nordstrom", "home depot", "lowes", "costco",
    ]),
    ("Utilities", [
        "comcast", "xfinity", "verizon", "at&t", "t-mobile",
        "spectrum", "electric", "gas bill", "water bill",
        "internet", "utility",
    ]),
    ("Health", [
        "pharmacy", "cvs", "walgreens", "rite aid", "doctor",
        "dental", "medical", "hospital", "clinic", "gym",
        "fitness", "equinox", "planet fitness",
    ]),
    ("Entertainment", [
        "movie", "cinema", "amc theatre", "regal cinema", "concert",
        "ticketmaster", "stubhub", "eventbrite",
    ]),
    ("Finance", [
        "bank fee", "atm fee", "overdraft", "interest charge",
        "wire transfer", "transfer fee",
    ]),
    ("Income", [
        "payroll", "salary", "direct deposit", "employer",
        "stripe payout", "refund", "reimbursement", "interest earned",
    ]),
]


# Pre-compile for speed when categorizing many rows
_COMPILED_RULES = [
    (category, [re.compile(kw, re.IGNORECASE) for kw in keywords])
    for category, keywords in CATEGORY_RULES
]


def categorize(description: str, amount: float) -> str:
    """
    Classify a single transaction by its description.
    Income is first checked via the sign of amount — positive amounts
    that match no other rule default to Income.
    """
    if not description:
        return "Other"

    for category, patterns in _COMPILED_RULES:
        if any(p.search(description) for p in patterns):
            # Sanity check: don't label an expense as "Income"
            if category == "Income" and amount < 0:
                continue
            return category

    # Fall-through: positive amounts are probably income we didn't recognize
    if amount > 0:
        return "Income"
    return "Other"