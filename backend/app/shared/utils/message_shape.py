"""What a text of the storefront uses: its parameters and its plural cases. A replacement must use the same."""

from typing import TypedDict

from app.shared.utils.message_compiler import Item, Linked, Listed, Named, compile_message


class MessageShape(TypedDict):
    params: list[str]
    pluralCases: int


def _token_of(item: Item) -> str | None:
    match item:
        case Named(key):
            return f"named:{key}"
        case Listed(index):
            return f"list:{'NaN' if index is None else index}"
        # `@:{name}` and `@:{0}` name a parameter, not another message.
        case Linked(Named() | Listed() as key):
            return _token_of(key)
        case Linked(key, modifier):
            return f"linked:{key}|{modifier}" if modifier else f"linked:{key}"
        case _:
            return None


def analyze_message(source: str) -> tuple[list[str], MessageShape]:
    """The compiler's errors, and the shape of the message as far as it could be read."""
    message = compile_message(source)
    tokens = {token for case in message.cases for item in case if (token := _token_of(item)) is not None}
    return message.errors, {"params": sorted(tokens), "pluralCases": len(message.cases)}


def same_shape(one: MessageShape, other: MessageShape) -> bool:
    """Whether two texts take the same parameters and have the same number of plural cases."""
    return one["pluralCases"] == other["pluralCases"] and one["params"] == other["params"]
