from pathlib import Path
import hashlib
import uuid
import fitz
from openai import OpenAI
from qdrant_client import QdrantClient, models
from .config import settings

VECTOR_SIZE = settings.qdrant_vector_size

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

qdrant = QdrantClient(url=settings.qdrant_url, api_key=settings.qdrant_api_key or None, timeout=30)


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
    names = [item.name for item in qdrant.get_collections().collections]
    if settings.qdrant_collection not in names:
        qdrant.create_collection(
            collection_name=settings.qdrant_collection,
            vectors_config=models.VectorParams(size=VECTOR_SIZE, distance=models.Distance.COSINE),
        )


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
            "Update the Qdrant dimension and reindex the collection."
        )
    return vectors


def ingest_resume(force: bool = False) -> int:
    validate_openai_configuration()
    ensure_collection()
    if not force:
        info = qdrant.get_collection(settings.qdrant_collection)
        if info.points_count and info.points_count > 0:
            return info.points_count
    chunks = extract_resume_chunks()
    if force:
        qdrant.delete_collection(settings.qdrant_collection)
        ensure_collection()
    if not chunks:
        return 0
    for start in range(0, len(chunks), 32):
        batch = chunks[start:start + 32]
        vectors = _embed([item["text"] for item in batch])
        points = [models.PointStruct(
            id=item["id"], vector=vector,
            payload={"text": item["text"], "page": item["page"], "source": item["source"]},
        ) for item, vector in zip(batch, vectors)]
        qdrant.upsert(collection_name=settings.qdrant_collection, points=points, wait=True)
    return len(chunks)


def retrieve(query: str, limit: int = 5) -> list[dict]:
    validate_openai_configuration()
    ensure_collection()
    info = qdrant.get_collection(settings.qdrant_collection)
    if not info.points_count:
        ingest_resume(force=False)
    vector = _embed([query])[0]
    result = qdrant.query_points(
        collection_name=settings.qdrant_collection, query=vector, limit=limit, with_payload=True,
    )
    return [
        {"text": point.payload.get("text", ""), "page": point.payload.get("page"),
         "source": point.payload.get("source"), "score": round(point.score, 3)}
        for point in result.points
    ]
