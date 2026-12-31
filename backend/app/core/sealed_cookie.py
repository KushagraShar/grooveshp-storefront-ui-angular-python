"""Values only this server can read or make: JSON sealed with AES-256-GCM into text a cookie or header can carry.

Every purpose has a key of its own, derived from the one root secret (`APP_SECRET`), so a value sealed for one is
nothing to another.
"""

import base64
import binascii
import os
from functools import lru_cache
from typing import Any, Final

import orjson
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from app.settings import get_settings

_NONCE_BYTES: Final = 12
MIN_SECRET_LENGTH: Final = 32


@lru_cache
def _cipher(secret: str, purpose: str) -> AESGCM:
    if len(secret) < MIN_SECRET_LENGTH:
        raise RuntimeError(f"APP_SECRET must be set, at least {MIN_SECRET_LENGTH} characters")
    key = HKDF(algorithm=SHA256(), length=32, salt=None, info=f"storefront:{purpose}".encode()).derive(secret.encode())
    return AESGCM(key)


def seal(value: Any, purpose: str) -> str:
    nonce = os.urandom(_NONCE_BYTES)
    sealed = _cipher(get_settings().app_secret, purpose).encrypt(nonce, orjson.dumps(value), purpose.encode())
    return base64.urlsafe_b64encode(nonce + sealed).decode().rstrip("=")


def unseal(text: str, purpose: str) -> Any | None:
    """What was sealed, or `None` for anything this server did not seal for `purpose`."""
    try:
        raw = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
        opened = _cipher(get_settings().app_secret, purpose).decrypt(
            raw[:_NONCE_BYTES], raw[_NONCE_BYTES:], purpose.encode()
        )
    except (InvalidTag, binascii.Error, ValueError):
        return None
    return orjson.loads(opened)
