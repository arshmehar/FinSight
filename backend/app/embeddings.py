# Wraps the sentence-transformers library so the rest of the app doesn't
# need to know anything about how embeddings work under the hood.
#
# One key design choice: we load the model once at import time and keep it
# in memory. Loading it is slow (~2 seconds) and takes ~90MB of RAM;
# running it is fast. So we pay the cost once, not per request.

from sentence_transformers import SentenceTransformer


# all-MiniLM-L6-v2 is a small, fast, free model from the sentence-transformers
# library. It takes any English text and produces a 384-dimensional vector.
# Trade-offs:
#   - Smaller than bigger models → less nuanced, but also faster and lighter
#   - 384 dimensions → good balance of quality and storage cost
#   - English-focused → fine for bank transaction descriptions
# First time this line runs, it downloads ~90MB into a local cache
# (~/.cache/huggingface/). Subsequent runs just load from disk.
_model = SentenceTransformer("all-MiniLM-L6-v2")


def embed_texts(texts: list[str]) -> list[list[float]]:
    """
    Turn a list of text strings into a list of 384-float vectors.
    Batching multiple texts at once is way faster than one-at-a-time
    because the model can process them in parallel on the same forward pass.
    """
    # encode() returns a numpy array by default; we convert to plain Python
    # lists because ChromaDB wants lists, not numpy arrays.
    vectors = _model.encode(texts, convert_to_numpy=True)
    return vectors.tolist()


def embed_text(text: str) -> list[float]:
    """
    Convenience wrapper for single-text embedding (e.g. a search query).
    Under the hood we still batch — it's just a batch of one.
    """
    return embed_texts([text])[0]