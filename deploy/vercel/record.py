"""Copies the demo store out of the platform's own API into `demo_store/recording/`.

Run it while `node docker/platform/start.mjs` serves the platform (see the README beside this file):

    python deploy/vercel/record.py

It reads what any visitor may read, and what the platform's published demo accounts see of themselves. The photographs
come out of the API's container, since its media service only hands out resized copies.
"""

import json
import re
import shutil
import subprocess
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from typing import Any

ORIGIN = "http://127.0.0.1:8000"
HOST = "demo.localhost"
SHOP = f"http://{HOST}:3000"
MEDIA = "http://127.0.0.1:3003/media_stream-image"
# Pages with pictures that the sitemap leaves out.
OTHER_PAGES = ("/search?query=power", "/en/search?query=power", "/cart", "/checkout", "/account/login")
CONTAINER = "grooveshop-platform-django-1"
UPLOADS = "mediafiles/demo/uploads"
LOCALES = ("el", "en")
FOLDER = Path(__file__).parent / "demo_store" / "recording"
# The platform publishes both on its sign-in page (`settings/public`).
ACCOUNTS = {
    "retail": ("demo@grooveshop.space", "GrooveDemo-2026"),
    "wholesale": ("demo-wholesale@grooveshop.space", "GrooveWholesale-2026"),
}
# Ids to try for the page builder's pictures: its list is for the staff alone.
PICTURE_IDS = range(1, 101)

Json = Any


def call(path: str, locale: str = "el", token: str = "", body: Json = None, method: str | None = None) -> Json:
    """An answer of the API, or `None` where it has nothing under this address."""
    headers = {"X-Forwarded-Host": HOST, "X-Language": locale, "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(f"{ORIGIN}{path}", data, headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=60) as answer:
            return json.loads(answer.read() or "null")
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return None
        raise


def get(path: str, locale: str = "el", token: str = "") -> Json:
    return call(f"/api/v1/{path}", locale, token)


def rows(path: str, locale: str = "el", token: str = "") -> list[Json]:
    """Every row of a list, from all of its pages."""
    joined = "&" if "?" in path else "?"
    found, page = [], 1
    while True:
        answer = get(f"{path}{joined}pageSize=100&page={page}", locale, token)
        found += answer["results"]
        if page >= answer["totalPages"]:
            return found
        page += 1


def by_locale(path: str) -> dict[str, Json]:
    # The page builder reads the language from the query, and everything else from the header.
    joined = "&" if "?" in path else "?"
    return {locale: get(f"{path}{joined}locale={locale}", locale) for locale in LOCALES}


def many(pool: ThreadPoolExecutor, numbers: Sequence[int | str], path: str, both: bool = False) -> dict[str, Json]:
    """The answer about each record, by its id; `{}` in the path stands for the id."""
    read = by_locale if both else get
    return dict(zip(map(str, numbers), pool.map(lambda number: read(path.format(number)), numbers), strict=True))


def store() -> Json:
    return {
        "tenant": get(f"tenant/resolve?domain={HOST}"),
        "legalIdentity": get("tenant/legal-identity"),
        "settings": get("settings/public"),
        "pages": [get(f"content-page/{page['slug']}") for page in rows("content-page")],
        "signIn": call("/_allauth/app/v1/config")["data"],
        "topics": rows("user/subscription/topic", token=sign_in("retail")[1]),
        "emailTypes": {
            locale: get("user/email-preferences", locale, sign_in("retail")[1])["types"] for locale in LOCALES
        },
        "tiers": get("loyalty/tiers"),
        "trending": get("search/trending")["results"],
    }


def delivery() -> Json:
    return {
        "options": get("shipping/options?countryCode=GR&orderValueAmount=1&weightGrams=100"),
        "policy": get("shipping/policy"),
        "freeShipping": get("shipping/free-shipping-info"),
        "payWays": rows("pay_way"),
        "countries": rows("country"),
        "shippable": [row["alpha2"] for row in rows("country?shippable=true")],
        "regions": rows("region"),
    }


def catalogue(pool: ThreadPoolExecutor) -> Json:
    products = [row["id"] for row in rows("product")]
    hits = {locale: get(f"search/product?query=&limit=100&languageCode={locale}", locale) for locale in LOCALES}
    recommended = many(pool, products, "recommendations?surface=pdp&seed={}&limit=12")
    return {
        "categories": rows("product/category"),
        "brands": get("product/brand/all"),
        "attributes": rows("product/attribute"),
        "values": rows("product/attribute/value"),
        "products": many(pool, products, "product/{}", both=True),
        "images": many(pool, products, "product/{}/images"),
        "variants": many(pool, products, "product/{}/variants", both=True),
        "priceHistory": many(pool, products, "product/{}/price-history"),
        "recommended": {
            number: [{"product": item["product"]["id"], "reason": item["reason"]} for item in answer["items"]]
            for number, answer in recommended.items()
        },
        # The order in which the search index lists everything, for a visitor who has not asked for another.
        "ranking": [hit["master"] for hit in hits["el"]["results"]],
        "reviews": [_review(row) for row in rows("product/review")],
    }


def _review(row: Json) -> Json:
    kept = "id rate isVerifiedPurchase status createdAt updatedAt translations answer".split()
    return {**{name: row[name] for name in kept}, "product": row["product"]["id"], "user": row["user"]}


def promotions(pool: ThreadPoolExecutor, products: list[int]) -> Json:
    return {"offers": by_locale("promotion"), "ofProduct": many(pool, products, "promotion/product/{}", both=True)}


def blog(pool: ThreadPoolExecutor) -> Json:
    posts = [row["id"] for row in rows("blog/post")]
    categories = [row["id"] for row in rows("blog/category")]
    authors = [row["id"] for row in rows("blog/author")]
    related = many(pool, posts, "blog/post/{}/related_posts")
    return {
        "cards": rows("blog/post"),
        "posts": many(pool, posts, "blog/post/{}"),
        "related": {number: [row["id"] for row in answer] for number, answer in related.items()},
        "categories": rows("blog/category"),
        "categoryDetails": many(pool, categories, "blog/category/{}"),
        "tags": rows("blog/tag"),
        "authors": rows("blog/author"),
        "authorDetails": many(pool, authors, "blog/author/{}"),
        # The list holds the replies too.
        "comments": [{**row, "post": number} for number in posts for row in rows(f"blog/post/{number}/comments")],
    }


def pages(pool: ThreadPoolExecutor) -> Json:
    index = by_locale("builder/published")
    names = [page["key"] for page in index["el"]["pages"]]
    pictures = by_locale(f"builder/media/resolve?ids={','.join(map(str, PICTURE_IDS))}")
    return {
        "index": index,
        "pages": many(pool, names, "builder/published/{}", both=True),
        "pictures": {locale: answer["results"] for locale, answer in pictures.items()},
    }


def sign_in(name: str) -> tuple[int, str]:
    email, password = ACCOUNTS[name]
    answer = call("/_allauth/app/v1/auth/login", body={"email": email, "password": password})
    return answer["data"]["user"]["id"], answer["meta"]["access_token"]


def account(name: str) -> Json:
    """What a demo account sees of itself."""
    user, token = sign_in(name)
    orders = [row["id"] for row in rows("order/my_orders", token=token)]
    return {
        "profile": get(f"user/account/{user}", token=token),
        "addresses": rows("user/address", token=token),
        "orders": {locale: [get(f"order/{number}", locale, token) for number in orders] for locale in LOCALES},
        "favourites": [
            {"product": row["product"]["id"], "createdAt": row["createdAt"]}
            for row in rows("product/favourite", token=token)
        ],
        "notifications": [_notification(row) for row in rows(f"user/account/{user}/notifications", token=token)],
        "loyalty": get("loyalty/summary", token=token),
        "transactions": rows("loyalty/transactions", token=token),
        "giftCards": rows("giftcard/mine", token=token),
        "company": get("b2b/profile", token=token),
        "terms": _wholesale_terms(token),
        "prices": get(f"b2b/prices?ids={','.join(map(str, range(1, 62)))}", token=token),
    }


def _wholesale_terms(token: str) -> Json:
    """What the platform allows a company that buys wholesale: told only beside a cart that holds something."""
    call("/api/v1/cart/item", token=token, body={"product": 1, "quantity": 1})
    terms = get("cart", token=token)["b2bPricing"]
    call("/api/v1/cart", token=token, method="DELETE")
    return terms


def _notification(row: Json) -> Json:
    return {name: value for name, value in row.items() if name != "user"}


def write(name: str, content: Json) -> None:
    text = json.dumps(content, ensure_ascii=False, separators=(",", ":"))
    (FOLDER / f"{name}.json").write_text(text, encoding="utf-8", newline="\n")
    print(f"  {name}.json, {len(text) // 1024} KB")


def photographs() -> None:
    target = FOLDER / "photographs"
    shutil.rmtree(target, ignore_errors=True)
    source = f"{CONTAINER}:/home/app/{UPLOADS}"
    subprocess.run(["docker", "cp", source, str(target)], check=True, capture_output=True)
    print(f"  photographs, {sum(1 for path in target.rglob('*') if path.is_file())} files")


def pictures(pool: ThreadPoolExecutor) -> None:
    """Every size of a photograph that a page asks for, as the platform's media service makes it.

    `demo_store/photographs.py` makes the few that only a script asks for.
    """
    target = FOLDER / "pictures"
    everything = re.findall(r"<loc>https?://[^/<]+([^<]*)</loc>", _text(f"{SHOP}/sitemap.xml"))
    # The English pages show the same pictures.
    addresses = [address for address in everything if not address.startswith("/en")]
    found: set[str] = set()
    for page in pool.map(lambda address: _text(f"{SHOP}{address}"), [*addresses, *OTHER_PAGES]):
        found.update(re.findall(r"/media_stream-image/([^\s\"&,<)]+)", page))

    def save(path: str) -> None:
        file = target / path
        if file.exists():
            return
        file.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(f"{MEDIA}/{path}", timeout=60) as answer:
            file.write_bytes(answer.read())

    # Only the store's own uploads; the addresses hold no other folder.
    list(pool.map(save, sorted(path for path in found if path.startswith("media/demo/uploads/"))))
    size = sum(file.stat().st_size for file in target.rglob("*.*") if file.is_file())
    print(f"  pictures, {len(found)} files from {len(addresses)} pages, {size // 2**20} MB")


def _text(address: str) -> str:
    host = urllib.parse.urlsplit(address).netloc
    # Python does not know that `*.localhost` is this machine.
    request = urllib.request.Request(address.replace(host, "127.0.0.1:3000"), headers={"Host": host})
    with urllib.request.urlopen(request, timeout=60) as answer:
        return answer.read().decode()


def main() -> None:
    FOLDER.mkdir(parents=True, exist_ok=True)
    print(f"Recording {HOST} from {ORIGIN}")
    # The answers to the storefront's reads are cached there, so a few at a time are no burden.
    with ThreadPoolExecutor(6) as pool:
        goods = catalogue(pool)
        write("catalogue", goods)
        write("promotions", promotions(pool, [int(number) for number in goods["products"]]))
        write("blog", blog(pool))
        write("pages", pages(pool))
    write("store", store())
    write("delivery", delivery())
    write("accounts", {name: account(name) for name in ACCOUNTS})
    write("about", {"recordedAt": datetime.now().astimezone().isoformat(timespec="seconds")})
    photographs()
    # One more page at a time would only slow down each: the shop renders them.
    with ThreadPoolExecutor(6) as pool:
        pictures(pool)


if __name__ == "__main__":
    main()
