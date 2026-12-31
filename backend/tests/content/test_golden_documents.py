"""A stored document goes through the same steps to the same props as in the original."""

from dataclasses import asdict
from typing import Any

import pytest

from app.builder.actions import action_available, page_takes_action, without_refused_actions
from app.builder.data import (
    DataIssue,
    DataPlan,
    DataResolution,
    DataSite,
    QueryAnswer,
    apply_data,
    data_sites,
    plan_data,
)
from app.builder.definitions import builder_blocks
from app.builder.document import NodeSkip, parse_document
from app.builder.icons import resolve_icons
from app.builder.links import LinkTargets, collect_link_refs, resolve_links
from app.builder.navigation import navigation_items
from app.builder.props import section_props
from app.builder.trail import with_placed_trail
from app.builder.upgrade import BlockUpgradeError, upgrade_node
from app.builder.windows import openable_windows, without_lost_windows
from tests.content.golden import golden

DOCUMENTS = golden("documents")
ELEMENTS = golden("elements")
UPGRADES = golden("upgrades")


def case_name(case: dict[str, Any]) -> str:
    return case["name"]


def skip_of(skip: NodeSkip) -> dict[str, Any]:
    return {name: value for name, value in asdict(skip).items() if value is not None}


def site_of(site: DataSite) -> dict[str, Any]:
    return {
        "nodePath": list(site.node_path),
        "pointer": site.pointer,
        "declaration": site.declaration,
        "value": site.value,
    }


def issue_of(issue: DataIssue) -> dict[str, Any]:
    return {
        "nodePath": list(issue.node_path),
        "pointer": issue.pointer,
        "declaration": issue.declaration,
        "status": issue.status,
    }


def plan_of(plan: DataPlan) -> dict[str, Any]:
    return {"ids": plan.ids, "queries": [asdict(query) for query in plan.queries.values()]}


def resolution_of(answers: dict[str, Any]) -> DataResolution:
    return DataResolution(
        records={
            kind: entries if entries == "failed" else dict(entries) for kind, entries in answers["records"].items()
        },
        queries={key: answer if answer == "failed" else QueryAnswer(**answer) for key, answer in answers["queries"]},
    )


def targets_of(targets: dict[str, Any]) -> LinkTargets:
    return LinkTargets(
        slugs={kind: dict(entries) for kind, entries in targets["slugs"].items()},
        pages=frozenset(targets["pages"]),
        content_pages=frozenset(targets["contentPages"]),
        blocked=frozenset(targets["blocked"]),
    )


@pytest.mark.parametrize("case", DOCUMENTS, ids=case_name)
def test_document_steps(case: dict[str, Any]) -> None:
    registry = builder_blocks()

    def feature_on(feature: str) -> bool:
        return feature not in case["off"]

    skips: list[NodeSkip] = []
    parsed = parse_document(case["raw"], case["kind"], registry, feature_on=feature_on, on_skip=skips.append)
    assert [skip_of(skip) for skip in skips] == case["skips"]
    assert parsed == case["parsed"]

    drawn, drawings = resolve_icons(parsed, registry)
    assert drawn == case["drawn"]
    assert drawings == case["drawings"]

    offered = without_refused_actions(
        drawn, registry, lambda action: action_available(action, feature_on) and page_takes_action(case["name"], action)
    )
    assert offered == case["offered"]

    sites = data_sites(offered, registry)
    assert [site_of(site) for site in sites] == case["sites"]
    plan = plan_data(sites)
    assert plan_of(plan) == case["plan"]

    resolution = resolution_of(case["resolution"])
    applied, issues = apply_data(offered, registry, resolution)
    assert applied == case["applied"]["document"]
    assert [issue_of(issue) for issue in issues] == case["applied"]["issues"]
    kept, kept_issues = apply_data(offered, registry, resolution, keep_hidden=True)
    assert kept == case["kept"]["document"]
    assert [issue_of(issue) for issue in kept_issues] == case["kept"]["issues"]

    assert collect_link_refs(applied, registry) == case["refs"]
    linked = resolve_links(applied, targets_of(case["targets"]), registry)
    assert linked == case["linked"]
    assert openable_windows(linked) == set(case["windows"])
    final = without_lost_windows(linked, registry)
    assert final == case["final"]

    assert navigation_items(final, registry) == case["navigation"]
    props = {node_id: section_props(final["sections"][node_id], node_id, registry) for node_id in final["order"]}
    assert props == case["props"]
    assert with_placed_trail(final) == case["trailed"]


@pytest.mark.parametrize("case", ELEMENTS, ids=range(len(ELEMENTS)))
def test_elements(case: dict[str, Any]) -> None:
    registry, document = builder_blocks(), case["document"]
    assert openable_windows(document) == set(case["windows"])
    assert without_lost_windows(document, registry) == case["kept"]
    assert with_placed_trail(document) == case["trailed"]

    def offered(action: str) -> bool:
        return action_available(action, lambda name: name not in case["off"]) and page_takes_action(
            case["name"], action
        )

    assert without_refused_actions(document, registry, offered) == case["offered"]


@pytest.mark.parametrize("case", UPGRADES, ids=case_name)
def test_upgrades(case: dict[str, Any]) -> None:
    definition = builder_blocks()[case["type"]]
    if "error" in case:
        with pytest.raises(BlockUpgradeError) as raised:
            upgrade_node(case["before"], definition, case["id"])
        assert {"code": raised.value.code, "message": str(raised.value)} == case["error"]
    else:
        assert upgrade_node(case["before"], definition, case["id"]) == case["after"]
