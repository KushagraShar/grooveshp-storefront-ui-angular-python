"""Runs the server: `python -m app`."""

from typing import Final

import uvicorn

from app.settings import get_settings

# Longer than a proxy keeps an idle connection of its own: with uvicorn's 5 s it sends requests into one just closed.
_KEEP_ALIVE_S: Final = 75

if __name__ == "__main__":
    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        timeout_keep_alive=_KEEP_ALIVE_S,
        # A request is logged once, by the gateway, with what was learned on its way.
        access_log=False,
        # Who the visitor is and by which scheme they came is read off the headers in one place, `RequestContext`.
        proxy_headers=False,
        server_header=False,
    )
