"""The models of allauth's headless API.

Written by `scripts/generate_schemas.py` from `openapi/allauth-schema.yml`: change the document, not this file.
"""

from typing import Annotated, Any, Literal

from pydantic import Field

from app.schemas.base import MISSING, Opt, WireModel

AllAuthTimestamp = float


class AllAuthSession(WireModel):
    user_agent: str
    ip: str
    created_at: AllAuthTimestamp
    is_current: bool
    id: int
    last_seen_at: Opt[AllAuthTimestamp] = MISSING


class AllAuthAccountConfiguration(WireModel):
    """Configuration of the Django `allauth.account` app."""

    login_methods: Opt[list[Literal["email", "username"]]] = MISSING
    is_open_for_signup: bool
    email_verification_by_code_enabled: bool
    login_by_code_enabled: bool
    password_reset_by_code_enabled: Opt[bool] = MISSING
    authentication_method: Literal["email", "username", "username_email"]


class AllAuthProvider(WireModel):
    id: str
    name: str
    client_id: Opt[str] = MISSING
    openid_configuration_url: Opt[str] = MISSING
    flows: list[Literal["provider_redirect", "provider_token"]]


AllAuthAuthenticatorType = Literal["recovery_codes", "totp", "webauthn"]
AllAuthEmail = str
AllAuthPhone = str


class AllAuthReauthenticationCodeRecipient1(WireModel):
    email: AllAuthEmail


class AllAuthReauthenticationCodeRecipient2(WireModel):
    phone: AllAuthPhone


AllAuthReauthenticationCodeRecipient = Annotated[
    AllAuthReauthenticationCodeRecipient1 | AllAuthReauthenticationCodeRecipient2, Field(union_mode="left_to_right")
]


class AllAuthFlow(WireModel):
    id: Literal[
        "login",
        "login_by_code",
        "mfa_authenticate",
        "mfa_login_webauthn",
        "mfa_reauthenticate",
        "mfa_signup_webauthn",
        "mfa_trust",
        "password_reset_by_code",
        "provider_redirect",
        "provider_signup",
        "provider_token",
        "reauthenticate",
        "reauthenticate_by_code",
        "signup",
        "verify_email",
        "verify_phone",
    ]
    provider: Opt[AllAuthProvider] = MISSING
    is_pending: Opt[Literal[True]] = MISSING
    types: Opt[list[AllAuthAuthenticatorType]] = MISSING
    recipients: Opt[list[AllAuthReauthenticationCodeRecipient]] = MISSING
    providers: Opt[list[str]] = MISSING


class AllAuthBaseAuthenticationMeta(WireModel):
    session_token: Opt[str] = MISSING
    access_token: Opt[str] = MISSING


class AllAuthAuthenticationMeta(AllAuthBaseAuthenticationMeta):
    is_authenticated: bool | None
    signed_up: Opt[Literal[True]] = MISSING
    signed_up_event_id: Opt[str] = MISSING


class AllAuthAuthenticationResponseData(WireModel):
    flows: list[AllAuthFlow]


class AllAuthAuthenticationResponse(WireModel):
    """An authentication related response."""

    status: Literal[401]
    data: AllAuthAuthenticationResponseData
    meta: AllAuthAuthenticationMeta


class AllAuthForbiddenResponse(WireModel):
    status: Literal[403]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class AllAuthConflictResponse(WireModel):
    status: Literal[409]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class AllAuthEndSessions(WireModel):
    sessions: list[int]


class AllAuthPhoneNumber(WireModel):
    """A phone number."""

    phone: str
    verified: bool


AllAuthStatusOk = Literal[200]


class AllAuthPhoneNumbersResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthPhoneNumber]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


AllAuthStatusAccepted = Literal[202]


class AllAuthPhoneNumberChangeResponse(WireModel):
    status: AllAuthStatusAccepted
    data: list[AllAuthPhoneNumber]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class AllAuthUser(WireModel):
    id: Opt[int] = MISSING
    display: str
    email: Opt[str] = MISSING
    has_usable_password: bool
    username: Opt[str] = MISSING


AllAuthUsername = str
AllAuthProviderId = str
AllAuthProviderAccountId = str


class AllAuthAuthenticationMethod1(WireModel):
    method: Literal["password"]
    at: AllAuthTimestamp
    email: Opt[AllAuthEmail] = MISSING
    username: Opt[AllAuthUsername] = MISSING


class AllAuthAuthenticationMethod2(WireModel):
    method: Literal["password_reset"]
    at: AllAuthTimestamp
    email: AllAuthEmail


class AllAuthAuthenticationMethod3(WireModel):
    method: Literal["code"]
    at: AllAuthTimestamp
    email: AllAuthEmail
    reauthenticated: Opt[Literal[True]] = MISSING


class AllAuthAuthenticationMethod4(WireModel):
    method: Literal["code"]
    at: AllAuthTimestamp
    phone: AllAuthPhone
    reauthenticated: Opt[Literal[True]] = MISSING


class AllAuthAuthenticationMethod5(WireModel):
    method: Literal["password"]
    at: AllAuthTimestamp
    reauthenticated: Literal[True]


class AllAuthAuthenticationMethod6(WireModel):
    method: Literal["socialaccount"]
    at: AllAuthTimestamp
    provider: AllAuthProviderId
    uid: AllAuthProviderAccountId


class AllAuthAuthenticationMethod7(WireModel):
    method: Literal["mfa"]
    at: AllAuthTimestamp
    type: AllAuthAuthenticatorType
    reauthenticated: Opt[bool] = MISSING


AllAuthAuthenticationMethod = Annotated[
    AllAuthAuthenticationMethod1
    | AllAuthAuthenticationMethod2
    | AllAuthAuthenticationMethod3
    | AllAuthAuthenticationMethod4
    | AllAuthAuthenticationMethod5
    | AllAuthAuthenticationMethod6
    | AllAuthAuthenticationMethod7,
    Field(union_mode="left_to_right"),
]


class AllAuthReauthenticationRequired(WireModel):
    flows: list[AllAuthFlow]
    user: AllAuthUser
    methods: list[AllAuthAuthenticationMethod]


class AllAuthAuthenticatedMeta(AllAuthBaseAuthenticationMeta):
    is_authenticated: Literal[True]


class AllAuthReauthenticationResponse(WireModel):
    """A response indicating reauthentication is required."""

    status: Literal[401]
    data: AllAuthReauthenticationRequired
    meta: AllAuthAuthenticatedMeta


class AllAuthSessionGoneResponse(WireModel):
    """The session is expired or invalid."""

    status: Literal[410]
    data: dict[str, Any]
    meta: AllAuthAuthenticationMeta


class AllAuthAuthenticated(WireModel):
    user: AllAuthUser
    methods: list[AllAuthAuthenticationMethod]


class AllAuthAuthenticatedResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthAuthenticated
    meta: AllAuthAuthenticationMeta


AllAuthAuthenticatorCode = str


class AllAuthMfaAuthenticate(WireModel):
    code: AllAuthAuthenticatorCode


class AllAuthMfaTrust(WireModel):
    trust: bool


AllAuthCode = str


class AllAuthConfirmLoginCode(WireModel):
    code: AllAuthCode


AllAuthClientId = str
AllAuthProcess = Literal["login", "connect"]


class AllAuthProviderTokenToken(WireModel):
    client_id: AllAuthClientId
    id_token: Opt[str] = MISSING
    access_token: Opt[str] = MISSING


class AllAuthProviderToken(WireModel):
    provider: AllAuthProviderId
    process: AllAuthProcess
    token: AllAuthProviderTokenToken


class AllAuthProviderRedirect(WireModel):
    provider: AllAuthProviderId
    callback_url: str
    process: AllAuthProcess


class AllAuthRequestPassword(WireModel):
    email: AllAuthEmail


class AllAuthRequestLoginCode1(WireModel):
    phone: AllAuthPhone


class AllAuthRequestLoginCode2(WireModel):
    email: AllAuthEmail


AllAuthRequestLoginCode = Annotated[
    AllAuthRequestLoginCode1 | AllAuthRequestLoginCode2, Field(union_mode="left_to_right")
]


class AllAuthRequestReauthenticationCode1(WireModel):
    phone: AllAuthPhone


class AllAuthRequestReauthenticationCode2(WireModel):
    email: AllAuthEmail


AllAuthRequestReauthenticationCode = Annotated[
    AllAuthRequestReauthenticationCode1 | AllAuthRequestReauthenticationCode2, Field(union_mode="left_to_right")
]
AllAuthPassword = str


class AllAuthReauthenticate(WireModel):
    password: AllAuthPassword


class AllAuthBaseSignup(WireModel):
    email: AllAuthEmail
    marketing_opt_out: Opt[bool] = MISSING


AllAuthProviderSignup = AllAuthBaseSignup
AllAuthPasskeySignup = AllAuthBaseSignup


class AllAuthSignup(AllAuthBaseSignup):
    password: AllAuthPassword


AllAuthAccessToken = str
AllAuthRefreshToken = str


class AllAuthLogin1(WireModel):
    password: AllAuthPassword
    username: AllAuthUsername


class AllAuthLogin2(WireModel):
    password: AllAuthPassword
    email: AllAuthEmail


class AllAuthLogin3(WireModel):
    password: AllAuthPassword
    phone: AllAuthPhone


AllAuthLogin = Annotated[AllAuthLogin1 | AllAuthLogin2 | AllAuthLogin3, Field(union_mode="left_to_right")]
AllAuthAuthenticatorId = int
AllAuthProviderList = list[AllAuthProvider]


class AllAuthSocialAccountConfiguration(WireModel):
    """Configuration of the Django `allauth.socialaccount` app."""

    providers: AllAuthProviderList


class AllAuthMfaConfiguration(WireModel):
    """Configuration of the Django `allauth.mfa` app."""

    supported_types: list[AllAuthAuthenticatorType]
    passkey_login_enabled: bool


class AllAuthUserSessionsConfiguration(WireModel):
    """Configuration of the Django `allauth.usersessions` app."""

    track_activity: bool


class AllAuthConfigurationResponseData(WireModel):
    account: AllAuthAccountConfiguration
    socialaccount: Opt[AllAuthSocialAccountConfiguration] = MISSING
    mfa: Opt[AllAuthMfaConfiguration] = MISSING
    usersessions: Opt[AllAuthUserSessionsConfiguration] = MISSING


class AllAuthConfigurationResponse(WireModel):
    data: AllAuthConfigurationResponseData
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class AllAuthResetPassword(WireModel):
    key: str
    password: AllAuthPassword


class AllAuthVerifyEmail(WireModel):
    key: str


class AllAuthVerifyPhone(WireModel):
    code: str


AllAuthOptionalTimestamp = float | None


class AllAuthErrorResponseErrorsItem(WireModel):
    code: str
    param: Opt[str] = MISSING
    message: str


class AllAuthErrorResponse(WireModel):
    status: Opt[Literal[400]] = MISSING
    errors: Opt[list[AllAuthErrorResponseErrorsItem]] = MISSING
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class AllAuthEmailAddress(WireModel):
    email: AllAuthEmail
    primary: bool
    verified: bool


class AllAuthBaseAuthenticator(WireModel):
    last_used_at: AllAuthOptionalTimestamp
    created_at: AllAuthTimestamp


class AllAuthTotpAuthenticator(AllAuthBaseAuthenticator):
    type: Literal["totp"]


class AllAuthWebAuthnAuthenticator(AllAuthBaseAuthenticator):
    type: Literal["webauthn"]
    id: AllAuthAuthenticatorId
    name: str
    is_passwordless: Opt[bool] = MISSING


class AllAuthRecoveryCodesAuthenticator(AllAuthBaseAuthenticator):
    type: Literal["recovery_codes"]
    total_code_count: int
    unused_code_count: int


class AllAuthSensitiveRecoveryCodesAuthenticator(AllAuthRecoveryCodesAuthenticator):
    unused_codes: list[AllAuthAuthenticatorCode]


AllAuthAuthenticatorList = list[
    Annotated[
        AllAuthTotpAuthenticator | AllAuthRecoveryCodesAuthenticator | AllAuthWebAuthnAuthenticator,
        Field(union_mode="left_to_right"),
    ]
]


class AllAuthProviderAccount(WireModel):
    uid: AllAuthProviderAccountId
    display: str
    provider: AllAuthProvider


class AllAuthEmailVerificationInfoData(WireModel):
    email: AllAuthEmail
    user: AllAuthUser


class AllAuthEmailVerificationInfoMeta(WireModel):
    is_authenticating: bool


class AllAuthEmailVerificationInfo(WireModel):
    status: AllAuthStatusOk
    data: AllAuthEmailVerificationInfoData
    meta: AllAuthEmailVerificationInfoMeta


class AllAuthWebAuthnCredentialRequestOptions(WireModel):
    request_options: dict[str, Any]


class AllAuthWebAuthnCredentialCreationOptions(WireModel):
    creation_options: dict[str, Any]


AllAuthWebAuthnCredential = dict[str, Any]


class AllAuthTotpSvgNotFoundResponseMeta(WireModel):
    secret: str
    totp_url: str
    totp_svg: str


class AllAuthTotpSvgNotFoundResponse(WireModel):
    """No TOTP authenticator yet: the secret to enrol and its QR code."""

    status: Literal[404]
    meta: AllAuthTotpSvgNotFoundResponseMeta


class AllAuthTotpNotFoundResponseMeta(WireModel):
    secret: str
    totp_url: str


class AllAuthTotpNotFoundResponse(WireModel):
    status: Literal[404]
    meta: AllAuthTotpNotFoundResponseMeta


class AllAuthRateLimitResponseErrorsItem(WireModel):
    code: str
    param: Opt[str] = MISSING
    message: str


class AllAuthRateLimitResponse(WireModel):
    """Too many requests: the call is rate limited."""

    status: Literal[429]
    errors: Opt[list[AllAuthRateLimitResponseErrorsItem]] = MISSING
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class AllAuthUnavailableResponseErrorsItem(WireModel):
    code: Literal["temporarily_unavailable"]
    message: str


class AllAuthUnavailableResponse(WireModel):
    """A security control of the call cannot be checked right now, so it is refused. Try again shortly."""

    status: Literal[503]
    errors: list[AllAuthUnavailableResponseErrorsItem]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


AllAuthRequestLogin = AllAuthLogin


class AllAuthRequestLoginWebAuthn(WireModel):
    credential: AllAuthWebAuthnCredential


class AllAuthRequestReauthenticateWebAuthn(WireModel):
    credential: AllAuthWebAuthnCredential


class AllAuthRequestAuthenticateWebAuthn(WireModel):
    credential: AllAuthWebAuthnCredential


AllAuthRequestMfaAuthenticate = AllAuthMfaAuthenticate
AllAuthRequestMfaTrust = AllAuthMfaTrust
AllAuthRequestConfirmLoginCode = AllAuthConfirmLoginCode
AllAuthRequestEndSessions = AllAuthEndSessions
AllAuthRequestPasskeySignup = AllAuthPasskeySignup


class AllAuthRequestProviderAccount(WireModel):
    provider: AllAuthProviderId
    account: AllAuthProviderAccountId


AllAuthRequestProviderRedirect = AllAuthProviderRedirect
AllAuthRequestProviderSignup = AllAuthProviderSignup
AllAuthRequestProviderToken = AllAuthProviderToken
AllAuthRequestReauthenticate = AllAuthReauthenticate


class AllAuthRequestRefreshToken(WireModel):
    refresh_token: AllAuthRefreshToken


AllAuthRequestRequestPassword = AllAuthRequestPassword
AllAuthRequestRequestLoginCode = AllAuthRequestLoginCode
AllAuthRequestRequestReauthenticationCode = AllAuthRequestReauthenticationCode


class AllAuthRequestSetupTotp(WireModel):
    code: AllAuthAuthenticatorCode


AllAuthRequestSignup = AllAuthSignup


class AllAuthRequestChangePassword(WireModel):
    current_password: Opt[AllAuthPassword] = MISSING
    new_password: str


class AllAuthRequestEmail(WireModel):
    email: AllAuthEmail


class AllAuthRequestMarkPrimaryEmail(WireModel):
    email: str
    primary: Literal[True]


class AllAuthRequestPhone(WireModel):
    phone: str


AllAuthRequestResetPassword = AllAuthResetPassword
AllAuthRequestVerifyEmail = AllAuthVerifyEmail
AllAuthRequestVerifyPhone = AllAuthVerifyPhone


class AllAuthRequestUpdateWebAuthn(WireModel):
    id: Opt[AllAuthAuthenticatorId] = MISSING
    name: Opt[str] = MISSING


class AllAuthRequestAddWebAuthnAuthenticator(WireModel):
    name: Opt[str] = MISSING
    credential: AllAuthWebAuthnCredential


class AllAuthRequestDeleteWebAuthn(WireModel):
    authenticators: list[AllAuthAuthenticatorId]


GetAllauthAppV1ConfigResponse = AllAuthConfigurationResponse
PostAllauthAppV1AuthLoginBody = AllAuthRequestLogin
PostAllauthAppV1AuthLoginResponse = AllAuthAuthenticatedResponse
PostAllauthAppV1AuthSignupBody = AllAuthRequestSignup
PostAllauthAppV1AuthSignupResponse = AllAuthAuthenticatedResponse


class GetAllauthAppV1AuthEmailVerifyHeaders(WireModel):
    x_email_verification_key: str = Field(alias="X-Email-Verification-Key")


GetAllauthAppV1AuthEmailVerifyResponse = AllAuthEmailVerificationInfo
PostAllauthAppV1AuthEmailVerifyBody = AllAuthRequestVerifyEmail
PostAllauthAppV1AuthEmailVerifyResponse = AllAuthAuthenticatedResponse


class PostAllauthAppV1AuthEmailVerifyResendResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthPhoneVerifyBody = AllAuthRequestVerifyPhone
PostAllauthAppV1AuthPhoneVerifyResponse = AllAuthAuthenticatedResponse


class PostAllauthAppV1AuthPhoneVerifyResendResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthReauthenticateBody = AllAuthRequestReauthenticate
PostAllauthAppV1AuthReauthenticateResponse = AllAuthAuthenticatedResponse
PostAllauthAppV1AuthReauthenticateCodeRequestBody = AllAuthRequestRequestReauthenticationCode


class PostAllauthAppV1AuthReauthenticateCodeRequestResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthReauthenticateCodeConfirmBody = AllAuthRequestConfirmLoginCode
PostAllauthAppV1AuthReauthenticateCodeConfirmResponse = AllAuthAuthenticatedResponse


class PostAllauthAppV1AuthReauthenticateCodeResendResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthPasswordRequestBody = AllAuthRequestRequestPassword


class PostAllauthAppV1AuthPasswordRequestResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class GetAllauthAppV1AuthPasswordResetHeaders(WireModel):
    x_password_reset_key: str = Field(alias="X-Password-Reset-Key")


class GetAllauthAppV1AuthPasswordResetResponseData(WireModel):
    user: Opt[AllAuthUser] = MISSING


class GetAllauthAppV1AuthPasswordResetResponse(WireModel):
    status: AllAuthStatusOk
    data: GetAllauthAppV1AuthPasswordResetResponseData
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthPasswordResetBody = AllAuthRequestResetPassword
PostAllauthAppV1AuthPasswordResetResponse = AllAuthAuthenticatedResponse
PostAllauthAppV1AuthProviderTokenBody = AllAuthRequestProviderToken
PostAllauthAppV1AuthProviderTokenResponse = AllAuthAuthenticatedResponse


class GetAllauthAppV1AuthProviderSignupResponseData(WireModel):
    email: list[AllAuthEmailAddress]
    account: AllAuthProviderAccount
    user: AllAuthUser


class GetAllauthAppV1AuthProviderSignupResponse(WireModel):
    status: AllAuthStatusOk
    data: GetAllauthAppV1AuthProviderSignupResponseData
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthProviderSignupBody = AllAuthRequestProviderSignup
PostAllauthAppV1AuthProviderSignupResponse = AllAuthAuthenticatedResponse
PostAllauthAppV1Auth2FaAuthenticateBody = AllAuthRequestMfaAuthenticate
PostAllauthAppV1Auth2FaAuthenticateResponse = AllAuthAuthenticatedResponse
PostAllauthAppV1Auth2FaReauthenticateBody = AllAuthRequestMfaAuthenticate
PostAllauthAppV1Auth2FaReauthenticateResponse = AllAuthAuthenticatedResponse


class GetAllauthAppV1AuthWebauthnAuthenticateResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthWebAuthnCredentialRequestOptions
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthWebauthnAuthenticateBody = AllAuthRequestAuthenticateWebAuthn
PostAllauthAppV1AuthWebauthnAuthenticateResponse = AllAuthAuthenticatedResponse


class GetAllauthAppV1AuthWebauthnReauthenticateResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthWebAuthnCredentialRequestOptions
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthWebauthnReauthenticateBody = AllAuthRequestReauthenticateWebAuthn
PostAllauthAppV1AuthWebauthnReauthenticateResponse = AllAuthAuthenticatedResponse


class GetAllauthAppV1AuthWebauthnLoginResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthWebAuthnCredentialRequestOptions
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AuthWebauthnLoginBody = AllAuthRequestLoginWebAuthn
PostAllauthAppV1AuthWebauthnLoginResponse = AllAuthAuthenticatedResponse
PostAllauthAppV1AuthWebauthnSignupBody = AllAuthRequestPasskeySignup


class GetAllauthAppV1AuthWebauthnSignupResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthWebAuthnCredentialCreationOptions
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PutAllauthAppV1AuthWebauthnSignupBody = AllAuthRequestAddWebAuthnAuthenticator
PutAllauthAppV1AuthWebauthnSignupResponse = AllAuthAuthenticatedResponse
PostAllauthAppV1AuthCodeRequestBody = AllAuthRequestRequestLoginCode
PostAllauthAppV1AuthCodeConfirmBody = AllAuthRequestConfirmLoginCode
PostAllauthAppV1AuthCodeConfirmResponse = AllAuthAuthenticatedResponse


class PostAllauthAppV1AuthCodeResendResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class GetAllauthAppV1AccountProvidersResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthProviderAccount]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


DeleteAllauthAppV1AccountProvidersBody = AllAuthRequestProviderAccount


class DeleteAllauthAppV1AccountProvidersResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthProviderAccount]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class GetAllauthAppV1AccountEmailResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthEmailAddress]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AccountEmailBody = AllAuthRequestEmail


class PostAllauthAppV1AccountEmailResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthEmailAddress]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PutAllauthAppV1AccountEmailBody = AllAuthRequestEmail


class PutAllauthAppV1AccountEmailResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PatchAllauthAppV1AccountEmailBody = AllAuthRequestMarkPrimaryEmail


class PatchAllauthAppV1AccountEmailResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthEmailAddress]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


DeleteAllauthAppV1AccountEmailBody = AllAuthRequestEmail


class DeleteAllauthAppV1AccountEmailResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthEmailAddress]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


GetAllauthAppV1AccountPhoneResponse = AllAuthPhoneNumbersResponse
PostAllauthAppV1AccountPhoneBody = AllAuthRequestPhone
PostAllauthAppV1AccountPhoneResponse = AllAuthPhoneNumberChangeResponse


class GetAllauthAppV1AccountAuthenticatorsResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthAuthenticatorList
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class GetAllauthAppV1AccountAuthenticatorsTotpResponseMeta(WireModel):
    recovery_codes_generated: Opt[bool] = MISSING


class GetAllauthAppV1AccountAuthenticatorsTotpResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[GetAllauthAppV1AccountAuthenticatorsTotpResponseMeta] = MISSING
    data: AllAuthTotpAuthenticator


PostAllauthAppV1AccountAuthenticatorsTotpBody = AllAuthRequestSetupTotp


class PostAllauthAppV1AccountAuthenticatorsTotpResponseMeta(WireModel):
    recovery_codes_generated: Opt[bool] = MISSING


class PostAllauthAppV1AccountAuthenticatorsTotpResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[PostAllauthAppV1AccountAuthenticatorsTotpResponseMeta] = MISSING
    data: AllAuthTotpAuthenticator


class DeleteAllauthAppV1AccountAuthenticatorsTotpResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class GetAllauthAppV1AccountAuthenticatorsRecoveryCodesResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthSensitiveRecoveryCodesAuthenticator
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class PostAllauthAppV1AccountAuthenticatorsRecoveryCodesResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthSensitiveRecoveryCodesAuthenticator
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class GetAllauthAppV1AccountAuthenticatorsWebauthnQuery(WireModel):
    passwordless: Opt[bool] = MISSING


class GetAllauthAppV1AccountAuthenticatorsWebauthnResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthWebAuthnCredentialCreationOptions
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PutAllauthAppV1AccountAuthenticatorsWebauthnBody = AllAuthRequestUpdateWebAuthn


class PutAllauthAppV1AccountAuthenticatorsWebauthnResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthWebAuthnAuthenticator
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


DeleteAllauthAppV1AccountAuthenticatorsWebauthnBody = AllAuthRequestDeleteWebAuthn


class DeleteAllauthAppV1AccountAuthenticatorsWebauthnResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AccountAuthenticatorsWebauthnBody = AllAuthRequestAddWebAuthnAuthenticator


class PostAllauthAppV1AccountAuthenticatorsWebauthnResponseMeta(WireModel):
    recovery_codes_generated: Opt[bool] = MISSING


class PostAllauthAppV1AccountAuthenticatorsWebauthnResponse(WireModel):
    status: AllAuthStatusOk
    data: AllAuthWebAuthnAuthenticator
    meta: PostAllauthAppV1AccountAuthenticatorsWebauthnResponseMeta


GetAllauthAppV1AuthSessionResponse = AllAuthAuthenticatedResponse
PostAllauthAppV1TokensRefreshBody = AllAuthRequestRefreshToken


class PostAllauthAppV1TokensRefreshResponseData(WireModel):
    access_token: AllAuthAccessToken
    refresh_token: Opt[AllAuthRefreshToken] = MISSING


class PostAllauthAppV1TokensRefreshResponse(WireModel):
    status: AllAuthStatusOk
    data: PostAllauthAppV1TokensRefreshResponseData
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


PostAllauthAppV1AccountPasswordChangeBody = AllAuthRequestChangePassword


class GetAllauthAppV1AuthSessionsResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthSession]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


DeleteAllauthAppV1AuthSessionsBody = AllAuthRequestEndSessions


class DeleteAllauthAppV1AuthSessionsResponse(WireModel):
    status: AllAuthStatusOk
    data: list[AllAuthSession]
    meta: Opt[AllAuthBaseAuthenticationMeta] = MISSING


class GetAllauthAppV1AccountAuthenticatorsTotpSvgResponseMeta(WireModel):
    recovery_codes_generated: Opt[bool] = MISSING


class GetAllauthAppV1AccountAuthenticatorsTotpSvgResponse(WireModel):
    status: AllAuthStatusOk
    meta: Opt[GetAllauthAppV1AccountAuthenticatorsTotpSvgResponseMeta] = MISSING
    data: AllAuthTotpAuthenticator
