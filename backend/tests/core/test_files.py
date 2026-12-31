"""What is drawn or read from disk: the build's files, the storefront's resized pictures, the icons."""

import gzip
import io
from pathlib import Path

import httpx
import pytest
import respx
from PIL import Image

from app.api.icons import icons_of
from app.core.exceptions import HttpError
from app.gateway.static_files import StaticFiles
from app.main import app
from app.routes.images import Operations, parse_operations
from app.settings import Settings
from tests.core.site import Upstreams, Visitor

IMMUTABLE = "public, max-age=31536000, immutable"
YEAR = "public, max-age=31536000"


@pytest.fixture
def build(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> Path:
    """The browser's part of a build, which the server has indexed as it started."""
    root = settings.browser_dir
    files = {
        "main-ABC.js": b"console.log(1)" * 100,
        "styles-ABC.css": b"a{}",
        "push-sw.js": b"self",
        "img/logo.txt": b"logo",
        "platform-favicon/favicon.svg": b"<svg/>",
        "maps/fonts/a.pbf": b"glyphs",
        "index.csr.html": b"<html></html>",
        "data.json": b"{}",
    }
    for name, content in files.items():
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        (root / name).write_bytes(content)
    (root / "main-ABC.js.gz").write_bytes(gzip.compress(files["main-ABC.js"]))
    monkeypatch.setattr(app, "_files", StaticFiles())
    return root


# --- the build's files ---


@pytest.mark.parametrize(
    ("path", "caching", "content_type"),
    [
        ("/main-ABC.js", IMMUTABLE, "text/javascript; charset=utf-8"),
        ("/styles-ABC.css", IMMUTABLE, "text/css; charset=utf-8"),
        ("/maps/fonts/a.pbf", IMMUTABLE, "application/x-protobuf"),
        ("/img/logo.txt", YEAR, "text/plain; charset=utf-8"),
        ("/platform-favicon/favicon.svg", YEAR, "image/svg+xml"),
        ("/push-sw.js", "no-cache", "text/javascript; charset=utf-8"),
        ("/data.json", None, "application/json"),
        ("/openapi/schema.yml", "public, max-age=3600, immutable", "text/yaml; charset=utf-8"),
    ],
)
async def test_a_file_says_how_long_it_may_be_kept(
    visitor: Visitor, site: Upstreams, build: Path, path: str, caching: str | None, content_type: str
) -> None:
    response = await visitor.get(path, host="nobody.test")
    assert response.status_code == 200
    assert response.headers.get("cache-control") == caching
    assert response.headers["content-type"] == content_type
    # The same for every store: nobody looks one up.
    assert site.lookups == []


async def test_scripts_and_styles_may_be_drawn_into_another_origin(visitor: Visitor, build: Path) -> None:
    assert (await visitor.get("/main-ABC.js")).headers["access-control-allow-origin"] == "*"
    assert "access-control-allow-origin" not in (await visitor.get("/platform-favicon/favicon.svg")).headers


async def test_the_push_worker_is_kept_at_no_edge(visitor: Visitor, build: Path) -> None:
    assert (await visitor.get("/push-sw.js")).headers["cloudflare-cdn-cache-control"] == "no-store"


async def test_a_compressed_copy_goes_to_who_takes_it(visitor: Visitor, build: Path) -> None:
    packed = await visitor.get("/main-ABC.js", headers={"accept-encoding": "br, gzip"})
    plain = await visitor.get("/main-ABC.js", headers={"accept-encoding": "identity"})
    assert (packed.headers["content-encoding"], packed.headers["vary"]) == ("gzip", "Accept-Encoding")
    assert "content-encoding" not in plain.headers
    assert packed.content == plain.content
    assert packed.headers["content-type"] == plain.headers["content-type"]


async def test_a_browser_that_has_the_file_is_told_so(visitor: Visitor, build: Path) -> None:
    etag = (await visitor.get("/styles-ABC.css")).headers["etag"]
    again = await visitor.get("/styles-ABC.css", headers={"if-none-match": etag})
    assert (again.status_code, again.content) == (304, b"")


@pytest.mark.parametrize("path", ["/index.csr.html", "/main-ABC.js.gz", "/../settings.py", "/openapi/../main.py"])
async def test_what_is_no_public_file_is_a_page(visitor: Visitor, site: Upstreams, build: Path, path: str) -> None:
    await visitor.get(path)
    assert len(site.renders) == 1


# --- resized pictures ---


@pytest.fixture
def pictures(build: Path) -> Path:
    Image.new("RGB", (400, 200), "red").save(build / "img" / "wide.png")
    half = Image.new("RGBA", (400, 200), (0, 0, 0, 0))
    half.paste((255, 0, 0, 255), (0, 0, 200, 200))
    half.save(build / "img" / "half.png")
    (build / "img" / "logo.svg").write_text("<svg xmlns='http://www.w3.org/2000/svg'/>", "utf-8")
    return build


def picture_of(response: httpx.Response) -> Image.Image:
    return Image.open(io.BytesIO(response.content))


@pytest.mark.parametrize(
    ("operations", "size", "picture_format"),
    [
        ("_", (400, 200), "PNG"),
        ("w_200", (200, 100), "PNG"),
        ("h_50", (100, 50), "PNG"),
        ("s_100x100", (100, 100), "PNG"),
        ("s_100x100&fit_inside", (100, 50), "PNG"),
        ("s_100x100&fit_outside", (200, 100), "PNG"),
        ("s_100x100,fit_contain,b_white", (100, 100), "PNG"),
        ("width_200&format_webp&quality_50", (200, 100), "WEBP"),
        ("w_200&f_avif", (200, 100), "AVIF"),
        ("w_200&f_jpg", (200, 100), "JPEG"),
        # Never enlarged: no address costs more than the picture it names.
        ("w_4000", (400, 200), "PNG"),
        ("s_4000x4000", (200, 200), "PNG"),
    ],
)
async def test_a_picture_is_drawn_as_asked(
    visitor: Visitor, pictures: Path, operations: str, size: tuple[int, int], picture_format: str
) -> None:
    response = await visitor.get(f"/_ipx/{operations}/img/wide.png")
    picture = picture_of(response)
    assert (response.status_code, picture.size, picture.format) == (200, size, picture_format)
    assert response.headers["content-type"] == f"image/{picture_format.lower()}"


async def test_a_picture_that_is_see_through_stays_so(visitor: Visitor, pictures: Path) -> None:
    webp = picture_of(await visitor.get("/_ipx/w_200&f_webp/img/half.png")).convert("RGBA")
    assert (webp.getpixel((190, 50))[3], webp.getpixel((10, 50))[3]) == (0, 255)  # type: ignore[index]
    jpeg = picture_of(await visitor.get("/_ipx/w_200&f_jpeg/img/half.png"))
    assert max(jpeg.getpixel((190, 50))) < 10  # type: ignore[arg-type]


async def test_a_picture_may_be_kept_for_good_and_runs_nothing(visitor: Visitor, pictures: Path) -> None:
    response = await visitor.get("/_ipx/w_200/img/wide.png", host="nobody.test")
    assert response.headers["cache-control"] == IMMUTABLE
    assert response.headers["content-security-policy"] == "default-src 'none'"
    assert response.headers["x-content-type-options"] == "nosniff"
    again = await visitor.get("/_ipx/w_200/img/wide.png", headers={"if-none-match": response.headers["etag"]})
    assert again.status_code == 304


async def test_a_vector_stays_one(visitor: Visitor, pictures: Path) -> None:
    response = await visitor.get("/_ipx/w_200&f_webp/img/logo.svg")
    assert (response.headers["content-type"], response.text[:4]) == ("image/svg+xml", "<svg")


@pytest.mark.parametrize(
    ("path", "status"),
    [
        ("w_200/img/gone.png", 404),
        ("w_200/..%2f..%2f..%2fsecret.png", 404),
        ("w_200/img/logo.txt", 400),
        ("w_0/img/wide.png", 400),
        ("w_abc/img/wide.png", 400),
        ("f_gif/img/wide.png", 400),
        ("fit_squash/img/wide.png", 400),
        ("q_101/img/wide.png", 400),
        ("blur_5/img/wide.png", 400),
        ("s_100x100&fit_contain&b_nocolor/img/wide.png", 400),
    ],
)
async def test_what_cannot_be_drawn_is_refused(visitor: Visitor, pictures: Path, path: str, status: int) -> None:
    assert (await visitor.get(f"/_ipx/{path}")).status_code == status


def test_reads_operations_as_ipx_does() -> None:
    assert parse_operations("w:320,h=200&b_ffffff") == Operations(width=320, height=200, background="#ffffff")
    assert parse_operations("s_64") == Operations(width=64, height=64)
    with pytest.raises(HttpError, match="Invalid image operation: sharpen"):
        parse_operations("sharpen_1")


# --- icons ---


async def test_an_icon_comes_from_this_servers_own_collections(visitor: Visitor, site: Upstreams) -> None:
    response = await visitor.get("/api/icons/lucide.json?icons=house,shopping-cart")
    collection = response.json()
    assert (collection["prefix"], set(collection["icons"])) == ("lucide", {"house", "shopping-cart"})
    assert (collection["width"], collection["height"]) == (24, 24)
    assert "<path" in collection["icons"]["house"]["body"]
    assert site.calls == []


def test_an_alias_brings_the_icon_it_leads_to() -> None:
    collection = {
        "prefix": "a",
        "icons": {"house": {"body": "1"}, "car": {"body": "2"}},
        "aliases": {"home": {"parent": "house"}, "main": {"parent": "home", "hFlip": True}, "loop": {"parent": "loop"}},
        "width": 24,
        "info": {"name": "A"},
    }
    assert icons_of(collection, ["main", "unknown", "loop"]) == {
        "prefix": "a",
        "icons": {"house": {"body": "1"}},
        "aliases": {"main": {"parent": "home", "hFlip": True}, "home": {"parent": "house"}, "loop": {"parent": "loop"}},
        "width": 24,
    }


@pytest.mark.parametrize("path", ["lucide.json", "lucide.json?icons=", "Lucide.json?icons=a", "lucide.json?icons=a/b"])
async def test_a_request_for_no_icon_is_refused(visitor: Visitor, path: str) -> None:
    assert (await visitor.get(f"/api/icons/{path}")).status_code == 400


@pytest.mark.parametrize(("answer", "status"), [(200, 200), (404, 404), (503, 500)])
async def test_any_other_collection_is_asked_of_iconify_by_the_server(
    visitor: Visitor, answer: int, status: int
) -> None:
    found = {"prefix": "solar", "icons": {"home": {"body": "1"}}}
    with respx.mock(assert_all_called=False) as router:
        router.get("http://backend.test/api/v1/tenant/resolve").respond(200, json=Upstreams().stores["shop.test"])
        iconify = router.get("https://api.iconify.design/solar.json").respond(answer, json=found)
        for _ in range(2):
            response = await visitor.get("/api/icons/solar.json?icons=home")
            assert response.status_code == status
        # Kept for a week, unless it failed.
        assert iconify.call_count == (1 if answer == 200 else 2)
        sent = iconify.calls[0].request
        assert dict(sent.url.params) == {"icons": "home"}
        assert not {"cookie", "referer", "x-internal-token", "x-forwarded-host"} & set(sent.headers)
