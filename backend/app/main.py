# Entry point. This is what uvicorn runs.

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import Base, engine
from app.routes import transactions, search, chat, stats, insights

# Create tables if they don't exist yet.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="FinSight AI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transactions.router)
app.include_router(search.router)
app.include_router(chat.router)
app.include_router(stats.router)
app.include_router(insights.router)


@app.get("/")
def root():
    return {"status": "ok", "service": "FinSight AI"}