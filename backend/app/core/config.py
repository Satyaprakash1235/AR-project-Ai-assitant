from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "EduAR AI Learning Platform API"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    mongodb_uri: str = "local"
    mongodb_db_name: str = "eduar_ai"

    jwt_secret_key: str = "dev-eduar-super-secret-key-change-in-production-9f8e7d6c"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440

    cors_origins: str = (
        "http://localhost:5173,https://localhost:5173,"
        "http://127.0.0.1:5173,https://127.0.0.1:5173"
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def has_real_gemini_key(self) -> bool:
        key = (self.gemini_api_key or "").strip()
        return bool(key) and not key.startswith("your_gemini_")


@lru_cache
def get_settings() -> Settings:
    return Settings()

