# Pydantic settings loader for AI service host, port, internal secret, and CORS origin.
from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "InternLink AI Service"
    app_version: str = "1.0.0"
    host: str = Field(default="0.0.0.0", validation_alias=AliasChoices("AI_HOST", "HOST"))
    port: int = Field(default=8000, validation_alias=AliasChoices("PORT", "AI_PORT"))
    cors_origin: str = Field(default="http://localhost:3001", alias="CORS_ORIGIN")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    internal_service_secret: str = Field(default="", alias="INTERNAL_SERVICE_SECRET")

    # Safety limits for PDF parsing
    max_pdf_bytes: int = 10 * 1024 * 1024  # 10 MB
    fetch_timeout_seconds: float = 15.0

    @property
    def allowed_origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origin.split(",") if o.strip()]


settings = Settings()
