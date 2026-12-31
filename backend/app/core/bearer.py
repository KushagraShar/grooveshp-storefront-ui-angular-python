"""The one header of a call that only has to say who the signed-in shopper is."""


def bearer(access_token: str) -> dict[str, str]:
    """``Authorization`` for ``access_token``. ``backend_fetch`` adds the store, the language and the visitor."""
    return {"Authorization": f"Bearer {access_token}"}
