"""
RAG query service — Piece 4.

Full retrieval-augmented generation flow:
  1.  Embed the user's question using centralized Gemini embedding (768-dim)
  2.  Similarity-search Pinecone, filtered to this user's documents only
  3.  If no chunks are found → early return (no LLM call wasted)
  4.  Build a numbered context block from the retrieved chunks
  5.  Call GPT-4o-mini via LangChain LCEL (prompt | llm | parser)
  6.  Format sources: file_name, page (1-indexed for PDFs), excerpt
"""

import logging
import os

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI

from documents.services.pinecone_service import get_vector_store

logger = logging.getLogger(__name__)

# ── Model config ───────────────────────────────────────────────────────────────
LLM_MODEL = "gpt-4o-mini"

# Number of chunks to retrieve per query
TOP_K = 3

# How many characters of a chunk to surface as the source excerpt
EXCERPT_LENGTH = 400

# ── System prompt ──────────────────────────────────────────────────────────────
SYSTEM_PROMPT = """You are a precise and helpful AI assistant.
Your job is to answer the user's question using ONLY the context excerpts provided below.
Each excerpt is numbered and comes from a specific document.

Rules:
- Base your answer strictly on the provided context. Do not use outside knowledge.
- If the context does not contain enough information, respond with:
  "The uploaded documents don't contain enough information to answer this question."
- Be concise, accurate, and cite specific details from the context where helpful.
- If multiple excerpts are relevant, synthesize them into a coherent answer."""


def _normalize_page(page) -> int | None:
    """Return a 0-indexed integer page number from int/float metadata, or None."""
    if isinstance(page, bool) or not isinstance(page, (int, float)):
        return None
    return int(page)


def _build_context(docs: list) -> str:
    """
    Build a numbered context block from retrieved LangChain Documents.

    Example output:
        [1] (contract.pdf, page 3)
        "The termination clause states that either party may..."

        [2] (report.txt)
        "Annual revenue for FY24 was..."
    """
    parts = []
    for i, doc in enumerate(docs, start=1):
        meta = doc.metadata
        file_name = meta.get("file_name", "Unknown file")

        # PyPDFLoader stores page as a 0-indexed int (Pinecone returns float); show 1-indexed.
        page = _normalize_page(meta.get("page"))
        location = f"{file_name}, page {page + 1}" if page is not None else file_name

        parts.append(f"[{i}] ({location})\n\"{doc.page_content.strip()}\"")

    return "\n\n".join(parts)


def _format_sources(docs: list) -> list[dict]:
    """
    Deduplicate and format source references for the API response.

    Deduplication key: (file_name, page) — avoids showing the same page
    multiple times when several chunks from the same page are retrieved.
    """
    sources = []
    seen: set[tuple[str, int]] = set()

    for doc in docs:
        meta = doc.metadata
        file_name = meta.get("file_name", "Unknown file")
        page = _normalize_page(meta.get("page"))

        dedup_key = (file_name, page if page is not None else -1)
        if dedup_key in seen:
            continue
        seen.add(dedup_key)

        content = doc.page_content.strip()
        excerpt = content[:EXCERPT_LENGTH] + "..." if len(content) > EXCERPT_LENGTH else content

        sources.append(
            {
                "file_name": file_name,
                # 1-indexed page number for PDFs; null for other file types
                "page": (page + 1) if page is not None else None,
                "excerpt": excerpt,
            }
        )

    return sources


def answer_question(user_id: int, question: str) -> dict:
    """
    Run the full RAG pipeline for a user's question.

    Args:
        user_id  : Authenticated user's DB primary key (used as Pinecone filter).
        question : The natural-language question from the request body.

    Returns:
        {
            "answer":  str,
            "sources": [
                {"file_name": str, "page": int | None, "excerpt": str},
                ...
            ]
        }
    """
    logger.info("RAG query — user_id=%s  question=%r", user_id, question[:80])

    # ── Step 1: Retrieve relevant chunks ──────────────────────────────────────
    # Uses centralized get_vector_store (models/gemini-embedding-2 with 768 dims)
    vector_store = get_vector_store()

    retrieval_filter = {"user_id": {"$eq": str(user_id)}}
    retrieved_docs = vector_store.similarity_search(
        query=question,
        k=TOP_K,
        filter=retrieval_filter,
    )

    logger.info(
        "Retrieved %d chunks for user_id=%s", len(retrieved_docs), user_id
    )

    # ── Step 2: Early return if nothing was found ──────────────────────────────
    if not retrieved_docs:
        return {
            "answer": (
                "I couldn't find any relevant information in your uploaded documents. "
                "Please make sure your documents have been uploaded and processed successfully."
            ),
            "sources": [],
        }

    # ── Step 3: Build numbered context block ──────────────────────────────────
    context = _build_context(retrieved_docs)

    # ── Step 4: Generate answer via GPT-4o-mini (LangChain LCEL) ──────────────
    llm = ChatOpenAI(
        model=LLM_MODEL,
        temperature=0,
        openai_api_key=os.getenv("OPENAI_API_KEY"),
    )

    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", SYSTEM_PROMPT),
            (
                "human",
                "Context excerpts from uploaded documents:\n\n{context}\n\n"
                "Question: {question}",
            ),
        ]
    )

    chain = prompt | llm | StrOutputParser()
    answer = chain.invoke({"context": context, "question": question})

    logger.info("Answer generated for user_id=%s", user_id)

    # ── Step 5: Format and return sources ─────────────────────────────────────
    return {
        "answer": answer,
        "sources": _format_sources(retrieved_docs),
    }
