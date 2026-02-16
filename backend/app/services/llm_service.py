"""LLM service for draft generation using TogetherAI."""

from typing import List, Optional

from together import Together

from app.core import config


class LLMService:
    """Service for LLM interactions using TogetherAI."""

    def __init__(self):
        self.client = None
        if config.TOGETHER_API_KEY:
            self.client = Together(api_key=config.TOGETHER_API_KEY)
        self.model = "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo"

    @staticmethod
    def _format_conversation_history(conversation_history: Optional[List[dict]]) -> str:
        """Format conversation history including both customer and agent messages."""
        if not conversation_history:
            return ""
        history_lines = []
        for msg in conversation_history[-5:]:
            if msg.get("body_text"):
                prefix = "Customer" if msg.get("direction") == "inbound" else "Agent"
                history_lines.append(f"{prefix}: {msg['body_text']}")
        return "\n".join(history_lines)

    @staticmethod
    def _format_context(search_results: List[dict]) -> str:
        """Build rich context from search results with source attribution and scores."""
        context_parts = []
        for i, result in enumerate(search_results):
            similarity_pct = round(result["similarity"] * 100)
            source_name = result.get("source_name", "")
            metadata = result.get("metadata") or {}

            # Build header line with source info and relevance
            header = f"[{i+1}] Source: {source_name} (relevance: {similarity_pct}%)"

            # Add structured metadata fields if present
            meta_parts = []
            if metadata.get("item"):
                meta_parts.append(f"Item: {metadata['item']}")
            if metadata.get("price"):
                meta_parts.append(f"Price: {metadata['price']}")
            if meta_parts:
                header += " | " + " | ".join(meta_parts)

            context_parts.append(f"{header}\n{result['content']}")

        return "\n\n".join(context_parts)

    async def generate_rag_draft(
        self,
        query: str,
        search_results: List[dict],
        conversation_history: Optional[List[dict]] = None,
    ) -> str:
        """Generate a draft response using RAG context with source metadata."""
        if not self.client:
            raise Exception("TogetherAI API key not configured")

        # Build context from retrieved chunks with metadata
        context = self._format_context(search_results)

        # Build conversation history — both directions
        history_text = self._format_conversation_history(conversation_history)

        # Build system prompt
        system_prompt = """You are a WhatsApp customer support agent. Your ONLY job is to answer the customer's question using the provided context.

Rules:
- Use ONLY the information in the context below — do not add, invent, or infer anything not explicitly stated there
- If the context does not contain the answer, reply with exactly: "I don't have that information right now. Please contact us directly for details."
- Answer only what was asked — no filler, no preamble
- 1–3 sentences maximum
- No greetings, sign-offs, or "Dear Customer" openers
- Use plain conversational language, not formal email style
- NEVER say things like "I already answered this", "as I mentioned", "we've discussed this" — always answer fresh
- NEVER make up prices, features, policies, or any specific details
- Prefer information from higher-relevance sources when context contains multiple sources"""

        # Build user prompt
        history_section = f"Recent conversation:\n{history_text}\n\n" if history_text else ""
        user_prompt = f"""Context (answer ONLY from this):
{context}

{history_section}Customer message: {query}

Reply (use only the context above):"""

        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.3,
                max_tokens=150,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            raise Exception(f"Failed to generate draft: {str(e)}")

    async def generate_document_summary(self, text: str, doc_type: str = "generic") -> str:
        """Generate a 2-4 sentence summary of a document for source-level embedding."""
        if not self.client:
            raise Exception("TogetherAI API key not configured")

        system_prompt = (
            "You are a document analyst. Your job is to write a concise 2-4 sentence summary "
            "describing what information a document contains. Be specific about products, plans, "
            "topics, prices, or categories mentioned. Do not include generic filler."
        )
        user_prompt = (
            f"Document type: {doc_type}\n\n"
            f"Document content (first 2000 characters):\n{text[:2000]}\n\n"
            "Summarize this document in 2-4 sentences describing what information it contains:"
        )

        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
                max_tokens=120,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            raise Exception(f"Failed to generate document summary: {str(e)}")

    async def generate_simple_draft(
        self, query: str, conversation_history: Optional[List[dict]] = None
    ) -> str:
        """Generate a draft response without RAG context (fallback)."""
        if not self.client:
            raise Exception("TogetherAI API key not configured")

        # Build conversation history — both directions
        history_text = self._format_conversation_history(conversation_history)

        system_prompt = """You are a WhatsApp customer support agent. You do not have access to the knowledge base for this message.

Rules:
- Do NOT make up or guess any facts, prices, features, or policies
- If the question requires specific product/service information, reply with: "I don't have that information right now. Please contact us directly for details."
- You may only answer generic, non-factual questions (e.g. greetings, acknowledgements)
- 1–3 sentences maximum
- No greetings, sign-offs, or "Dear Customer" openers
- Use plain conversational language, not formal email style
- NEVER say things like "I already answered this", "as I mentioned", "we've discussed this" — always answer fresh"""

        history_section = f"Recent conversation:\n{history_text}\n\n" if history_text else ""
        user_prompt = f"""{history_section}Customer message: {query}

Reply:"""

        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.3,
                max_tokens=150,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            raise Exception(f"Failed to generate draft: {str(e)}")


# Singleton instance
llm_service = LLMService()
