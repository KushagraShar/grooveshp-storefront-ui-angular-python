"""The stores behind the hosts, their settings and their own texts."""

import hashlib
from dataclasses import dataclass, field

from ..clock import Scope, days_ago, uid
from ..data import read_json
from ..http import Row, not_found
from ..text import LOCALES

FEATURES = (
    "customerAccounts blog blogComments productReviews accountReviews favourites newsletter feedback loyalty "
    "promotions giftCards wholesale productSuggestions productAlerts b2bInvoicing contactAttachments chatWidget "
    "priceHistory catalogue cart"
).split()
# Off: the first needs an AI provider, the second a browser's push service.
OFF_FEATURES = ("staffAiAccess", "webPush")
PREFERENCES = (
    "mobileBottomNav stickyAddToCart cartDrawerSuggestions recentlyViewed productAssurances blogReadingAids "
    "checkoutReminders"
).split()
OFF_PREFERENCES = ("demoAccount", "externalLinksNewTab", "blogFaqFirstOpen", "blogListen", "newsSitemap")
PLAN_FLAGS = (
    "loyaltyEnabled blogEnabled promotionsEnabled giftCardsEnabled b2bEnabled recommendationsEnabled "
    "agentCommerceEnabled agentHostedPaymentEnabled productFeedsEnabled"
).split()
# No tracker, no key of an outside service: a page drawn against the mock asks the network for nothing.
# `consent.localhost` is the exception (`settings` in `data/store.json`), to see how a shop asks before it tracks.
BLANK = (
    "logoLightUrl logoDarkUrl faviconUrl stripePublishableKey vapidPublicKey metaPixelId tiktokPixelId gaTrackingId "
    "googleAdsConversionId googleAdsPurchaseLabel googleAdsAddToCartLabel googleAdsBeginCheckoutLabel "
    "googleAdsAddPaymentInfoLabel googleAdsPageViewLabel assetsDomain socialsDiscord socialsPinterest socialsReddit "
    "socialsTiktok socialsLinkedin socialsTwitter"
).split()
# Which texts a shopper accepts by version when they order.
VERSIONED = ("terms", "privacy")


@dataclass
class Store:
    tenants: dict[str, Row] = field(default_factory=dict)
    legal_identity: Row = field(default_factory=dict)
    settings: Row = field(default_factory=dict)
    pages: list[Row] = field(default_factory=list)

    def __post_init__(self) -> None:
        seed = read_json("store.json")
        self.tenants = {host: _tenant(host, row) for host, row in seed["tenants"].items()}
        self.legal_identity = seed["legalIdentity"]
        self.settings = seed["settings"]
        self.pages = [_page(row) for row in read_json("pages.json")]

    def known_host(self, host: str) -> str:
        """The host that names the caller's store: a tool that asks for none means the first one."""
        return host if host in self.tenants else "localhost"

    def tenant(self, host: str) -> Row:
        if host not in self.tenants:
            raise not_found("No store answers at this domain.")
        return self.tenants[host]

    def page(self, slug: str) -> Row:
        for page in self.pages:
            if page["slug"] == slug:
                return page
        raise not_found("No ContentPage matches the given query.")


def _tenant(host: str, row: Row) -> Row:
    return {
        **dict.fromkeys(BLANK, ""),
        **dict.fromkeys(PLAN_FLAGS, True),
        "schemaName": row["schemaName"],
        "name": row["storeName"],
        "storeName": row["storeName"],
        "storeDescription": row["el"],
        "storeDescriptionI18n": {locale: row[locale] for locale in LOCALES},
        "isPlatformStorefront": row.get("isPlatform", False),
        "defaultLocale": "el",
        "availableLocales": list(LOCALES),
        "defaultCurrency": "EUR",
        "shippingCarriers": [{"code": "acs", "name": "ACS Courier"}, {"code": "boxnow", "name": "BOX NOW"}],
        "primaryDomain": host,
        "apiDomain": host,
        "staticDomain": host,
        "features": {**dict.fromkeys(FEATURES, True), **dict.fromkeys(OFF_FEATURES, False)},
        "preferences": {**dict.fromkeys(PREFERENCES, True), **dict.fromkeys(OFF_PREFERENCES, False)},
        "blogCoverCropPosition": "attention",
        "codeResendCooldownSeconds": 30,
        "agentPaymentInstruments": [],
        "allowedCspSources": [],
        "totpIssuer": row["storeName"],
        "socialsFacebook": "https://www.facebook.com/example",
        "socialsInstagram": "https://www.instagram.com/example",
        "socialsYoutube": "https://www.youtube.com/@example",
        **row.get("settings", {}),
    }


def _page(row: Row) -> Row:
    seo = {"seoTitle": "", "seoDescription": "", "seoKeywords": ""}
    versions = {locale: hashlib.sha256(row[locale][1].encode()).hexdigest() for locale in LOCALES}
    return {
        "id": row["id"],
        "uuid": uid(Scope.CONTENT_PAGE, row["id"]),
        "slug": row["slug"],
        "translations": {locale: {"title": row[locale][0], "body": row[locale][1], **seo} for locale in LOCALES},
        "translatedLocales": list(LOCALES),
        "isPublished": True,
        "publishedAt": days_ago(120),
        "createdAt": days_ago(120),
        "updatedAt": days_ago(120),
        "embeddedVideos": [],
        "contentHashes": versions if row["slug"] in VERSIONED else None,
    }
