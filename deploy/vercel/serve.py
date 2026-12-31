"""The whole shop in one container, as `Dockerfile` starts it.

Vercel sends every request to `PORT`, where the storefront's own server listens. The render server and the data service
listen to this machine alone.
"""

import os
import secrets
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Final

import uvicorn
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

DATA: Final = "http://127.0.0.1:8900"
RENDER: Final = "http://127.0.0.1:4000"
START_S: Final = 60
# Longer than Vercel's proxy keeps an idle connection of its own.
KEEP_ALIVE_S: Final = 75
PICTURES: Final = ("/media_stream-image/", "/media/demo/")


def settings(port: int) -> dict[str, str]:
    """The storefront's settings (`backend/.env.example` explains each); one that is set already stays."""
    domain = os.environ.get("SITE_DOMAIN") or os.environ.get("VERCEL_PROJECT_PRODUCTION_URL")
    address = f"https://{domain}" if domain else f"http://localhost:{port}".removesuffix(":80")
    return {
        "SSR_ORIGIN": RENDER,
        "SSR_SECRET": secrets.token_urlsafe(32),
        # Set it where more than one copy of the shop runs: they read each other's sessions.
        "APP_SECRET": secrets.token_urlsafe(32),
        "CACHE_PURGE_TOKEN": secrets.token_urlsafe(32),
        "API_BASE_URL": f"{DATA}/api/v1",
        "DJANGO_URL": DATA,
        "MEDIA_STREAM_PATH": f"{DATA}/media_stream-image",
        # There is no chat here, and the demo store does not offer one.
        "AGENT_GATEWAY_URL": f"{DATA}/chat",
        "CACHE_BASE": "memory",
        "PUBLIC_ENVIRONMENT": "demo",
        "PUBLIC_BASE_URL": address,
        "PUBLIC_I18N_BASE_URL": address,
        "PUBLIC_DJANGO_HOST_NAME": address.partition("://")[2],
        "PUBLIC_DJANGO_URL": address,
        "PUBLIC_MEDIA_STREAM_ORIGIN": address,
        "PUBLIC_MEDIA_STREAM_PATH": f"{address}/media_stream-image",
        "PUBLIC_STATIC_ORIGIN": address,
        "SITE_NAME": "GrooveShop",
        "SITE_URL": address,
        # The render server's own.
        "SSR_HOST": "127.0.0.1",
        "SSR_PORT": RENDER.rpartition(":")[2],
        "API_GATEWAY_ORIGIN": f"http://127.0.0.1:{port}",
    }


class Site:
    """The storefront, and beside it the photographs, which the platform has a service of its own for."""

    def __init__(self, storefront: ASGIApp, data: ASGIApp) -> None:
        self.storefront = storefront
        self.data = data

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.storefront(scope, receive, send)
            return

        async def answer(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                # Vercel's network keeps what never changes, and nothing else: an answer may depend on a cookie.
                lasting = "immutable" in headers.get("cache-control", "")
                headers["Vercel-CDN-Cache-Control"] = "max-age=31536000" if lasting else "no-store"
                # Search engines are to find the shop itself, not this copy of its demo store.
                headers["X-Robots-Tag"] = "noindex, nofollow"
            await send(message)

        app = self.data if scope["path"].startswith(PICTURES) else self.storefront
        await app(scope, receive, answer)


def wait_for(address: str) -> None:
    end = time.monotonic() + START_S
    while time.monotonic() < end:
        try:
            with urllib.request.urlopen(address, timeout=5):
                return
        except urllib.error.HTTPError:
            return
        except OSError:
            time.sleep(0.05)
    sys.exit(f"No answer from {address}")


def main() -> None:
    port = int(os.environ.get("PORT", "80"))
    for name, value in settings(port).items():
        os.environ.setdefault(name, value)
    render_server = Path(os.environ["FRONTEND_DIST"]) / "server" / "server.mjs"
    # First, since it starts beside Python's imports.
    render = subprocess.Popen(["node", str(render_server)])

    # The storefront reads its settings when it is imported.
    from app.main import app as storefront

    from demo_store.main import app as data

    # In a thread, not in a process of its own: it starts faster and takes less memory.
    service = uvicorn.Server(uvicorn.Config(data, port=int(DATA.rpartition(":")[2]), access_log=False))
    threading.Thread(target=service.run, daemon=True).start()
    threading.Thread(target=lambda: os._exit(render.wait() or 1), daemon=True).start()
    wait_for(f"{DATA}/api/v1/pay_way")
    wait_for(f"{RENDER}/_health")
    try:
        # As `python -m app` runs it. No visitor gets through before all three are ready.
        uvicorn.run(
            Site(storefront, data),
            host="0.0.0.0",
            port=port,
            timeout_keep_alive=KEEP_ALIVE_S,
            access_log=False,
            proxy_headers=False,
            server_header=False,
        )
    finally:
        render.terminate()


if __name__ == "__main__":
    main()
