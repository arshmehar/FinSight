# SQLAlchemy gives us two things: a connection to the DB, and a way to define
# tables as Python classes. We set both up here so other modules can import them.
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# The DB is just a file on disk. Relative path means it lives in ./data/finsight.db
# from wherever we run the server. SQLite needs zero setup, no separate service,
# and is plenty fast for personal use.
DATABASE_URL = "sqlite:///./data/finsight.db"

# The "engine" is SQLAlchemy's connection pool.
# check_same_thread=False is a SQLite quirk: by default it refuses connections
# from threads other than the one that opened it. FastAPI is async and may hop
# threads, so we disable that check.
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)

# SessionLocal is a factory — calling SessionLocal() gives us a new DB session.
# autocommit=False means changes only persist when we explicitly call .commit()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Every ORM model (like our Transaction class) inherits from Base.
# SQLAlchemy uses it to collect all table definitions so it can create them.
Base = declarative_base()


def get_db():
    """
    FastAPI dependency — yields a DB session and cleans up after the request.

    Usage in routes: `db: Session = Depends(get_db)`
    This pattern guarantees the session is closed even if the route raises.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()