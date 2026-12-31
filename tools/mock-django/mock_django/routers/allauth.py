"""allauth's headless API for the `app` client: one path per step of signing in and of an account's security."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request

from ..context import Body
from ..domain.identity import (
    CODE,
    TOTP_SECRET,
    AuthAnswer,
    Identity,
    Session,
    refused,
    totp_authenticator,
)
from ..domain.people import User
from ..http import Row

router = APIRouter()
CHALLENGE = "ZGVtby1jaGFsbGVuZ2U"
RELYING_PARTY = "localhost"
# A drawing that looks like a QR code and says nothing: the secret stands next to it.
TOTP_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21" fill="none" stroke="#000">'
    '<path d="M0.5 0.5h6v6h-6zM14.5 0.5h6v6h-6zM0.5 14.5h6v6h-6zM3 3h1v1h-1zM17 3h1v1h-1zM3 17h1v1h-1z"/>'
    '<path stroke-dasharray="1 2 2 1" d="M8 2.5h5M8 5.5h5M0 9.5h21M0 11.5h21M8 14.5h13M8 17.5h13M8 20h13"/></svg>'
)


def _identity(request: Request) -> Identity:
    return request.app.state.mock.identity


def _token(request: Request) -> str | None:
    return request.headers.get("x-session-token")


def _signed_in(request: Request) -> tuple[Session, User]:
    return _identity(request).session_user(_token(request))


def _fresh(request: Request) -> tuple[Session, User]:
    """Who is signed in, and has said their password lately enough for a sensitive change."""
    session, user = _signed_in(request)
    _identity(request).require_fresh(session, user)
    return session, user


Auth = Annotated[Identity, Depends(_identity)]
Token = Annotated[str | None, Depends(_token)]
SignedIn = Annotated[tuple[Session, User], Depends(_signed_in)]
Fresh = Annotated[tuple[Session, User], Depends(_fresh)]


def _ok(data: object = None) -> Row:
    return {"status": 200} if data is None else {"status": 200, "data": data}


def _open(identity: Identity, token: str | None) -> tuple[Session, Row]:
    """A session for a visitor on the way in, and the `meta` that hands it to the storefront."""
    session = identity.open(token)
    return session, {"is_authenticated": session.user is not None, "session_token": session.token}


@router.get("/config")
async def config(identity: Auth):
    return _ok(identity.config())


# The session


@router.get("/auth/session")
async def session(identity: Auth, who: SignedIn):
    return identity.authenticated(who[0], with_tokens=True)


@router.delete("/auth/session")
async def sign_out(identity: Auth, token: Token):
    raise identity.sign_out(token)


@router.get("/auth/sessions")
async def sessions(identity: Auth, who: SignedIn):
    return _ok(identity.sessions_of(who[1].id, who[0].token))


@router.delete("/auth/sessions")
async def end_sessions(body: Body, identity: Auth, who: SignedIn):
    ended = set(body["sessions"])
    current, user = who
    kept = {token: row for token, row in identity.sessions.items() if row.user != user.id or row.id not in ended}
    identity.sessions = kept
    if current.token not in kept:
        raise identity.next_step(None)
    return _ok(identity.sessions_of(user.id, current.token))


# Signing in and up


@router.post("/auth/login")
async def log_in(body: Body, identity: Auth, token: Token):
    return identity.log_in(token, body.get("email") or body.get("username", ""), body["password"])


@router.post("/auth/signup")
async def sign_up(body: Body, request: Request, identity: Auth, token: Token):
    raise identity.sign_up(token, body["email"], body.get("password"), request.headers.get("x-language", "el"))


@router.post("/auth/email/verify")
async def verify_email(body: Body, identity: Auth, token: Token):
    return identity.verify_email(token, body["key"])


@router.post("/auth/code/request")
async def request_code(body: Body, identity: Auth, token: Token):
    raise identity.waits(token, body["email"], "login_by_code")


@router.post("/auth/code/confirm")
async def confirm_code(body: Body, identity: Auth, token: Token):
    session, user = identity.expected(token, "login_by_code")
    identity.check_code(body["code"])
    return identity.first_factor(session, user, {"method": "code", "email": user.email})


@router.post("/auth/email/verify/resend")
@router.post("/auth/code/resend")
@router.post("/auth/reauthenticate/code/resend")
async def resend_code(identity: Auth, token: Token):
    session = identity.sessions.get(token or "")
    if session is None or session.pending is None:
        raise AuthAnswer(409)
    return _ok()


@router.post("/auth/2fa/authenticate")
async def second_factor(body: Body, identity: Auth, token: Token):
    return identity.second_factor(token, body["code"])


@router.post("/auth/provider/token")
async def provider_token(identity: Auth, token: Token):
    """Whatever token a provider's button brings, it is the demo user's Google account."""
    return identity.google_sign_in(token)


@router.post("/auth/provider/signup")
async def provider_signup():
    """Asked for by nobody: the mock's provider always brings an account that exists."""
    raise AuthAnswer(409)


# Passwords


@router.post("/auth/password/request")
async def request_reset(body: Body, identity: Auth, token: Token):
    identity.open(token).email = body["email"].strip().lower()
    return _ok()


@router.get("/auth/password/reset")
async def reset_info(request: Request, identity: Auth, token: Token):
    user = identity.reset_user(token, request.headers.get("x-password-reset-key", ""))
    return _ok({"user": identity.public(user)})


@router.post("/auth/password/reset")
async def reset_password(body: Body, identity: Auth, token: Token):
    return identity.reset_password(token, body["key"], body["password"])


@router.post("/account/password/change")
async def change_password(body: Body, identity: Auth, who: SignedIn):
    identity.change_password(who[1], body.get("current_password"), body["new_password"])
    return identity.authenticated(who[0], with_tokens=True)


# Reauthentication


@router.post("/auth/reauthenticate")
async def reauthenticate(body: Body, identity: Auth, who: SignedIn):
    session, user = who
    if identity.accounts[user.id].password != body["password"]:
        raise refused("incorrect_password", "Incorrect password.", "password")
    return identity.reauthenticated(session, {"method": "password"})


@router.post("/auth/reauthenticate/code/request")
async def request_reauthentication_code(who: SignedIn):
    who[0].pending = {"id": "reauthenticate_by_code"}
    return _ok()


@router.post("/auth/reauthenticate/code/confirm")
async def confirm_reauthentication_code(body: Body, identity: Auth, who: SignedIn):
    identity.check_code(body["code"])
    return identity.reauthenticated(who[0], {"method": "code", "email": who[1].email})


@router.post("/auth/2fa/reauthenticate")
async def reauthenticate_by_second_factor(body: Body, identity: Auth, who: SignedIn):
    kind = identity.check_factor(who[1], body["code"])
    return identity.reauthenticated(who[0], {"method": "mfa", "type": kind})


# Email addresses and social accounts


@router.get("/account/email")
async def emails(identity: Auth, who: SignedIn):
    return _ok(identity.accounts[who[1].id].emails)


@router.post("/account/email")
async def add_email(body: Body, identity: Auth, who: Fresh):
    session, user = who
    email = body["email"].strip().lower()
    addresses = identity.accounts[user.id].emails
    if identity.people.by_email(email) or any(row["email"] == email for row in addresses):
        raise refused("email_taken", "A user is already registered with this email address.", "email")
    addresses.append({"email": email, "primary": False, "verified": False})
    session.email = email
    return _ok(addresses)


@router.put("/account/email")
async def resend_email_verification(body: Body, who: SignedIn):
    who[0].email = body["email"]
    who[0].pending = {"id": "verify_email"}
    return _ok()


@router.patch("/account/email")
async def make_email_primary(body: Body, identity: Auth, who: SignedIn):
    session, user = who
    addresses = identity.accounts[user.id].emails
    chosen = next((row for row in addresses if row["email"] == body["email"]), None)
    if chosen is None or not chosen["verified"]:
        raise refused("unverified_primary_email", "Your primary email address must be verified.", "email")
    for row in addresses:
        row["primary"] = row is chosen
    user.email = chosen["email"]
    return {**_ok(addresses), "meta": {"session_token": session.token, "access_token": session.access_token}}


@router.delete("/account/email")
async def remove_email(body: Body, identity: Auth, who: SignedIn):
    account = identity.accounts[who[1].id]
    if any(row["primary"] and row["email"] == body["email"] for row in account.emails):
        raise refused("cannot_remove_primary_email", "You cannot remove your primary email address.", "email")
    account.emails = [row for row in account.emails if row["email"] != body["email"]]
    return _ok(account.emails)


@router.get("/account/providers")
async def providers(identity: Auth, who: SignedIn):
    return _ok(identity.accounts[who[1].id].providers)


@router.delete("/account/providers")
async def disconnect_provider(body: Body, identity: Auth, who: SignedIn):
    account = identity.accounts[who[1].id]
    account.providers = [row for row in account.providers if row["uid"] != body["account"]]
    return _ok(account.providers)


# Second factors


@router.get("/account/authenticators")
async def authenticators(identity: Auth, who: SignedIn):
    return _ok(identity.authenticators(who[1]))


def _totp_setup(user: User) -> Row:
    address = f"otpauth://totp/GrooveShop%20Demo:{user.email}?secret={TOTP_SECRET}&issuer=GrooveShop%20Demo"
    return {"secret": TOTP_SECRET, "totp_url": address}


@router.get("/account/authenticators/totp")
async def totp(identity: Auth, who: SignedIn):
    if not identity.accounts[who[1].id].totp:
        raise AuthAnswer(404, meta=_totp_setup(who[1]))
    return _ok(totp_authenticator())


@router.get("/account/authenticators/totp/svg")
async def totp_svg(identity: Auth, who: SignedIn):
    if not identity.accounts[who[1].id].totp:
        raise AuthAnswer(404, meta={**_totp_setup(who[1]), "totp_svg": TOTP_SVG})
    return _ok(totp_authenticator())


@router.post("/account/authenticators/totp")
async def activate_totp(body: Body, identity: Auth, who: Fresh):
    if body["code"] != CODE:
        raise refused("incorrect_code", "Incorrect code.", "code")
    identity.accounts[who[1].id].totp = True
    return {**_ok(totp_authenticator()), "meta": {"recovery_codes_generated": identity.give_recovery_codes(who[1])}}


@router.delete("/account/authenticators/totp")
async def deactivate_totp(identity: Auth, who: Fresh):
    identity.accounts[who[1].id].totp = False
    identity.drop_lone_recovery_codes(who[1])
    return _ok()


@router.get("/account/authenticators/recovery-codes")
async def recovery_codes(identity: Auth, who: Fresh):
    codes = identity.accounts[who[1].id].recovery_codes
    if not codes:
        raise AuthAnswer(404)
    return _ok({**identity.recovery_codes(who[1]), "unused_codes": codes})


@router.post("/account/authenticators/recovery-codes")
async def generate_recovery_codes(identity: Auth, who: Fresh):
    account = identity.accounts[who[1].id]
    if not account.totp and not account.keys:
        message = "You cannot generate recovery codes without having two-factor authentication enabled."
        raise refused("cannot_generate_recovery_codes", message)
    account.recovery_codes = []
    identity.give_recovery_codes(who[1])
    return _ok({**identity.recovery_codes(who[1]), "unused_codes": account.recovery_codes})


# Passkeys and security keys: the mock hands out options and takes whatever the browser signs.


def _creation_options(user: User) -> Row:
    options = {
        "rp": {"id": RELYING_PARTY, "name": "GrooveShop Demo"},
        "user": {"id": f"dXNlci0{user.id}", "name": user.email, "displayName": user.name},
        "challenge": CHALLENGE,
        "pubKeyCredParams": [{"type": "public-key", "alg": -7}, {"type": "public-key", "alg": -257}],
        "excludeCredentials": [],
        "authenticatorSelection": {"residentKey": "preferred", "userVerification": "preferred"},
    }
    return {"creation_options": {"publicKey": options}}


def _request_options() -> Row:
    options = {"challenge": CHALLENGE, "rpId": RELYING_PARTY, "allowCredentials": [], "userVerification": "preferred"}
    return {"request_options": {"publicKey": options}}


@router.get("/auth/webauthn/login")
@router.get("/auth/webauthn/authenticate")
async def webauthn_request(identity: Auth, token: Token):
    _, meta = _open(identity, token)
    return {**_ok(_request_options()), "meta": meta}


@router.get("/auth/webauthn/reauthenticate")
async def webauthn_reauthentication_request(who: SignedIn):
    return _ok(_request_options())


@router.post("/auth/webauthn/login")
async def webauthn_login(identity: Auth, token: Token):
    """A passkey is the account's that has one."""
    return identity.passkey_sign_in(token)


@router.post("/auth/webauthn/authenticate")
async def webauthn_authenticate(identity: Auth, token: Token):
    session, user = identity.expected(token, "mfa_authenticate")
    return identity.sign_in(session, user, {"method": "mfa", "type": "webauthn"})


@router.post("/auth/webauthn/reauthenticate")
async def webauthn_reauthenticate(identity: Auth, who: SignedIn):
    return identity.reauthenticated(who[0], {"method": "mfa", "type": "webauthn"})


@router.post("/auth/webauthn/signup")
async def passkey_signup(body: Body, request: Request, identity: Auth, token: Token):
    raise identity.sign_up(token, body["email"], None, request.headers.get("x-language", "el"))


@router.get("/auth/webauthn/signup")
async def passkey_signup_options(identity: Auth, token: Token):
    session, meta = _open(identity, token)
    user = identity.people.by_email(session.email)
    if user is None:
        raise AuthAnswer(409)
    return {**_ok(_creation_options(user)), "meta": meta}


@router.put("/auth/webauthn/signup")
async def finish_passkey_signup(body: Body, identity: Auth, token: Token):
    session = identity.open(token)
    user = identity.people.by_email(session.email)
    if user is None:
        raise AuthAnswer(409)
    identity.add_key(user, body.get("name") or "Passkey", passwordless=True)
    return identity.sign_in(session, user, {"method": "mfa", "type": "webauthn"})


@router.get("/account/authenticators/webauthn")
async def webauthn_creation(who: Fresh):
    return _ok(_creation_options(who[1]))


@router.post("/account/authenticators/webauthn")
async def add_webauthn(body: Body, identity: Auth, who: Fresh):
    key = identity.add_key(who[1], body.get("name") or "Security key", bool(body.get("passwordless")))
    return {**_ok(key), "meta": {"recovery_codes_generated": identity.give_recovery_codes(who[1])}}


@router.put("/account/authenticators/webauthn")
async def rename_webauthn(body: Body, identity: Auth, who: Fresh):
    keys = identity.accounts[who[1].id].keys
    key = next((row for row in keys if row["id"] == body.get("id")), None)
    if key is None:
        raise AuthAnswer(404)
    key["name"] = body.get("name") or key["name"]
    return _ok(key)


@router.delete("/account/authenticators/webauthn")
async def remove_webauthn(body: Body, identity: Auth, who: Fresh):
    account = identity.accounts[who[1].id]
    account.keys = [row for row in account.keys if row["id"] not in body["authenticators"]]
    identity.drop_lone_recovery_codes(who[1])
    return _ok()
