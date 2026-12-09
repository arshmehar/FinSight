# Provider-agnostic LLM interface.
# Reads LLM_PROVIDER from environment: "ollama" (default) or "groq".
# Everything else in the app imports `generate()` from here and doesn't
# care which provider is actually running. Swapping is a one-env-var change.
#
# Groq path uses the OpenAI-compatible chat completions endpoint because
# the Groq API mirrors OpenAI's for drop-in compatibility.

import os
import logging
import httpx
from dotenv import load_dotenv

# Load .env from the backend folder at import time
load_dotenv()

log = logging.getLogger("finsight.llm")


# --- Configuration ---

PROVIDER = os.getenv("LLM_PROVIDER", "ollama").lower()

# Ollama settings
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:3b")

# Groq settings
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")

# How long to wait for a completion. Groq is fast so 60s is plenty;
# Ollama on an 8GB Mac can legitimately take 2-3 minutes on a cold prompt.
GENERATION_TIMEOUT = 60.0 if PROVIDER == "groq" else 300.0


log.info("LLM provider: %s (model: %s)",
         PROVIDER,
         GROQ_MODEL if PROVIDER == "groq" else OLLAMA_MODEL)


# --- Public API (same shape regardless of provider) ---

async def generate(prompt: str, system: str | None = None) -> str:
    """
    Send a prompt to the configured LLM and return the generated text.
    Routes to the right provider based on the LLM_PROVIDER env var.
    """
    if PROVIDER == "groq":
        return await _generate_groq(prompt, system)
    return await _generate_ollama(prompt, system)


async def health_check() -> bool:
    """Quick health check for the configured provider."""
    if PROVIDER == "groq":
        return bool(GROQ_API_KEY)
    return await _health_ollama()


# --- Groq implementation ---

async def _generate_groq(prompt: str, system: str | None) -> str:
    if not GROQ_API_KEY:
        raise RuntimeError(
            "GROQ_API_KEY is not set. Add it to backend/.env or switch LLM_PROVIDER to 'ollama'."
        )

    # Groq uses OpenAI-style chat messages with role/content
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": GROQ_MODEL,
        "messages": messages,
        "temperature": 0.3,
        # max_tokens caps the output. 600 is plenty for any answer we produce
        # and keeps us comfortably under the 6000 TPM free tier limit.
        "max_tokens": 600,
        "stream": False,
    }

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=GENERATION_TIMEOUT) as client:
        response = await client.post(GROQ_URL, json=payload, headers=headers)
        # Rate-limit errors come back as 429 with useful info — log and raise clearly
        if response.status_code == 429:
            retry_after = response.headers.get("retry-after", "unknown")
            log.warning("Groq rate limit hit. Retry after: %s", retry_after)
            raise RuntimeError(
                f"Groq rate limit reached (retry in {retry_after}s). "
                "Wait a moment and try again, or switch to ollama."
            )
        response.raise_for_status()
        data = response.json()

    return data["choices"][0]["message"]["content"].strip()


# --- Ollama implementation ---

async def _generate_ollama(prompt: str, system: str | None) -> str:
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": 0.3,
            "num_predict": 400,
        },
    }
    if system:
        payload["system"] = system

    async with httpx.AsyncClient(timeout=GENERATION_TIMEOUT) as client:
        response = await client.post(f"{OLLAMA_URL}/api/generate", json=payload)
        response.raise_for_status()
        data = response.json()

    return data["response"].strip()


async def _health_ollama() -> bool:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{OLLAMA_URL}/api/tags")
            response.raise_for_status()
            models = response.json().get("models", [])
            return any(m["name"].startswith(OLLAMA_MODEL) for m in models)
    except Exception:
        return False