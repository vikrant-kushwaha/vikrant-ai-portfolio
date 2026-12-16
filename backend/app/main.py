from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from openai import (
    APIStatusError,
    APIConnectionError,
    AuthenticationError,
    NotFoundError,
    RateLimitError,
    PermissionDeniedError,
)

from .config import settings
from .knowledge import (
    ingest_resume,
    retrieve,
    ensure_collection,
    validate_openai_configuration,
    validate_supabase_configuration,
    get_indexed_count,
)
from .rag import generate_answer


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        ensure_collection()
        if settings.openai_api_key.strip():
            ingest_resume(force=False)
        else:
            print("RAG startup skipped: OPENAI_API_KEY is not configured.")
    except Exception as exc:
        print(f"RAG startup initialization warning: {type(exc).__name__}: {exc}")
    yield


app = FastAPI(
    title="Vikrant Prasad Portfolio API",
    version="3.0.0",
    lifespan=lifespan,
)

origins = [
    item.strip()
    for item in settings.allowed_origins.split(",")
    if item.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "service": "Vikrant Prasad Portfolio API",
        "status": "running",
        "docs": "/docs",
        "health": "/api/health",
    }


class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1200)
    history: list[dict] = Field(default_factory=list, max_length=8)


class ChatResponse(BaseModel):
    answer: str
    sources: list[dict]


@app.get("/api/health")
def health():
    try:
        validate_supabase_configuration()
        count, database_status = get_indexed_count(), "connected"
    except Exception:
        count, database_status = 0, "unavailable"

    return {
        "status": "ok",
        "service": "vikrant-portfolio-api",
        "supabase": database_status,
        "indexed_chunks": count,
        "llm_configured": bool(settings.openai_api_key.strip()),
        "llm_provider": "openai",
        "chat_model": settings.openai_chat_model,
        "embedding_provider": "openai",
        "embedding_model": settings.openai_embedding_model,
        "embedding_dimensions": settings.vector_size,
        "langchain_enabled": True,
        "langsmith_tracing": settings.langsmith_tracing,
        "nemo_guardrails_enabled": settings.nemo_guardrails_enabled,
    }


@app.get("/api/profile")
def profile():
    return {
        "name": "Vikrant Prasad",
        "headline": "GenAI & RAG Developer | Backend Engineer",
        "summary": "Software Engineer with 4.7 years of overall experience, including 2.5 years of Java backend development and more than 2 years focused on Python-based Generative AI and RAG development, as stated in the supplied resume.", 
        "email": "vikrantprasad35@gmail.com",
        "phone": "+91 7269083668",
        "linkedin": "https://www.linkedin.com/in/vikrant-kushwaha-642805173/",
        "github": "https://github.com/vikrant-kushwaha",
        "resume": "/Vikrant_Prasad_Resume.pdf",
    }


@app.get("/Vikrant_Prasad_Resume.pdf")
def download_resume():
    path = Path(settings.resume_path)
    if not path.exists():
        path = Path("data/Vikrant_Prasad_Resume.pdf")
    if not path.exists():
        raise HTTPException(status_code=404, detail="Resume not found")
    return FileResponse(
        path,
        media_type="application/pdf",
        filename="Vikrant_Prasad_Resume.pdf",
    )


@app.post("/api/chat", response_model=ChatResponse)
def chat(body: ChatRequest, request: Request):
    try:
        validate_openai_configuration()
        validate_supabase_configuration()

        sources = retrieve(body.question, limit=5)
        if not sources:
            return ChatResponse(
                answer=(
                    "I couldn't find that information in Vikrant's resume. "
                    "Please ask about his skills, work experience, projects, "
                    "education or certifications."
                ),
                sources=[],
            )

        context = "\n\n".join(
            f"[Resume page {source['page']}] {source['text']}"
            for source in sources
        )

        safe_history = []
        for item in body.history[-6:]:
            role, content = item.get("role"), item.get("content", "")
            if role in {"user", "assistant"} and isinstance(content, str):
                safe_history.append(
                    {"role": role, "content": content[:1200]}
                )

        answer = generate_answer(
            question=body.question,
            context=context,
            history=safe_history,
        )

        unique_sources, seen = [], set()
        for source in sources:
            key = (source["source"], source["page"])
            if key not in seen:
                seen.add(key)
                unique_sources.append(
                    {
                        "file": source["source"],
                        "page": source["page"],
                        "score": source["score"],
                    }
                )

        return ChatResponse(answer=answer, sources=unique_sources)

    except HTTPException:
        raise
    except AuthenticationError:
        raise HTTPException(
            status_code=502,
            detail="OpenAI authentication failed (401). Verify OPENAI_API_KEY.",
        )
    except PermissionDeniedError as exc:
        print(f"OpenAI permission/billing error: {exc}")
        raise HTTPException(
            status_code=502,
            detail="OpenAI rejected this request (403). Check project permissions and billing.",
        )
    except NotFoundError as exc:
        print(f"OpenAI model/endpoint not found: {exc}")
        raise HTTPException(
            status_code=502,
            detail=(
                f"OpenAI returned 404. Verify model "
                f"{settings.openai_chat_model!r} and endpoint configuration."
            ),
        )
    except RateLimitError as exc:
        print(f"OpenAI rate limit/quota error: {exc}")
        raise HTTPException(
            status_code=503,
            detail="OpenAI rate limit or quota reached (429). Check billing and usage limits.",
        )
    except APIStatusError as exc:
        print(f"OpenAI API returned HTTP {exc.status_code}: {exc}")
        raise HTTPException(
            status_code=502,
            detail=f"OpenAI API error (HTTP {exc.status_code}). Check backend logs.",
        )
    except APIConnectionError as exc:
        print(f"Could not connect to OpenAI: {exc}")
        raise HTTPException(
            status_code=503,
            detail="Could not connect to OpenAI. Check network access and OPENAI_BASE_URL.",
        )
    except Exception as exc:
        print(f"Chat request failed ({type(exc).__name__}): {exc}")
        raise HTTPException(
            status_code=503,
            detail=f"Chat request failed ({type(exc).__name__}). Check backend logs.",
        )


@app.post("/api/admin/reindex")
def reindex(x_admin_token: str | None = Header(default=None)):
    if not settings.admin_token or x_admin_token != settings.admin_token:
        raise HTTPException(status_code=403, detail="Forbidden")
    try:
        return {
            "indexed_chunks": ingest_resume(force=True),
            "status": "completed",
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
