"""RAG service — two-stage retrieval with source-level summary embeddings."""

import logging
from typing import List, Optional

from rapidfuzz import process as fuzz_process, fuzz
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import models
from app.services.embedding_service import embedding_service
from app.services.llm_service import llm_service

logger = logging.getLogger(__name__)

# doc_types that use fuzzy metadata matching instead of vector search
STRUCTURED_DOC_TYPES = {"pricing", "product_catalog"}


class RAGService:
    """Service for RAG-based semantic search and draft generation."""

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

        results = []
        for match_str, score, idx in matches:
            chunk, _ = candidates[idx]
            meta = chunk.chunk_metadata or {}
            source = db.query(models.KnowledgeSource).filter(
                models.KnowledgeSource.id == source_id
            ).first()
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
