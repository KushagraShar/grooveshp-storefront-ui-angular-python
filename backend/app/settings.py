"""Configuration, read once from the environment (and `backend/.env`).

Every variable is read under its plain name (`API_BASE_URL`) and, so that an `.env` of the Nuxt storefront keeps
working unchanged, under the name it had there (`NUXT_API_BASE_URL`). The plain name wins.

There is deliberately no variable naming a store: which tenant is the platform's own storefront is row data of the
resolve payload (`isPlatformStorefront`).
"""

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import AliasChoices, AliasGenerator, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BACKEND_DIR.parent

# The deploy contract of the source: a storage entry lives a day unless `REDIS_TTL` says otherwise.
CACHE_STORAGE_TTL_SECONDS = 60 * 60 * 24
SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30


def _env_names(field_name: str) -> AliasChoices:
    return AliasChoices(field_name, f"nuxt_{field_name}")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(PROJECT_DIR / ".env", BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
        populate_by_name=True,
        # An empty line in `.env.example` means "not set", not "the empty string".
        env_ignore_empty=True,
        alias_generator=AliasGenerator(validation_alias=_env_names),
    )

    # --- this server ---
    host: str = "0.0.0.0"
    port: int = 3000
    # `import.meta.dev`: cookies without `Secure`, errors with their details.
    dev: bool = False
    # The Angular SSR server this gateway renders pages with, and the secret that lets its calls back name the store.
    ssr_origin: str = "http://127.0.0.1:4000"
    ssr_secret: str = ""
    # The Angular build: `browser/` is served as static files, `server/` runs behind `ssr_origin`.
    frontend_dist: Path = PROJECT_DIR / "frontend" / "dist" / "storefront"
    # One id per build, which namespaces the cache. Empty: derived from the built `index.csr.html`.
    build_id: str = ""

    # --- upstream ---
    api_base_url: str = "http://localhost:8000/api/v1"
    django_url: str = "http://localhost:8000"
    media_stream_path: str = ""
    agent_gateway_url: str = ""
    # Shared with Django: guards the cache purge route and proves this server's calls (`X-Internal-Token`).
    cache_purge_token: str = ""
    # Bounds ONE contact attachment streamed through; Django re-checks the store's own limit.
    contact_attachment_max_bytes: int = 25 * 1024 * 1024

    # --- cache ---
    cache_base: str = "memory"
    cache_memory_max_mb: float = 128
    redis_host: str = "localhost"
    redis_port: int = 6379
    redis_ttl: int = CACHE_STORAGE_TTL_SECONDS
    redis_password: str = ""
    # DB 0 = Django, 2 = media-stream, 3 = the storefront.
    redis_db: int = 3

    # --- session ---
    # The root secret the session cookie's key is derived from (`openssl rand -base64 32`).
    app_secret: str = ""
    session_name: str = "nuxt-auth-session"
    session_max_age: int = SESSION_MAX_AGE_SECONDS

    # --- social sign-in ---
    oauth_facebook_client_id: str = ""
    oauth_facebook_client_secret: str = ""
    oauth_google_client_id: str = ""
    oauth_google_client_secret: str = ""

    # --- site ---
    site_url: str = ""
    site_name: str = ""
    site_description: str = ""
    site_default_locale: str = "el"

    # --- public: serialized into every store's HTML, so platform-neutral, never a store's own data ---
    public_app_title: str = ""
    public_environment: str = ""
    public_base_url: str = ""
    public_i18n_base_url: str = ""
    public_django_host_name: str = ""
    public_django_url: str = ""
    public_media_stream_origin: str = ""
    public_media_stream_path: str = ""
    public_static_origin: str = ""
    public_google_gsi_enable: bool = False
    # TileJSON of the platform's basemap. Empty: no map renders.
    public_maps_tile_json_url: str = ""
    public_version: Annotated[str, Field(description="The release shown to the browser")] = "1.0.0"

    # --- logging ---
    log_level: str = "info"
    # Head sampling of `info` wide events in production, in percent (warnings and errors are always kept).
    log_info_sample_rate: float = 10

    @field_validator("api_base_url", "django_url", "ssr_origin", "agent_gateway_url")
    @classmethod
    def _without_trailing_slash(cls, value: str) -> str:
        return value.rstrip("/")

    @property
    def is_production(self) -> bool:
        return not self.dev

    @property
    def browser_dir(self) -> Path:
        return self.frontend_dist / "browser"


@lru_cache
def get_settings() -> Settings:
    return Settings()
