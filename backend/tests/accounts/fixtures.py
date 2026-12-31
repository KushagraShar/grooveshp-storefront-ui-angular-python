"""What Django and allauth answer in these tests: each body is valid against the generated schema of its operation."""

from typing import Any

type Json = dict[str, Any]

TIMESTAMP = "2026-01-01T00:00:00Z"
EPOCH = 1_767_225_600

STORE_HOST = "shop.test"
_STORE_FEATURES = (
    "customerAccounts",
    "blog",
    "blogComments",
    "productReviews",
    "accountReviews",
    "favourites",
    "newsletter",
    "feedback",
    "loyalty",
    "promotions",
    "giftCards",
    "wholesale",
    "productSuggestions",
    "productAlerts",
    "b2bInvoicing",
    "contactAttachments",
    "chatWidget",
    "staffAiAccess",
    "priceHistory",
    "catalogue",
    "cart",
    "webPush",
)
_STORE_PREFERENCES = (
    "mobileBottomNav",
    "stickyAddToCart",
    "cartDrawerSuggestions",
    "recentlyViewed",
    "productAssurances",
    "demoAccount",
    "externalLinksNewTab",
    "blogFaqFirstOpen",
    "blogReadingAids",
    "blogListen",
    "newsSitemap",
    "checkoutReminders",
)
_STORE_TEXTS = (
    "storeDescription",
    "logoLightUrl",
    "logoDarkUrl",
    "faviconUrl",
    "stripePublishableKey",
    "vapidPublicKey",
    "metaPixelId",
    "tiktokPixelId",
    "gaTrackingId",
    "googleAdsConversionId",
    "googleAdsPurchaseLabel",
    "googleAdsAddToCartLabel",
    "googleAdsBeginCheckoutLabel",
    "googleAdsAddPaymentInfoLabel",
    "googleAdsPageViewLabel",
    "totpIssuer",
    "socialsDiscord",
    "socialsFacebook",
    "socialsInstagram",
    "socialsLinkedin",
    "socialsPinterest",
    "socialsReddit",
    "socialsTiktok",
    "socialsTwitter",
    "socialsYoutube",
)


def fixture_uuid(scope: int, id_: int) -> str:
    return f"00000000-0000-4{scope:03x}-8000-{id_:012x}"


def make_store(*off: str) -> Json:
    """What Django resolves the store's host to: a store with every feature on except the ones named."""
    return {
        **dict.fromkeys(_STORE_TEXTS, ""),
        "schemaName": "test",
        "name": STORE_HOST,
        "storeName": STORE_HOST,
        "defaultLocale": "el",
        "defaultCurrency": "EUR",
        "primaryDomain": STORE_HOST,
        "apiDomain": STORE_HOST,
        "assetsDomain": STORE_HOST,
        "staticDomain": STORE_HOST,
        "blogCoverCropPosition": "attention",
        "loyaltyEnabled": False,
        "blogEnabled": False,
        "promotionsEnabled": False,
        "agentCommerceEnabled": True,
        "agentHostedPaymentEnabled": True,
        "agentPaymentInstruments": [],
        "productFeedsEnabled": True,
        "giftCardsEnabled": False,
        "b2bEnabled": False,
        "allowedCspSources": [],
        "features": {name: name not in off for name in _STORE_FEATURES},
        "preferences": dict.fromkeys(_STORE_PREFERENCES, False),
    }


# --- allauth ---


def make_session_response(user: Json | None = None, methods: list[Json] | None = None) -> Json:
    """allauth's 200 for a signed-in session, and for every step that completes a sign-in."""
    signed_in = {
        "id": 7,
        "display": "Shopper",
        "email": "shopper@example.com",
        "has_usable_password": True,
        **(user or {}),
    }
    return {
        "status": 200,
        "data": {
            "user": signed_in,
            "methods": methods or [{"method": "password", "at": EPOCH, "email": signed_in["email"]}],
        },
        "meta": {"is_authenticated": True},
    }


def make_pending_flow(flow_id: str, **flow: Any) -> Json:
    """allauth's 401 for a visitor with one flow pending: the "go on to the next step" answer."""
    return {
        "status": 401,
        "data": {"flows": [{"id": flow_id, "is_pending": True, **flow}]},
        "meta": {"is_authenticated": False},
    }


LOGGED_OUT: Json = {
    "status": 401,
    "data": {"flows": [{"id": "login"}]},
    "meta": {"is_authenticated": False},
}
"""What allauth answers a logout, or a password change, with: the 401 of the visitor who is signed out now."""

SESSION_GONE: Json = {"status": 410, "data": {"flows": []}, "meta": {"is_authenticated": False}}


def make_bad_response(code: str, param: str, message: str) -> Json:
    return {"status": 400, "errors": [{"code": code, "param": param, "message": message}]}


def make_provider(id_: str = "google", **overrides: Any) -> Json:
    return {"id": id_, "name": id_.title(), "flows": ["provider_redirect", "provider_token"], **overrides}


def make_all_auth_config(**sections: Any) -> Json:
    """allauth's `/config` answer; a section given replaces the whole of it, `None` leaves it out."""
    data = {
        "account": {
            "authentication_method": "email",
            "is_open_for_signup": True,
            "email_verification_by_code_enabled": True,
            "login_by_code_enabled": True,
        },
        "socialaccount": {"providers": [make_provider()]},
        "mfa": {"supported_types": ["totp", "recovery_codes", "webauthn"], "passkey_login_enabled": True},
        "usersessions": {"track_activity": False},
        **sections,
    }
    return {"status": 200, "data": {name: section for name, section in data.items() if section is not None}}


# --- Django ---


def make_user_details(id_: int = 1, **overrides: Any) -> Json:
    return {
        "pk": id_,
        "id": id_,
        "email": f"user{id_}@example.com",
        "firstName": "",
        "lastName": "",
        "username": f"user{id_}",
        "twitter": None,
        "linkedin": None,
        "facebook": None,
        "instagram": None,
        "website": None,
        "youtube": None,
        "github": None,
        "languageCode": "el",
        "isActive": True,
        "isStaff": False,
        "isSuperuser": False,
        "createdAt": TIMESTAMP,
        "updatedAt": TIMESTAMP,
        "uuid": fixture_uuid(17, id_),
        "mainImagePath": "",
        **overrides,
    }


def make_user_address(id_: int = 5, **overrides: Any) -> Json:
    return {
        "id": id_,
        "title": "Σπίτι",
        "firstName": "Μαρία",
        "lastName": "Παπαδοπούλου",
        "street": "Ερμού",
        "streetNumber": "12",
        "city": "Αθήνα",
        "zipcode": "10563",
        "floor": "",
        "locationType": "",
        "phone": "+306912345678",
        "notes": "",
        "isMain": False,
        "user": 7,
        "country": "GR",
        "region": "GR-I",
        "shippable": True,
        "createdAt": TIMESTAMP,
        "updatedAt": TIMESTAMP,
        "uuid": fixture_uuid(11, id_),
        **overrides,
    }


def make_tier(id_: int = 1, **overrides: Any) -> Json:
    return {
        "id": id_,
        "translations": {
            "el": {"name": "Χάλκινο", "description": "Η πρώτη βαθμίδα"},
            "en": {"name": "Bronze", "description": "The first tier"},
        },
        "requiredLevel": 1,
        "pointsMultiplier": 1,
        "icon": None,
        "mainImagePath": "",
        "iconFilename": "",
        **overrides,
    }


def make_loyalty_summary(**overrides: Any) -> Json:
    return {
        "pointsBalance": 1500,
        "totalXp": 1500,
        "level": 2,
        "tier": None,
        "pointsToNextTier": 500,
        "streak": None,
        **overrides,
    }


def make_reading_streak(**overrides: Any) -> Json:
    return {
        "days": 3,
        "longest": 3,
        "graceUsed": 0,
        "completed": False,
        "readToday": False,
        "showBadge": False,
        "target": 7,
        "graceDays": 1,
        "points": 50,
        "badge": "Διαβάζω καθημερινά",
        **overrides,
    }


def make_product_points(product_id: int = 1, **overrides: Any) -> Json:
    return {"productId": product_id, "potentialPoints": 24, "tierMultiplierApplied": False, **overrides}


def make_gift_card(id_: int = 1, **overrides: Any) -> Json:
    return {
        "id": id_,
        "uuid": fixture_uuid(25, id_),
        "code": f"GC-TEST-{id_:04}",
        "initialValue": 50,
        "balance": 50,
        "status": "ACTIVE",
        "expiresAt": None,
        "recipientEmail": "shopper@example.com",
        "recipientName": "Δήμος Δοκιμής",
        "senderName": "Μαρία",
        "message": "",
        "deliveredAt": TIMESTAMP,
        "transactions": [],
        "createdAt": TIMESTAMP,
        **overrides,
    }


def make_business_profile(**overrides: Any) -> Json:
    return {
        "uuid": fixture_uuid(26, 1),
        "status": "APPROVED",
        "customerGroupName": "Χονδρική",
        "companyName": "Groove Office ΙΚΕ",
        "vatId": "EL801234567",
        "taxOffice": "Δ΄ Θεσσαλονίκης",
        "activity": "Λιανικό εμπόριο αξεσουάρ κινητών",
        "billingStreet": "Τσιμισκή",
        "billingStreetNumber": "100",
        "billingCity": "Θεσσαλονίκη",
        "billingZipcode": "54622",
        "viesStatus": "VALID",
        "viesCheckedAt": TIMESTAMP,
        "viesName": "GROOVE OFFICE IKE",
        "rejectionReason": "",
        "createdAt": TIMESTAMP,
        "updatedAt": TIMESTAMP,
        **overrides,
    }


def make_page(*results: Json) -> Json:
    """A page of a list as Django paginates it."""
    return {
        "links": {"next": None, "previous": None},
        "count": len(results),
        "totalPages": 1,
        "pageSize": 12,
        "pageTotalResults": len(results),
        "page": 1,
        "results": list(results),
    }


def make_user_subscription(topic: int = 1, **overrides: Any) -> Json:
    return {
        "id": 1,
        "user": 1,
        "topic": topic,
        "topicDetails": {
            "translations": {"el": {"name": f"Θέμα {topic}", "description": f"Περιγραφή θέματος {topic}"}},
            "id": topic,
            "uuid": fixture_uuid(20, topic),
            "slug": f"topic-{topic}",
            "category": "MARKETING",
            "isActive": True,
            "isDefault": False,
            "requiresConfirmation": False,
            "subscriberCount": 0,
        },
        "status": "ACTIVE",
        "subscribedAt": TIMESTAMP,
        "unsubscribedAt": None,
        "createdAt": TIMESTAMP,
        "updatedAt": TIMESTAMP,
        **overrides,
    }


def make_email_preferences(*types: Json) -> Json:
    return {"types": list(types) or [{"key": "user.reengagement", "title": "Μας λείπετε", "enabled": False}]}
