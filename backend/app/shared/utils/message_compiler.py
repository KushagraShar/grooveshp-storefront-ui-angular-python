"""vue-i18n's message syntax (`@intlify/message-compiler` 11): what a text of the storefront compiles to, or why not.

A store-written text is refused here before it is stored, so this reads exactly what the browser's compiler reads:
the tokenizer and the parser follow the package's step by step, its error texts included. What only a renderer needs
(positions, code generation) is left out.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass, field
from enum import IntEnum
from typing import Final


class Token(IntEnum):
    TEXT = 0
    PIPE = 1
    BRACE_LEFT = 2
    BRACE_RIGHT = 3
    NAMED = 4
    LIST = 5
    LITERAL = 6
    LINKED_ALIAS = 7
    LINKED_DOT = 8
    LINKED_DELIMITER = 9
    LINKED_KEY = 10
    LINKED_MODIFIER = 11
    INVALID_PLACE = 12
    EOF = 13


@dataclass(frozen=True, slots=True)
class Named:
    """`{name}`"""

    key: str


@dataclass(frozen=True, slots=True)
class Listed:
    """`{0}`; without a number (`{-}`) the index is `None`"""

    index: int | None


@dataclass(frozen=True, slots=True)
class Plain:
    """Text, or a quoted literal (`{'@'}`)"""


@dataclass(frozen=True, slots=True)
class Linked:
    """`@:key`, `@.modifier:key`, `@:{name}`"""

    key: str | Named | Listed
    modifier: str | None = None


type Item = Named | Listed | Plain | Linked


@dataclass(slots=True)
class CompiledMessage:
    """A message's plural cases (one, for a message without `|`), each a list of what stands in it."""

    cases: list[list[Item]]
    errors: list[str] = field(default_factory=list)


_SPACE: Final = " "
_TAB: Final = "\t"
_LF: Final = "\n"
_IDEOGRAPHIC_SPACE: Final = "\u3000"
_LINE_SEPARATORS: Final = ("\u2028", "\u2029")
_END: Final = ""
_PLACEHOLDER_VALUES: Final = (Token.NAMED, Token.LIST, Token.LITERAL)
_LINKED_PARTS: Final = (Token.LINKED_ALIAS, Token.LINKED_DOT, Token.LINKED_MODIFIER, Token.LINKED_DELIMITER)
_CAPTION_MAX: Final = 10

_is_identifier_start = re.compile(r"[a-zA-Z_]").match
_is_identifier = re.compile(r"[a-zA-Z0-9_$]").match
_is_named_identifier = re.compile(r"[a-zA-Z0-9_$-]").match
_is_digit = re.compile(r"[0-9]").match
_is_hex_digit = re.compile(r"[0-9a-fA-F]").match


class _Scanner:
    """The source one character at a time, any line end read as `\\n`; the end of it is the empty string."""

    def __init__(self, source: str) -> None:
        self._source = source
        self.index = 0
        self._peeked = 0

    def _raw(self, index: int) -> str:
        return self._source[index] if index < len(self._source) else _END

    def _is_crlf(self, index: int) -> bool:
        return self._raw(index) == "\r" and self._raw(index + 1) == _LF

    def _at(self, index: int) -> str:
        return _LF if self._is_crlf(index) or self._raw(index) in _LINE_SEPARATORS else self._raw(index)

    def current(self) -> str:
        return self._at(self.index)

    def peeked(self) -> str:
        return self._at(self.index + self._peeked)

    def next(self) -> None:
        self._peeked = 0
        self.index += 2 if self._is_crlf(self.index) else 1

    def peek(self) -> str:
        self._peeked += 2 if self._is_crlf(self.index + self._peeked) else 1
        return self._raw(self.index + self._peeked)

    def reset_peek(self) -> None:
        self._peeked = 0

    def skip_to_peek(self) -> None:
        target = self.index + self._peeked
        while self.index < target:
            self.next()
        self._peeked = 0


type _Value = tuple[Token, str | None]


class _Tokenizer:
    def __init__(self, source: str, on_error: Callable[[str], None]) -> None:
        self._scanner = _Scanner(source)
        self._error = on_error
        self.current_type = Token.EOF
        self._brace_nest = 0
        self._in_linked = False

    @property
    def offset(self) -> int:
        return self._scanner.index

    def _token(self, kind: Token, value: str | None = None) -> _Value:
        self.current_type = kind
        return kind, value

    # --- looking ahead ---

    def _peek_spaces(self, *, in_placeholder: bool = False) -> None:
        while (char := self._scanner.peeked()) == _SPACE or char == _LF or (in_placeholder and char == _TAB):
            self._scanner.peek()

    def _skip_spaces(self, *, in_placeholder: bool = False) -> None:
        self._peek_spaces(in_placeholder=in_placeholder)
        self._scanner.skip_to_peek()

    def _ahead(self, holds: Callable[[str], object], *, in_placeholder: bool = False) -> bool:
        """Whether the next character after the spaces is one `holds` takes; nothing is consumed."""
        self._peek_spaces(in_placeholder=in_placeholder)
        result = bool(holds(self._scanner.peeked()))
        self._scanner.reset_peek()
        return result

    def _is_list_start(self) -> bool:
        def starts_number(char: str) -> object:
            return _is_digit(self._scanner.peek() if char == "-" else char)

        return self._ahead(starts_number, in_placeholder=True)

    def _is_plural_start(self) -> bool:
        return self._ahead(lambda char: char == "|")

    def _is_linked_refer_start(self) -> bool:
        if self.current_type != Token.LINKED_DELIMITER:
            return False
        scanner = self._scanner
        while scanner.peeked() == _LF:
            scanner.peek()
        char = scanner.peeked()
        if char == "{":
            result = bool(_is_identifier_start(scanner.peek()))
        elif char in ("@", "|", ":", ".", _SPACE, _END):
            result = False
        else:
            result = self._is_text_start(reset=False)
        scanner.reset_peek()
        return result

    def _is_text_start(self, *, reset: bool = True) -> bool:
        has_space = False
        while (char := self._scanner.peeked()) in (_SPACE, _LF):
            has_space = True
            self._scanner.peek()
        if char in ("{", "@", _END):
            result = has_space
        elif char == "|":
            result = not has_space
        else:
            result = True
        if reset:
            self._scanner.reset_peek()
        return result

    # --- reading ---

    def _take_while(self, holds: Callable[[str], object]) -> str:
        taken = ""
        while (char := self._scanner.current()) and holds(char):
            taken += char
            self._scanner.next()
        return taken

    def _eat(self, char: str) -> str:
        if self._scanner.current() == char:
            self._scanner.next()
            return char
        self._error(f"Expected token: '{char}'")
        return ""

    def _read_text(self) -> str:
        scanner, text = self._scanner, ""
        while True:
            char = scanner.current()
            if char == "\\":
                escaped = scanner.peek()
                if escaped and escaped in "{}@|\\":
                    text += char + escaped
                    scanner.next()
                else:
                    scanner.reset_peek()
                    text += char
                scanner.next()
            elif char in ("{", "}", "@", "|", _END):
                return text
            elif char in (_SPACE, _LF):
                if self._is_text_start():
                    text += self._take_while(lambda space: space in (_SPACE, _LF))
                elif self._is_plural_start():
                    return text
                else:
                    text += char
                    scanner.next()
            else:
                text += char
                scanner.next()

    def _read_named(self) -> str:
        self._skip_spaces()
        name = self._take_while(_is_named_identifier)
        char = self._scanner.current()
        if char and char not in ("}", _SPACE, _TAB, _LF, _IDEOGRAPHIC_SPACE):
            name += self._read_invalid()
            self._error(f"Invalid token in placeholder: '{name}'")
            return name
        if not char:
            self._error("Unterminated closing brace")
        return name

    def _read_list(self) -> str:
        self._skip_spaces()
        sign = ""
        if self._scanner.current() == "-":
            self._scanner.next()
            sign = "-"
        value = sign + self._take_while(_is_digit)
        if not self._scanner.current():
            self._error("Unterminated closing brace")
        return value

    def _read_literal(self) -> str:
        self._skip_spaces()
        self._eat("'")
        literal = ""
        while (char := self._scanner.current()) and char not in ("'", _LF):
            self._scanner.next()
            literal += self._read_escape() if char == "\\" else char
        if char != "'":
            self._error("Unterminated single quote in placeholder")
            if char == _LF:
                self._scanner.next()
                self._eat("'")
            return literal
        self._eat("'")
        return literal

    def _read_escape(self) -> str:
        char = self._scanner.current()
        if char in ("\\", "'"):
            self._scanner.next()
            return f"\\{char}"
        if char in ("u", "U"):
            return self._read_unicode_escape(char, 4 if char == "u" else 6)
        self._error(f"Unknown escape sequence: \\{char or 'undefined'}")
        return ""

    def _read_unicode_escape(self, letter: str, digits: int) -> str:
        self._eat(letter)
        sequence = ""
        for _ in range(digits):
            char = self._scanner.current()
            if not char or not _is_hex_digit(char):
                self._error(f"Invalid unicode escape sequence: \\{letter}{sequence}{char or 'undefined'}")
                break
            self._scanner.next()
            sequence += char
        return f"\\{letter}{sequence}"

    def _read_invalid(self) -> str:
        self._skip_spaces()
        return self._take_while(lambda char: char not in ("{", "}", _SPACE, _LF))

    def _read_linked_refer(self) -> str:
        while self._scanner.current() == _TAB:
            self._scanner.next()
        return self._take_while(lambda char: char not in ("{", "@", "|", "(", ")", _SPACE, _TAB, _LF))

    def _read_plural(self) -> _Value:
        self._skip_spaces()
        self._eat("|")
        self._skip_spaces()
        self._brace_nest = 0
        self._in_linked = False
        return self._token(Token.PIPE, "|")

    # --- tokens ---

    def _read_in_placeholder(self) -> _Value:
        scanner = self._scanner
        match scanner.current():
            case "{":
                if self._brace_nest >= 1:
                    self._error("Not allowed nest placeholder")
                scanner.next()
                token = self._token(Token.BRACE_LEFT, "{")
                self._skip_spaces(in_placeholder=True)
                self._brace_nest += 1
                return token
            case "}":
                if self._brace_nest > 0 and self.current_type == Token.BRACE_LEFT:
                    self._error("Empty placeholder")
                scanner.next()
                token = self._token(Token.BRACE_RIGHT, "}")
                self._brace_nest -= 1
                if self._brace_nest > 0:
                    self._skip_spaces()
                if self._in_linked and self._brace_nest == 0:
                    self._in_linked = False
                return token
            case "@":
                if self._brace_nest > 0:
                    self._error("Unterminated closing brace")
                token = self._read_in_linked()
                self._brace_nest = 0
                return token
        return self._read_placeholder_value()

    def _read_placeholder_value(self) -> _Value:
        if self._is_plural_start():
            if self._brace_nest > 0:
                self._error("Unterminated closing brace")
            return self._read_plural()
        if self._brace_nest > 0 and self.current_type in _PLACEHOLDER_VALUES:
            self._error("Unterminated closing brace")
            self._brace_nest = 0
            return self._read()

        if self.current_type == Token.BRACE_LEFT:
            token: _Value | None = None
            if self._ahead(_is_identifier_start, in_placeholder=True):
                token = self._token(Token.NAMED, self._read_named())
            elif self._is_list_start():
                token = self._token(Token.LIST, self._read_list())
            elif self._ahead(lambda char: char == "'", in_placeholder=True):
                token = self._token(Token.LITERAL, self._read_literal())
            if token is not None:
                self._skip_spaces(in_placeholder=True)
                return token
        invalid = self._read_invalid()
        self._error(f"Invalid token in placeholder: '{invalid}'")
        self._skip_spaces()
        return self._token(Token.INVALID_PLACE, invalid)

    def _read_in_linked(self) -> _Value:
        scanner, char = self._scanner, self._scanner.current()
        if self.current_type in _LINKED_PARTS and char in (_LF, _SPACE):
            self._error("Invalid linked format")
        match char:
            case "@":
                scanner.next()
                self._in_linked = True
                return self._token(Token.LINKED_ALIAS, "@")
            case ".":
                scanner.next()
                return self._token(Token.LINKED_DOT, ".")
            case ":":
                scanner.next()
                return self._token(Token.LINKED_DELIMITER, ":")
        if self._is_plural_start():
            return self._read_plural()

        kind = self.current_type
        if (kind == Token.LINKED_ALIAS and self._ahead(lambda next_char: next_char == ".")) or (
            kind in (Token.LINKED_ALIAS, Token.LINKED_MODIFIER) and self._ahead(lambda next_char: next_char == ":")
        ):
            self._skip_spaces()
            return self._read_in_linked()
        if kind == Token.LINKED_DOT and self._ahead(_is_identifier_start):
            self._skip_spaces()
            return self._token(Token.LINKED_MODIFIER, self._take_while(_is_identifier))
        if self._is_linked_refer_start():
            self._skip_spaces()
            if char == "{":
                return self._read_in_placeholder()
            return self._token(Token.LINKED_KEY, self._read_linked_refer())

        if kind == Token.LINKED_ALIAS:
            self._error("Invalid linked format")
        self._brace_nest = 0
        self._in_linked = False
        return self._read()

    def _read(self) -> _Value:
        if self._brace_nest > 0:
            return self._read_in_placeholder()
        if self._in_linked:
            return self._read_in_linked()
        match self._scanner.current():
            case "{":
                return self._read_in_placeholder()
            case "}":
                self._error("Unbalanced closing brace")
                self._scanner.next()
                return self._token(Token.BRACE_RIGHT, "}")
            case "@":
                return self._read_in_linked()
        if self._is_plural_start():
            return self._read_plural()
        if self._is_text_start():
            return self._token(Token.TEXT, self._read_text())
        # The package's own quirk: an end the context does not hear of.
        return Token.EOF, None

    def next_token(self) -> _Value:
        if not self._scanner.current():
            return self._token(Token.EOF)
        return self._read()


def _caption(token: _Value) -> str:
    kind, value = token
    if kind == Token.EOF:
        return "EOF"
    name = re.sub(r"\r?\n", r"\\n", value or "")
    return f"{name[: _CAPTION_MAX - 1]}…" if len(name) > _CAPTION_MAX else name


class _Parser:
    def __init__(self, source: str) -> None:
        self.errors: list[str] = []
        self._source = source
        self._tokenizer = _Tokenizer(source, self.errors.append)

    def _lexical_error(self, token: _Value) -> None:
        self.errors.append(f"Unexpected lexical analysis in token: '{_caption(token)}'")

    def _placeholder(self, token: _Value) -> Named | Listed | Plain:
        kind, value = token
        self._tokenizer.next_token()  # the closing brace
        match kind:
            case Token.NAMED:
                return Named(value or "")
            case Token.LIST:
                digits = value or ""
                return Listed(int(digits) if digits.lstrip("-") else None)
            case _:
                return Plain()

    def _linked(self) -> tuple[Linked, _Value | None]:
        """A linked message, and the token read past it that belongs to what follows."""
        modifier: str | None = None
        token = self._tokenizer.next_token()
        if token[0] == Token.LINKED_DOT:
            token = self._tokenizer.next_token()
            if token[0] == Token.LINKED_MODIFIER:
                modifier = token[1] or ""
                token = self._tokenizer.next_token()
            else:
                self.errors.append("Unexpected empty linked modifier")
                modifier = ""
        if token[0] != Token.LINKED_DELIMITER:
            self._lexical_error(token)
        token = self._tokenizer.next_token()
        if token[0] == Token.BRACE_LEFT:
            token = self._tokenizer.next_token()
        if token[0] == Token.LINKED_KEY:
            return Linked(token[1] or "", modifier), None
        if token[0] in _PLACEHOLDER_VALUES:
            key = self._placeholder(token)
            # A quoted name (`@:{'brand.name'}`) is the name.
            return Linked(key if isinstance(key, Named | Listed) else token[1] or "", modifier), None
        self.errors.append("Unexpected empty linked key")
        return Linked("", modifier), token

    def _message(self) -> list[Item]:
        items: list[Item] = []
        pending: _Value | None = None
        while True:
            token = pending or self._tokenizer.next_token()
            pending = None
            match token[0]:
                case Token.TEXT:
                    items.append(Plain())
                case Token.NAMED | Token.LIST | Token.LITERAL:
                    items.append(self._placeholder(token))
                case Token.LINKED_ALIAS:
                    linked, pending = self._linked()
                    items.append(linked)
            if self._tokenizer.current_type in (Token.EOF, Token.PIPE):
                return items

    def parse(self) -> CompiledMessage:
        cases = [self._message()]
        while self._tokenizer.current_type != Token.EOF:
            cases.append(self._message())
        if len(cases) > 1 and not all(cases):
            self.errors.append("Plural must have messages")
        return CompiledMessage(cases, self.errors)


def compile_message(source: str) -> CompiledMessage:
    """What `source` holds, and every reason it does not compile, in the order the compiler finds them."""
    return _Parser(source).parse()
