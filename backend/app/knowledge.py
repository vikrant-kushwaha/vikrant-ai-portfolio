from pathlib import Path
import hashlib
import uuid
import fitz
from openai import OpenAI
from supabase import Client, create_client
from .config import settings

VECTOR_SIZE = settings.vector_size

if not settings.openai_api_key.strip():
    # Keep imports and health endpoints available; chat/ingestion validate the key before use.
    client = None
else:
    client = OpenAI(
        api_key=settings.openai_api_key.strip(),
        base_url=settings.openai_base_url.rstrip("/"),
        timeout=90.0,
        max_retries=2,
    )

supabase: Client | None = None
if settings.supabase_url.strip() and settings.supabase_secret_key.strip():
    supabase = create_client(settings.supabase_url.strip(), settings.supabase_secret_key.strip())


def validate_supabase_configuration() -> None:
    if supabase is None:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SECRET_KEY are required. Configure them in backend/.env "
            "or in your Render backend environment variables."
        )


def get_indexed_count() -> int:
    validate_supabase_configuration()
    response = supabase.table("resume_chunks").select("id", count="exact").limit(1).execute()
    return int(response.count or 0)


def validate_openai_configuration() -> None:
    if not settings.openai_api_key.strip():
        raise RuntimeError(
            "OPENAI_API_KEY is missing. Add your OpenAI API key to backend/.env for local development "
            "or to the vikrant-portfolio-api environment variables on Render."
        )


def _split_text(text: str, size: int = 1050, overlap: int = 160) -> list[str]:
    text = "\n".join(line.strip() for line in text.splitlines() if line.strip())
    if not text:
        return []
    paragraphs = [p.strip() for p in text.split("\n") if p.strip()]
    chunks, current = [], ""
    for paragraph in paragraphs:
        if len(paragraph) > size:
            if current:
                chunks.append(current)
                current = ""
            start = 0
            while start < len(paragraph):
                chunks.append(paragraph[start:start + size])
                start += size - overlap
            continue
        candidate = f"{current}\n{paragraph}".strip()
        if len(candidate) <= size:
            current = candidate
        else:
            if current:
                chunks.append(current)
            tail = current[-overlap:] if current else ""
            current = f"{tail}\n{paragraph}".strip()
    if current:
        chunks.append(current)
    return chunks


def extract_resume_chunks() -> list[dict]:
    path = Path(settings.resume_path)
    if not path.exists():
        raise FileNotFoundError(f"Resume PDF not found at {path.resolve()}")
    doc = fitz.open(path)
    chunks: list[dict] = []
    for page_number, page in enumerate(doc, start=1):
        for index, content in enumerate(_split_text(page.get_text("text"))):
            digest = hashlib.sha1(f"{page_number}:{index}:{content}".encode()).hexdigest()
            chunks.append({"id": str(uuid.uuid5(uuid.NAMESPACE_DNS, digest)), "text": content, "page": page_number, "source": "Vikrant_Prasad_Resume.pdf"})
    return chunks


def ensure_collection():
    # The table and match_resume_chunks RPC are created once in Supabase SQL Editor.
    validate_supabase_configuration()
    return True


def _embed(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    validate_openai_configuration()
    assert client is not None
    response = client.embeddings.create(model=settings.openai_embedding_model, input=texts)
    vectors = [item.embedding for item in response.data]
    if vectors and len(vectors[0]) != VECTOR_SIZE:
        raise RuntimeError(
            f"OpenAI embedding model returned {len(vectors[0])} dimensions, but QDRANT_VECTOR_SIZE={VECTOR_SIZE}. "
            "Check the pgvector column dimension and reindex the resume."
        )
    return vectors


def _vector_literal(vector: list[float]) -> str:
    # PostgREST accepts pgvector values as their textual representation.
    return "[" + ",".join(str(value) for value in vector) + "]"


def ingest_resume(force: bool = False) -> int:
    validate_openai_configuration()
    validate_supabase_configuration()
    if not force:
        existing = get_indexed_count()
        if existing:
            return existing

    chunks = extract_resume_chunks()
    if force:
        # Delete existing chunks before re-indexing the single-resume portfolio corpus.
        supabase.table("resume_chunks").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
    if not chunks:
        return 0

    for start in range(0, len(chunks), 32):
        batch = chunks[start:start + 32]
        vectors = _embed([item["text"] for item in batch])
        rows = [{
            "id": item["id"],
            "content": item["text"],
            "page": item["page"],
            "source": item["source"],
            "embedding": _vector_literal(vector),
        } for item, vector in zip(batch, vectors)]
        supabase.table("resume_chunks").upsert(rows).execute()
    return len(chunks)


def retrieve(query: str, limit: int = 5) -> list[dict]:
    validate_openai_configuration()
    validate_supabase_configuration()
    if get_indexed_count() == 0:
        ingest_resume(force=False)
    vector = _embed([query])[0]
    response = supabase.rpc("match_resume_chunks", {
        "query_embedding": _vector_literal(vector),
        "match_count": limit,
    }).execute()
    return [{
        "text": row.get("content", ""),
        "page": row.get("page"),
        "source": row.get("source"),
        "score": round(float(row.get("similarity") or 0), 3),
    } for row in (response.data or [])]
