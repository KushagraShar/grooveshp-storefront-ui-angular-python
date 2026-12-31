"""The real application with Django mocked, one store and one visitor per test."""

from collections.abc import AsyncIterator, Iterator
from typing import Any

import httpx
import pytest
import respx

from app.core import log as log_module
from app.core import tenant
from app.core.storage import reset_cache_storage
from app.main import app
from app.schemas import django as schemas
from app.settings import get_settings
from tests.commerce.samples import Json, sample
from tests.commerce.shop import HOST, Django, Shop

FEATURES = tuple(schemas.StoreFeatures.model_fields)


@pytest.fixture(autouse=True)
def settings(monkeypatch: pytest.MonkeyPatch) -> Iterator[Any]:
    monkeypatch.setenv("API_BASE_URL", "http://backend.test/api/v1")
    monkeypatch.setenv("DJANGO_URL", "http://backend.test")
    monkeypatch.setenv("APP_SECRET", "a-secret-of-these-tests-and-no-other")
    monkeypatch.setenv("CACHE_PURGE_TOKEN", "shared-secret")
    monkeypatch.setenv("CACHE_BASE", "memory")
    monkeypatch.setenv("LOG_INFO_SAMPLE_RATE", "100")
    get_settings.cache_clear()
    reset_cache_storage()
    tenant.clear_tenant_cache()
    yield get_settings()
    get_settings.cache_clear()


@pytest.fixture
def lines(monkeypatch: pytest.MonkeyPatch) -> list[Json]:
    """What is logged, as it would be written."""
    written: list[Json] = []
    monkeypatch.setattr(log_module, "_write", lambda level, fields: written.append({"level": level, **fields}))
    return written


@pytest.fixture
def django() -> Iterator[Django]:
    backend = Django()
    backend.store = sample(
        schemas.TenantConfig,
        schemaName="test",
        primaryDomain=HOST,
        defaultLocale="el",
        availableLocales=["el", "en"],
        # It lists no service that needs consent; a test adds the ones it is about.
        **dict.fromkeys(("gaTrackingId", "googleAdsConversionId", "metaPixelId", "tiktokPixelId"), ""),
        features=dict.fromkeys(FEATURES, True),
    )
    with respx.mock(assert_all_called=False) as router:
        router.route(host="backend.test").mock(side_effect=backend.answer)
        yield backend


@pytest.fixture
async def shop(django: Django, lines: list[Json]) -> AsyncIterator[Shop]:
    # The clients to Django outlive a test: they open no connection here, and take a second to make.
    transport = httpx.ASGITransport(app=app, client=("10.1.2.3", 40000))
    async with httpx.AsyncClient(transport=transport, base_url=f"http://{HOST}", headers={"user-agent": ""}) as client:
        yield Shop(client, django, lines)
