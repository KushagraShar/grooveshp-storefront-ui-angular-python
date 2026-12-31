"""The two catalogues of this build, which Django checks a store's changes against, and the texts a store changed."""

import re

import httpx
import pytest

from tests.commerce.samples import Json
from tests.commerce.shop import Shop

BLOCKS = "/api/builder/catalogue"
TEXTS = "/api/texts/catalogue"
OVERRIDES = "/api/texts/overrides"
VALIDATE = "/api/texts/validate"
CATALOGUES = pytest.mark.parametrize("route", [BLOCKS, TEXTS])

FOOTER = "components/Chrome/Footer"
WEBSIDE_NEWSLETTER = "components/variants/webside/Footer/Newsletter"


def namespaces(response: httpx.Response) -> set[str]:
    return {entry["namespace"] for entry in response.json()["entries"]}


# --- the catalogues ---


@CATALOGUES
async def test_a_client_holds_a_catalogue_until_the_next_build(shop: Shop, route: str) -> None:
    first = await shop.get(route)
    etag = first.headers["etag"]
    assert first.status_code == 200
    assert first.headers["content-type"].startswith("application/json")
    assert first.headers["cache-control"] == "public, no-cache"
    assert re.fullmatch(r"[0-9a-f]{16}", first.json()["hash"])
    assert etag == f'"{first.json()["hash"]}"'

    held = await shop.get(route, headers={"if-none-match": etag})
    assert (held.status_code, held.content, held.headers["etag"]) == (304, b"", etag)

    outdated = await shop.get(route, headers={"if-none-match": '"0000000000000000"'})
    assert (outdated.status_code, outdated.content) == (200, first.content)


@CATALOGUES
async def test_a_catalogue_asks_nothing_of_the_store(shop: Shop, route: str) -> None:
    here, elsewhere = await shop.get(route), await shop.get(route, headers={"x-forwarded-host": "evil.example"})
    assert here.content == elsewhere.content
    assert shop.django.requests == []


@CATALOGUES
async def test_each_design_has_its_own_view_and_hash(shop: Shop, route: str) -> None:
    webside, unknown = await shop.get(f"{route}?schema=webside"), await shop.get(f"{route}?schema=no_such_design")
    assert webside.headers["etag"] != unknown.headers["etag"]

    held = {"if-none-match": webside.headers["etag"]}
    assert (await shop.get(f"{route}?schema=webside", headers=held)).status_code == 304
    assert (await shop.get(f"{route}?schema=no_such_design", headers=held)).status_code == 200


@CATALOGUES
@pytest.mark.parametrize("schema", ["bad-name", "1abc", "a" * 64, "..%2Fwebside", "web%20side"])
async def test_refuses_what_is_no_schema_name(shop: Shop, route: str, schema: str) -> None:
    assert (await shop.get(f"{route}?schema={schema}")).status_code == 400


async def test_a_design_changes_the_look_and_not_the_blocks(shop: Shop) -> None:
    plain, webside, volt = [
        (await shop.get(f"{BLOCKS}{query}")).json() for query in ("", "?schema=webside", "?schema=x")
    ]
    for key in ("blocks", "templates", "templateRoutes", "reservedSegments"):
        assert plain[key] == webside[key] == volt[key]
    assert webside["documentKinds"]["theme"] != volt["documentKinds"]["theme"]


async def test_lists_only_the_texts_a_store_renders(shop: Shop) -> None:
    every = namespaces(await shop.get(TEXTS))
    webside = namespaces(await shop.get(f"{TEXTS}?schema=webside"))
    plain = namespaces(await shop.get(f"{TEXTS}?schema=acme"))

    assert {FOOTER, WEBSIDE_NEWSLETTER, "global"} <= every
    assert {WEBSIDE_NEWSLETTER, "global"} <= webside
    assert FOOTER not in webside
    assert {FOOTER, "global"} <= plain
    assert WEBSIDE_NEWSLETTER not in plain


# --- the texts a store changed ---


async def test_answers_the_stores_texts_as_django_keeps_them(shop: Shop) -> None:
    # The keys are the storefront's own ids: nothing may camelCase them.
    texts = {FOOTER: {"code_label": "Κωδικός", "links.about": "Ποιοι είμαστε"}, "global": {"a.b": "x"}}
    shop.django.reply(texts)

    response = await shop.get(f"{OVERRIDES}?language=en", headers={"x-forwarded-host": "evil.example"})

    assert (response.status_code, response.json()) == (200, texts)
    sent = shop.django.last
    assert (sent.path, sent.query) == ("/texts/overrides", {"language": "en"})
    assert sent.headers["x-forwarded-host"] == "shop.test"


async def test_keeps_the_texts_of_each_language_apart(shop: Shop) -> None:
    shop.django.reply(lambda sent: {"global": {"language": sent.query["language"]}})

    answers = [(await shop.get(f"{OVERRIDES}?language={language}")).json() for language in ("el", "en", "el")]

    assert [answer["global"]["language"] for answer in answers] == ["el", "en", "el"]
    assert len(shop.django.requests) == 2


async def test_a_store_that_changed_nothing_has_an_empty_answer(shop: Shop) -> None:
    shop.django.reply({})
    assert (await shop.get(f"{OVERRIDES}?language=el")).json() == {}


async def test_refuses_a_request_that_names_no_language(shop: Shop) -> None:
    assert (await shop.get(OVERRIDES)).status_code == 400
    assert shop.django.requests == []


@pytest.mark.parametrize(
    ("status", "body"), [(400, {"language": ["Not a served language."]}), (404, {"detail": "Not found."})]
)
async def test_hands_on_what_django_refuses(shop: Shop, status: int, body: Json) -> None:
    shop.django.reply(body, status)
    response = await shop.get(f"{OVERRIDES}?language=el")
    assert (response.status_code, response.json()) == (status, body)


async def test_hides_no_outage_and_no_broken_answer(shop: Shop) -> None:
    shop.django.reply({"detail": "down"}, 503)
    assert (await shop.get(f"{OVERRIDES}?language=el")).status_code == 503
    shop.django.reply({FOOTER: {"code_label": 5}})
    assert (await shop.get(f"{OVERRIDES}?language=el")).status_code == 422


# --- a text a store wants ---


async def test_takes_a_text_the_component_can_draw(shop: Shop) -> None:
    entry = next(
        entry
        for entry in (await shop.get(TEXTS)).json()["entries"]
        if not entry["locked"] and entry["placeholders"]["el"]["params"]
    )
    asked = {"namespace": entry["namespace"], "key": entry["key"], "locale": "el"}

    taken = await shop.post(VALIDATE, {**asked, "value": entry["defaults"]["el"]})
    refused = await shop.post(VALIDATE, {**asked, "value": "Χωρίς παραμέτρους"})

    assert (taken.status_code, taken.json()) == (200, {"ok": True})
    assert refused.status_code == 422
    assert (refused.json()["ok"], refused.json()["code"]) == (False, "placeholder_mismatch")
    assert shop.django.requests == []


@pytest.mark.parametrize(
    ("namespace", "key", "schema", "code"),
    [
        ("global", "no.such.key", "webside", "unknown_key"),
        ("global", "validation.required", "webside", "locked_key"),
        (WEBSIDE_NEWSLETTER, "heading", "webside", None),
        # A component of another store's design: this one never draws it.
        (WEBSIDE_NEWSLETTER, "heading", "acme", "unknown_key"),
    ],
)
async def test_takes_only_a_text_that_store_may_change(
    shop: Shop, namespace: str, key: str, schema: str, code: str | None
) -> None:
    body = {"namespace": namespace, "key": key, "locale": "el", "value": "Νέα", "schema": schema}
    response = await shop.post(VALIDATE, body)
    assert response.status_code == (422 if code else 200)
    assert response.json().get("code") == code


@pytest.mark.parametrize("wrong", [{"locale": "de"}, {"value": "x" * 2001}, {"schema": "../webside"}])
async def test_a_malformed_question_gets_none_of_the_codes(shop: Shop, wrong: Json) -> None:
    body = {"namespace": "global", "key": "title", "locale": "el", "value": "x", **wrong}
    response = await shop.post(VALIDATE, body)
    assert response.status_code == 400
    assert "code" not in response.json()
