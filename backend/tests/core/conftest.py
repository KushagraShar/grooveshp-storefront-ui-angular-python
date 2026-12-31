"""The real application with everything behind it mocked: a fresh cache, and no store known, in every test."""

from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import httpx
import pytest
import respx

from app.core import log as log_module
from app.core.storage import reset_cache_storage
from app.core.tenant import clear_tenant_cache
from app.main import app
from app.settings import Settings, get_settings
from tests.commerce.samples import Json
from tests.core.site import HOST, SSR, SSR_SECRET, Upstreams, Visitor


@pytest.fixture(autouse=True)
def settings(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Iterator[Settings]:
    for name, value in {
        "API_BASE_URL": "http://backend.test/api/v1",
        "DJANGO_URL": "http://backend.test",
        "SSR_ORIGIN": SSR,
        "SSR_SECRET": SSR_SECRET,
        "APP_SECRET": "a-secret-of-these-tests-and-no-other",
        "CACHE_PURGE_TOKEN": "shared-secret",
        "CACHE_BASE": "memory",
        "LOG_INFO_SAMPLE_RATE": "100",
        # No build: a page the Angular server fails to render has no other to fall back to.
        "FRONTEND_DIST": str(tmp_path / "dist"),
    }.items():
        monkeypatch.setenv(name, value)
    get_settings.cache_clear()
    reset_cache_storage()
    clear_tenant_cache()
    yield get_settings()
    get_settings.cache_clear()


@pytest.fixture
def lines(monkeypatch: pytest.MonkeyPatch) -> list[Json]:
    """What is logged, as it would be written."""
    written: list[Json] = []
    monkeypatch.setattr(log_module, "_write", lambda level, fields: written.append({**fields, "level": level}))
    return written


@pytest.fixture
def site(lines: list[Json]) -> Iterator[Upstreams]:
    upstreams = Upstreams()
    with respx.mock(assert_all_called=False) as router:
        router.route(host="backend.test").mock(side_effect=upstreams.answer_django)
        router.route(host="ssr.test").mock(side_effect=upstreams.answer_ssr)
        yield upstreams


@pytest.fixture
async def visitor(site: Upstreams) -> AsyncIterator[Visitor]:
    transport = httpx.ASGITransport(app=app, client=("10.1.2.3", 40000))
    async with httpx.AsyncClient(transport=transport, base_url=f"http://{HOST}", headers={"user-agent": ""}) as client:
        yield Visitor(client)
