"""`/.well-known/**`: where a program finds the store's API, its sign-in and its skills.

A store without customer accounts has no authorization server to name: `app/middleware/customer_accounts.py` answers its
`oauth-protected-resource` with a 404.
"""

import hashlib
from typing import Any, Final
from urllib.parse import unquote

import orjson
from fastapi import APIRouter
from starlette.responses import Response

from app.core.context import Ctx, RequestContext
from app.core.exceptions import HttpError
from app.seo.agent_skills import AGENT_SKILLS
from app.seo.site import store_origin
from app.settings import get_settings

router = APIRouter(prefix="/.well-known")

_SCOPES: Final = ["openid", "profile", "email", "orders:read", "loyalty:read", "favourites:read"]


def _document(content: bytes, media_type: str = "application/json") -> Response:
    return Response(content, media_type=media_type, headers={"cache-control": "public, max-age=3600"})


def _store_name(ctx: RequestContext) -> str:
    return (ctx.tenant or {}).get("storeName") or get_settings().public_app_title


@router.get("/api-catalog")
async def api_catalog(ctx: Ctx) -> Response:
    """The description of the store's API (RFC 9727)."""
    origin = store_origin(ctx)
    schema = f"{origin}/openapi/schema"
    links = {
        "anchor": f"{schema}.yml",
        "service-desc": [
            {"href": f"{schema}.yml", "type": "application/yaml"},
            {"href": f"{schema}.json", "type": "application/json"},
        ],
        "service-doc": [{"href": f"{origin}/llms.txt", "type": "text/plain"}],
    }
    return _document(orjson.dumps({"linkset": [links]}), "application/linkset+json")


def _protected_resource(ctx: RequestContext, path: str) -> Response:
    """The metadata of a protected resource (RFC 9728).

    The resource must be on the origin that serves its metadata, so it is the storefront's address; the authorization
    server is the store's own Django (`TenantConfig.apiDomain`).
    """
    origin = store_origin(ctx)
    api_domain = (ctx.tenant or {}).get("apiDomain")
    metadata: dict[str, Any] = {
        "resource": f"{origin}{path}",
        "authorization_servers": [f"https://{api_domain}" if api_domain else get_settings().public_django_url],
        "bearer_methods_supported": ["header"],
        "resource_documentation": f"{origin}/llms.txt",
        "scopes_supported": _SCOPES,
    }
    return _document(orjson.dumps(metadata))


@router.get("/oauth-protected-resource")
async def oauth_protected_resource(ctx: Ctx) -> Response:
    return _protected_resource(ctx, "")


@router.get("/oauth-protected-resource/mcp")
async def oauth_protected_resource_mcp(ctx: Ctx) -> Response:
    """The form an MCP client derives from the endpoint `/mcp`, which the agent gateway serves on this host."""
    return _protected_resource(ctx, "/mcp")


@router.get("/agent-skills/index.json")
async def agent_skills(ctx: Ctx) -> Response:
    store, origin = _store_name(ctx), store_origin(ctx)
    skills = [
        {
            "name": skill.name,
            "type": skill.type,
            "description": skill.description_for(store),
            "url": f"{origin}{skill.path}",
            "sha256": hashlib.sha256(skill.body_for(store, origin).encode()).hexdigest(),
        }
        for skill in AGENT_SKILLS.values()
    ]
    return _document(orjson.dumps({"$schema": "https://agentskills.io/schemas/v0.2.0.json", "skills": skills}))


@router.get("/agent-skills/{name}/skill")
async def agent_skill(ctx: Ctx, name: str) -> Response:
    skill = AGENT_SKILLS.get(unquote(name))
    if skill is None:
        raise HttpError(404, status_text="Skill not found")
    return _document(skill.body_for(_store_name(ctx), store_origin(ctx)).encode(), "text/markdown; charset=utf-8")
