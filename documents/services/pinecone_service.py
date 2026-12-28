"""
Pinecone vector store and embedding utilities.

Provides shared access to the embedding model and Pinecone index,
ensuring consistent 768-dimension vectors and metadata handling across
both indexing and querying pipelines.
"""

import logging
import os

from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_pinecone import PineconeVectorStore
from pinecone import Pinecone

logger = logging.getLogger(__name__)

# Single source of truth for embedding model configuration
EMBEDDING_MODEL = "models/gemini-embedding-2"
EMBEDDING_DIMENSION = 768


def get_embeddings() -> GoogleGenerativeAIEmbeddings:
    """Return configured GoogleGenerativeAIEmbeddings instance with fixed 768 dimensions."""
    return GoogleGenerativeAIEmbeddings(
        model=EMBEDDING_MODEL,
        google_api_key=os.getenv("GOOGLE_API_KEY"),
        output_dimensionality=EMBEDDING_DIMENSION,
    )


def get_vector_store() -> PineconeVectorStore:
    """Return LangChain PineconeVectorStore initialized with the shared embeddings."""
    return PineconeVectorStore(
        index_name=os.getenv("PINECONE_INDEX_NAME"),
        embedding=get_embeddings(),
    )


def delete_document_vectors(user_id: int, document_id: int) -> None:
    """
    Delete every Pinecone vector that belongs to a specific document.

    Uses a compound metadata filter (user_id + document_id) so we never
    accidentally touch another user's vectors.
    """
    pc = Pinecone(api_key=os.getenv("PINECONE_API_KEY"))
    index = pc.Index(os.getenv("PINECONE_INDEX_NAME"))

    delete_filter = {
        "user_id": {"$eq": str(user_id)},
        "document_id": {"$eq": str(document_id)},
    }

    index.delete(filter=delete_filter)

    logger.info(
        "Deleted Pinecone vectors — user_id=%s  document_id=%s",
        user_id,
        document_id,
    )
