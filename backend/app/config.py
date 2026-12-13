from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # OpenAI API is used for both chat generation and embeddings.
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_chat_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str | None = None
    # Use a separate collection so old 384-dimensional vectors are never mixed with OpenAI 1536-dimensional vectors.
    qdrant_collection: str = "vikrant_resume_openai"
    qdrant_vector_size: int = 1536
    resume_path: str = "data/Vikrant_Prasad_Resume.pdf"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    admin_token: str = ""
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
