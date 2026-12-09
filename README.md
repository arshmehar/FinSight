# FinSight

FinSight is a personal finance dashboard with an AI assistant. Upload a bank statement as a CSV and it categorizes every transaction, charts your spending, writes short insights about your money, and answers plain-English questions like "How much did I spend on restaurants last month?" or "Any unusual purchases in March?".

The assistant answers only from your own data. Exact numbers (totals, counts, category sums) are computed in SQL, and the language model only phrases the answer. It never does the arithmetic itself, so it can't invent transactions or miscount them.

## Features

- **CSV upload that handles messy bank exports.** Finds the date, description and amount columns under common names ("Posted Date", "Memo", "Payee"...) and supports either a single amount column or separate debit and credit columns.
- **Automatic categorization.** A rule-based categorizer sorts transactions into Housing, Groceries, Restaurants, Transport, Travel, Subscriptions and more. It's instant, gives the same answer every time, and makes no model calls.
- **Dashboard.** Summary cards (income, expenses, net), spending by category (donut and bar charts), a month-over-month comparison and a transactions table.
- **AI insights.** 3 to 4 short insights generated from your spending, each with a specific dollar amount. They're cached, and refresh when new data is uploaded.
- **Chat with your finances.** Ask questions in plain English. Time phrases like "last month", "in March" or "last 7 days" are understood and applied as date filters.
- **Smart search.** Search by meaning, not just exact words: "coffee shops" finds Starbucks and other cafes.

## How it works

Every question first goes through a **query router**, which picks the best way to get the facts before the language model sees anything:

| Question type | Example | How the facts are gathered |
|---|---|---|
| Aggregate | "What's my total spending?" | SQL totals and top-N lists |
| Category | "How much did I spend on food?" | SQL group-by on category |
| Comparison | "Did I spend more on dining or groceries?" | SQL for both sides |
| Anomaly | "Any unusual purchases?" | SQL outlier check (expenses over 2.5x the average) |
| Broad | "How am I doing overall?" | Full summary plus recent transactions |
| Filter (default) | "Show my Amazon orders" | Search by meaning in ChromaDB |

The gathered facts are put into the prompt as context, and the model is instructed to use those numbers as given and never make up data. This is retrieval-augmented generation (RAG), with SQL doing the exact part and vector search handling fuzzy matching.

```
CSV upload -> parser -> categorizer -> SQLite (exact data)
                                    -> sentence-transformers -> ChromaDB (meaning search)

Question -> query router -> SQL aggregates and/or vector search -> prompt -> LLM -> answer
```

## Tech stack

| Layer | Tools |
|---|---|
| Backend | Python 3.11, FastAPI, SQLAlchemy, SQLite, pandas |
| Search by meaning | sentence-transformers (`all-MiniLM-L6-v2`), ChromaDB |
| LLM | Ollama (local, default `llama3.2:3b`) or Groq (`llama-3.3-70b-versatile`), switched with one environment variable |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Recharts, Framer Motion |

## Project structure

```
backend/
  app/
    main.py            FastAPI app and CORS setup
    routes/            transactions, chat, search, stats, insights endpoints
    csv_parser.py      normalizes bank CSVs
    categorizer.py     keyword rules for categories
    query_router.py    classifies questions into the six types above
    time_parser.py     turns "last month" / "in March" into date ranges
    analytics.py       exact SQL aggregates and the outlier check
    rag.py             builds the context and prompt for each question type
    vector_store.py    ChromaDB wrapper
    embeddings.py      sentence-transformers wrapper
    llm.py             one generate() function for Ollama and Groq
    insights.py        dashboard insights, with caching
  data/sample.csv      example statement to try
  scripts/             one-off maintenance scripts
frontend/
  src/components/      dashboard, chat panel, upload modal, charts
  src/lib/api.ts       calls to the backend
```

## Getting started

### Backend

Requires Python 3.11 and [uv](https://docs.astral.sh/uv/).

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

Run it from inside `backend/`, because the database and vector store paths (`./data/`) are relative. The API runs at `http://localhost:8000`, with interactive docs at `/docs`. The embedding model (about 90 MB) downloads on first start.

To pick the LLM, create `backend/.env`:

```bash
# Local and free (default): needs Ollama running with the model pulled
LLM_PROVIDER=ollama
OLLAMA_MODEL=llama3.2:3b

# Or hosted and fast: needs a Groq API key
# LLM_PROVIDER=groq
# GROQ_API_KEY=your-key-here
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`, then upload `backend/data/sample.csv` to try it.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/transactions/upload` | Upload a CSV |
| GET | `/transactions/` | List transactions |
| DELETE | `/transactions/` | Clear all transactions |
| POST | `/chat/` | Ask a question (`{"question": "..."}`) |
| GET | `/search/?q=...` | Search transactions by meaning |
| GET | `/stats/categories` | Spending by category |
| GET | `/stats/monthly-comparison` | Month-over-month totals |
| GET | `/insights/` | AI-generated insights |

## Design decisions

- **SQL for numbers, the LLM for words.** Language models are unreliable at counting and adding up. Computing every number in SQL first and handing it to the model as fixed context keeps answers exact.
- **A query router instead of one retrieval method.** Search by meaning is good at "find my coffee purchases" but bad at "what's my total". Routing each question type to the right method fixes both.
- **Rule-based categorization.** Labeling 1,000 rows takes milliseconds, gives the same result every time, and it's easy to see why a row got its category. Anything unmatched falls into "Other".
- **Swappable LLM provider.** The rest of the app calls a single `generate()` function, so moving between a free local model and a fast hosted one is a config change, not a code change.
