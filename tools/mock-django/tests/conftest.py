from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient

from mock_django.domain.identity import PASSWORD
from mock_django.main import create_app

Headers = dict[str, str]


@pytest.fixture
def api() -> TestClient:
    return TestClient(create_app(), headers={"X-Forwarded-Host": "localhost", "X-Language": "el"})


@pytest.fixture
def sign_in(api: TestClient) -> Callable[..., Headers]:
    """Signs a demo user in and answers the headers of a signed-in call."""

    def signed_in(email: str = "demo@example.com") -> Headers:
        answer = api.post("/_allauth/app/v1/auth/login", json={"email": email, "password": PASSWORD})
        meta = answer.json()["meta"]
        return {"Authorization": f"Bearer {meta['access_token']}", "X-Session-Token": meta["session_token"]}

    return signed_in
