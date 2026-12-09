# Wraps ChromaDB so the rest of the app sees a clean interface:
# "add these transactions", "find transactions similar to this query".
# All the Chroma-specific details live here.

import chromadb
from chromadb.config import Settings
from app.embeddings import embed_texts, embed_text


# PersistentClient stores data on disk so it survives server restarts.
# Without "persistent," we'd lose all our vectors when uvicorn restarts.
# The path is where Chroma keeps its own SQLite + index files.
_client = chromadb.PersistentClient(
    path="./data/chroma",
    settings=Settings(anonymized_telemetry=False),  # disable usage tracking
)


# A "collection" in Chroma is like a table in SQL — a named bucket of vectors
# plus their metadata. get_or_create_collection means we don't have to worry
# about whether it's the first run or the hundredth; Chroma handles both.
_collection = _client.get_or_create_collection(
    name="transactions",
    # The distance function to use when comparing vectors. "cosine" measures
    # the angle between vectors, which works well for text embeddings where
    # we care about direction of meaning more than raw magnitude.
    metadata={"hnsw:space": "cosine"},
)


def add_transactions(transactions: list) -> None:
    """
    Add transaction rows to the vector store.
    Each transaction's `description` is embedded, and we store the SQL row id
    and a few metadata fields so we can connect results back to the DB later.

    Accepts a list of SQLAlchemy Transaction objects (not Pydantic schemas)
    because we need their .id, which only exists after SQL commit.
    """
    if not transactions:
        return

    # Extract the parts Chroma needs: ids, the text to embed, and metadata.
    # Chroma wants ids as strings.
    ids = [str(t.id) for t in transactions]
    descriptions = [t.description for t in transactions]
    metadatas = [
        {
            "transaction_id": t.id,
            "date": t.date.isoformat(),   # Chroma metadata must be primitive types
            "amount": float(t.amount),
            "description": t.description,  # duplicated here for convenient retrieval
        }
        for t in transactions
    ]

    # Generate embeddings in one big batch — much faster than one-at-a-time
    vectors = embed_texts(descriptions)

    # Chroma persists this automatically to the ./data/chroma folder
    _collection.add(
        ids=ids,
        embeddings=vectors,
        metadatas=metadatas,
        documents=descriptions,  # Chroma stores the raw text too, for convenience
    )


def search_transactions(query: str, n_results: int = 10) -> list[dict]:
    """
    Given a natural-language query, find the n most semantically similar
    transactions. Returns a list of dicts with transaction info and a
    similarity distance (smaller = more similar, since cosine distance).
    """
    # Embed the query into the same 384-dim space as our stored transactions
    query_vector = embed_text(query)

    # Ask Chroma for the n nearest neighbors.
    # n_results defaults to 10 — a reasonable slice of relevant transactions.
    results = _collection.query(
        query_embeddings=[query_vector],
        n_results=n_results,
    )

    # Chroma returns results in parallel lists (ids[0], metadatas[0], etc.)
    # because query can take multiple queries at once. We only sent one,
    # so we read index [0] from each.
    ids = results["ids"][0]
    metadatas = results["metadatas"][0]
    distances = results["distances"][0]

    # Repackage into a friendlier list of dicts
    return [
        {
            "transaction_id": meta["transaction_id"],
            "date": meta["date"],
            "amount": meta["amount"],
            "description": meta["description"],
            "distance": dist,
        }
        for meta, dist in zip(metadatas, distances)
    ]


def reset_collection() -> None:
    """
    Utility: wipe the vector store. Useful for testing or if transactions
    got out of sync with SQLite. Not wired into any endpoint yet.
    """
    global _collection
    _client.delete_collection("transactions")
    _collection = _client.get_or_create_collection(
        name="transactions",
        metadata={"hnsw:space": "cosine"},
    )