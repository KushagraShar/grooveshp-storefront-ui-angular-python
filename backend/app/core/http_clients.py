"""The connection pools of this server's outgoing calls (`server/utils/djangoAgent.ts`).

Django's have no response time-outs of their own: the fetcher bounds each call by what it is, and one number here would
cut off an order as early as a read. What a page reads has connections to itself: a hundred writes that Django does not
answer hold theirs for two minutes, and every page would queue behind them.
"""

from http.cookiejar import CookieJar, DefaultCookiePolicy
from typing import Final

import httpx

_CONNECT_TIMEOUT_S: Final = 10
_LIMITS: Final = httpx.Limits(max_connections=100, max_keepalive_connections=100, keepalive_expiry=30)


class HttpClients:
    """One pool per kind of call, opened at the first and closed with the server."""

    def __init__(self) -> None:
        unbounded = httpx.Timeout(None, connect=_CONNECT_TIMEOUT_S)
        self.page_reads = self._client(unbounded)
        self.django = self._client(unbounded)
        # A file is scanned for up to 30 s before Django answers.
        self.uploads = self._client(httpx.Timeout(120, connect=_CONNECT_TIMEOUT_S))
        # The Angular SSR server, which bounds its own reads.
        self.ssr = self._client(httpx.Timeout(30, connect=2))
        # Any other host.
        self.others = self._client(httpx.Timeout(15, connect=_CONNECT_TIMEOUT_S), follow_redirects=True)

    @staticmethod
    def _client(timeout: httpx.Timeout, *, follow_redirects: bool = False) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            timeout=timeout,
            limits=_LIMITS,
            follow_redirects=follow_redirects,
            trust_env=False,
            headers={"User-Agent": "storefront-server"},
            # Kept by nobody: all visitors' calls share the client, and one's `sessionid` would go out with the next's.
            cookies=CookieJar(DefaultCookiePolicy(allowed_domains=[])),
        )

    async def close(self) -> None:
        for client in (self.page_reads, self.django, self.uploads, self.ssr, self.others):
            await client.aclose()


_clients: HttpClients | None = None


def http_clients() -> HttpClients:
    global _clients
    if _clients is None:
        _clients = HttpClients()
    return _clients


async def close_http_clients() -> None:
    global _clients
    if _clients is not None:
        await _clients.close()
        _clients = None
