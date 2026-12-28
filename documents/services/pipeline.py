"""
LangChain RAG processing pipeline.

Flow for every uploaded file:
  1. Write Django uploaded file to a temp path (LangChain loaders need a path)
  2. Load document with the appropriate LangChain loader
  3. Split into chunks with RecursiveCharacterTextSplitter
  4. Attach Pinecone filter metadata to every chunk
  5. Embed with Google gemini-embedding-2 (768-dim) and upsert into Pinecone
  6. Delete the temp file
  7. Update Document status → ready (or failed on any error)
"""

import logging
import os
import tempfile
from dotenv import load_dotenv
from langchain_community.document_loaders import Docx2txtLoader, PyPDFLoader, TextLoader
from langchain_pinecone import PineconeVectorStore
from langchain_text_splitters import RecursiveCharacterTextSplitter

from documents.models import Document
from documents.services.pinecone_service import get_embeddings

load_dotenv()

logger = logging.getLogger(__name__)

# ── Chunking config ────────────────────────────────────────────────────────────
CHUNK_SIZE = 1000
CHUNK_OVERLAP = 200


def _get_loader(file_path: str, file_type: str):
    """Return the correct LangChain document loader for the given file type."""
    match file_type:
        case "pdf":
            return PyPDFLoader(file_path)
        case "docx":
            return Docx2txtLoader(file_path)
        case "txt" | "md":
            return TextLoader(file_path, encoding="utf-8")
        case _:
            raise ValueError(f"Unsupported file type: '{file_type}'")


def process_document(file_obj, document: Document) -> None:
    """
    Run the full load → chunk → embed → Pinecone pipeline for an uploaded file.
    """
    document.status = Document.STATUS_PROCESSING
    document.save(update_fields=["status"])

    tmp_path = None
    try:
        # ── Step 1: Write to temp file ─────────────────────────────────────────
        suffix = f".{document.file_type}"
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            for chunk in file_obj.chunks():
                tmp.write(chunk)
            tmp_path = tmp.name

        logger.info(
            "Processing document id=%s ('%s') for user_id=%s",
            document.id,
            document.original_filename,
            document.user_id,
        )

        # ── Step 2: Load ───────────────────────────────────────────────────────
        loader = _get_loader(tmp_path, document.file_type)
        raw_docs = loader.load()

        if not raw_docs:
            raise ValueError("Document loader returned no content — file may be empty or corrupted.")

        # ── Step 3: Chunk ──────────────────────────────────────────────────────
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=CHUNK_SIZE,
            chunk_overlap=CHUNK_OVERLAP,
        )
        chunks = splitter.split_documents(raw_docs)

        logger.info(
            "Document id=%s split into %d chunks.", document.id, len(chunks)
        )

        # ── Step 4: Attach metadata for Pinecone filtering ─────────────────────
        for chunk in chunks:
            chunk.metadata.update(
                {
                    "user_id": str(document.user_id),
                    "document_id": str(document.id),
                    "file_name": document.original_filename,
                }
            )

        # ── Step 5: Embed + upsert into Pinecone ──────────────────────────────
        embeddings = get_embeddings()
        PineconeVectorStore.from_documents(
            documents=chunks,
            embedding=embeddings,
            index_name=os.getenv("PINECONE_INDEX_NAME"),
        )

        logger.info(
            "Document id=%s successfully stored in Pinecone (%d vectors).",
            document.id,
            len(chunks),
        )

        # ── Step 6: Mark ready ─────────────────────────────────────────────────
        document.status = Document.STATUS_READY
        document.save(update_fields=["status"])

    except Exception as exc:
        logger.exception(
            "Pipeline failed for document id=%s: %s", document.id, exc
        )
        document.delete()
        raise

    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)
            logger.debug("Temp file deleted: %s", tmp_path)
