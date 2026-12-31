"""The server itself: what stops it from starting, and what it writes of a request."""

import json

import pytest

from app.core.log import BoundLog, log
from app.main import validate_settings
from app.settings import Settings, get_settings

WORKING = {
    "app_secret": "x" * 32,
    "api_base_url": "http://backend:8000/api/v1",
    "django_url": "http://backend:8000",
    "agent_gateway_url": "http://gateway:8080",
}


def test_starts_with_a_long_secret_and_the_addresses_of_its_upstreams() -> None:
    validate_settings(Settings(**WORKING))


@pytest.mark.parametrize(
    ("setting", "value"),
    [
        ("app_secret", ""),
        ("app_secret", "x" * 31),
        ("api_base_url", ""),
        ("api_base_url", "/api/v1"),
        ("django_url", "backend:8000"),
        ("agent_gateway_url", ""),
        ("agent_gateway_url", "gateway:8080"),
    ],
)
def test_does_not_start_without_them(setting: str, value: str) -> None:
    with pytest.raises(RuntimeError, match=setting.upper()):
        validate_settings(Settings(**{**WORKING, setting: value}))


def test_reads_the_nuxt_storefronts_names_too(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("APP_SECRET")
    monkeypatch.setenv("NUXT_APP_SECRET", "from-nuxt")
    monkeypatch.setenv("NUXT_PUBLIC_VERSION", "2.0.0")
    monkeypatch.setenv("PUBLIC_VERSION", "3.0.0")
    settings = Settings(_env_file=None)
    assert (settings.app_secret, settings.public_version) == ("from-nuxt", "3.0.0")


# --- the log ---


def written(capsys: pytest.CaptureFixture[str]) -> list[dict[str, object]]:
    return [json.loads(line) for line in capsys.readouterr().out.splitlines()]


def test_a_line_is_one_json_object(capsys: pytest.CaptureFixture[str]) -> None:
    log.warn("tenant", "Not found", domain="Καλά", nothing=None)
    (line,) = written(capsys)
    assert line.pop("timestamp")
    assert line == {
        "level": "warn",
        "service": "grooveshop-storefront",
        "tag": "tenant",
        "message": "Not found",
        "domain": "Καλά",
    }


def test_an_error_is_written_with_its_kind_and_stack(capsys: pytest.CaptureFixture[str]) -> None:
    try:
        raise ValueError("broken")
    except ValueError as error:
        log.error(action="a", error=error)
    (line,) = written(capsys)
    assert isinstance(line["error"], dict)
    assert (line["error"]["name"], line["error"]["message"]) == ("ValueError", "broken")
    assert "test_server.py" in line["error"]["stack"]


def test_nothing_below_the_level_is_written(
    capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    log.debug("a", "b")
    monkeypatch.setenv("LOG_LEVEL", "error")
    get_settings.cache_clear()
    log.warn("a", "b")
    assert written(capsys) == []


@pytest.mark.parametrize(
    ("path", "status", "kept"),
    [("/", 200, False), ("/", 404, True), ("/", 500, True), ("/api/orders/1", 200, True), ("/api/ordersx", 200, False)],
)
def test_production_keeps_failures_orders_and_one_in_ten_of_the_rest(
    capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch, path: str, status: int, kept: bool
) -> None:
    monkeypatch.setenv("LOG_INFO_SAMPLE_RATE", "10")
    get_settings.cache_clear()
    monkeypatch.setattr("random.random", lambda: 0.5)
    event = BoundLog("r-1", "GET", path)
    event.set(user={"id": 1})
    event.set(user={"name": "x"})
    event.emit(status)
    assert [line["user"] for line in written(capsys)] == ([{"id": 1, "name": "x"}] if kept else [])
