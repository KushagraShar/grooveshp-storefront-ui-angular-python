"""Answers a document that is a constant of the build, by the hash of its content."""

from starlette.responses import Response

from app.core.context import RequestContext


def answer_versioned_json(ctx: RequestContext, content_hash: str, json: str | bytes) -> Response:
    """The document, or a 304 for a client that has it already: until the next deploy, with the hash as the ETag."""
    etag = f'"{content_hash}"'
    headers = {"Cache-Control": "public, no-cache", "ETag": etag}
    if ctx.header("if-none-match") == etag:
        return Response(status_code=304, headers=headers)
    return Response(json, headers={**headers, "Content-Type": "application/json"})
