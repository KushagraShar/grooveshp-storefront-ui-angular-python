"""Reads the declarations of an inline `style`."""


def split_declarations(style: str) -> list[str]:
    """The declarations of `style`, split on the semicolons that end one: not those inside a string or a `url(...)`."""
    declarations: list[str] = []
    depth, quote, start, index = 0, "", 0, 0
    while index < len(style):
        character = style[index]
        if quote:
            if character == "\\":
                index += 1
            elif character == quote:
                quote = ""
        elif character in "\"'":
            quote = character
        elif character == "(":
            depth += 1
        elif character == ")":
            depth = max(0, depth - 1)
        elif character == ";" and depth == 0:
            declarations.append(style[start:index])
            start = index + 1
        index += 1
    declarations.append(style[start:])
    return [declaration.strip() for declaration in declarations if declaration.strip()]


def without_style_comments(style: str) -> str:
    """`style` without its CSS comments, which a browser skips anywhere between tokens.

    A `/*` inside a string is text; an unclosed comment runs to the end, as a browser reads it.
    """
    if "/*" not in style:
        return style
    kept, quote, index = "", "", 0
    while index < len(style):
        character = style[index]
        if quote:
            if character == "\\":
                kept += style[index : index + 2]
                index += 2
                continue
            if character == quote:
                quote = ""
        elif character in "\"'":
            quote = character
        elif style.startswith("/*", index):
            end = style.find("*/", index + 2)
            if end == -1:
                break
            index = end + 2
            continue
        kept += character
        index += 1
    return kept
