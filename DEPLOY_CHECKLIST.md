# Deployment checklist — OpenAI edition

## Local
- [ ] Copy `backend/.env.example` to `backend/.env`.
- [ ] Add your OpenAI API key as `OPENAI_API_KEY`.
- [ ] Confirm `OPENAI_CHAT_MODEL=gpt-4o-mini` and `OPENAI_EMBEDDING_MODEL=text-embedding-3-small`.
- [ ] Run `docker compose up --build -d`.
- [ ] Check `http://localhost:8000/api/health` and confirm `llm_configured: true`.
- [ ] Confirm Qdrant collection `vikrant_resume_openai` has indexed points.
- [ ] Open `http://localhost:5173` and test Ask my AI.

## Render
- [ ] Push the updated project to GitHub.
- [ ] Deploy the Render Blueprint from `render.yaml`.
- [ ] Add `OPENAI_API_KEY` to the `vikrant-portfolio-api` backend service environment variables.
- [ ] Confirm the backend health endpoint reports `qdrant: connected`, `llm_configured: true`, and `indexed_chunks` greater than zero.
- [ ] Test the public portfolio and Ask my AI.

## Security
Keep `OPENAI_API_KEY` and `ADMIN_TOKEN` only in backend environment variables. Never put either in frontend/Vite variables or commit secrets to Git.

## Vector migration
This release uses OpenAI `text-embedding-3-small` vectors with 1536 dimensions and collection `vikrant_resume_openai`. It intentionally does not reuse the older 384-dimensional `vikrant_resume_fastembed` collection.
