"""Embedding service for generating vector embeddings using OpenAI."""

import logging
import time
from typing import List

from openai import OpenAI, RateLimitError, APIConnectionError, APITimeoutError

from app.core import config

logger = logging.getLogger(__name__)

# Retry config: 3 attempts with exponential backoff (1s, 2s, 4s)
_MAX_RETRIES = 3
_RETRY_BACKOFF_BASE = 1.0
_RETRYABLE_ERRORS = (RateLimitError, APIConnectionError, APITimeoutError)


def _with_retry(fn, *args, **kwargs):
    """Call fn with exponential backoff on transient OpenAI errors."""
    last_exc = None
    for attempt in range(_MAX_RETRIES):
        try:
            return fn(*args, **kwargs)
        except _RETRYABLE_ERRORS as e:
            last_exc = e
            wait = _RETRY_BACKOFF_BASE * (2 ** attempt)
            logger.warning(
                f"[EMBED] Transient error (attempt {attempt + 1}/{_MAX_RETRIES}), "
                f"retrying in {wait:.0f}s: {e}"
            )
            time.sleep(wait)
        except Exception:
            raise  # Non-retryable — bubble up immediately
    raise last_exc


class EmbeddingService:
    """Service for generating embeddings using OpenAI."""

    def __init__(self):
        self.client = None
        if config.OPENAI_API_KEY:
            self.client = OpenAI(api_key=config.OPENAI_API_KEY)
        self.model = "text-embedding-3-small"
        self.dimensions = 1536

    async def generate_embedding(self, text: str) -> List[float]:
        """Generate embedding for a single text."""
        if not self.client:
            raise Exception("OpenAI API key not configured")

        response = _with_retry(
            self.client.embeddings.create,
            model=self.model,
            input=text,
            dimensions=self.dimensions,
        )
        return response.data[0].embedding

    async def generate_embeddings_batch(self, texts: List[str]) -> List[List[float]]:
        """Generate embeddings for multiple texts in batch."""
        if not self.client:
            raise Exception("OpenAI API key not configured")

        if not texts:
            return []

        # OpenAI supports batch requests up to 2048 items
        batch_size = 2048
        all_embeddings = []

        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            response = _with_retry(
                self.client.embeddings.create,
                model=self.model,
                input=batch,
                dimensions=self.dimensions,
            )
            all_embeddings.extend(item.embedding for item in response.data)

        return all_embeddings


# Singleton instance
embedding_service = EmbeddingService()
