from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # App
    app_name: str = "ShadowMap API"
    environment: str = "development"
    secret_key: str = "changeme"
    api_v1_prefix: str = "/api/v1"

    # Database
    database_url: str = "postgresql+asyncpg://shadowmap:shadowmap@localhost:5432/shadowmap"

    # Neo4j
    neo4j_uri: str = "bolt://localhost:7687"
    neo4j_user: str = "neo4j"
    neo4j_password: str = "shadowmap123"

    # Redis
    redis_url: str = "redis://localhost:6379"

    # Anthropic
    anthropic_api_key: str = ""
    claude_model: str = "claude-opus-4-8"

    # Groq
    groq_api_key: str = ""
    groq_model: str = "llama3-70b-8192"

    # Gemini (fallback when no Anthropic key)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Slack (optional)
    slack_bot_token: str = ""
    slack_alerts_channel: str = "#shadowmap-alerts"
    slack_channel_events: str = ""
    slack_channel_meetings: str = ""
    slack_channel_tasks: str = ""

    # Observer
    observer_user_id: str = ""
    machine_id: str = ""

    # GitHub (optional)
    github_token: str = ""

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
