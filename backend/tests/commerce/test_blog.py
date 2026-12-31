"""The blog: its lists, its likes and comments, its quiz, and the views it counts."""

import asyncio
from typing import Any

import httpx
import pytest

from app.core import note_in_time
from app.core.storage import CacheStorage, cache_storage
from app.schemas import django as schemas
from tests.commerce.samples import UUID, page_of, sample
from tests.commerce.shop import Shop, set_cookies


async def test_forwards_every_filter_of_the_posts(shop: Shop) -> None:
    asked = {
        "search": "sale",
        "featured": "true",
        "category": "3",
        "tags": "4",
        "author": "2",
        "page": "2",
        "pageSize": "6",
        "ordering": "-viewCount",
    }
    shop.django.reply(page_of())

    await shop.get("/api/blog/posts?" + "&".join(f"{name}={value}" for name, value in asked.items()))

    assert shop.django.last.path == "/blog/post"
    # With the schema's own defaults.
    assert shop.django.last.query == {**asked, "paginationType": "pageNumber", "languageCode": "el"}


async def test_sends_the_cards_and_not_the_posts_bodies(shop: Shop) -> None:
    stored = {"title": "Τίτλος", "subtitle": "", "body": "<p>Πολύ μεγάλο κείμενο</p>"}
    shop.django.reply(page_of(sample(schemas.BlogPost, translations={"el": stored})))

    [post] = (await shop.get("/api/blog/posts")).json()["results"]

    assert post["translations"]["el"] == {"title": "Τίτλος", "subtitle": ""}


# --- what a reader does ---


@pytest.mark.parametrize(
    ("method", "url", "path"),
    [
        ("PUT", "/api/blog/posts/3/like", "/blog/post/3/like"),
        ("DELETE", "/api/blog/posts/3/like", "/blog/post/3/like"),
        ("PUT", "/api/blog/comments/3/like", "/blog/comment/3/like"),
        ("DELETE", "/api/blog/comments/3/like", "/blog/comment/3/like"),
    ],
)
async def test_a_like_is_a_signed_in_readers(shop: Shop, method: str, url: str, path: str) -> None:
    assert (await shop.ask(method, url)).status_code == 401
    shop.sign_in()
    assert (await shop.ask(method, url.replace("3", "abc"))).status_code == 400
    assert shop.django.requests == []

    liked = {"likesCount": 5, "userHasLiked": method == "PUT"}
    shop.django.reply(liked)
    response = await shop.ask(method, url)
    assert (response.status_code, response.json()) == (200, liked)
    assert (shop.django.last.method, shop.django.last.path) == (method, path)
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"

    shop.django.reply({"detail": "Δεν βρέθηκε."}, 404)
    response = await shop.ask(method, url)
    assert (response.status_code, response.json()) == (404, {"detail": "Δεν βρέθηκε."})


@pytest.mark.parametrize("author", [sample(schemas.BlogCommentDetailParentComment)["user"], None])
async def test_answers_a_reply_with_its_parents_public_author(shop: Shop, author: Any) -> None:
    """Or none: the account of a comment's author may be deleted."""
    shop.sign_in()
    parent = sample(schemas.BlogCommentDetailParentComment, id=1, user=author)
    created = sample(schemas.CreateBlogCommentResponse, id=5, parentComment=parent)
    shop.django.reply(created)
    reply = {"post": 3, "user": 9, "parent": 1, "translations": {"el": {"content": "Απάντηση"}}}

    response = await shop.post("/api/blog/comments", reply)

    assert (response.status_code, response.json()) == (200, created)
    assert shop.django.last.path == "/blog/comment"
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"


@pytest.mark.parametrize("reward", [{"points": 10, "reason": None}, {"points": 0, "reason": "daily_limit"}])
async def test_tells_django_who_finished_the_quiz_and_none_of_the_answers(shop: Shop, reward: Any) -> None:
    assert (await shop.post("/api/blog/posts/3/quiz/complete")).status_code == 401
    assert shop.django.requests == []

    shop.sign_in()
    shop.django.reply(reward)
    response = await shop.post("/api/blog/posts/3/quiz/complete", {"answers": {"1": 2}})

    assert response.json() == reward
    assert shop.django.last.path == "/blog/post/3/quiz/complete"
    assert shop.django.last.content == b""
    assert shop.django.last.headers["authorization"] == "Bearer knox-1"


# --- the views ---


async def view(shop: Shop, post: str = "3") -> httpx.Response:
    return await shop.post(f"/api/blog/posts/{post}/update-view-count", headers={"cf-connecting-ip": "203.0.113.9"})


async def test_counts_a_strangers_view_as_theirs_and_gives_them_no_session(shop: Shop) -> None:
    shop.django.reply({"id": 3})

    response = await view(shop)

    assert (response.status_code, response.content) == (204, b"")
    assert set_cookies(response) == []
    assert shop.django.last.path == "/blog/post/3/update_view_count"
    assert shop.django.last.headers["x-real-ip"] == "203.0.113.9"

    assert (await view(shop, "abc")).status_code == 400
    assert len(shop.django.requests) == 1


@pytest.mark.parametrize("known_by", ["session", "cart"])
async def test_counts_a_known_readers_view_of_a_post_once(shop: Shop, known_by: str) -> None:
    if known_by == "session":
        shop.sign_in()
    else:
        shop.keep_cart(UUID)
    shop.django.reply(None)

    answers = [await view(shop, post) for post in ("3", "3", "4")]

    assert [answer.status_code for answer in answers] == [204, 204, 204]
    assert [cookie for answer in answers for cookie in set_cookies(answer)] == []
    assert shop.django.paths == ["/blog/post/3/update_view_count", "/blog/post/4/update_view_count"]


async def test_leaves_the_limit_to_django_and_counts_what_it_refused_the_next_time(shop: Shop) -> None:
    shop.keep_cart(UUID)
    shop.django.reply({"detail": "Request was throttled."}, 429)
    assert (await view(shop)).status_code == 429
    assert await cache_storage().get_keys("rate") == []

    shop.django.reply(None)
    assert (await view(shop)).status_code == 204
    assert len(shop.django.requests) == 2


async def test_counts_the_view_when_the_storage_never_answers(shop: Shop, monkeypatch: pytest.MonkeyPatch) -> None:
    async def never(*_: Any) -> None:
        await asyncio.Event().wait()

    monkeypatch.setattr(note_in_time, "NOTE_LIMIT_MS", 5)
    shop.keep_cart(UUID)
    shop.django.reply(None)
    # The store's settings are read first; only the notes are kept from answering.
    await view(shop, "4")
    monkeypatch.setattr(CacheStorage, "set_item", never)
    monkeypatch.setattr(CacheStorage, "get_item", never)

    assert (await asyncio.wait_for(view(shop), 2)).status_code == 204
    assert shop.django.last.path == "/blog/post/3/update_view_count"
