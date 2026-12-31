"""Generates `app/schemas/django.py` and `app/schemas/allauth.py` from the two OpenAPI documents in `openapi/`.

    python scripts/generate_schemas.py [--check]

`schema.json` is Django's own API (`schema.yml` says the same), `allauth-schema.yml` allauth's headless one. The models
must behave as the Zod schemas the Nuxt storefront validated with: unknown keys dropped, strict types, dates and
decimals left as the strings they are, and the same names (`zListProductQuery` is `ListProductQuery`). A generic
generator turns dates into `datetime` and renames keys, hence this one, which writes exactly those rules:

- an object is a `WireModel` class, a key that may be left out is `... | MISSING = MISSING`;
- an enumeration is a `Literal`, an array, a reference or a union a type alias;
- an operation gives `<Operation>Path`, `Query`, `Headers`, `Body` and `Response`;
- a key that is only written is in no model but the body's own `<Schema>Writable`.

`--check` fails when the files on disk differ from what the documents give (CI).
"""

import argparse
import re
import subprocess
import sys
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

BACKEND_DIR = Path(__file__).resolve().parent.parent
OPENAPI_DIR = BACKEND_DIR / "openapi"
SCHEMAS_DIR = BACKEND_DIR / "app" / "schemas"

type Json = dict[str, Any]
# A schema in the few terms the models are written in: `{"k": kind, ...}` with `opt`, `null` and `default` beside it.
type Node = dict[str, Any]

_METHODS = ("delete", "get", "patch", "post", "put")
_STRING_FORMATS = {"date-time": "datetime", "date": "date", "uuid": "uuid", "uri": "url", "email": "email"}


def pascal_case(name: str) -> str:
    """`AIBudget` -> `AiBudget`, `list_product` -> `ListProduct`, `2fa` -> `2Fa`: a run of capitals is one word."""
    words = re.findall(r"B2B|[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+|[0-9]+", name)
    return "".join(word[0].upper() + word[1:].lower() for word in words)


@dataclass
class Document:
    """One OpenAPI document and how its names are written."""

    path: Path
    schema_prefix: str = ""
    body_prefix: str = ""
    root: Json = field(default_factory=dict)
    _writables: dict[str, None] = field(default_factory=dict)

    def __post_init__(self) -> None:
        loader = getattr(yaml, "CSafeLoader", yaml.SafeLoader)
        self.root = yaml.load(self.path.read_text(encoding="utf-8"), Loader=loader)

    def schema_name(self, name: str) -> str:
        return pascal_case(f"{self.schema_prefix}{name}")

    def resolve(self, item: Json) -> Json:
        """What a `$ref` to a parameter, a body or an answer points at."""
        while "$ref" in item:
            target: Any = self.root
            for step in item["$ref"].removeprefix("#/").split("/"):
                target = target[step]
            item = target
        return item

    # --- schemas ---

    def node(self, schema: Json, *, writing: bool = False) -> Node:
        """A schema as a node, with whether it may be null and its default. `writing`: as a request sends it."""
        node = self._bare_node(schema, writing)
        if schema.get("nullable") and node["k"] not in ("null", "any"):
            node = {**node, "null": True}
        # A default beside a reference is not carried: the key is then one that may be left out.
        if "default" in schema and "allOf" not in schema:
            node = {**node, "default": schema["default"]}
        return node

    def _bare_node(self, schema: Json, writing: bool) -> Node:
        if "$ref" in schema:
            return self._reference(schema["$ref"].rsplit("/", 1)[-1], writing)
        if "allOf" in schema:
            return self._all_of(schema, writing)
        if "oneOf" in schema or "anyOf" in schema:
            return self._one_of(schema, writing)
        if "enum" in schema:
            values = [value for value in schema["enum"] if value is not None]
            return {"k": "enum", "v": values} if values else {"k": "null"}
        kind = schema.get("type") or ("object" if "properties" in schema else None)
        match kind:
            case "string":
                return self._string(schema)
            case "integer":
                return {"k": "bigint" if schema.get("format") == "int64" else "int", **_bounds(schema)}
            case "number":
                return {"k": "num", **_bounds(schema)}
            case "boolean":
                return {"k": "bool"}
            case "array":
                sizes = {name: schema[key] for key, name in (("minItems", "min"), ("maxItems", "max")) if key in schema}
                return {"k": "arr", "item": self.node(schema.get("items", {}), writing=writing), **sizes}
            case "object":
                return self._object(schema, writing)
        return {"k": "any"}

    def _reference(self, name: str, writing: bool) -> Node:
        if writing and len(self._scopes({"$ref": f"#/components/schemas/{name}"})) > 1:
            self._writables[name] = None
            return {"k": "ref", "name": f"{self.schema_name(name)}Writable"}
        return {"k": "ref", "name": self.schema_name(name)}

    def _scopes(self, schema: Json, seen: tuple[str, ...] = ()) -> set[str]:
        """Which kinds of keys a schema holds at any depth: `read` only, `write` only, or `both` ways."""
        if "$ref" in schema:
            name = schema["$ref"].rsplit("/", 1)[-1]
            return set() if name in seen else self._scopes(self.resolve(schema), (*seen, name))
        parts = [*schema.get("allOf", []), *schema.get("oneOf", []), *schema.get("anyOf", [])]
        parts += [schema["items"]] if "items" in schema else []
        scopes = {scope for part in parts for scope in self._scopes(part, seen)}
        for value in schema.get("properties", {}).values():
            if value.get("readOnly"):
                scopes.add("read")
            elif value.get("writeOnly"):
                scopes.add("write")
            else:
                scopes |= self._scopes(value, seen) or {"both"}
        return scopes

    @staticmethod
    def _string(schema: Json) -> Node:
        kind = _STRING_FORMATS.get(schema.get("format", ""), "str")
        sizes = {name: schema[key] for key, name in (("minLength", "min"), ("maxLength", "max")) if key in schema}
        pattern = {"re": schema["pattern"]} if "pattern" in schema else {}
        return {"k": kind, **sizes, **pattern}

    def _object(self, schema: Json, writing: bool) -> Node:
        properties = schema.get("properties")
        extra = schema.get("additionalProperties")
        if not properties:
            return {"k": "rec", "value": self.node(extra, writing=writing) if isinstance(extra, dict) else {"k": "any"}}
        required = set(schema.get("required", []))
        # A schema of nothing but written keys is the request's alone and keeps them under its own name.
        left_out = "readOnly" if writing or self._scopes(schema) == {"write"} else "writeOnly"
        fields: dict[str, Node] = {}
        for name, value in properties.items():
            if value.get(left_out):
                continue
            fields[name] = self.node(value, writing=writing)
            if name not in required and "default" not in fields[name]:
                fields[name] = {**fields[name], "opt": True}
        return {"k": "obj", "props": fields}

    def _all_of(self, schema: Json, writing: bool) -> Node:
        parts = [self.node(part, writing=writing) for part in schema["allOf"]]
        return parts[0] if len(parts) == 1 else {"k": "and", "of": parts}

    def _one_of(self, schema: Json, writing: bool) -> Node:
        options = schema.get("oneOf") or schema["anyOf"]
        nodes = [self.node(option, writing=writing) for option in options]
        if "properties" in schema:
            # The keys every alternative shares, beside what tells them apart (`required` alone).
            return {"k": "and", "of": [self._object(schema, writing), _union(nodes)]}
        tag = schema.get("discriminator")
        if tag:
            tags = {self.schema_name(ref.rsplit("/", 1)[-1]): value for value, ref in tag.get("mapping", {}).items()}
            nodes = [
                {"k": "extend", "base": node, "props": {tag["propertyName"]: {"k": "enum", "v": [tags[node["name"]]]}}}
                if node.get("name") in tags
                else node
                for node in nodes
            ]
        return _union(nodes)

    # --- what the document names ---

    def definitions(self) -> Iterator[tuple[str, Node, str]]:
        """Every name of the document with its node and its description."""
        components = self.root["components"]
        for name, schema in components["schemas"].items():
            yield self.schema_name(name), self.node(schema), schema.get("description", "")
        for name, body in components.get("requestBodies", {}).items():
            yield pascal_case(f"{self.body_prefix}{name}"), self._content(body) or {"k": "any"}, ""
        # Schema and operation may share a name (`VivaReturnLookupResponse`): the schema's is then the answer's too.
        taken = {self.schema_name(name) for name in components["schemas"]}
        for path, operations in self.root["paths"].items():
            for method in (name for name in operations if name in _METHODS):
                for definition in self._operation(path, method, operations[method]):
                    if definition[0] not in taken:
                        yield definition
        yield from self._written_definitions()

    def _written_definitions(self) -> Iterator[tuple[str, Node, str]]:
        """The `Writable` models the bodies named, and those that these name in turn."""
        done: set[str] = set()
        while pending := [name for name in self._writables if name not in done]:
            for name in pending:
                done.add(name)
                schema = self.root["components"]["schemas"][name]
                yield f"{self.schema_name(name)}Writable", self.node(schema, writing=True), "As a request sends it."

    def _operation(self, path: str, method: str, operation: Json) -> Iterator[tuple[str, Node, str]]:
        name = pascal_case(operation.get("operationId") or f"{method}_{path}")
        body = operation.get("requestBody")
        if body is not None:
            yield f"{name}Body", self._body(body), ""
        parameters = [self.resolve(parameter) for parameter in operation.get("parameters", [])]
        for where, suffix in (("path", "Path"), ("query", "Query"), ("header", "Headers")):
            fields = {
                parameter["name"]: self._parameter(parameter) for parameter in parameters if parameter["in"] == where
            }
            if fields:
                yield f"{name}{suffix}", {"k": "obj", "props": fields}, ""
        answer = self._answer(operation["responses"])
        if answer is not None:
            yield f"{name}Response", answer, ""

    def _parameter(self, parameter: Json) -> Node:
        node = self.node(parameter["schema"])
        return node if parameter.get("required") or "default" in node else {**node, "opt": True}

    def _body(self, body: Json) -> Node:
        if "$ref" in body:
            return {"k": "ref", "name": pascal_case(f"{self.body_prefix}{body['$ref'].rsplit('/', 1)[-1]}")}
        return self._content(body, writing=True) or {"k": "any"}

    def _content(self, holder: Json, *, writing: bool = False) -> Node | None:
        content = holder.get("content", {})
        chosen = content.get("application/json") or next(iter(content.values()), None)
        return self.node(chosen["schema"], writing=writing) if chosen and "schema" in chosen else None

    def _answer(self, responses: Json) -> Node | None:
        """What a successful answer holds: `void` for one without a body, a union where there is more than one."""
        nodes: list[Node] = []
        for status, response in responses.items():
            if not str(status).startswith("2"):
                continue
            found = self.resolve(response)
            node = self._content(found) if "content" in found else {"k": "void"}
            if node is not None and node not in nodes:
                nodes.append(node)
        return _union(nodes) if nodes else None


def _bounds(schema: Json) -> Node:
    bounds: Node = {}
    if "minimum" in schema:
        bounds["gt" if schema.get("exclusiveMinimum") else "gte"] = schema["minimum"]
    if "maximum" in schema:
        bounds["lt" if schema.get("exclusiveMaximum") else "lte"] = schema["maximum"]
    return bounds


def _union(nodes: list[Node]) -> Node:
    return nodes[0] if len(nodes) == 1 else {"k": "union", "of": nodes}


# --- the Python the nodes are written as ---

_HEADER = '''"""{title}

Written by `scripts/generate_schemas.py` from `openapi/{source}`: change the document, not this file.
"""

import re
from typing import Annotated, Any, Literal

from pydantic import Field

from app.schemas.base import MISSING, CoercedInt, Email, IsoDate, IsoDateTime, Opt, Url, Uuid, WireModel
'''
_SCALARS = {
    "str": "str",
    "int": "int",
    "bigint": "CoercedInt",
    "num": "float",
    "bool": "bool",
    "datetime": "IsoDateTime",
    "date": "IsoDate",
    "uuid": "Uuid",
    "url": "Url",
    "email": "Email",
    "any": "Any",
    "null": "None",
    "void": "None",
}
_BOUNDS = {"min": "min_length", "max": "max_length", "gt": "gt", "gte": "ge", "lt": "lt", "lte": "le"}
# Alternatives two of which may take one value: as in Zod, the first that does is the answer.
_STRUCTURES = ("obj", "extend", "and", "rec", "arr", "union")


def python_pattern(pattern: str) -> str:
    """A JavaScript pattern as the argument of `Field(pattern=...)`: `\\d` and `\\w` are ASCII there."""
    pattern = pattern.replace("\\d", "[0-9]").replace("[\\w", "[A-Za-z0-9_").replace("\\/", "/")
    # `$` is the very end in pydantic's own engine, so a guard against a final newline has nothing left to do.
    pattern = pattern.replace("(?!\\n)$", "$")
    if "(?!" in pattern:
        # Pydantic's engine has no lookahead; Python's takes a final newline at `$`.
        return f"re.compile({_raw(pattern.removesuffix('$') + chr(92) + 'Z')})"
    return _raw(pattern)


def _raw(text: str) -> str:
    return f'r"{text}"' if '"' not in text else repr(text)


def _refs(node: Node) -> Iterator[str]:
    if node["k"] == "ref":
        yield node["name"]
    children = [*node.get("of", []), *node.get("props", {}).values()]
    children += [node[key] for key in ("item", "value", "base") if key in node]
    for child in children:
        yield from _refs(child)


class ModelWriter:
    """Writes the definitions of a document, each after those it refers to."""

    def __init__(self, document: Document) -> None:
        definitions = list(document.definitions())
        self._nodes = {name: node for name, node, _ in definitions}
        self._notes = {name: note for name, _, note in definitions}
        self._lines: list[str] = []
        self._written: set[str] = set()
        self._open: list[str] = []

    def source(self, header: str) -> str:
        for name in self._nodes:
            self._define(name)
        return header + "\n" + "\n".join(self._lines) + "\n"

    def _define(self, name: str) -> None:
        if name in self._written or name in self._open:
            return
        self._open.append(name)
        node = self._nodes[name]
        for ref in _refs(node):
            self._define(ref)
        if node["k"] in ("obj", "extend", "and"):
            text = self._structure(name, node, self._notes[name])
            if text != name:
                self._lines.append(f"{name} = {text}")
        elif name in _refs(node):
            self._lines.append(f"type {name} = {self._type(name, node)}")
        else:
            self._lines.append(f"{name} = {self._type(name, node)}")
        self._open.pop()
        self._written.add(name)

    def _structure(self, name: str, node: Node, note: str = "") -> str:
        """Writes the class or classes of an object and says how to name it."""
        match node["k"]:
            case "obj":
                self._class(name, ["WireModel"], node["props"], note)
            case "extend":
                self._class(name, [self._type(name, node["base"])], node["props"], note)
            case "and":
                return self._intersection(name, node["of"], note)
        return name

    def _intersection(self, name: str, parts: list[Node], note: str) -> str:
        """Every part must hold: one class of all the parts, or one for each alternative of a part."""
        for at, part in enumerate(parts):
            if part["k"] == "union":
                rest = [*parts[:at], *parts[at + 1 :]]
                options = [
                    self._intersection(f"{name}{number}", [*rest, option], note)
                    for number, option in enumerate(part["of"], start=1)
                ]
                return _alternatives(options, ordered=True)
        bases = [self._type(name, part) for part in parts if part["k"] == "ref"]
        fields = {key: value for part in parts if part["k"] == "obj" for key, value in part["props"].items()}
        self._class(name, bases or ["WireModel"], fields, note)
        return name

    def _class(self, name: str, bases: list[str], fields: dict[str, Node], note: str) -> None:
        body = [self._field(name, key, node) for key, node in fields.items()]
        first = re.sub(r"\s+", " ", note.split("\n\n")[0]).strip().replace("\\", "\\\\").replace('"', "'")
        doc = [f'    """{first}"""\n'] if first else []
        self._lines.append(f"\nclass {name}({', '.join(bases)}):\n" + "\n".join([*doc, *(body or ["    pass"])]) + "\n")

    def _field(self, owner: str, key: str, node: Node) -> str:
        kind = self._type(f"{owner}{pascal_case(key)}", node)
        if node.get("opt") and "default" not in node:
            kind = f"Opt[{kind}]"
        # A schema still being written further up the stack is only known by its name.
        if any(name in self._open and name not in self._written for name in _refs(node)):
            kind = f'"{kind}"'
        default = repr(node["default"]) if "default" in node else "MISSING" if node.get("opt") else None
        if key.isidentifier():
            return f"    {key}: {kind}" + (f" = {default}" if default is not None else "")
        default = f"{default}, " if default is not None else ""
        return f'    {key.lower().replace("-", "_")}: {kind} = Field({default}alias="{key}")'

    def _type(self, name: str, node: Node) -> str:
        """The annotation of a node; `name` is what a class of its own would be called."""
        kind = self._bare_type(name, node)
        return f"{kind} | None" if node.get("null") and kind != "Any" else kind

    def _bare_type(self, name: str, node: Node) -> str:
        match node["k"]:
            case "ref":
                return node["name"]
            case "enum":
                return f"Literal[{', '.join(repr(value) for value in node['v'])}]"
            case "arr":
                return self._constrained(f"list[{self._type(f'{name}Item', node['item'])}]", node)
            case "rec":
                return f"dict[str, {self._type(f'{name}Value', node['value'])}]"
            case "union":
                options = [self._type(f"{name}{at}", option) for at, option in enumerate(node["of"], start=1)]
                return _alternatives(options, ordered=any(self._is_structure(option) for option in node["of"]))
            case "obj" | "extend" | "and":
                return self._structure(name, node)
        return self._constrained(_SCALARS[node["k"]], node)

    def _is_structure(self, node: Node) -> bool:
        if node["k"] == "ref":
            return node["name"] in self._open or self._is_structure(self._nodes[node["name"]])
        return node["k"] in _STRUCTURES

    @staticmethod
    def _constrained(kind: str, node: Node) -> str:
        limits = [f"{argument}={node[key]}" for key, argument in _BOUNDS.items() if key in node]
        limits += [f"pattern={python_pattern(node['re'])}"] if "re" in node else []
        return f"Annotated[{kind}, Field({', '.join(limits)})]" if limits else kind


def _alternatives(options: list[str], *, ordered: bool) -> str:
    options = list(dict.fromkeys(options))
    joined = " | ".join(options)
    several = len([option for option in options if option != "None"]) > 1
    return f'Annotated[{joined}, Field(union_mode="left_to_right")]' if ordered and several else joined


DJANGO = Document(OPENAPI_DIR / "schema.json")
ALLAUTH = Document(OPENAPI_DIR / "allauth-schema.yml", schema_prefix="AllAuth", body_prefix="AllAuthRequest")
_TITLES = {"django": "The models of Django's API.", "allauth": "The models of allauth's headless API."}


def written(name: str, document: Document) -> str:
    """The module of a document, formatted."""
    source = ModelWriter(document).source(_HEADER.format(title=_TITLES[name], source=document.path.name))
    formatter = [sys.executable, "-m", "ruff"]
    options = ["--stdin-filename", str(SCHEMAS_DIR / f"{name}.py"), "-"]
    for step in ([*formatter, "check", "--select", "F401", "--fix", "--quiet"], [*formatter, "format"]):
        done = subprocess.run([*step, *options], input=source, capture_output=True, encoding="utf-8", check=True)
        source = done.stdout
    return source


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="fail when a module on disk is out of date")
    check = parser.parse_args().check
    outdated = []
    for name, document in (("django", DJANGO), ("allauth", ALLAUTH)):
        target = SCHEMAS_DIR / f"{name}.py"
        source = written(name, document)
        if check:
            outdated += [] if target.read_text(encoding="utf-8") == source else [target.name]
        else:
            target.write_text(source, encoding="utf-8", newline="\n")
    if outdated:
        print(f"Out of date: {', '.join(outdated)}. Run scripts/generate_schemas.py.")
    return len(outdated)


if __name__ == "__main__":
    raise SystemExit(main())
