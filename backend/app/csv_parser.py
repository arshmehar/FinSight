# Parses messy bank CSVs into normalized TransactionCreate objects.
# Now also assigns a category to each transaction using the categorizer.

from io import StringIO
import pandas as pd
from app.schemas import TransactionCreate
from app.categorizer import categorize


DATE_COLS = ["date", "transaction date", "posted date", "posting date"]
DESC_COLS = ["description", "details", "memo", "transaction", "narration", "payee"]
AMOUNT_COLS = ["amount", "transaction amount"]
DEBIT_COLS = ["debit", "withdrawal", "withdrawals"]
CREDIT_COLS = ["credit", "deposit", "deposits"]


def _find_column(df_cols, candidates):
    lower_map = {c.lower().strip(): c for c in df_cols}
    for candidate in candidates:
        if candidate in lower_map:
            return lower_map[candidate]
    return None


def parse_csv(file_bytes: bytes, source_file: str) -> list[TransactionCreate]:
    text = file_bytes.decode("utf-8", errors="replace")
    df = pd.read_csv(StringIO(text))

    date_col   = _find_column(df.columns, DATE_COLS)
    desc_col   = _find_column(df.columns, DESC_COLS)
    amount_col = _find_column(df.columns, AMOUNT_COLS)
    debit_col  = _find_column(df.columns, DEBIT_COLS)
    credit_col = _find_column(df.columns, CREDIT_COLS)

    if not date_col or not desc_col:
        raise ValueError(
            f"CSV missing required columns. Need date and description. "
            f"Found: {list(df.columns)}"
        )

    transactions = []
    for _, row in df.iterrows():
        try:
            parsed_date = pd.to_datetime(row[date_col]).date()
        except Exception:
            continue

        description = str(row[desc_col]).strip()
        if not description or description.lower() == "nan":
            continue

        if amount_col and pd.notna(row[amount_col]):
            amount = float(row[amount_col])
        elif debit_col or credit_col:
            debit  = float(row[debit_col])  if debit_col  and pd.notna(row[debit_col])  else 0.0
            credit = float(row[credit_col]) if credit_col and pd.notna(row[credit_col]) else 0.0
            amount = credit - debit
        else:
            continue

        # Auto-categorize at ingestion time. Cheap, deterministic, visible
        # immediately in the UI without needing any LLM call.
        category = categorize(description, amount)

        transactions.append(TransactionCreate(
            date=parsed_date,
            description=description,
            amount=amount,
            category=category,
            source_file=source_file,
        ))

    return transactions