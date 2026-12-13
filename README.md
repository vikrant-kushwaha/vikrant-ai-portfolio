# Vikrant Prasad — GenAI & RAG Portfolio

A responsive React portfolio with a FastAPI RAG assistant grounded in Vikrant's resume PDF. The frontend retains the GenAI/RAG-first design, technology arsenal, experience, projects, education, resume download, contact links, and floating AI assistant.

## Stack
- Frontend: React, Vite, Framer Motion, Lucide
- Backend: Python, FastAPI, OpenAI API
- Chat model: `gpt-4o-mini` (configurable)
- Embeddings: `text-embedding-3-small` (1536 dimensions)
- Vector database: Qdrant
- PDF extraction: PyMuPDF
- Local orchestration: Docker Compose
- Deployment: Render Blueprint (`render.yaml`)

## Local setup
1. Copy `backend/.env.example` to `backend/.env`.
2. Set `OPENAI_API_KEY` to your OpenAI API key. Keep the key in the backend only.
3. Start services from the project root:
   ```bash
   docker compose up --build -d
   ```
4. Open the frontend: `http://localhost:5173`.
5. Swagger UI: `http://localhost:8000/docs`.
6. Health: `http://localhost:8000/api/health`.
7. Qdrant dashboard: `http://localhost:6333/dashboard`.

At startup, the backend extracts text from `backend/data/Vikrant_Prasad_Resume.pdf`, splits it into chunks, generates embeddings through OpenAI, and stores vectors plus page metadata in Qdrant. Chat questions are embedded, relevant resume chunks are retrieved, and the chat model generates a grounded answer with source pages.

## OpenAI environment variables
```env
OPENAI_API_KEY=your_openai_api_key
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_CHAT_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
QDRANT_COLLECTION=vikrant_resume_openai
QDRANT_VECTOR_SIZE=1536
```

## Qdrant migration note
The OpenAI embedding model returns 1536-dimensional vectors. This project uses a separate collection named `vikrant_resume_openai`; it does not mix new vectors with the previous FastEmbed collection (`vikrant_resume_fastembed`, 384 dimensions). Existing Qdrant data is left intact. The new collection is populated at backend startup when the API key is valid.

## Render deployment
1. Push the project to GitHub.
2. Create a Render Blueprint from this repository using `render.yaml`.
3. Add `OPENAI_API_KEY` to the `vikrant-portfolio-api` service environment variables in Render. Never add it to frontend/Vite variables or commit it to GitHub.
4. Deploy the backend and static frontend.
5. Check `/api/health`: expect `llm_configured: true`, `qdrant: connected`, and `indexed_chunks` greater than zero.

## Environment variables
| Variable | Purpose | Default |
|---|---|---|
| `OPENAI_API_KEY` | Secret API key; required | empty |
| `OPENAI_BASE_URL` | OpenAI API base URL | `https://api.openai.com/v1` |
| `OPENAI_CHAT_MODEL` | Chat model | `gpt-4o-mini` |
| `OPENAI_EMBEDDING_MODEL` | Embedding model | `text-embedding-3-small` |
| `QDRANT_URL` | Qdrant endpoint | `http://localhost:6333` |
| `QDRANT_COLLECTION` | OpenAI-vector collection | `vikrant_resume_openai` |
| `QDRANT_VECTOR_SIZE` | Embedding dimension | `1536` |
| `RESUME_PATH` | Resume PDF path in backend | `data/Vikrant_Prasad_Resume.pdf` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | localhost frontend |
| `ADMIN_TOKEN` | Protects manual reindex endpoint | empty |

## Useful commands
```bash
docker compose up --build -d
docker compose logs -f backend
docker compose logs -f frontend
docker compose ps
docker compose down
```

## Security
- Never commit `backend/.env` or expose `OPENAI_API_KEY` in frontend code.
- Configure the key only in the backend environment (local `.env` or Render backend service).
- Keep `ADMIN_TOKEN` private; it protects `/api/admin/reindex`.
- Only publicly share knowledge documents you have reviewed and are comfortable disclosing.
