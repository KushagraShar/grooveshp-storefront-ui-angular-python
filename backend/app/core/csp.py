"""The per-request CSP nonce: made here, named in the policy, stamped on the page's own scripts."""

import base64
import re
import secrets
from typing import Final

_SCRIPT_TAG: Final = re.compile(r"<script(?![^>]*\snonce=)")
# Preload hints for scripts are matched against `script-src` too, and a browser that honours 'strict-dynamic' ignores
# the hosts and 'self': only the nonce keeps them working.
_PRELOAD_TAG: Final = re.compile(r'<link(?=[^>]*\srel="?(?:modulepreload|preload|prefetch)"?)(?![^>]*\snonce=)')


def generate_csp_nonce() -> str:
    return base64.b64encode(secrets.token_bytes(16)).decode()


def stamp_csp_nonce(html: str, nonce: str) -> str:
    html = _SCRIPT_TAG.sub(f'<script nonce="{nonce}"', html)
    return _PRELOAD_TAG.sub(f'<link nonce="{nonce}"', html)
