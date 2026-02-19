"""RAG service — two-stage retrieval with source-level summary embeddings."""

import logging
import math
import re
from datetime import datetime, timedelta
from typing import List, Optional

from rapidfuzz import process as fuzz_process, fuzz
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core import config
from app.db import models
from app.services.embedding_service import embedding_service
from app.services.llm_service import llm_service

logger = logging.getLogger(__name__)

# doc_types that use fuzzy metadata matching instead of vector search
STRUCTURED_DOC_TYPES = {"pricing", "product_catalog"}

# Sentinel for messages missing both received_at and sent_at
_EPOCH_MIN = datetime(1970, 1, 1, 0, 0, 0)

# Pre-computed constant — avoids recomputing math.log(2) on every _score_message call
_LN2 = math.log(2)


class RAGService:
    """Service for RAG-based semantic search and draft generation."""

    # ------------------------------------------------------------------
    # Context-aware conversation history selection helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _resolve_event_at(
        received_at: Optional[datetime],
        sent_at: Optional[datetime],
    ) -> datetime:
        """COALESCE(received_at, sent_at, epoch_min).

        Outbound messages have received_at=NULL and sent_at=<timestamp>.
        Returns epoch_min as a sentinel so ghost rows sort to the bottom.
        """
        if received_at is not None:
            return received_at
        if sent_at is not None:
            return sent_at
        return _EPOCH_MIN

    @staticmethod
    def _is_same_day(event_at: datetime, now_utc: datetime) -> bool:
        """True when event_at falls on the same UTC calendar day as now_utc."""
        return event_at.date() == now_utc.date()

    @staticmethod
    def _within_lookback(event_at: datetime, now_utc: datetime, hours: int) -> bool:
        """True when event_at is within `hours` hours before now_utc."""
        cutoff = now_utc - timedelta(hours=hours)
        return event_at >= cutoff

    @staticmethod
    def _estimate_tokens(text: str) -> int:
        """Estimate token count as word_count × 1.3 (no tiktoken dependency).

        For English chat messages this is within ~10% of actual BPE counts.
        """
        if not text:
            return 0
        return max(1, round(len(text.split()) * 1.3))

    @staticmethod
    def _keyword_overlap(query: str, body_text: str) -> float:
        """Jaccard-like overlap between content-bearing tokens in query and message.

        Tokens ≤2 chars are skipped as a cheap stop-word proxy.
        Returns a float in [0.0, 1.0].
        """
        def _tokens(t: str) -> set:
            return {tok for tok in re.split(r"[^a-z0-9]+", t.lower()) if len(tok) > 2}

        q_tokens = _tokens(query)
        m_tokens = _tokens(body_text)
        if not q_tokens or not m_tokens:
            return 0.0
        return len(q_tokens & m_tokens) / len(q_tokens | m_tokens)

    @staticmethod
    def _score_message(msg_dict: dict, query: str, now_utc: datetime) -> float:
        """Composite relevance score for a single history message.

        Component weights:
          recency_score   : 0.00 – 0.40  (exponential decay, half-life = 12h)
          same_day_boost  : 0.00 or 0.15
          inbound_boost   : 0.00 or 0.20
          keyword_overlap : 0.00 – 0.25  (Jaccard × 0.25)
        """
        body_text = msg_dict.get("body_text") or ""
        direction = msg_dict.get("direction", "")
        event_at: datetime = msg_dict["event_at"]

        # Recency: exponential decay with 12h half-life
        age_hours = max(0.0, (now_utc - event_at).total_seconds() / 3600.0)
        recency_score = 0.40 * math.exp(-_LN2 * age_hours / 12.0)

        same_day_boost = 0.15 if (event_at.date() == now_utc.date()) else 0.0
        inbound_boost = 0.20 if direction == "inbound" else 0.0
        keyword_score = 0.25 * RAGService._keyword_overlap(query, body_text)

        return recency_score + same_day_boost + inbound_boost + keyword_score

    @staticmethod
    def _select_conversation_history(
        db: Session,
        conversation_id: int,
        tenant_id: int,
        query: str,
        now_utc: Optional[datetime] = None,
    ) -> List[dict]:
        """Select a context-aware, token-budgeted conversation history.

        Algorithm:
          1. Load up to HISTORY_MAX_CANDIDATES messages (single DB query).
             NULLS LAST ordering handles NULL received_at for outbound messages.
          2. Normalise event_at = COALESCE(received_at, sent_at, epoch_min).
          3. Temporal filter: same-day primary → 24h fallback.
          4. Score each candidate.
          5. Greedy token-budget admission (highest-score first; skip not break
             so shorter messages still fit when a large message is rejected).
          6. Re-sort admitted messages by event_at ASC (chronological for LLM).

        Returns a list of {"direction": str, "body_text": str} dicts —
        the same shape as the legacy path — so llm_service requires no
        signature changes beyond removing the [-5:] trim.
        """
        if now_utc is None:
            now_utc = datetime.utcnow()

        # Step 1: Single DB query — body_text filters applied at DB level
        # NOTE: requires PostgreSQL for NULLS LAST support.
        candidates_orm = (
            db.query(models.Message)
            .filter(
                models.Message.conversation_id == conversation_id,
                models.Message.tenant_id == tenant_id,
                models.Message.body_text.isnot(None),
                models.Message.body_text != "",
            )
            .order_by(
                models.Message.received_at.desc().nullslast(),
                models.Message.sent_at.desc().nullslast(),
                models.Message.id.desc(),
            )
            .limit(config.HISTORY_MAX_CANDIDATES)
            .all()
        )

        if not candidates_orm:
            return []

        # Step 2: Normalise event_at
        candidates = []
        for msg in candidates_orm:
            event_at = RAGService._resolve_event_at(msg.received_at, msg.sent_at)
            candidates.append({
                "message_id": msg.id,
                "direction": msg.direction,
                "body_text": msg.body_text,
                "event_at": event_at,
            })

        # Step 3: Temporal filtering — same-day primary, 24h fallback
        if config.HISTORY_SAME_DAY_ENABLED:
            same_day = [c for c in candidates if RAGService._is_same_day(c["event_at"], now_utc)]
            pool = same_day if same_day else [
                c for c in candidates
                if RAGService._within_lookback(c["event_at"], now_utc, config.HISTORY_LOOKBACK_HOURS)
            ]
        else:
            pool = [
                c for c in candidates
                if RAGService._within_lookback(c["event_at"], now_utc, config.HISTORY_LOOKBACK_HOURS)
            ]

        if not pool:
            return []

        # Step 4: Score each candidate
        for c in pool:
            c["score"] = RAGService._score_message(c, query, now_utc)
            c["token_estimate"] = RAGService._estimate_tokens(c["body_text"])

        # Step 5: Greedy token-budget admission (continue not break)
        pool.sort(key=lambda x: x["score"], reverse=True)
        admitted = []
        tokens_used = 0
        for c in pool:
            if tokens_used + c["token_estimate"] > config.HISTORY_MAX_TOKENS:
                continue  # skip but keep scanning for shorter messages that still fit
            admitted.append(c)
            tokens_used += c["token_estimate"]

        # Step 6: Restore chronological order
        admitted.sort(key=lambda x: x["event_at"])

        return [{"direction": c["direction"], "body_text": c["body_text"]} for c in admitted]

    # ------------------------------------------------------------------
    # Stage 1: find the best-matching knowledge source for the query
    # ------------------------------------------------------------------

    async def _select_source(
        self,
        db: Session,
        query_embedding: list,
        tenant_id: int,
        top_k: int = 2,
    ) -> List[dict]:
        """Return top-k sources ranked by source_embedding cosine similarity."""
        rows = db.execute(
            text("""
                SELECT
                    id,
                    name,
                    doc_type,
                    1 - (source_embedding <=> CAST(:qe AS vector)) AS similarity
                FROM knowledge_sources
                WHERE tenant_id = :tenant_id
                    AND status = 'completed'
                    AND source_embedding IS NOT NULL
                ORDER BY source_embedding <=> CAST(:qe AS vector)
                LIMIT :top_k
            """),
            {"qe": str(query_embedding), "tenant_id": tenant_id, "top_k": top_k},
        ).fetchall()

        sources = [
            {
                "source_id": r[0],
                "source_name": r[1],
                "doc_type": r[2] or "generic",
                "similarity": float(r[3]),
            }
            for r in rows
        ]
        logger.info(f"[RAG] Stage-1 source candidates for tenant={tenant_id}: {sources}")
        return sources

    # ------------------------------------------------------------------
    # Stage 2a: fuzzy match for structured doc types
    # ------------------------------------------------------------------

    def _retrieve_fuzzy(
        self,
        db: Session,
        source_id: int,
        tenant_id: int,
        query: str,
        top_k: int = 5,
    ) -> List[dict]:
        """Fuzzy-match query against item + description fields in chunk_metadata."""
        chunks = (
            db.query(models.KnowledgeChunk)
            .filter(
                models.KnowledgeChunk.source_id == source_id,
                models.KnowledgeChunk.tenant_id == tenant_id,
            )
            .all()
        )

        if not chunks:
            return []

        # Build a searchable string per chunk: "item — price — description"
        def _search_str(meta: dict) -> str:
            parts = [meta.get("item", ""), meta.get("description", "")]
            return " ".join(p for p in parts if p)

        candidates = []
        for chunk in chunks:
            meta = chunk.chunk_metadata or {}
            search_str = _search_str(meta) or chunk.content
            candidates.append((chunk, search_str))

        if not candidates:
            return []

        # rapidfuzz extract against search strings
        choices = {i: s for i, (_, s) in enumerate(candidates)}
        matches = fuzz_process.extract(
            query,
            choices,
            scorer=fuzz.WRatio,
            limit=top_k,
            score_cutoff=70,
        )

        # Fetch source once outside the loop (was N+1 previously)
        source = db.query(models.KnowledgeSource).filter(
            models.KnowledgeSource.id == source_id
        ).first()

        results = []
        for match_str, score, idx in matches:
            chunk, _ = candidates[idx]
            meta = chunk.chunk_metadata or {}
            results.append(
                {
                    "chunk_id": chunk.id,
                    "source_id": source_id,
                    "content": chunk.content,
                    "metadata": meta,
                    "source_name": source.name if source else "",
                    "source_type": "fuzzy",
                    "similarity": round(score / 100, 4),
                }
            )
            logger.info(
                f"[RAG] Fuzzy match: chunk_id={chunk.id} score={score:.1f} "
                f"item={meta.get('item', '')!r} content={chunk.content[:80]!r}"
            )

        return results

    # ------------------------------------------------------------------
    # Stage 2b: vector similarity scoped to a specific source
    # ------------------------------------------------------------------

    async def _retrieve_vector(
        self,
        db: Session,
        source_id: int,
        tenant_id: int,
        query_embedding: list,
        top_k: int = 5,
        similarity_threshold: float = 0.4,
    ) -> List[dict]:
        """Vector similarity search restricted to a single source."""
        rows = db.execute(
            text("""
                SELECT
                    kc.id,
                    kc.source_id,
                    kc.content,
                    kc.chunk_metadata,
                    ks.name,
                    ks.type,
                    1 - (kc.embedding <=> CAST(:qe AS vector)) AS similarity
                FROM knowledge_chunks kc
                JOIN knowledge_sources ks ON kc.source_id = ks.id
                WHERE kc.tenant_id = :tenant_id
                    AND kc.source_id = :source_id
                    AND kc.embedding IS NOT NULL
                    AND 1 - (kc.embedding <=> CAST(:qe AS vector)) >= :threshold
                ORDER BY kc.embedding <=> CAST(:qe AS vector)
                LIMIT :top_k
            """),
            {
                "qe": str(query_embedding),
                "tenant_id": tenant_id,
                "source_id": source_id,
                "threshold": similarity_threshold,
                "top_k": top_k,
            },
        ).fetchall()

        results = [
            {
                "chunk_id": r[0],
                "source_id": r[1],
                "content": r[2],
                "metadata": r[3],
                "source_name": r[4],
                "source_type": r[5],
                "similarity": float(r[6]),
            }
            for r in rows
        ]
        logger.info(
            f"[RAG] Stage-2 vector: source_id={source_id} "
            f"results={len(results)} threshold={similarity_threshold}"
        )
        return results

    # ------------------------------------------------------------------
    # Hybrid retrieval: Reciprocal Rank Fusion (RRF) merge
    # ------------------------------------------------------------------

    def _rrf_merge(
        self, list_a: List[dict], list_b: List[dict], top_k: int = 5, k: int = 60
    ) -> List[dict]:
        """Merge two ranked result lists using Reciprocal Rank Fusion."""
        scores: dict = {}  # chunk_id -> (rrf_score, result_dict)

        for rank, result in enumerate(list_a):
            cid = result["chunk_id"]
            rrf_score = 1.0 / (k + rank)
            scores[cid] = (rrf_score, result)

        for rank, result in enumerate(list_b):
            cid = result["chunk_id"]
            rrf_score = 1.0 / (k + rank)
            if cid in scores:
                existing_score, existing_result = scores[cid]
                # Keep the result dict with higher original similarity
                best_result = (
                    existing_result
                    if existing_result["similarity"] >= result["similarity"]
                    else result
                )
                scores[cid] = (existing_score + rrf_score, best_result)
            else:
                scores[cid] = (rrf_score, result)

        # Sort by RRF score descending, return top_k
        ranked = sorted(scores.values(), key=lambda x: x[0], reverse=True)[:top_k]
        return [result for _, result in ranked]

    # ------------------------------------------------------------------
    # Public: semantic_search (two-stage, multi-source)
    # ------------------------------------------------------------------

    async def semantic_search(
        self,
        db: Session,
        query: str,
        tenant_id: int,
        user_id: int,
        top_k: int = 5,
        similarity_threshold: float = 0.4,
    ) -> List[dict]:
        """Two-stage retrieval: source selection → doc_type-driven content retrieval.

        Searches across all top-k sources (not just the winner) and merges results.
        For structured doc types, uses hybrid retrieval (fuzzy + vector via RRF).
        """
        query_embedding = await embedding_service.generate_embedding(query)

        # --- Stage 1: find best source(s) ---
        selected_sources = await self._select_source(
            db=db,
            query_embedding=query_embedding,
            tenant_id=tenant_id,
            top_k=2,
        )

        if not selected_sources:
            logger.warning(
                f"[RAG] No sources with source_embedding found for tenant={tenant_id}; "
                "falling back to cross-source vector search"
            )
            return await self._fallback_vector_search(
                db=db,
                query_embedding=query_embedding,
                tenant_id=tenant_id,
                top_k=top_k,
                similarity_threshold=similarity_threshold,
            )

        # --- Stage 2: retrieve from ALL selected sources, not just the winner ---
        all_results: List[dict] = []
        seen_chunk_ids: dict = {}  # chunk_id -> index in all_results

        for source in selected_sources:
            source_id = source["source_id"]
            doc_type = source["doc_type"]
            logger.info(
                f"[RAG] Stage-2 searching source_id={source_id} "
                f"name={source['source_name']!r} doc_type={doc_type} "
                f"similarity={source['similarity']:.4f}"
            )

            if doc_type in STRUCTURED_DOC_TYPES:
                # Hybrid retrieval: fuzzy + vector merged via RRF
                fuzzy_results = self._retrieve_fuzzy(
                    db=db,
                    source_id=source_id,
                    tenant_id=tenant_id,
                    query=query,
                    top_k=top_k,
                )
                vector_results = await self._retrieve_vector(
                    db=db,
                    source_id=source_id,
                    tenant_id=tenant_id,
                    query_embedding=query_embedding,
                    top_k=top_k,
                    similarity_threshold=similarity_threshold,
                )
                source_results = self._rrf_merge(
                    fuzzy_results, vector_results, top_k=top_k
                )
            else:
                source_results = await self._retrieve_vector(
                    db=db,
                    source_id=source_id,
                    tenant_id=tenant_id,
                    query_embedding=query_embedding,
                    top_k=top_k,
                    similarity_threshold=similarity_threshold,
                )

            # Merge into all_results, deduplicating by chunk_id (keep highest similarity)
            for result in source_results:
                cid = result["chunk_id"]
                if cid in seen_chunk_ids:
                    idx = seen_chunk_ids[cid]
                    if result["similarity"] > all_results[idx]["similarity"]:
                        all_results[idx] = result
                else:
                    seen_chunk_ids[cid] = len(all_results)
                    all_results.append(result)

        # Re-sort by similarity descending, return overall top-k
        all_results.sort(key=lambda r: r["similarity"], reverse=True)
        return all_results[:top_k]

    # ------------------------------------------------------------------
    # Fallback: cross-source vector search (no source embeddings yet)
    # ------------------------------------------------------------------

    async def _fallback_vector_search(
        self,
        db: Session,
        query_embedding: list,
        tenant_id: int,
        top_k: int = 5,
        similarity_threshold: float = 0.4,
    ) -> List[dict]:
        rows = db.execute(
            text("""
                SELECT
                    kc.id,
                    kc.source_id,
                    kc.content,
                    kc.chunk_metadata,
                    ks.name,
                    ks.type,
                    1 - (kc.embedding <=> CAST(:qe AS vector)) AS similarity
                FROM knowledge_chunks kc
                JOIN knowledge_sources ks ON kc.source_id = ks.id
                WHERE kc.tenant_id = :tenant_id
                    AND ks.status = 'completed'
                    AND kc.embedding IS NOT NULL
                    AND 1 - (kc.embedding <=> CAST(:qe AS vector)) >= :threshold
                ORDER BY kc.embedding <=> CAST(:qe AS vector)
                LIMIT :top_k
            """),
            {
                "qe": str(query_embedding),
                "tenant_id": tenant_id,
                "threshold": similarity_threshold,
                "top_k": top_k,
            },
        ).fetchall()

        return [
            {
                "chunk_id": r[0],
                "source_id": r[1],
                "content": r[2],
                "metadata": r[3],
                "source_name": r[4],
                "source_type": r[5],
                "similarity": float(r[6]),
            }
            for r in rows
        ]

    # ------------------------------------------------------------------
    # Confidence scoring
    # ------------------------------------------------------------------

    @staticmethod
    def _compute_confidence(top_similarity: float) -> str:
        """Tiered confidence based on top result similarity score."""
        if top_similarity >= 0.75:
            return "high"
        elif top_similarity >= 0.55:
            return "medium"
        return "low"

    # ------------------------------------------------------------------
    # Public: generate_rag_draft
    # ------------------------------------------------------------------

    async def generate_rag_draft(
        self,
        db: Session,
        query: str,
        tenant_id: int,
        user_id: int,
        conversation_id: Optional[int] = None,
        top_k: int = 5,
    ) -> dict:
        """Generate a draft using two-stage RAG."""
        search_results = await self.semantic_search(
            db=db,
            query=query,
            tenant_id=tenant_id,
            user_id=user_id,
            top_k=top_k,
            similarity_threshold=0.4,
        )

        conversation_history = None
        if conversation_id:
            now_utc = datetime.utcnow()

            if config.HISTORY_CONTEXT_ENABLED:
                # Context-aware history selection
                conversation_history = self._select_conversation_history(
                    db=db,
                    conversation_id=conversation_id,
                    tenant_id=tenant_id,
                    query=query,
                    now_utc=now_utc,
                )

                # Shadow logging: compare new vs legacy path (PII-safe: no raw body_text)
                if config.HISTORY_SHADOW_LOG_ENABLED:
                    # Mirror the same body_text filters as the new path for accurate divergence metrics
                    legacy_messages = (
                        db.query(models.Message)
                        .filter(
                            models.Message.conversation_id == conversation_id,
                            models.Message.tenant_id == tenant_id,
                            models.Message.body_text.isnot(None),
                            models.Message.body_text != "",
                        )
                        .order_by(models.Message.received_at.desc())
                        .limit(10)
                        .all()
                    )
                    legacy_history = [
                        {"direction": m.direction, "body_text": m.body_text}
                        for m in reversed(legacy_messages)
                    ]
                    logger.info("[HISTORY_SHADOW] %s", {
                        "event": "history_selector_shadow",
                        "conversation_id": conversation_id,
                        "tenant_id": tenant_id,
                        "now_utc": now_utc.isoformat(),
                        "legacy": {
                            "count": len(legacy_history),
                            "has_outbound": any(
                                m["direction"] == "outbound" for m in legacy_history
                            ),
                        },
                        "new": {
                            "count": len(conversation_history),
                            "has_outbound": any(
                                m["direction"] == "outbound" for m in conversation_history
                            ),
                            "total_tokens": sum(
                                self._estimate_tokens(m["body_text"])
                                for m in conversation_history
                                if m.get("body_text")
                            ),
                            "same_day_used": config.HISTORY_SAME_DAY_ENABLED,
                        },
                        "diverged": len(legacy_history) != len(conversation_history),
                    })
            else:
                # Legacy path (HISTORY_CONTEXT_ENABLED=false)
                messages = (
                    db.query(models.Message)
                    .filter(
                        models.Message.conversation_id == conversation_id,
                        models.Message.tenant_id == tenant_id,
                    )
                    .order_by(models.Message.received_at.desc())
                    .limit(10)
                    .all()
                )
                conversation_history = [
                    {"direction": msg.direction, "body_text": msg.body_text}
                    for msg in reversed(messages)
                ]

        if search_results:
            draft_text = await llm_service.generate_rag_draft(
                query=query,
                search_results=search_results,
                conversation_history=conversation_history,
            )
            source_ids = list({result["source_id"] for result in search_results})
            confidence = self._compute_confidence(search_results[0]["similarity"])
        else:
            draft_text = await llm_service.generate_simple_draft(
                query=query, conversation_history=conversation_history
            )
            source_ids = []
            confidence = "low"

        return {
            "body": draft_text,
            "confidence_level": confidence,
            "source_ids": source_ids,
            "search_results": search_results,
        }


# Singleton instance
rag_service = RAGService()
