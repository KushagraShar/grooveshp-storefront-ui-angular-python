"""The small rules on a page's name, its address and its texts agree with the original over every name there is."""

from app.builder.trail import page_takes_trail
from app.shared.theme.design import resolve_design
from app.shared.utils.builder_editor import (
    builder_document_is_private,
    builder_document_outlet,
    builder_document_path,
    builder_document_record,
    has_builder_canvas_marker,
    is_builder_editor_path,
    is_builder_share_path,
    is_page_document,
)
from app.shared.utils.custom_page_slug import is_custom_page_slug
from app.shared.utils.entity_paths import RECORD_ROUTES, content_page_path, page_path
from app.shared.utils.gated_routes import blocked_feature_paths, is_feature_path_blocked
from app.shared.utils.private_preview import private_preview_of, private_preview_path
from app.shared.utils.section_groups import group_accepts, group_anchor
from app.shared.utils.static_layout_routes import (
    is_static_layout_page_type,
    layout_refuses_actions,
    static_layout_address,
)
from app.shared.utils.translations import has_visible_content, has_visible_word
from tests.content.golden import golden

RULES = golden("rules")


def test_page_types() -> None:
    for layout in RULES["layouts"]:
        name = layout["name"]
        assert is_static_layout_page_type(name) == layout["isStatic"], name
        assert list(layout_refuses_actions(name)) == layout["refuses"], name
        assert (static_layout_address(name) if layout["isStatic"] else None) == layout["address"], name
        assert page_path(name) == layout["path"], name
        assert page_takes_trail(name, "volt") == layout["trail"]["volt"], name
        assert page_takes_trail(name, None) == layout["trail"]["own"], name


def test_document_keys() -> None:
    for document in RULES["keys"]:
        key = document["key"]
        assert is_page_document(key) == document["isPage"], key
        assert builder_document_path(key) == document["path"], key
        assert builder_document_record(key) == document["record"], key
        assert builder_document_outlet(key) == document["outlet"], key
        assert builder_document_is_private(key) == document["isPrivate"], key
    assert {kind: list(routes) for kind, routes in RECORD_ROUTES.items()} == RULES["recordRoutes"]


def test_slugs() -> None:
    for case in RULES["slugs"]:
        assert is_custom_page_slug(case["slug"]) == case["isCustom"], case["slug"]
        if case["contentPath"] is not None:
            assert content_page_path(case["slug"]) == case["contentPath"]


def test_surfaces() -> None:
    for case in RULES["surfaces"]:
        assert is_builder_editor_path(case["path"]) == (case["surface"] == "editor"), case["path"]
        assert is_builder_share_path(case["path"]) == (case["surface"] == "share"), case["path"]
        assert has_builder_canvas_marker(case["path"]) == case["marker"], case["path"]
        assert private_preview_of(case["path"]) == case["preview"], case["path"]
    for preview in RULES["previews"]:
        assert private_preview_path(preview["name"]) == preview["path"]


def test_section_groups() -> None:
    for group in RULES["groups"]:
        assert group_anchor(group["name"]) == group["anchor"]
        assert list(group_accepts(group["name"])) == group["accepts"]


def test_gated_routes() -> None:
    for store in RULES["gated"]:
        blocked = blocked_feature_paths(store["tenant"])
        assert blocked == set(store["blocked"])
        for case in store["paths"]:
            assert is_feature_path_blocked(case["path"], blocked) == case["isBlocked"], case["path"]


def test_designs() -> None:
    for case in RULES["designs"]:
        assert resolve_design(case["schema"]) == case["design"]


def test_visible_texts() -> None:
    for case in RULES["html"]:
        assert has_visible_content(case["html"]) == case["visible"], case["html"]
    for case in RULES["words"]:
        assert has_visible_word(case["word"]) == case["visible"], case["word"]
