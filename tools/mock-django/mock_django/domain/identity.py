"""Signing in: allauth's headless `app` client, with the sessions, tokens, second factors and flows it keeps.

Every code that would arrive by email or be read from an authenticator app is `CODE`, and every password of the seeded
accounts is `PASSWORD`, so the whole of it can be walked through without a mailbox.
"""

from dataclasses import dataclass, field

from ..clock import timestamp
from ..clock import token as token_of
from ..http import Row
from .people import People, User

PASSWORD = "demo12345"
CODE = "123456"
RESET_KEY = "demo-key"
TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"
RECOVERY_CODES = [f"{number:08d}" for number in range(12345670, 12345680)]
BROWSER = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0"
GOOGLE: Row = {
    "id": "google",
    "name": "Google",
    "client_id": "demo-client-id.apps.googleusercontent.com",
    "flows": ["provider_redirect", "provider_token"],
}
SECOND_FACTORS = ("totp", "recovery_codes", "webauthn")
SIGN_IN_FLOWS: list[Row] = [
    {"id": "login"},
    {"id": "login_by_code"},
    {"id": "signup"},
    {"id": "mfa_login_webauthn"},
    {"id": "provider_redirect", "providers": ["google"]},
    {"id": "provider_token", "providers": ["google"]},
]


class AuthAnswer(Exception):
    """An allauth answer other than 200: a next step, a refusal or a session that is gone."""

    def __init__(self, status: int, **body: object) -> None:
        super().__init__(status)
        self.status = status
        self.body: Row = {"status": status, **body}


def refused(code: str, message: str, param: str | None = None) -> AuthAnswer:
    error = {"code": code, "message": message, **({"param": param} if param else {})}
    return AuthAnswer(400, errors=[error])


@dataclass
class Session:
    id: int
    token: str
    user: int | None = None
    access_token: str | None = None
    methods: list[Row] = field(default_factory=list)
    # The step the visitor is at (`mfa_authenticate`, `verify_email`, …), and whose it is.
    pending: Row | None = None
    email: str = ""
    reauthenticated: bool = False
    agent: str = BROWSER


@dataclass
class Account:
    """What a user signs in with."""

    password: str | None = PASSWORD
    emails: list[Row] = field(default_factory=list)
    totp: bool = False
    recovery_codes: list[str] = field(default_factory=list)
    keys: list[Row] = field(default_factory=list)
    providers: list[Row] = field(default_factory=list)
    # Signed in too long ago for a sensitive change, which then asks for the password again.
    stale: bool = False

    def factors(self) -> list[str]:
        has = {"totp": self.totp, "recovery_codes": bool(self.recovery_codes), "webauthn": bool(self.keys)}
        return [name for name in SECOND_FACTORS if has[name]]


@dataclass
class Identity:
    people: People
    accounts: dict[int, Account] = field(default_factory=dict)
    sessions: dict[str, Session] = field(default_factory=dict)
    issued: int = 0

    def __post_init__(self) -> None:
        for user in self.people.users.values():
            self.accounts[user.id] = Account(emails=[_address(user.email)])
        self.accounts[1].emails += [
            _address("work@example.com", primary=False),
            _address("old@example.com", False, False),
        ]
        self.accounts[1].providers = [{"uid": "104857600123", "display": "demo@example.com", "provider": GOOGLE}]
        protected = self.accounts[2]
        protected.totp = True
        protected.recovery_codes = list(RECOVERY_CODES)
        protected.keys = [_key(1, "YubiKey 5C")]
        self.accounts[4].stale = True

    @staticmethod
    def config() -> Row:
        """Which ways to sign in the store offers."""
        account = {
            "login_methods": ["email"],
            "authentication_method": "email",
            "is_open_for_signup": True,
            "email_verification_by_code_enabled": True,
            "login_by_code_enabled": True,
            "password_reset_by_code_enabled": False,
        }
        return {
            "account": account,
            "socialaccount": {"providers": [GOOGLE]},
            "mfa": {"supported_types": list(SECOND_FACTORS), "passkey_login_enabled": True},
            "usersessions": {"track_activity": True},
        }

    # Sessions

    def open(self, token: str | None) -> Session:
        """The visitor's session, or a new one for who has none (or one that a reset forgot)."""
        if token in self.sessions:
            return self.sessions[token]
        self.issued += 1
        session = Session(id=self.issued, token=token_of("session", self.issued))
        self.sessions[session.token] = session
        return session

    def session_user(self, token: str | None) -> tuple[Session, User]:
        """Who is signed in, or allauth's answer to somebody who is not."""
        session = self.sessions.get(token or "")
        if token and session is None:
            raise AuthAnswer(410, data={}, meta={"is_authenticated": False})
        if session is None or session.user is None:
            raise self.next_step(session)
        return session, self.people.user(session.user)

    def bearer(self, access_token: str) -> int | None:
        users = (session.user for session in self.sessions.values() if session.access_token == access_token)
        return next(users, None)

    def next_step(self, session: Session | None) -> AuthAnswer:
        flows = list(SIGN_IN_FLOWS)
        meta: Row = {"is_authenticated": False}
        if session is not None:
            meta["session_token"] = session.token
            if session.pending:
                flows = [flow for flow in flows if flow["id"] != session.pending["id"]]
                flows.append({**session.pending, "is_pending": True})
        return AuthAnswer(401, data={"flows": flows}, meta=meta)

    def authenticated(self, session: Session, with_tokens: bool = False) -> Row:
        assert session.user is not None
        meta: Row = {"is_authenticated": True}
        if with_tokens:
            meta.update(session_token=session.token, access_token=session.access_token)
        user = self.public(self.people.user(session.user))
        return {"status": 200, "data": {"user": user, "methods": session.methods}, "meta": meta}

    def public(self, user: User) -> Row:
        return {
            "id": user.id,
            "display": user.name,
            "email": user.email,
            "has_usable_password": self.accounts[user.id].password is not None,
            **({"username": user.username} if user.username else {}),
        }

    def sign_in(self, session: Session, user: User, method: Row) -> Row:
        """Completes a sign-in: from here on the session has a user and an API token."""
        self.issued += 1
        session.user = user.id
        session.access_token = token_of("access", self.issued)
        session.pending = None
        session.methods = [*session.methods, {**method, "at": timestamp()}]
        return self.authenticated(session, with_tokens=True)

    def sign_out(self, token: str | None) -> AuthAnswer:
        self.sessions.pop(token or "", None)
        return self.next_step(None)

    def sessions_of(self, user: int, current: str) -> list[Row]:
        mine = [session for session in self.sessions.values() if session.user == user]
        rows = [
            {
                "id": session.id,
                "user_agent": session.agent,
                "ip": "203.0.113.7",
                "created_at": timestamp(),
                "is_current": session.token == current,
                "last_seen_at": timestamp(),
            }
            for session in mine
        ]
        return sorted(rows, key=lambda row: (not row["is_current"], -row["id"]))

    # First factor

    def log_in(self, token: str | None, email: str, password: str) -> Row:
        user = self.people.by_email(email)
        if user is None or self.accounts[user.id].password != password:
            message = "The email address and/or password you specified are not correct."
            raise refused("email_password_mismatch", message, "password")
        method = {"method": "password", "email": user.email}
        return self.first_factor(self.open(token), user, method)

    def google_sign_in(self, token: str | None) -> Row:
        method = {"method": "socialaccount", "provider": "google", "uid": self.accounts[1].providers[0]["uid"]}
        return self.first_factor(self.open(token), self.people.user(1), method)

    def passkey_sign_in(self, token: str | None) -> Row:
        return self.sign_in(self.open(token), self.people.user(2), {"method": "mfa", "type": "webauthn"})

    def first_factor(self, session: Session, user: User, method: Row) -> Row:
        """Signs in who has one factor; who has more is asked for the second."""
        account = self.accounts[user.id]
        if not account.factors():
            return self.sign_in(session, user, method)
        session.email = user.email
        session.methods = [{**method, "at": timestamp()}]
        session.pending = {"id": "mfa_authenticate", "types": account.factors()}
        raise self.next_step(session)

    def second_factor(self, token: str | None, code: str) -> Row:
        session, user = self.expected(token, "mfa_authenticate")
        kind = self.check_factor(user, code)
        return self.sign_in(session, user, {"method": "mfa", "type": kind})

    def check_factor(self, user: User, code: str) -> str:
        account = self.accounts[user.id]
        if account.totp and code == CODE:
            return "totp"
        if code in account.recovery_codes:
            account.recovery_codes.remove(code)
            return "recovery_codes"
        raise refused("incorrect_code", "Incorrect code.", "code")

    def expected(self, token: str | None, flow: str) -> tuple[Session, User]:
        """The session that waits at `flow`, and whose it is; anybody else gets allauth's 409."""
        session = self.sessions.get(token or "")
        user = self.people.by_email(session.email) if session else None
        if session is None or user is None or not session.pending or session.pending["id"] != flow:
            raise AuthAnswer(409)
        return session, user

    def waits(self, token: str | None, email: str, flow: str) -> AuthAnswer:
        """Sends a code (`CODE`) to an address and waits for it."""
        session = self.open(token)
        session.email = email.strip().lower()
        session.pending = {"id": flow}
        return self.next_step(session)

    def check_code(self, code: str, param: str = "code") -> None:
        if code.replace("-", "").strip() != CODE:
            raise refused("incorrect_code", "Incorrect code.", param)

    # Accounts

    def sign_up(self, token: str | None, email: str, password: str | None, language: str) -> AuthAnswer:
        if self.people.by_email(email):
            raise refused("email_taken", "A user is already registered with this email address.", "email")
        user = self.people.add(email, language)
        self.accounts[user.id] = Account(password=password, emails=[_address(user.email, verified=False)])
        return self.waits(token, user.email, "verify_email")

    def verify_email(self, token: str | None, code: str) -> Row:
        """Confirms the address of a new account, which signs it in, or another one of an account that is signed in."""
        self.check_code(code, "key")
        session = self.sessions.get(token or "")
        if session is None:
            raise AuthAnswer(409)
        user = self.people.user(session.user) if session.user else self.people.by_email(session.email)
        if user is None:
            raise AuthAnswer(409)
        for address in self.accounts[user.id].emails:
            address["verified"] = address["verified"] or address["email"] == session.email
        if session.user:
            session.pending = None
            return self.authenticated(session)
        return self.sign_in(session, user, {"method": "code", "email": user.email})

    def reset_password(self, token: str | None, key: str, password: str) -> Row:
        user = self.reset_user(token, key)
        self.accounts[user.id].password = password
        return self.first_factor(self.open(token), user, {"method": "password_reset", "email": user.email})

    def reset_user(self, token: str | None, key: str) -> User:
        """Whose password a reset key is for: `RESET_KEY` is the demo account's, `CODE` whoever asked for it."""
        session = self.sessions.get(token or "")
        user = self.people.by_email(session.email if session and key == CODE else "demo@example.com")
        if key not in (CODE, RESET_KEY) or user is None:
            raise refused("invalid_password_reset", "The password reset token was invalid.", "key")
        return user

    def change_password(self, user: User, current: str | None, new: str) -> None:
        account = self.accounts[user.id]
        if account.password is not None and account.password != current:
            raise refused("enter_current_password", "Please type your current password.", "current_password")
        account.password = new

    # Reauthentication

    def require_fresh(self, session: Session, user: User) -> None:
        account = self.accounts[user.id]
        if not account.stale or session.reauthenticated:
            return
        flows: list[Row] = [{"id": "reauthenticate"}, {"id": "reauthenticate_by_code"}]
        if account.factors():
            flows.append({"id": "mfa_reauthenticate", "types": account.factors()})
        data = {"flows": flows, "user": self.public(user), "methods": session.methods}
        raise AuthAnswer(401, data=data, meta={"is_authenticated": True})

    def reauthenticated(self, session: Session, method: Row) -> Row:
        session.reauthenticated = True
        session.pending = None
        session.methods = [*session.methods, {**method, "at": timestamp(), "reauthenticated": True}]
        return self.authenticated(session)

    # Second factors

    def authenticators(self, user: User) -> list[Row]:
        account = self.accounts[user.id]
        rows = list(account.keys)
        if account.totp:
            rows.append(totp_authenticator())
        if account.recovery_codes:
            rows.append(self.recovery_codes(user))
        return rows

    def recovery_codes(self, user: User) -> Row:
        unused = len(self.accounts[user.id].recovery_codes)
        counts = {"total_code_count": len(RECOVERY_CODES), "unused_code_count": unused}
        return {"type": "recovery_codes", "created_at": timestamp(), "last_used_at": None, **counts}

    def give_recovery_codes(self, user: User) -> bool:
        """The first second factor brings recovery codes with it. Whether it did."""
        account = self.accounts[user.id]
        if account.recovery_codes:
            return False
        account.recovery_codes = list(RECOVERY_CODES)
        return True

    def drop_lone_recovery_codes(self, user: User) -> None:
        """Recovery codes stand in for another factor: without one they are of no use."""
        account = self.accounts[user.id]
        if not account.totp and not account.keys:
            account.recovery_codes = []

    def add_key(self, user: User, name: str, passwordless: bool) -> Row:
        keys = self.accounts[user.id].keys
        key = _key(max((row["id"] for row in keys), default=0) + 1, name, passwordless)
        keys.append(key)
        return key


def totp_authenticator() -> Row:
    return {"type": "totp", "created_at": timestamp(), "last_used_at": None}


def _address(email: str, primary: bool = True, verified: bool = True) -> Row:
    return {"email": email, "primary": primary, "verified": verified}


def _key(number: int, name: str, passwordless: bool = False) -> Row:
    row = {"type": "webauthn", "id": number, "name": name, "is_passwordless": passwordless}
    return {**row, "created_at": timestamp(), "last_used_at": None}
