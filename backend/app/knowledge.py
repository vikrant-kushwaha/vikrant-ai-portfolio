from __future__ import annotations

import hashlib
import uuid
from pathlib import Path
from typing import Any

import fitz
from pydantic import ConfigDict, Field
from supabase import Client, create_client

from langchain_core.documents import Document
from langchain_core.retrievers import BaseRetriever
from langchain_openai import OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

from .config import settings


VECTOR_SIZE = settings.vector_size

supabase: Client | None = None
if settings.supabase_url.strip() and settings.supabase_secret_key.strip():
    supabase = create_client(
        settings.supabase_url.strip(),
        settings.supabase_secret_key.strip(),
    )


def validate_supabase_configuration() -> None:
    if supabase is None:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SECRET_KEY are required. "
            "Configure them in backend/.env or Render environment variables."
        )


def validate_openai_configuration() -> None:
    if not settings.openai_api_key.strip():
        raise RuntimeError("OPENAI_API_KEY is missing.")


def get_embeddings() -> OpenAIEmbeddings:
    validate_openai_configuration()
    return OpenAIEmbeddings(
        model=settings.openai_embedding_model,
        api_key=settings.openai_api_key.strip(),
        base_url=settings.openai_base_url.rstrip("/"),
    )


def get_indexed_count() -> int:
    validate_supabase_configuration()
    response = (
        supabase.table("resume_chunks")
        .select("id", count="exact")
        .limit(1)
        .execute()
    )
    return int(response.count or 0)


def ensure_collection() -> bool:
    # Existing Supabase table and match_resume_chunks RPC are retained.
    validate_supabase_configuration()
    return True


def extract_resume_documents() -> list[Document]:
    path = Path(settings.resume_path)
    if not path.exists():
        raise FileNotFoundError(f"Resume PDF not found at {path.resolve()}")

    page_documents: list[Document] = []
    with fitz.open(path) as pdf:
        for page_number, page in enumerate(pdf, start=1):
            text = page.get_text("text").strip()
            if text:
                page_documents.append(
                    Document(
                        page_content=text,
                        metadata={
                            "page": page_number,
                            "source": "Vikrant_Prasad_Resume.pdf",
                        },
                    )
                )

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1050,
        chunk_overlap=160,
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    return splitter.split_documents(page_documents)


def _vector_literal(vector: list[float]) -> str:
    return "[" + ",".join(str(value) for value in vector) + "]"


def ingest_resume(force: bool = False) -> int:
    validate_openai_configuration()
    validate_supabase_configuration()

    if not force:
        existing = get_indexed_count()
        if existing:
            return existing

    documents = extract_resume_documents()

    if force:
        (
            supabase.table("resume_chunks")
            .delete()
            .neq("id", "00000000-0000-0000-0000-000000000000")
            .execute()
        )

    if not documents:
        return 0

    embeddings = get_embeddings()
    inserted = 0

    for start in range(0, len(documents), 32):
        batch = documents[start : start + 32]
        vectors = embeddings.embed_documents(
            [document.page_content for document in batch]
        )

        if vectors and len(vectors[0]) != VECTOR_SIZE:
            raise RuntimeError(
                f"Embedding model returned {len(vectors[0])} dimensions, "
                f"but VECTOR_SIZE={VECTOR_SIZE}. Check the pgvector column."
            )

        rows = []
        for index, (document, vector) in enumerate(zip(batch, vectors)):
            page = int(document.metadata["page"])
            content = document.page_content
            digest = hashlib.sha1(
                f"{page}:{start + index}:{content}".encode("utf-8")
            ).hexdigest()
            rows.append(
                {
                    "id": str(uuid.uuid5(uuid.NAMESPACE_DNS, digest)),
                    "content": content,
                    "page": page,
                    "source": document.metadata.get(
                        "source", "Vikrant_Prasad_Resume.pdf"
                    ),
                    "embedding": _vector_literal(vector),
                }
            )

        supabase.table("resume_chunks").upsert(rows).execute()
        inserted += len(rows)

    return inserted


class SupabaseResumeRetriever(BaseRetriever):
    """LangChain retriever backed by the existing resume_chunks table/RPC."""

    model_config = ConfigDict(arbitrary_types_allowed=True)

    client: Any = Field(exclude=True)
    embeddings: Any = Field(exclude=True)
    k: int = 5

    def _get_relevant_documents(self, query: str, *, run_manager: Any = None) -> list[Document]:
        vector = self.embeddings.embed_query(query)
        response = self.client.rpc(
            "match_resume_chunks",
            {
                "query_embedding": _vector_literal(vector),
                "match_count": self.k,
            },
        ).execute()

        documents: list[Document] = []
        for row in response.data or []:
            documents.append(
                Document(
                    page_content=row.get("content", ""),
                    metadata={
                        "page": row.get("page"),
                        "source": row.get("source"),
                        "score": round(float(row.get("similarity") or 0), 3),
                    },
                )
            )
        return documents


def get_retriever(k: int = 5) -> SupabaseResumeRetriever:
    validate_supabase_configuration()
    return SupabaseResumeRetriever(
        client=supabase,
        embeddings=get_embeddings(),
        k=k,
    )


def retrieve(query: str, limit: int = 5) -> list[dict]:
    """Compatibility helper for existing callers and the evaluation script."""
    docs = get_retriever(k=limit).invoke(query)
    return [
        {
            "text": doc.page_content,
            "page": doc.metadata.get("page"),
            "source": doc.metadata.get("source"),
            "score": doc.metadata.get("score", 0.0),
        }
        for doc in docs
    ]
