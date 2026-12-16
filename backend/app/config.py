import os
from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

# Make local .env values visible to LangSmith and NeMo SDKs as process env vars.
load_dotenv()


class Settings(BaseSettings):
    # OpenAI
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_chat_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    # Existing Supabase + pgvector database. Keep the current schema/RPC.
    supabase_url: str = ""
    supabase_secret_key: str = ""
    vector_size: int = 1536
    # Portfolio
    resume_path: str = "data/Vikrant_Prasad_Resume.pdf"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    admin_token: str = ""

    # LangSmith
    langsmith_tracing: bool = False
    langsmith_api_key: str = ""
    langsmith_project: str = "vikrant-ai-portfolio"

    # NeMo Guardrails
    nemo_guardrails_enabled: bool = True

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()

if settings.langsmith_tracing:
    os.environ["LANGSMITH_TRACING"] = "true"
if settings.langsmith_api_key:
    os.environ["LANGSMITH_API_KEY"] = settings.langsmith_api_key
if settings.langsmith_project:
    os.environ["LANGSMITH_PROJECT"] = settings.langsmith_project
