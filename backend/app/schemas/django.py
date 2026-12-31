"""The models of Django's API.

Written by `scripts/generate_schemas.py` from `openapi/schema.json`: change the document, not this file.
"""

import re
from typing import Annotated, Any, Literal

from pydantic import Field

from app.schemas.base import MISSING, CoercedInt, Email, IsoDate, IsoDateTime, Opt, Url, Uuid, WireModel


class AiBudget(WireModel):
    """A store's AI tokens this calendar month and the budget they meet."""

    monthTokens: int
    monthlyTokenBudget: int | None
    exhausted: bool
    resetsAt: IsoDateTime


AiFeatureEnum = Literal["chat", "builder"]


class AiUsageReportRequest(WireModel):
    """One model turn the agent gateway made with a store's AI key."""

    schemaName: Annotated[str, Field(min_length=1, max_length=63)]
    feature: AiFeatureEnum
    model: Annotated[str, Field(min_length=1, max_length=128)]
    inputTokens: Annotated[int, Field(ge=0, le=1000000000)]
    outputTokens: Annotated[int, Field(ge=0, le=1000000000)]


class AcsAddressValidationRequestRequest(WireModel):
    """Free-text address payload — ACS does its own parsing."""

    address: Annotated[str, Field(min_length=1, max_length=500)]
    addressId: Opt[Annotated[str, Field(max_length=64)]] = MISSING
    language: Annotated[str, Field(max_length=2)] = "GR"


class AcsAddressValidationResponse(WireModel):
    """A single resolved address — the first ACSObjectOutput row."""

    geoId: Opt[int | None] = MISSING
    resolvedStreet: Opt[str] = MISSING
    resolvedStreetNum: Opt[str] = MISSING
    resolvedZip: Opt[str] = MISSING
    resolvedArea: Opt[str] = MISSING
    resolvedLong: Opt[float | None] = MISSING
    resolvedLat: Opt[float | None] = MISSING
    resolvedStationId: Opt[str] = MISSING
    resolvedBranchId: Opt[int | None] = MISSING
    resolvedProvidence: Opt[str] = MISSING
    addressId: Opt[str] = MISSING


class AcsCancelResponse(WireModel):
    status: str
    voucherNo: str


AcsChargeType = Literal[1, 2]


class AcsPickupList(WireModel):
    id: int
    pickupListNo: str
    issuedAt: IsoDateTime
    issuedBy: int | None
    issuedByUsername: str | None
    billingCode: str
    voucherCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


ShipmentStateEnum = Literal[
    "pending_creation",
    "new",
    "in_transit",
    "at_destination",
    "out_for_delivery",
    "delivered",
    "attempted",
    "returned",
    "canceled",
    "lost",
]
ShippingKind = Literal["home_delivery", "pickup_point"]
ShopKindEnum = Literal[1, 2, 3, 4, 5, 7, 8]


class AcsStation(WireModel):
    """List serializer for ACS stations / Smartpoints."""

    id: int
    uuid: Uuid
    externalId: str
    branchCode: str = ""
    shopKind: ShopKindEnum
    name: str
    addressLine1: str
    city: str
    postalCode: str
    countryCode: str
    lat: str | None
    lng: str | None
    maxWeightKg: str
    workingHours: str
    isActive: bool
    lastSyncedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class AcsTrackingEvent(WireModel):
    id: int
    eventTime: IsoDateTime
    checkpointAction: str
    checkpointLocation: str
    notes: str
    receivedAt: IsoDateTime


class AcsShipmentDetail(WireModel):
    """Detail serializer used on the order-detail endpoint."""

    id: int
    uuid: Uuid
    voucherNo: str | None
    shipmentState: ShipmentStateEnum
    shipmentStateDisplay: str
    deliveryKind: ShippingKind
    weightGrams: int
    itemQuantity: int
    chargeType: AcsChargeType
    deliveryProducts: str
    lastEventAt: IsoDateTime | None
    lastPolledAt: IsoDateTime | None
    deliveryDate: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    stationDestinationExternalId: str
    stationBranchDestination: str
    station: AcsStation | None
    events: list[AcsTrackingEvent]
    labelUrl: str | None
    cancelRequestedAt: IsoDateTime | None


class AcsStationDetail(WireModel):
    """List serializer for ACS stations / Smartpoints."""

    id: int
    uuid: Uuid
    externalId: str
    branchCode: str = ""
    shopKind: ShopKindEnum
    name: str
    addressLine1: str
    city: str
    postalCode: str
    countryCode: str
    lat: str | None
    lng: str | None
    maxWeightKg: str
    workingHours: str
    isActive: bool
    lastSyncedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    addressLine2: str
    region: str
    phone: str


ActionEnum = Literal["subscribe", "unsubscribe"]


class AddTrackingRequest(WireModel):
    trackingNumber: Annotated[str, Field(min_length=1, max_length=100)]
    shippingCarrier: Annotated[str, Field(min_length=1, max_length=50)]


AgentActionTierEnum = Literal["a", "b", "c"]
AgentChangeStateEnum = Literal["proposed", "applied", "declined", "expired"]
ReferenceUnitEnum = Literal["kg", "l", "m", "m2", "m3", "wash", "dose", "piece"]
NetQuantityUnitEnum = Literal["g", "kg", "ml", "l", "m", "m2", "m3", "wash", "dose", "piece"]


class PricePerUnit(WireModel):
    """The price of one kilogram, litre, metre, wash, dose or piece, with VAT, for the price it stands beside (Directive 98/6/EC)."""

    amount: Annotated[float, Field(gt=-10000000000000000, lt=10000000000000000)]
    priorAmount: Annotated[float, Field(gt=-10000000000000000, lt=10000000000000000)] | None
    per: ReferenceUnitEnum
    quantity: Annotated[float, Field(gt=-1000000, lt=1000000)]
    unit: NetQuantityUnitEnum


class AgentFavourite(WireModel):
    """Compact favourite row for agents — the storefront's favourite serializers embed the full product detail payload, which is far more than a tool result should carry."""

    effectivePrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    reductionStartedAt: IsoDateTime | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    productId: int
    name: str
    finalPrice: str
    currency: str
    inStock: bool
    addedAt: IsoDateTime


class AgentProfile(WireModel):
    id: int
    email: Email
    firstName: str
    lastName: str


AgentProtocolEnum = Literal["ucp", "acp", "mcp"]


class AnalyticsPurchaseItem(WireModel):
    """One line of ``analyticsPurchase.items`` (GA4 ``purchase`` shape)."""

    itemId: str
    itemName: str
    quantity: int
    price: float
    discount: Opt[float] = MISSING


class AnalyticsPurchase(WireModel):
    """GA4 ``purchase`` figures shared by the storefront tag and server MP."""

    currency: str
    value: float
    tax: float
    shipping: float
    items: list[AnalyticsPurchaseItem]


ColorEnum = Literal["primary", "secondary", "neutral", "info", "success", "warning", "error"]


class AnnouncementBarOverride(WireModel):
    """A serializer that refuses a key it does not declare."""

    text: Opt[Annotated[str, Field(max_length=200)]] = MISSING
    shortText: Opt[Annotated[str, Field(max_length=80)]] = MISSING


class AnnouncementBar(WireModel):
    """The strip above the storefront header."""

    enabled: bool
    text: Annotated[str, Field(max_length=200)]
    shortText: Opt[Annotated[str, Field(max_length=80)]] = MISSING
    code: Opt[Annotated[str, Field(max_length=40, pattern=r"^\S+$")]] = MISSING
    link: Opt[
        Annotated[str, Field(max_length=1000, pattern=r"^(/|https://)")] | Annotated[str, Field(max_length=0)]
    ] = MISSING
    icon: Opt[
        Annotated[str, Field(max_length=100, pattern=r"^i-[a-z0-9:-]+$")] | Annotated[str, Field(max_length=0)]
    ] = MISSING
    color: Opt[ColorEnum] = MISSING
    dismissible: Opt[bool] = MISSING
    id: Opt[Annotated[str, Field(max_length=64)]] = MISSING
    i18n: Opt[dict[str, AnnouncementBarOverride]] = MISSING


class Staff(WireModel):
    id: int
    name: str


class Asset(WireModel):
    id: int
    path: str
    width: int
    height: int
    mime: str
    sizeBytes: int
    focalX: float
    focalY: float
    alt: dict[str, str]
    uploadedBy: Staff | None
    usedBy: list[str]
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class AssetImportRequest(WireModel):
    url: Annotated[str, Field(min_length=1, max_length=1000)]
    focalX: Opt[float | None] = MISSING
    focalY: Opt[float | None] = MISSING
    alt: Opt[Any] = MISSING


class AssetStored(WireModel):
    """The answer to an upload or an import: the asset, and whether it was already in the library."""

    id: int
    path: str
    width: int
    height: int
    mime: str
    sizeBytes: int
    focalX: float
    focalY: float
    alt: dict[str, str]
    uploadedBy: Staff | None
    usedBy: list[str]
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    duplicate: bool


class AssetUploadRequest(WireModel):
    file: str
    focalX: Opt[float | None] = MISSING
    focalY: Opt[float | None] = MISSING
    alt: Opt[Any] = MISSING


class AssistantBudget(WireModel):
    exhausted: bool
    resetsAt: IsoDateTime


class AssistantState(WireModel):
    """The editor's AI assistant in this store, as this person sees it."""

    available: bool
    settingsUrl: Url | None
    budget: AssistantBudget


class AttributeTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class AttributeTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class AttributeTranslations(WireModel):
    el: Opt[AttributeTranslationsEl] = MISSING
    en: Opt[AttributeTranslationsEn] = MISSING


class Attribute(WireModel):
    """Serializer for Attribute with translations."""

    id: int
    uuid: Uuid
    translations: AttributeTranslations
    active: Opt[bool] = MISSING
    sortOrder: int | None
    valuesCount: int
    usageCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class AttributeValueTranslationsEl(WireModel):
    value: Opt[str] = MISSING


class AttributeValueTranslationsEn(WireModel):
    value: Opt[str] = MISSING


class AttributeValueTranslations(WireModel):
    el: Opt[AttributeValueTranslationsEl] = MISSING
    en: Opt[AttributeValueTranslationsEn] = MISSING


class AttributeValue(WireModel):
    """Serializer for AttributeValue with translations."""

    id: int
    uuid: Uuid
    attribute: int
    attributeName: str
    translations: AttributeValueTranslations
    active: Opt[bool] = MISSING
    sortOrder: int | None
    usageCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class AuthPanelOverride(WireModel):
    """A serializer that refuses a key it does not declare."""

    tagline: Annotated[str, Field(max_length=200)]


class AuthPanel(WireModel):
    """The photo and the line on the ink panel beside the sign-in pages."""

    imageUrl: Opt[Annotated[str, Field(max_length=1000)]] = MISSING
    tagline: Opt[Annotated[str, Field(max_length=200)]] = MISSING
    i18n: Opt[dict[str, AuthPanelOverride]] = MISSING


class B2bErrorResponse(WireModel):
    detail: str
    reason: str
    code: Opt[str] = MISSING


class B2bPrice(WireModel):
    productId: int
    netPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    discountPercent: Annotated[float, Field(gt=-1000, lt=1000)]
    pricePerUnit: Opt[PricePerUnit | None] = MISSING


class BadgePreferenceRequest(WireModel):
    showBadge: bool


BenefitTypeEnum = Literal["PERCENTAGE", "FIXED_AMOUNT", "FREE_SHIPPING", "BXGY", "FREE_GIFT"]
BlankEnum = Literal[""]


class EmbeddedVideo(WireModel):
    videoId: str
    madeForKids: bool | None


class BlogAuthorTranslationsEl(WireModel):
    bio: Opt[str] = MISSING


class BlogAuthorTranslationsEn(WireModel):
    bio: Opt[str] = MISSING


class BlogAuthorTranslations(WireModel):
    el: Opt[BlogAuthorTranslationsEl] = MISSING
    en: Opt[BlogAuthorTranslationsEn] = MISSING


class BlogAuthor(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: BlogAuthorTranslations
    embeddedVideos: list[EmbeddedVideo]
    id: int
    uuid: Uuid
    user: int
    website: Annotated[str, Field(max_length=200)] | None
    sameAs: list[Annotated[Url, Field(max_length=500)]]
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    numberOfPosts: int
    totalLikesReceived: int


class UserPublic(WireModel):
    """The author identity shown to anyone, including anonymous callers."""

    id: int
    username: str | None
    firstName: str
    lastName: str
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None


BlogPostLevelEnum = Literal[1, 2, 3]
NullEnum = None


class BlogPostTranslationsEl(WireModel):
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING


class BlogPostTranslationsEn(WireModel):
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING


class BlogPostTranslations(WireModel):
    el: Opt[BlogPostTranslationsEl] = MISSING
    en: Opt[BlogPostTranslationsEn] = MISSING


class BlogPost(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    uuid: Uuid
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    translations: BlogPostTranslations
    translatedLocales: list[str]
    author: int
    category: int
    tags: list[int]
    featured: Opt[bool] = MISSING
    level: BlogPostLevelEnum | NullEnum | None
    viewCount: int
    likesCount: int
    commentsCount: int
    tagsCount: int
    isPublished: Opt[bool] = MISSING
    publishedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    readingTime: int
    contentPreview: str


class BlogAuthorDetailTranslationsEl(WireModel):
    bio: Opt[str] = MISSING


class BlogAuthorDetailTranslationsEn(WireModel):
    bio: Opt[str] = MISSING


class BlogAuthorDetailTranslations(WireModel):
    el: Opt[BlogAuthorDetailTranslationsEl] = MISSING
    en: Opt[BlogAuthorDetailTranslationsEn] = MISSING


class BlogAuthorDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: BlogAuthorDetailTranslations
    embeddedVideos: list[EmbeddedVideo]
    id: int
    uuid: Uuid
    user: UserPublic
    website: Annotated[str, Field(max_length=200)] | None
    sameAs: list[Annotated[Url, Field(max_length=500)]]
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    numberOfPosts: int
    totalLikesReceived: int
    recentPosts: list[BlogPost]
    topPosts: list[BlogPost]


class BlogAuthorWriteRequestTranslationsEl(WireModel):
    bio: Opt[str] = MISSING


class BlogAuthorWriteRequestTranslationsEn(WireModel):
    bio: Opt[str] = MISSING


class BlogAuthorWriteRequestTranslations(WireModel):
    el: Opt[BlogAuthorWriteRequestTranslationsEl] = MISSING
    en: Opt[BlogAuthorWriteRequestTranslationsEn] = MISSING


class BlogAuthorWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: BlogAuthorWriteRequestTranslations
    user: int
    website: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    sameAs: Opt[Annotated[list[Annotated[Url, Field(min_length=1, max_length=500)]], Field(max_length=10)]] = MISSING


class BlogCategoryTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class BlogCategoryTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class BlogCategoryTranslations(WireModel):
    el: Opt[BlogCategoryTranslationsEl] = MISSING
    en: Opt[BlogCategoryTranslationsEn] = MISSING


class BlogCategory(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: BlogCategoryTranslations
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    parent: Opt[int | None] = MISSING
    level: int
    sortOrder: int | None
    postCount: int
    hasChildren: bool
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    icon: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class BlogCategoryDetailTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    introText: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class BlogCategoryDetailTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    introText: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class BlogCategoryDetailTranslations(WireModel):
    el: Opt[BlogCategoryDetailTranslationsEl] = MISSING
    en: Opt[BlogCategoryDetailTranslationsEn] = MISSING


class BlogCategoryDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: BlogCategoryDetailTranslations
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    parent: Opt[int | None] = MISSING
    level: int
    sortOrder: int | None
    postCount: int
    hasChildren: bool
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    icon: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    embeddedVideos: list[EmbeddedVideo]
    children: list[BlogCategory]
    ancestors: list[BlogCategory]
    siblingsCount: int
    descendantsCount: int
    recursivePostCount: int
    categoryPath: str
    treeId: int
    uuid: Uuid


class BlogCategoryReorderItemRequest(WireModel):
    id: int
    sortOrder: int


class BlogCategoryReorderRequestRequest(WireModel):
    categories: list[BlogCategoryReorderItemRequest]


class BlogCategoryReorderResponse(WireModel):
    updatedCount: int
    message: str


class BlogCategoryWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    introText: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class BlogCategoryWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    introText: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class BlogCategoryWriteRequestTranslations(WireModel):
    el: Opt[BlogCategoryWriteRequestTranslationsEl] = MISSING
    en: Opt[BlogCategoryWriteRequestTranslationsEn] = MISSING


class BlogCategoryWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: BlogCategoryWriteRequestTranslations
    slug: Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    parent: Opt[int | None] = MISSING
    image: Opt[str | None] = MISSING
    icon: Opt[Annotated[str, Field(max_length=100)]] = MISSING


class BlogCommentTranslationsEl(WireModel):
    content: Opt[str] = MISSING


class BlogCommentTranslationsEn(WireModel):
    content: Opt[str] = MISSING


class BlogCommentTranslations(WireModel):
    el: Opt[BlogCommentTranslationsEl] = MISSING
    en: Opt[BlogCommentTranslationsEn] = MISSING


class BlogComment(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: BlogCommentTranslations
    user: UserPublic | None
    readingBadge: str | None
    contentPreview: str | None
    isReply: bool
    parent: int | None
    hasReplies: bool
    approved: bool
    isEdited: bool
    likesCount: int
    repliesCount: int
    userHasLiked: bool
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class BlogCommentDetailTranslationsEl(WireModel):
    content: Opt[str] = MISSING


class BlogCommentDetailTranslationsEn(WireModel):
    content: Opt[str] = MISSING


class BlogCommentDetailTranslations(WireModel):
    el: Opt[BlogCommentDetailTranslationsEl] = MISSING
    en: Opt[BlogCommentDetailTranslationsEn] = MISSING


class BlogCommentDetailParentComment(WireModel):
    id: int
    contentPreview: str
    user: UserPublic | None
    createdAt: IsoDateTime


class BlogCommentDetailAncestorsPathItem(WireModel):
    id: int
    contentPreview: str
    user: UserPublic | None


class BlogCommentDetailTreePosition(WireModel):
    level: int
    treeId: int
    approvedDescendantsCount: int
    siblingsCount: int


class BlogCommentDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: BlogCommentDetailTranslations
    user: UserPublic | None
    readingBadge: str | None
    contentPreview: str | None
    isReply: bool
    parent: int | None
    hasReplies: bool
    approved: bool
    isEdited: bool
    likesCount: int
    repliesCount: int
    userHasLiked: bool
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    post: BlogPost
    parentComment: BlogCommentDetailParentComment | None
    childrenComments: list[BlogComment]
    ancestorsPath: list[BlogCommentDetailAncestorsPathItem]
    treePosition: BlogCommentDetailTreePosition


class BlogCommentLikedCommentsRequestRequest(WireModel):
    commentIds: list[int]


class BlogCommentLikedCommentsResponse(WireModel):
    likedCommentIds: list[int]


class BlogCommentWriteRequestTranslationsEl(WireModel):
    content: Opt[str] = MISSING


class BlogCommentWriteRequestTranslationsEn(WireModel):
    content: Opt[str] = MISSING


class BlogCommentWriteRequestTranslations(WireModel):
    el: Opt[BlogCommentWriteRequestTranslationsEl] = MISSING
    en: Opt[BlogCommentWriteRequestTranslationsEn] = MISSING


class BlogCommentWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: BlogCommentWriteRequestTranslations
    post: int
    parent: Opt[int | None] = MISSING


BlogCoverCropPositionEnum = Literal["attention", "center", "entropy"]


class BlogLikeResponse(WireModel):
    likesCount: int
    userHasLiked: bool


class BlogPostCategoryTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class BlogPostCategoryTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class BlogPostCategoryTranslations(WireModel):
    el: Opt[BlogPostCategoryTranslationsEl] = MISSING
    en: Opt[BlogPostCategoryTranslationsEn] = MISSING


class BlogPostCategory(WireModel):
    """A post's category: the detail's tree fields, the list's texts."""

    id: int
    translations: BlogPostCategoryTranslations
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    parent: Opt[int | None] = MISSING
    level: int
    sortOrder: int | None
    postCount: int
    hasChildren: bool
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    icon: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    embeddedVideos: list[EmbeddedVideo]
    children: list[BlogCategory]
    ancestors: list[BlogCategory]
    siblingsCount: int
    descendantsCount: int
    recursivePostCount: int
    categoryPath: str
    treeId: int
    uuid: Uuid


class BlogTagDetailTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class BlogTagDetailTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class BlogTagDetailTranslations(WireModel):
    el: Opt[BlogTagDetailTranslationsEl] = MISSING
    en: Opt[BlogTagDetailTranslationsEn] = MISSING


class BlogTagDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: BlogTagDetailTranslations
    active: Opt[bool] = MISSING
    sortOrder: int | None
    postsCount: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class BlogPostSeriesPartTranslationsEl(WireModel):
    title: Opt[str] = MISSING


class BlogPostSeriesPartTranslationsEn(WireModel):
    title: Opt[str] = MISSING


class BlogPostSeriesPartTranslations(WireModel):
    el: Opt[BlogPostSeriesPartTranslationsEl] = MISSING
    en: Opt[BlogPostSeriesPartTranslationsEn] = MISSING


class BlogPostSeriesPart(WireModel):
    """What a link to another part of a series needs."""

    id: int
    slug: str
    translations: BlogPostSeriesPartTranslations


class BlogPostSeriesTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class BlogPostSeriesTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class BlogPostSeriesTranslations(WireModel):
    el: Opt[BlogPostSeriesTranslationsEl] = MISSING
    en: Opt[BlogPostSeriesTranslationsEn] = MISSING


class BlogPostSeries(WireModel):
    """Where one post stands in its series, for the caller."""

    id: int
    translations: BlogPostSeriesTranslations
    position: int
    total: int
    previous: BlogPostSeriesPart | None
    next: BlogPostSeriesPart | None


CorrectOptionEnum = Literal[1, 2, 3, 4]


class BlogQuizQuestionTranslationsEl(WireModel):
    question: Opt[str] = MISSING
    option1: Opt[str] = MISSING
    option2: Opt[str] = MISSING
    option3: Opt[str] = MISSING
    option4: Opt[str] = MISSING
    explanation: Opt[str] = MISSING


class BlogQuizQuestionTranslationsEn(WireModel):
    question: Opt[str] = MISSING
    option1: Opt[str] = MISSING
    option2: Opt[str] = MISSING
    option3: Opt[str] = MISSING
    option4: Opt[str] = MISSING
    explanation: Opt[str] = MISSING


class BlogQuizQuestionTranslations(WireModel):
    el: Opt[BlogQuizQuestionTranslationsEl] = MISSING
    en: Opt[BlogQuizQuestionTranslationsEn] = MISSING


class BlogQuizQuestion(WireModel):
    """One question, its right answer included: everyone may answer, and the reward is for finishing. An option left empty is not one."""

    id: int
    correctOption: CorrectOptionEnum
    translations: BlogQuizQuestionTranslations


class BlogPostVideo(WireModel):
    """A video a post embeds, as a search engine is told about it (schema.org ``VideoObject``)."""

    videoId: str
    name: str
    description: str
    thumbnailUrl: Url
    uploadDate: IsoDateTime
    duration: str
    embedUrl: Url


class BlogPostDetailTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING
    body: Opt[str] = MISSING


class BlogPostDetailTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING
    body: Opt[str] = MISSING


class BlogPostDetailTranslations(WireModel):
    el: Opt[BlogPostDetailTranslationsEl] = MISSING
    en: Opt[BlogPostDetailTranslationsEn] = MISSING


class BlogPostDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    uuid: Uuid
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    translations: BlogPostDetailTranslations
    translatedLocales: list[str]
    author: BlogAuthorDetail
    category: BlogPostCategory
    tags: list[BlogTagDetail]
    featured: Opt[bool] = MISSING
    level: BlogPostLevelEnum | NullEnum | None
    viewCount: int
    likesCount: int
    commentsCount: int
    tagsCount: int
    isPublished: Opt[bool] = MISSING
    publishedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    readingTime: int
    contentPreview: str
    userHasLiked: bool
    series: BlogPostSeries | None
    quiz: list[BlogQuizQuestion]
    embeddedVideos: list[EmbeddedVideo]
    videos: list[BlogPostVideo]


class BlogPostFeedTranslationsEl(WireModel):
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING
    body: Opt[str] = MISSING


class BlogPostFeedTranslationsEn(WireModel):
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING
    body: Opt[str] = MISSING


class BlogPostFeedTranslations(WireModel):
    el: Opt[BlogPostFeedTranslationsEl] = MISSING
    en: Opt[BlogPostFeedTranslationsEn] = MISSING


class BlogPostFeed(WireModel):
    """One item of the RSS feed."""

    id: int
    uuid: Uuid
    slug: Annotated[str, Field(pattern=r"^[-a-zA-Z0-9_]+$")]
    translations: BlogPostFeedTranslations
    embeddedVideos: list[EmbeddedVideo]
    category: int | None
    mainImagePath: str
    publishedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class BlogPostLikedPostsRequestRequest(WireModel):
    postIds: list[int]


class BlogPostLikedPostsResponse(WireModel):
    postIds: list[int]


class BlogPostMeiliSearchResult(WireModel):
    id: int
    languageCode: str
    title: str
    subtitle: str
    body: str
    master: int
    slug: str
    mainImagePath: str
    matchesPosition: Any
    rankingScore: float | None
    formatted: Any
    contentType: str


class BlogPostMeiliSearchResponse(WireModel):
    """Common disclosure fields every search response carries."""

    queryId: Uuid
    relaxedQuery: str | None
    limit: int
    offset: int
    estimatedTotalHits: int
    results: list[BlogPostMeiliSearchResult]


class BlogPostWriteRequestTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING
    body: Opt[str] = MISSING


class BlogPostWriteRequestTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING
    body: Opt[str] = MISSING


class BlogPostWriteRequestTranslations(WireModel):
    el: Opt[BlogPostWriteRequestTranslationsEl] = MISSING
    en: Opt[BlogPostWriteRequestTranslationsEn] = MISSING


class BlogPostWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: BlogPostWriteRequestTranslations
    slug: Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    category: int
    tags: Opt[list[int]] = MISSING
    author: int
    featured: Opt[bool] = MISSING
    isPublished: Opt[bool] = MISSING


BlogQuizReasonEnum = Literal["already_completed", "loyalty_off", "no_points", "unverified_email", "daily_limit"]


class BlogQuizReward(WireModel):
    """What finishing the quiz paid: ``reason`` says why it paid nothing."""

    points: int
    reason: BlogQuizReasonEnum | NullEnum | None


class BlogTagTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class BlogTagTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class BlogTagTranslations(WireModel):
    el: Opt[BlogTagTranslationsEl] = MISSING
    en: Opt[BlogTagTranslationsEn] = MISSING


class BlogTag(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: BlogTagTranslations
    active: Opt[bool] = MISSING
    sortOrder: int | None
    postsCount: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class BlogTagWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class BlogTagWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class BlogTagWriteRequestTranslations(WireModel):
    el: Opt[BlogTagWriteRequestTranslationsEl] = MISSING
    en: Opt[BlogTagWriteRequestTranslationsEn] = MISSING


class BlogTagWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: BlogTagWriteRequestTranslations
    active: Opt[bool] = MISSING


class BoxNowCancelResponse(WireModel):
    status: str
    parcelId: str


class BoxNowCustomerRequest(WireModel):
    """Nested ``customer`` object within a BoxNow webhook payload."""

    name: Opt[str] = MISSING
    email: Opt[str] = MISSING
    phoneNumber: Opt[str] = MISSING


class BoxNowEventLocationRequest(WireModel):
    """Nested ``eventLocation`` object within a BoxNow webhook payload."""

    displayName: Opt[str] = MISSING
    postalCode: Opt[str] = MISSING


TypeEnum = Literal["apm", "any_apm", "warehouse", "depot"]


class BoxNowLocker(WireModel):
    """Lightweight serializer for BoxNow locker list endpoints."""

    id: int
    externalId: str
    type: TypeEnum
    imageUrl: Url | None
    lat: Annotated[float, Field(gt=-1000, lt=1000)]
    lng: Annotated[float, Field(gt=-1000, lt=1000)]
    title: str
    name: str
    addressLine1: str
    addressLine2: str
    postalCode: str
    countryCode: str
    note: str
    compartmentSizes: list[int]
    limitedAvailability: bool
    isActive: bool
    lastSyncedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class BoxNowLockerDetail(WireModel):
    """Detail serializer for a single BoxNow locker."""

    id: int
    externalId: str
    type: TypeEnum
    imageUrl: Url | None
    lat: Annotated[float, Field(gt=-1000, lt=1000)]
    lng: Annotated[float, Field(gt=-1000, lt=1000)]
    title: str
    name: str
    addressLine1: str
    addressLine2: str
    postalCode: str
    countryCode: str
    note: str
    compartmentSizes: list[int]
    limitedAvailability: bool
    isActive: bool
    lastSyncedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class BoxNowNearestLockerRequestRequest(WireModel):
    """Request body for ``POST /lockers/nearest``."""

    city: Annotated[str, Field(min_length=1, max_length=128)]
    street: Annotated[str, Field(min_length=1, max_length=255)]
    postalCode: Annotated[str, Field(min_length=1, max_length=16)]
    region: Annotated[str, Field(min_length=1, max_length=8)] = "el-GR"


class BoxNowNearestLockerResponse(WireModel):
    """Response shape returned by BoxNow's checkAddressDelivery call."""

    id: str
    type: str
    image: str
    lat: str
    lng: str
    title: str
    name: str
    postalCode: str
    country: str
    note: str
    addressLine1: str
    addressLine2: str
    region: str
    distance: float


BoxNowParcelState = Literal[
    "pending_creation",
    "new",
    "in_depot",
    "final_destination",
    "delivered",
    "returned",
    "expired",
    "canceled",
    "accepted_for_return",
    "accepted_to_locker",
    "missing",
    "lost",
]


class BoxNowParcelEvent(WireModel):
    """Read-only serializer for ``BoxNowParcelEvent`` webhook audit records."""

    id: int
    webhookMessageId: str
    eventType: BoxNowParcelState
    eventTypeDisplay: str
    parcelState: str
    eventTime: IsoDateTime
    displayName: str
    postalCode: str
    additionalInformation: str
    receivedAt: IsoDateTime
    createdAt: IsoDateTime


CompartmentSizeEnum = Literal[1, 2, 3]
PaymentModeEnum = Literal["prepaid", "cod"]


class BoxNowShipmentDetail(WireModel):
    """Detail serializer for a single BoxNow shipment."""

    id: int
    uuid: Uuid
    deliveryRequestId: str | None
    parcelId: str | None
    lockerExternalId: str
    parcelState: BoxNowParcelState
    parcelStateDisplay: str
    compartmentSize: CompartmentSizeEnum
    paymentMode: PaymentModeEnum
    lastEventAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    locker: BoxNowLocker | None
    events: list[BoxNowParcelEvent]
    labelUrl: str | None
    weightGrams: int
    amountToBeCollected: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    allowReturn: bool
    cancelRequestedAt: IsoDateTime | None


class BoxNowWebhookDataRequest(WireModel):
    """``data`` field of a BoxNow CloudEvent webhook envelope."""

    parcelId: Annotated[str, Field(min_length=1)]
    parcelState: Annotated[str, Field(min_length=1)]
    parcelReferenceNumber: Opt[str] = MISSING
    parcelName: Opt[str] = MISSING
    orderNumber: Annotated[str, Field(min_length=1)]
    event: Annotated[str, Field(min_length=1)]
    eventLocation: Opt[BoxNowEventLocationRequest] = MISSING
    customer: Opt[BoxNowCustomerRequest] = MISSING
    additionalInformation: Opt[str] = MISSING
    time: IsoDateTime


class BoxNowWebhookEnvelopeRequest(WireModel):
    """Top-level CloudEvent envelope for BoxNow webhook POST requests."""

    specversion: Annotated[str, Field(min_length=1)]
    type: Annotated[str, Field(min_length=1)]
    source: Annotated[Url, Field(min_length=1)]
    subject: Annotated[str, Field(min_length=1)]
    id: Annotated[str, Field(min_length=1)]
    time: IsoDateTime
    datacontenttype: Annotated[str, Field(min_length=1)]
    datasignature: Annotated[str, Field(min_length=1)]
    data: BoxNowWebhookDataRequest


BrainKindEnum = Literal["product", "blogPost", "page", "contentPage"]


class BrainRef(WireModel):
    kind: BrainKindEnum
    id: int | str


BuilderPageKindEnum = Literal["page", "template"]


class BrainHit(WireModel):
    kind: BrainKindEnum
    ref: BrainRef
    title: str
    snippet: str
    locale: str
    source: Opt[BuilderPageKindEnum] = MISSING


class BrainReviewExcerpt(WireModel):
    rating: float
    text: str
    locale: str
    month: str
    product: BrainRef


class BrainReviewSummary(WireModel):
    count: int
    average: float | None
    distribution: dict[str, int]
    excerpts: list[BrainReviewExcerpt]


class BrainSearchResponse(WireModel):
    kinds: list[BrainKindEnum]
    results: list[BrainHit]


class Brand(WireModel):
    id: int
    name: str


FormOfAddressEnum = Literal["formal", "informal"]


class BrandGuideLanguageEntry(WireModel):
    """One language of a saved guide, every key always present."""

    about: str
    tone: str
    examples: list[str]
    avoid: str


class BrandGuideLimits(WireModel):
    maxAboutLength: int
    maxToneLength: int
    maxAvoidLength: int
    maxExamples: int
    maxExampleLength: int
    maxNeverTranslate: int
    maxNeverTranslateLength: int


class BrandGuide(WireModel):
    revision: int
    formOfAddress: FormOfAddressEnum
    neverTranslate: list[str]
    languages: dict[str, BrandGuideLanguageEntry]
    servedLanguages: list[str]
    limits: BrandGuideLimits
    updatedAt: IsoDateTime | None
    updatedBy: Staff | None


class BrandGuideHistoryEntry(WireModel):
    id: int
    revision: int
    updatedAt: IsoDateTime
    updatedBy: Staff | None


class BrandGuideLanguageRequest(WireModel):
    about: str = ""
    tone: str = ""
    avoid: str = ""
    examples: Opt[list[str]] = MISSING


class BrandGuidePublicLanguageEntry(WireModel):
    """One language of a saved guide as exposed to shoppers' chat (no ``avoid``)."""

    about: str
    tone: str
    examples: list[str]


class BrandGuideWriteRequest(WireModel):
    formOfAddress: FormOfAddressEnum
    neverTranslate: Opt[list[Annotated[str, Field(min_length=1)]]] = MISSING
    languages: dict[str, BrandGuideLanguageRequest]


class CatalogueLimits(WireModel):
    maxSectionsPerDocument: int
    maxBlocksPerNode: int
    maxDepth: int
    maxDocumentBytes: int


class CatalogueLanguages(WireModel):
    base: str
    overlays: list[str]
    served: list[str]


class BuilderCatalogueCatalogue(WireModel):
    hash: str
    blocks: list[dict[str, Any]]
    documentKinds: Opt[dict[str, dict[str, Any]]] = MISSING
    templates: Opt[list[str]] = MISSING
    icons: list[dict[str, Any]]


class BuilderCatalogue(WireModel):
    """``GET catalogue``: what a document of this store is validated against."""

    catalogue: BuilderCatalogueCatalogue
    limits: CatalogueLimits
    languages: CatalogueLanguages


BuilderDocumentInvalidCodeEnum = Literal["invalid_document"]


class PublishProblem(WireModel):
    document: str | None
    path: str
    code: str
    message: str
    params: Opt[dict[str, str] | None] = MISSING


class BuilderDocumentInvalidError(WireModel):
    """The 400 of an operation that checks a document (``invalid_document``): the refusal and everything wrong, each with the document it is in."""

    detail: str
    code: BuilderDocumentInvalidCodeEnum
    errors: list[PublishProblem]


BuilderDocumentKindEnum = Literal["theme", "group", "template", "page"]


class FeatureState(WireModel):
    """One store feature as the editor needs it."""

    on: bool
    turnOnUrl: Url | None


class StoreFeatureStates(WireModel):
    """Every ``TenantConfig.features`` name, with its state."""

    customerAccounts: FeatureState
    blog: FeatureState
    blogComments: FeatureState
    webPush: FeatureState
    productReviews: FeatureState
    accountReviews: FeatureState
    favourites: FeatureState
    newsletter: FeatureState
    feedback: FeatureState
    loyalty: FeatureState
    promotions: FeatureState
    giftCards: FeatureState
    wholesale: FeatureState
    b2bInvoicing: FeatureState
    productSuggestions: FeatureState
    productAlerts: FeatureState
    priceHistory: FeatureState
    contactAttachments: FeatureState
    chatWidget: FeatureState
    staffAiAccess: FeatureState
    catalogue: FeatureState
    cart: FeatureState


class BuilderFeatures(WireModel):
    features: StoreFeatureStates


BuilderMediaInUseCodeEnum = Literal["media_in_use"]


class BuilderMediaInUse(WireModel):
    """The 409 of deleting an image a published page uses: which documents."""

    detail: str
    code: BuilderMediaInUseCodeEnum
    usedBy: list[str]


class BuilderParamError(WireModel):
    """The 400 of a query parameter the builder refuses: the plain error and the ``param`` that names the parameter (``BuilderError`` extras)."""

    detail: str
    code: Opt[str] = MISSING
    param: Opt[str] = MISSING


BuilderRevisionConflictCodeEnum = Literal["revision_conflict"]


class BuilderRevisionConflict(WireModel):
    """The 409 of a change made against a revision that is no longer the current one: the revision to reload and who moved it."""

    detail: str
    code: BuilderRevisionConflictCodeEnum
    currentRevision: int
    updatedBy: Staff | None
    updatedAt: IsoDateTime
    agent: str | None


BuilderVersionKindEnum = Literal["checkpoint", "publish", "restore"]


class BulkSubscriptionFailure(WireModel):
    topic: str
    error: str


class BulkSubscriptionRequest(WireModel):
    topicIds: list[int]
    action: ActionEnum


class BulkSubscriptionResult(WireModel):
    success: list[str]
    failed: list[BulkSubscriptionFailure]
    alreadyProcessed: list[str]


class DayHours(WireModel):
    """A serializer that refuses a key it does not declare."""

    opens: Annotated[str, Field(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")]
    closes: Annotated[str, Field(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")]


class WeekSchedule(WireModel):
    """One entry per weekday; ``null`` is closed that day."""

    mon: DayHours | None
    tue: DayHours | None
    wed: DayHours | None
    thu: DayHours | None
    fri: DayHours | None
    sat: DayHours | None
    sun: DayHours | None


class BusinessHours(WireModel):
    """Weekly opening hours in an IANA time zone."""

    timezone: Annotated[str, Field(max_length=64)]
    schedule: WeekSchedule


BusinessProfileStatusEnum = Literal["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]
ViesStatusEnum = Literal["UNCHECKED", "VALID", "INVALID", "UNAVAILABLE"]


class BusinessProfile(WireModel):
    uuid: Uuid
    status: BusinessProfileStatusEnum
    customerGroupName: str | None
    companyName: str
    vatId: str
    taxOffice: str
    activity: str
    billingStreet: str
    billingStreetNumber: str
    billingCity: str
    billingZipcode: str
    viesStatus: ViesStatusEnum
    viesCheckedAt: IsoDateTime | None
    viesName: str
    rejectionReason: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class BusinessProfileWriteRequest(WireModel):
    companyName: Annotated[str, Field(min_length=1, max_length=255)]
    vatId: Annotated[str, Field(min_length=1, max_length=12)]
    taxOffice: Annotated[str, Field(min_length=1, max_length=100)]
    activity: Annotated[str, Field(min_length=1, max_length=255)]
    billingStreet: Annotated[str, Field(max_length=255)] = ""
    billingStreetNumber: Annotated[str, Field(max_length=50)] = ""
    billingCity: Annotated[str, Field(max_length=100)] = ""
    billingZipcode: Annotated[str, Field(max_length=20)] = ""


class CancelOrderRequestRequest(WireModel):
    reason: Opt[Annotated[str, Field(max_length=500)]] = MISSING
    refundPayment: bool = True


SchemaPropertyEnum = Literal["color", "size", "material", "pattern", "suggestedAge", "suggestedGender"]


class ProductAttribute(WireModel):
    """Serializer for ProductAttribute with nested attribute and value info."""

    id: int
    attributeId: int
    attributeName: str
    isVariant: bool
    schemaProperty: SchemaPropertyEnum | BlankEnum
    attributeValueId: int
    value: str
    createdAt: IsoDateTime


OfferKindEnum = Literal["MARKDOWN", "PROMOTION"]


class ProductTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductTranslations(WireModel):
    el: Opt[ProductTranslationsEl] = MISSING
    en: Opt[ProductTranslationsEn] = MISSING


class ProductWeight(WireModel):
    unit: Opt[str] = MISSING
    value: Opt[float] = MISSING


class Product(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: ProductTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    gtin: str
    mpn: str
    category: int | None
    variantGroup: int | None
    brand: int | None
    brandName: str | None
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    vat: int
    viewCount: int
    stock: Annotated[int, Field(ge=0, le=2147483647)]
    lowStockThreshold: int
    active: bool
    weight: Opt[ProductWeight | None] = MISSING
    vatPercent: float
    vatValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    effectivePrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    reductionStartedAt: IsoDateTime | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    potentialPoints: Annotated[int, Field(ge=0)]
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    imagePaths: list[str]
    reviewAverage: float
    reviewCount: int
    likesCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    attributes: list[ProductAttribute]
    offerKind: Opt[OfferKindEnum | NullEnum | None] = MISSING
    variantGroupTitle: str | None


class CartItemWeightInfo(WireModel):
    unitWeight: float
    totalWeight: float
    weightUnit: str


class CartItem(WireModel):
    id: int
    cartId: str
    product: Product
    quantity: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING
    isPurchasable: bool
    availableQuantity: int
    weightInfo: CartItemWeightInfo
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    discountValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    priceSavePercent: float
    discountPercent: float
    vatPercent: float
    vatValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    totalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    totalDiscountValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class PromotionProductRef(WireModel):
    """The minimum a storefront product card needs to render."""

    id: int
    name: str
    slug: str
    mainImagePath: str


class CartAppliedPromotionsItem(WireModel):
    promotionId: Opt[int] = MISSING
    name: Opt[str] = MISSING
    code: Opt[str | None] = MISSING
    amount: Opt[float] = MISSING


class CartFreeShippingProgress(WireModel):
    free: bool
    source: Literal["threshold", "promotion"]
    remainingAmount: float | None
    remainingQuantity: int | None
    threshold: float | None
    progress: Annotated[float, Field(ge=0, le=1)]
    countryCode: str | None


class CartAppliedCouponsItem(WireModel):
    code: str
    amount: float
    freeShipping: bool
    gift: bool
    rejection: (
        Literal[
            "discount_code_invalid",
            "discount_code_expired",
            "discount_code_not_started",
            "discount_code_minimum_not_met",
            "discount_code_usage_limit_reached",
            "discount_code_combination_disallowed",
            "discount_code_user_ineligible",
            "discount_code_not_applicable",
            "discount_code_gift_unavailable",
        ]
        | None
    )


class CartPromotionGiftItemsItem(WireModel):
    promotionId: Opt[int] = MISSING
    name: Opt[str] = MISSING
    productId: Opt[int] = MISSING
    productName: Opt[str] = MISSING
    productImagePath: Opt[str] = MISSING
    quantity: Opt[int] = MISSING


class CartPromotionNearMissItem(WireModel):
    promotionId: int
    name: str
    remainingAmount: float | None
    remainingQuantity: int | None
    rewardProducts: list[PromotionProductRef]
    freeShipping: bool


class CartB2BPricing(WireModel):
    applied: Opt[bool] = MISSING
    groupName: Opt[str] = MISSING
    allowPromotions: Opt[bool] = MISSING
    allowLoyalty: Opt[bool] = MISSING
    minOrderValue: Opt[str] = MISSING
    belowMinimum: Opt[bool] = MISSING


class Cart(WireModel):
    id: int
    user: Opt[int | None] = MISSING
    uuid: Uuid
    items: list[CartItem]
    mergeWarning: str | None
    totalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    totalDiscountValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    totalVatValue: float
    totalItems: int
    totalItemsUnique: int
    totalWeightGrams: int
    currency: str
    promotionDiscount: float
    payableTotal: float
    freeThresholdValue: float
    appliedPromotions: list[CartAppliedPromotionsItem]
    promotionFreeShipping: bool
    freeShippingProgress: CartFreeShippingProgress | None
    appliedCouponCodes: list[str]
    appliedCoupons: list[CartAppliedCouponsItem]
    promotionGiftItems: list[CartPromotionGiftItemsItem]
    promotionNearMiss: list[CartPromotionNearMissItem]
    checkoutReminderRequested: bool
    b2bPricing: CartB2BPricing | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    lastActivity: IsoDateTime


class CartAgentTokenResponse(WireModel):
    """Response of ``POST /api/v1/cart/agent-token``."""

    token: str
    expiresIn: int


class CartClaim(WireModel):
    """Response of ``POST /api/v1/cart/claim``."""

    cart: Cart
    merged: bool


class CartClaimRequestRequest(WireModel):
    """Request body for ``POST /api/v1/cart/claim``."""

    uuid: Uuid


TriggerEnum = Literal["AUTOMATIC", "CODE"]
TargetScopeEnum = Literal["ORDER", "PRODUCTS", "CATEGORIES"]


class PromotionCategoryRef(WireModel):
    """Enough to link a promotion at its category listing page."""

    id: int
    slug: str
    name: str


class PublicPromotion(WireModel):
    """One live, publicly-advertisable promotion."""

    id: int
    name: str
    description: str
    trigger: TriggerEnum
    benefitType: BenefitTypeEnum
    benefitValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    targetScope: TargetScopeEnum
    code: str | None
    minSubtotal: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    maxDiscountAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    minQuantity: int | None
    buyQuantity: int | None
    getQuantity: int | None
    getDiscountPercent: Annotated[float, Field(gt=-1000, lt=1000)]
    excludeDiscountedProducts: bool
    firstOrderOnly: bool
    usageLimitPerCustomer: int | None
    stackable: bool
    endsAt: IsoDateTime | None
    rewardProducts: list[PromotionProductRef]
    eligibleProducts: list[PromotionProductRef]
    eligibleProductCount: int
    eligibleCategories: list[PromotionCategoryRef]


class CartCoupon(WireModel):
    """One coupon the checkout picker offers, with its verdict."""

    promotion: PublicPromotion
    code: str
    personal: bool
    eligible: bool
    reason: str | None
    discountAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    freeShipping: bool
    applied: bool


class CartItemCreateRequest(WireModel):
    product: int
    quantity: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING
    recommendationImpressionId: Opt[Uuid | None] = MISSING


class CartItemMutationResponseWeightInfo(WireModel):
    unitWeight: float
    totalWeight: float
    weightUnit: str


class CartItemMutationResponse(WireModel):
    """The line an add or a quantity change wrote, plus the whole cart it now sits in, so a client shows the new state without a second ``GET``."""

    cart: Cart
    id: int
    cartId: str
    product: Product
    quantity: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING
    isPurchasable: bool
    availableQuantity: int
    weightInfo: CartItemMutationResponseWeightInfo
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    discountValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    priceSavePercent: float
    discountPercent: float
    vatPercent: float
    vatValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    totalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    totalDiscountValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class CartItemUpdateRequest(WireModel):
    quantity: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING
    recommendationImpressionId: Opt[Uuid | None] = MISSING


class CartLineLimitError(WireModel):
    """The 400 body of adding a new product to a full cart (``cart.limits.CartLineLimit``), alone or with 'order again', or of a whole list longer than a cart may be."""

    detail: str
    code: str
    limit: int


class CartListLineRequest(WireModel):
    """One line of the list. What the store refuses of it is judged for the whole list at once (``CartLines.replace``), so that one answer names every refused line."""

    product: Annotated[CoercedInt, Field(ge=1, le=9223372036854775807)]
    quantity: int


class CartListRequest(WireModel):
    """The whole list of a cart (``PUT /cart/item``)."""

    items: list[CartListLineRequest]


class QuoteLine(WireModel):
    """One cart line as the quote priced it (``QuoteLine``)."""

    id: int
    productId: int
    productName: str
    mainImagePath: str
    quantity: int
    unitPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    totalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    promotionDiscount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]


class QuoteAppliedPromotion(WireModel):
    promotionId: int
    name: str
    code: str | None
    amount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]


class QuoteBlockingCoupon(WireModel):
    code: str
    reason: str


WaivedByEnum = Literal["threshold", "promotion"]


class QuoteShipping(WireModel):
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    waivedBy: WaivedByEnum | NullEnum | None


class QuotePaymentFee(WireModel):
    amount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    waived: bool


class ExpectedTotal(WireModel):
    """An order total in whole minor units, compared exactly."""

    amount: Annotated[int, Field(ge=0)]
    currency: Annotated[str, Field(min_length=3, max_length=3)]


class QuoteShippingOption(WireModel):
    """One delivery the store offers, at the price this cart would be charged for choosing it."""

    providerCode: str
    providerName: str
    kind: ShippingKind
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    waivedBy: WaivedByEnum | NullEnum | None
    exceedsMaxWeight: bool
    exceedsParcelSize: bool
    compartmentSize: int | None


class QuotePayWayOption(WireModel):
    """One pay way the shopper is offered, with the fee this cart would be charged for choosing it."""

    id: int
    key: str
    fee: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    waived: bool


class QuoteCheckoutOffer(WireModel):
    """The product the checkout offers to add (``CheckoutOffer``). It is not in the cart: a client shows it and adds one unit only when the shopper asks for it."""

    promotionId: int
    name: str
    product: PromotionProductRef
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    offerPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    pricePerUnit: Opt[PricePerUnit | None] = MISSING


class CartQuoteAppliedCouponsItem(WireModel):
    code: str
    amount: float
    freeShipping: bool
    gift: bool
    rejection: (
        Literal[
            "discount_code_invalid",
            "discount_code_expired",
            "discount_code_not_started",
            "discount_code_minimum_not_met",
            "discount_code_usage_limit_reached",
            "discount_code_combination_disallowed",
            "discount_code_user_ineligible",
            "discount_code_not_applicable",
            "discount_code_gift_unavailable",
        ]
        | None
    )


class CartQuote(WireModel):
    """The body of ``POST /cart/quote``: the quote, and what each delivery and pay way on offer would cost this cart, and the product the checkout offers to add."""

    lines: list[QuoteLine]
    itemsSubtotal: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    discountTotal: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    appliedPromotions: list[QuoteAppliedPromotion]
    appliedCoupons: list[CartQuoteAppliedCouponsItem]
    blockingCoupon: QuoteBlockingCoupon | None
    freeThresholdValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    shipping: QuoteShipping | None
    paymentMethodFee: QuotePaymentFee | None
    loyaltyDiscount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    giftCardAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    grandTotal: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    amountDue: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    currency: str
    expectedTotal: ExpectedTotal | None
    cartDigest: str | None
    shippingOptions: list[QuoteShippingOption] | None
    payWays: list[QuotePayWayOption]
    checkoutOffer: QuoteCheckoutOffer | None


class CartQuoteRequestRequest(WireModel):
    """Request body for ``POST /api/v1/cart/quote``."""

    boxnowLockerId: Opt[Annotated[str, Field(max_length=64)]] = MISSING
    acsStationExternalId: Opt[Annotated[str, Field(max_length=32)]] = MISSING
    acsStationBranch: Opt[Annotated[str, Field(max_length=32)]] = MISSING
    payWayId: Opt[Annotated[int, Field(ge=1)]] = MISSING
    shippingKind: Opt[ShippingKind] = MISSING
    shippingProviderCode: Opt[Annotated[str, Field(max_length=32)]] = MISSING
    countryId: Opt[Annotated[str, Field(min_length=1, max_length=2)]] = MISSING
    regionId: Opt[Annotated[str, Field(max_length=16)]] = MISSING
    email: Opt[Email | Annotated[str, Field(max_length=0)]] = MISSING
    giftCardCodes: Opt[Annotated[list[Annotated[str, Field(min_length=1, max_length=32)]], Field(max_length=3)]] = (
        MISSING
    )
    loyaltyPointsToRedeem: Opt[Annotated[int, Field(ge=0)] | None] = MISSING


class CartShippingEstimate(WireModel):
    """The cheapest delivery of the cart as it is."""

    countryCode: Annotated[str, Field(max_length=2)]
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: Annotated[str, Field(max_length=3)]
    free: bool


class CartShipping(WireModel):
    """Response payload of the cart shipping endpoint."""

    estimate: CartShippingEstimate | None


class ChatBrandGuide(WireModel):
    """``GET /api/v1/agent/internal/brand-guide``: the brand guide for the shoppers' chat, or ``{'enabled': false}`` while off or unsaved."""

    enabled: bool
    revision: Opt[int] = MISSING
    formOfAddress: Opt[FormOfAddressEnum] = MISSING
    neverTranslate: Opt[list[str]] = MISSING
    languages: Opt[dict[str, BrandGuidePublicLanguageEntry]] = MISSING


CheckoutLegalDocumentEnum = Literal["terms", "privacy"]


class CheckoutQuoteAppliedCouponsItem(WireModel):
    code: str
    amount: float
    freeShipping: bool
    gift: bool
    rejection: (
        Literal[
            "discount_code_invalid",
            "discount_code_expired",
            "discount_code_not_started",
            "discount_code_minimum_not_met",
            "discount_code_usage_limit_reached",
            "discount_code_combination_disallowed",
            "discount_code_user_ineligible",
            "discount_code_not_applicable",
            "discount_code_gift_unavailable",
        ]
        | None
    )


class CheckoutQuote(WireModel):
    """What checkout charges for a cart, row by row."""

    lines: list[QuoteLine]
    itemsSubtotal: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    discountTotal: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    appliedPromotions: list[QuoteAppliedPromotion]
    appliedCoupons: list[CheckoutQuoteAppliedCouponsItem]
    blockingCoupon: QuoteBlockingCoupon | None
    freeThresholdValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    shipping: QuoteShipping | None
    paymentMethodFee: QuotePaymentFee | None
    loyaltyDiscount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    giftCardAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    grandTotal: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    amountDue: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    currency: str
    expectedTotal: ExpectedTotal | None
    cartDigest: str | None


class CheckoutReminderRequestRequest(WireModel):
    """Request body for ``POST /api/v1/cart/checkout-reminder``."""

    email: Annotated[Email, Field(min_length=1, max_length=254)]
    consent: bool
    consentText: Annotated[str, Field(min_length=1, max_length=500)]


class CheckpointWriteRequest(WireModel):
    note: Annotated[str, Field(max_length=255)] = ""


ClickIdsEnum = Literal["gclid", "gbraid", "wbraid", "msclkid", "ttclid", "twclid", "li_fat_id", "epik", "fbclid"]
ProductAlertKindEnum = Literal["restock", "price_drop"]


class ConfirmProductAlertResponse(WireModel):
    status: str
    kind: ProductAlertKindEnum


class ConfirmResponse(WireModel):
    status: str
    topic: Opt[str] = MISSING


class ConfirmUserSubscriptionRequest(WireModel):
    token: str = ""


ScanStatusEnum = Literal["PENDING", "CLEAN", "INFECTED", "ERROR", "SKIPPED"]


class ContactAttachment(WireModel):
    """One file uploaded for a contact enquiry to claim."""

    uuid: Uuid
    originalName: str
    contentType: str
    size: int
    scanStatus: ScanStatusEnum
    createdAt: IsoDateTime


class ContactWrite(WireModel):
    id: int
    name: Annotated[str, Field(max_length=100)]
    email: Annotated[Email, Field(max_length=254)]
    message: str
    company: Opt[Annotated[str, Field(max_length=150)]] = MISSING
    phone: Opt[Annotated[str, Field(max_length=30)]] = MISSING
    subject: Opt[Annotated[str, Field(max_length=60)]] = MISSING
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class ContactWriteRequest(WireModel):
    name: Annotated[str, Field(min_length=1, max_length=100)]
    email: Annotated[Email, Field(min_length=1, max_length=254)]
    message: Annotated[str, Field(min_length=1)]
    company: Opt[Annotated[str, Field(max_length=150)]] = MISSING
    phone: Opt[Annotated[str, Field(max_length=30)]] = MISSING
    subject: Opt[Annotated[str, Field(max_length=60)]] = MISSING


class ContentPageTranslationsEl(WireModel):
    title: Opt[str] = MISSING


class ContentPageTranslationsEn(WireModel):
    title: Opt[str] = MISSING


class ContentPageTranslations(WireModel):
    el: Opt[ContentPageTranslationsEl] = MISSING
    en: Opt[ContentPageTranslationsEn] = MISSING


class ContentPage(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    uuid: Uuid
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    translations: ContentPageTranslations
    translatedLocales: list[str]
    isPublished: Opt[bool] = MISSING
    publishedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class ContentPageDetailTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    body: Opt[str] = MISSING


class ContentPageDetailTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    body: Opt[str] = MISSING


class ContentPageDetailTranslations(WireModel):
    el: Opt[ContentPageDetailTranslationsEl] = MISSING
    en: Opt[ContentPageDetailTranslationsEn] = MISSING


class ContentPageDetail(WireModel):
    """The detail tier: every translated field, the body and the SEO copy included."""

    id: int
    uuid: Uuid
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    translations: ContentPageDetailTranslations
    translatedLocales: list[str]
    isPublished: Opt[bool] = MISSING
    publishedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    embeddedVideos: list[EmbeddedVideo]
    contentHashes: dict[str, str] | None


class ContentPageWriteRequestTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    body: Opt[str] = MISSING


class ContentPageWriteRequestTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    body: Opt[str] = MISSING


class ContentPageWriteRequestTranslations(WireModel):
    el: Opt[ContentPageWriteRequestTranslationsEl] = MISSING
    en: Opt[ContentPageWriteRequestTranslationsEn] = MISSING


class ContentPageWriteRequest(WireModel):
    """Enforce that the configured default-language translation is present."""

    translations: ContentPageWriteRequestTranslations
    slug: Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    isPublished: Opt[bool] = MISSING


class PhoneMetadata(WireModel):
    """Read-only phone-number shape derived from ``phonenumbers``."""

    nationalNumberPattern: str
    possibleLengths: list[int]
    nationalPrefixForParsing: str | None
    exampleMobile: str | None


class CountryTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class CountryTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class CountryTranslations(WireModel):
    el: Opt[CountryTranslationsEl] = MISSING
    en: Opt[CountryTranslationsEn] = MISSING


class Country(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: CountryTranslations
    alpha2: Annotated[str, Field(max_length=2, pattern=r"^[A-Z]{2}$")]
    alpha3: Annotated[str, Field(max_length=3, pattern=r"^[A-Z]{3}$")]
    isoCc: Opt[Annotated[int, Field(ge=0, le=32767)] | None] = MISSING
    phoneCode: Opt[Annotated[int, Field(ge=0, le=32767)] | None] = MISSING
    postalCodePattern: Opt[Annotated[str, Field(max_length=1000)]] = MISSING
    postalCodeExample: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    phoneMetadata: PhoneMetadata | None
    hasRegions: bool
    sortOrder: int | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    mainImagePath: str


class CountryDetailTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class CountryDetailTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class CountryDetailTranslations(WireModel):
    el: Opt[CountryDetailTranslationsEl] = MISSING
    en: Opt[CountryDetailTranslationsEn] = MISSING


class CountryDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: CountryDetailTranslations
    alpha2: Annotated[str, Field(max_length=2, pattern=r"^[A-Z]{2}$")]
    alpha3: Annotated[str, Field(max_length=3, pattern=r"^[A-Z]{3}$")]
    isoCc: Opt[Annotated[int, Field(ge=0, le=32767)] | None] = MISSING
    phoneCode: Opt[Annotated[int, Field(ge=0, le=32767)] | None] = MISSING
    postalCodePattern: Opt[Annotated[str, Field(max_length=1000)]] = MISSING
    postalCodeExample: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    phoneMetadata: PhoneMetadata | None
    hasRegions: bool
    sortOrder: int | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    mainImagePath: str
    regions: list[str]


class CountryWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class CountryWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class CountryWriteRequestTranslations(WireModel):
    el: Opt[CountryWriteRequestTranslationsEl] = MISSING
    en: Opt[CountryWriteRequestTranslationsEn] = MISSING


class CountryWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: CountryWriteRequestTranslations
    alpha2: Annotated[str, Field(min_length=1, max_length=2, pattern=r"^[A-Z]{2}$")]
    alpha3: Annotated[str, Field(min_length=1, max_length=3, pattern=r"^[A-Z]{3}$")]
    isoCc: Opt[Annotated[int, Field(ge=0, le=32767)] | None] = MISSING
    phoneCode: Opt[Annotated[int, Field(ge=0, le=32767)] | None] = MISSING
    postalCodePattern: Opt[Annotated[str, Field(max_length=1000)]] = MISSING
    postalCodeExample: Opt[Annotated[str, Field(max_length=50)]] = MISSING


class CouponApplyRequestRequest(WireModel):
    """Request body for ``POST /api/v1/cart/coupon``."""

    code: Annotated[str, Field(min_length=1, max_length=40)]


class CouponErrorResponse(WireModel):
    """4xx body for coupon apply — carries the machine-readable reason."""

    detail: str
    reason: str
    code: Opt[str] = MISSING


class CreateCheckoutSessionRequestRequest(WireModel):
    successUrl: Annotated[Url, Field(min_length=1)]
    cancelUrl: Annotated[Url, Field(min_length=1)]
    customerEmail: Opt[Annotated[Email, Field(min_length=1)]] = MISSING
    customerId: Opt[Annotated[str, Field(min_length=1)]] = MISSING
    description: Opt[Annotated[str, Field(min_length=1, max_length=500)]] = MISSING


class CreateCheckoutSessionResponse(WireModel):
    sessionId: str
    checkoutUrl: Url
    status: str
    amount: str
    currency: str
    provider: str
    expiresAt: IsoDateTime


CurrencyEnum = Literal["EUR", "USD"]


class LoyaltyTierTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class LoyaltyTierTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class LoyaltyTierTranslations(WireModel):
    el: Opt[LoyaltyTierTranslationsEl] = MISSING
    en: Opt[LoyaltyTierTranslationsEn] = MISSING


class LoyaltyTier(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: LoyaltyTierTranslations
    requiredLevel: int
    pointsMultiplier: Annotated[float, Field(gt=-1000, lt=1000)]
    icon: Opt[Url | None] = MISSING
    mainImagePath: str
    iconFilename: str


class ReadingStreak(WireModel):
    days: int
    longest: int
    graceUsed: int
    completed: bool
    readToday: bool
    showBadge: bool
    target: int
    graceDays: int
    points: int
    badge: str | None


class CustomerLoyaltySummary(WireModel):
    """Serializer for the user's loyalty summary response."""

    pointsBalance: int
    totalXp: int
    level: int
    tier: LoyaltyTier | None
    pointsToNextTier: int | None
    streak: ReadingStreak | None


class DateRange(WireModel):
    """Serializer for date range in analytics."""

    start: str
    end: str


class DeleteAccountRequestRequest(WireModel):
    """Body for ``POST user/account/{id}/delete_account``."""

    confirmation: Annotated[str, Field(min_length=1)]


class DeleteAccountResponse(WireModel):
    detail: str


class Detail(WireModel):
    detail: str
    code: Opt[str] = MISSING


class DocumentDetail(WireModel):
    key: str
    kind: BuilderDocumentKindEnum
    draftRevision: int
    updatedAt: IsoDateTime
    updatedBy: Staff | None
    agent: str | None
    publishedVersion: int | None
    hasUnpublishedChanges: bool
    draft: Any
    i18n: Any
    draftCatalogueHash: str


class DocumentList(WireModel):
    key: str
    kind: BuilderDocumentKindEnum
    draftRevision: int
    updatedAt: IsoDateTime
    updatedBy: Staff | None
    agent: str | None
    publishedVersion: int | None
    hasUnpublishedChanges: bool


class DraftWriteRequest(WireModel):
    draft: Any
    i18n: Opt[Any] = MISSING
    assistant: bool = False


class EmailPreference(WireModel):
    key: str
    title: str
    enabled: bool


class EmailPreferenceChoiceRequest(WireModel):
    key: Annotated[str, Field(min_length=1)]
    enabled: bool


class EmailPreferences(WireModel):
    types: list[EmailPreference]


class ErrorResponse(WireModel):
    """A plain error: ``detail`` and its stable ``code``."""

    detail: str
    code: Opt[str] = MISSING


class ExpectedTotalRequest(WireModel):
    """An order total in whole minor units, compared exactly."""

    amount: Annotated[int, Field(ge=0)]
    currency: Annotated[str, Field(min_length=3, max_length=3)]


class FacetStatsItem(WireModel):
    """Serializer for individual facet stat (min/max values)."""

    min: float
    max: float


class FacetStats(WireModel):
    """Serializer for facet statistics (numeric facets)."""

    effectivePrice: Opt[FacetStatsItem] = MISSING
    likesCount: Opt[FacetStatsItem] = MISSING
    viewCount: Opt[FacetStatsItem] = MISSING


FeedbackWriteCategoryEnum = Literal["general", "website", "products", "delivery", "support", "other"]


class FeedbackWrite(WireModel):
    id: int
    name: Opt[Annotated[str, Field(max_length=100)]] = MISSING
    email: Opt[Annotated[Email, Field(max_length=254)] | Annotated[str, Field(max_length=0)]] = MISSING
    rating: Annotated[int, Field(ge=1, le=5)]
    category: Opt[FeedbackWriteCategoryEnum] = MISSING
    message: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class FeedbackWriteRequest(WireModel):
    name: Opt[Annotated[str, Field(max_length=100)]] = MISSING
    email: Opt[Annotated[Email, Field(max_length=254)] | Annotated[str, Field(max_length=0)]] = MISSING
    rating: Annotated[int, Field(ge=1, le=5)]
    category: Opt[FeedbackWriteCategoryEnum] = MISSING
    message: Annotated[str, Field(min_length=1)]


FloorEnum = Literal[
    "BASEMENT",
    "GROUND_FLOOR",
    "FIRST_FLOOR",
    "SECOND_FLOOR",
    "THIRD_FLOOR",
    "FOURTH_FLOOR",
    "FIFTH_FLOOR",
    "SIXTH_FLOOR_PLUS",
]


class FormAnswerRequestValuesValue5(WireModel):
    start: str
    end: str


class FormAnswerRequest(WireModel):
    """A form of a page, as a visitor sent it."""

    answerId: Uuid
    document: Annotated[str, Field(min_length=1, max_length=80)]
    version: Annotated[int, Field(ge=1, le=2147483647)]
    form: Annotated[str, Field(min_length=1, pattern=r"^[A-Za-z0-9_-]{1,64}$")]
    locale: Annotated[str, Field(min_length=1, max_length=10)]
    path: Annotated[
        str, Field(min_length=1, max_length=500, pattern=re.compile(r"^/(?!/)[^?#\s\x00-\x08\x0e-\x1f\x7f]*\Z"))
    ]
    values: dict[
        str,
        Annotated[str | float | bool | list[str] | FormAnswerRequestValuesValue5, Field(union_mode="left_to_right")]
        | None,
    ]
    trap: Annotated[str, Field(max_length=1000)]


class FormAnswerTaken(WireModel):
    answerId: Uuid


class FreeShippingProviderEntry(WireModel):
    """One (provider, kind) row in the free-shipping-info response."""

    providerCode: str
    providerName: str
    kind: ShippingKind
    threshold: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    priority: int


class FreeShippingInfo(WireModel):
    """Response payload for the free-shipping-info endpoint."""

    providers: list[FreeShippingProviderEntry]
    minThreshold: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    maxThreshold: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    currency: Annotated[str, Field(max_length=3)]
    countryCode: Annotated[str, Field(max_length=2)] | None


class FundingBannerOverride(WireModel):
    """What a locale may replace: the artwork (the official strip exists per language) and the words. ``link`` and ``enabled`` are one decision for every language."""

    image: Opt[Annotated[str, Field(max_length=1000)]] = MISSING
    width: Opt[Annotated[int, Field(ge=1, le=10000)]] = MISSING
    height: Opt[Annotated[int, Field(ge=1, le=10000)]] = MISSING
    alt: Opt[Annotated[str, Field(max_length=300)]] = MISSING
    label: Opt[Annotated[str, Field(max_length=120)]] = MISSING


class FundingBanner(WireModel):
    """The EU/ESPA co-funding strip at the very top of every page."""

    image: Opt[Annotated[str, Field(max_length=1000)]] = MISSING
    width: Opt[Annotated[int, Field(ge=1, le=10000)]] = MISSING
    height: Opt[Annotated[int, Field(ge=1, le=10000)]] = MISSING
    alt: Opt[Annotated[str, Field(max_length=300)]] = MISSING
    label: Opt[Annotated[str, Field(max_length=120)]] = MISSING
    enabled: bool
    link: Opt[Annotated[str, Field(max_length=1000)]] = MISSING
    i18n: Opt[dict[str, FundingBannerOverride]] = MISSING


class Ga4ContextRequest(WireModel):
    """The shopper's Google Analytics identity, from their own GA tag."""

    clientId: Annotated[str, Field(min_length=1, max_length=31, pattern=r"^[0-9]{1,15}\.[0-9]{1,15}$")]
    sessionId: Opt[Annotated[str, Field(min_length=1, max_length=15, pattern=r"^[1-9][0-9]{0,14}$")]] = MISSING
    adUserData: bool
    adPersonalization: bool


GiftCardStatusEnum = Literal["ACTIVE", "DISABLED"]
GiftCardTransactionKindEnum = Literal["ISSUE", "REDEEM", "REFUND_CREDIT", "ADJUST", "EXPIRE"]


class GiftCardTransaction(WireModel):
    id: int
    kind: GiftCardTransactionKindEnum
    amount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    order: int | None
    createdAt: IsoDateTime


class GiftCard(WireModel):
    id: int
    uuid: Uuid
    code: str
    initialValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    balance: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    status: GiftCardStatusEnum
    onHold: Opt[bool] = MISSING
    expiresAt: IsoDateTime | None
    recipientEmail: Email | None
    recipientName: str
    senderName: str
    message: str
    deliveredAt: IsoDateTime | None
    transactions: list[GiftCardTransaction]
    createdAt: IsoDateTime


class GiftCardCheckRequestRequest(WireModel):
    code: Annotated[str, Field(min_length=1, max_length=32)]


class GiftCardCheckResponse(WireModel):
    code: str
    balance: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: Annotated[str, Field(max_length=3)]
    expiresAt: IsoDateTime | None
    isRedeemable: bool
    reason: Opt[str] = MISSING
    detail: Opt[str] = MISSING


class GiftCardErrorResponse(WireModel):
    detail: str
    reason: str
    code: Opt[str] = MISSING


PaymentProviderEnum = Literal["stripe", "viva_wallet"]


class GiftCardPurchaseRequestRequest(WireModel):
    """A gift card to buy, and the legal texts its buyer was shown."""

    amount: Annotated[float, Field(ge=0, lt=1000000000)]
    buyerEmail: Opt[Email | Annotated[str, Field(max_length=0)]] = MISSING
    recipientEmail: Annotated[Email, Field(min_length=1)]
    recipientName: Annotated[str, Field(max_length=255)] = ""
    senderName: Annotated[str, Field(max_length=255)] = ""
    message: Annotated[str, Field(max_length=2000)] = ""
    deliverAt: Opt[IsoDateTime | None] = MISSING
    paymentProvider: Opt[PaymentProviderEnum] = MISSING


class GiftCardPurchaseResponse(WireModel):
    purchaseUuid: Uuid
    provider: str
    clientSecret: Opt[str] = MISSING
    paymentIntentId: Opt[str] = MISSING
    checkoutUrl: Opt[str] = MISSING
    amount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: Annotated[str, Field(max_length=3)]


class GiftCardPurchaseStatusResponse(WireModel):
    """Polled by the storefront return page while the provider webhook races the browser redirect."""

    purchaseUuid: Uuid
    status: str


GiftCardWithdrawalStatusEnum = Literal["SUBMITTED", "REFUNDED", "REJECTED"]


class GiftCardWithdrawal(WireModel):
    """A statement as its sender reads it: no staff note."""

    id: int
    purchaseId: int
    fullName: str
    email: Email
    reason: str
    status: GiftCardWithdrawalStatusEnum
    statusDisplay: str
    submittedAt: IsoDateTime
    refundAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: str


class GiftCardWithdrawalCreateRequest(WireModel):
    purchaseId: Annotated[int, Field(ge=1)]
    email: Opt[Annotated[Email, Field(min_length=1, max_length=255)]] = MISSING
    key: Uuid
    fullName: Annotated[str, Field(min_length=1, max_length=255)]
    reason: Annotated[str, Field(max_length=1000)] = ""


class GiftCardWithdrawalLookupRequest(WireModel):
    purchaseId: Annotated[int, Field(ge=1)]
    email: Opt[Annotated[Email, Field(min_length=1, max_length=255)]] = MISSING


class GiftCardWithdrawalOffer(WireModel):
    """What a gift card purchase can still be withdrawn from (``giftcard.withdrawals.Offer``)."""

    deadline: IsoDate
    amount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    refundAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: Annotated[str, Field(max_length=3)]


class GoogleAdsContextRequest(WireModel):
    """The shopper's Google Ads click identifier and ad consent: the click id the storefront read from the landing URL and kept with ad consent, as Google's 'capture and store the GCLID' guide describes."""

    gclid: Opt[Annotated[str, Field(min_length=1, max_length=512, pattern=r"^[A-Za-z0-9_-]{1,512}$")]] = MISSING
    gbraid: Opt[Annotated[str, Field(min_length=1, max_length=512, pattern=r"^[A-Za-z0-9_-]{1,512}$")]] = MISSING
    wbraid: Opt[Annotated[str, Field(min_length=1, max_length=512, pattern=r"^[A-Za-z0-9_-]{1,512}$")]] = MISSING
    adUserData: bool
    adPersonalization: bool


class HealthCheckResponse(WireModel):
    database: bool
    redis: bool
    celery: bool


ImageTypeEnum = Literal[
    "MAIN", "BANNER", "ICON", "THUMBNAIL", "GALLERY", "BACKGROUND", "HERO", "FEATURE", "PROMOTIONAL", "SEASONAL"
]


class InvoiceDownloadResponse(WireModel):
    """Invoice metadata plus an absolute URL to the streaming endpoint."""

    invoiceNumber: str
    issueDate: IsoDate
    downloadUrl: str | None
    subtotal: str | None
    totalVat: str | None
    total: str | None
    currency: str
    vatBreakdown: Any


LanguageEnum = Literal["el", "en"]
LinkKindEnum = Literal["product", "category", "blogPost", "blogCategory", "page", "contentPage", "topic"]


class LinkLabel(WireModel):
    label: str | None
    active: bool
    source: Opt[BuilderPageKindEnum] = MISSING


class LinkLabelsResponse(WireModel):
    """``{kind: {id: {label, active}}}`` for the kinds asked about."""

    product: Opt[dict[str, LinkLabel]] = MISSING
    category: Opt[dict[str, LinkLabel]] = MISSING
    blogPost: Opt[dict[str, LinkLabel]] = MISSING
    blogCategory: Opt[dict[str, LinkLabel]] = MISSING
    page: Opt[dict[str, LinkLabel]] = MISSING
    contentPage: Opt[dict[str, LinkLabel]] = MISSING
    topic: Opt[dict[str, LinkLabel]] = MISSING


class LinkSearchResult(WireModel):
    kind: LinkKindEnum
    id: int | str
    label: str | None
    slug: str
    active: bool
    source: Opt[BuilderPageKindEnum] = MISSING


class LinkSearchResponse(WireModel):
    results: list[LinkSearchResult]


class LinkTargetsResponse(WireModel):
    """``{kind: {id: slug}}`` for the kinds asked about."""

    product: Opt[dict[str, str]] = MISSING
    category: Opt[dict[str, str]] = MISSING
    blogPost: Opt[dict[str, str]] = MISSING
    blogCategory: Opt[dict[str, str]] = MISSING


LocationTypeEnum = Literal["HOME", "OFFICE", "OTHER"]


class LoyaltySummary(WireModel):
    """Serializer for the user's loyalty summary response."""

    pointsBalance: int
    totalXp: int
    level: int
    tier: LoyaltyTier | None
    pointsToNextTier: int | None


class MerchantLegalIdentity(WireModel):
    """The seller identity a storefront is legally required to publish."""

    name: str
    distinctiveTitle: str
    legalForm: str
    vatId: str
    taxOffice: str
    registrationNumber: str
    businessActivity: str
    addressLine1: str
    addressLine2: str
    city: str
    postalCode: str
    country: str
    phone: str
    email: str
    inLiquidation: bool
    missingFields: list[str]
    isComplete: bool


class NewsletterAvailability(WireModel):
    available: bool
    name: Annotated[str, Field(min_length=1, max_length=100)] | None


class NewsletterSubscribeRequest(WireModel):
    """The storefront newsletter form."""

    email: Annotated[Email, Field(min_length=1, max_length=254)]
    consent: bool
    consentText: Annotated[str, Field(min_length=1, max_length=500)]
    topic: Opt[Annotated[int, Field(ge=1)]] = MISSING


NewsletterSubscribeResponseStatusEnum = Literal["pending_confirmation", "already_subscribed"]


class NewsletterSubscribeResponse(WireModel):
    detail: str
    status: NewsletterSubscribeResponseStatusEnum


NotificationKindEnum = Literal["ERROR", "SUCCESS", "INFO", "WARNING", "DANGER"]
NotificationCategory = Literal[
    "ORDER",
    "PAYMENT",
    "SHIPPING",
    "CART",
    "PRODUCT",
    "ACCOUNT",
    "SECURITY",
    "PROMOTION",
    "SYSTEM",
    "REVIEW",
    "WISHLIST",
    "SUPPORT",
    "NEWSLETTER",
    "RECOMMENDATION",
]
PriorityEnum = Literal["LOW", "NORMAL", "HIGH", "URGENT", "CRITICAL"]
NotificationTypeEnum = Literal[
    "order_created",
    "order_processing",
    "order_shipped",
    "order_delivered",
    "order_completed",
    "order_canceled",
    "order_refunded",
    "shipment_dispatched",
    "payment_confirmed",
    "payment_failed",
    "price_drop_favourite",
    "restock_favourite",
    "loyalty_tier_up",
    "comment_liked",
    "BOXNOW_PARCEL_AT_LOCKER",
    "BOXNOW_PARCEL_DELIVERED",
    "ACS_OUT_FOR_DELIVERY",
]


class NotificationTranslationsEl(WireModel):
    title: Opt[str] = MISSING
    message: Opt[str] = MISSING


class NotificationTranslationsEn(WireModel):
    title: Opt[str] = MISSING
    message: Opt[str] = MISSING


class NotificationTranslations(WireModel):
    el: Opt[NotificationTranslationsEl] = MISSING
    en: Opt[NotificationTranslationsEn] = MISSING


class Notification(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: NotificationTranslations
    id: int
    link: Annotated[str, Field(max_length=200)] | None
    kind: Opt[NotificationKindEnum] = MISSING
    category: Opt[NotificationCategory] = MISSING
    priority: Opt[PriorityEnum] = MISSING
    notificationType: Opt[NotificationTypeEnum | BlankEnum] = MISSING
    expiryDate: Opt[IsoDateTime | None] = MISSING
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class NotificationCountResponse(WireModel):
    count: int


class NotificationIdsRequest(WireModel):
    ids: list[int]


class NotificationSuccessResponse(WireModel):
    success: Opt[bool] = MISSING


class NotificationUser(WireModel):
    id: int
    user: int
    notification: int
    seen: Opt[bool] = MISSING
    seenAt: Opt[IsoDateTime | None] = MISSING
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class NotificationUserActionRequest(WireModel):
    notificationUserIds: list[int]


class UserDetails(WireModel):
    pk: int
    email: Annotated[Email, Field(max_length=254)]
    firstName: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    lastName: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    id: int
    username: Opt[
        Annotated[str, Field(max_length=30, pattern=r"^[A-Za-z0-9_.@+#-]+$")]
        | Annotated[str, Field(max_length=0)]
        | None
    ] = MISSING
    phone: Opt[str] = MISSING
    city: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    zipcode: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    address: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    place: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    country: Opt[str | None] = MISSING
    region: Opt[str | None] = MISSING
    birthDate: Opt[IsoDate | None] = MISSING
    twitter: Annotated[str, Field(max_length=200)] | None
    linkedin: Annotated[str, Field(max_length=200)] | None
    facebook: Annotated[str, Field(max_length=200)] | None
    instagram: Annotated[str, Field(max_length=200)] | None
    website: Annotated[str, Field(max_length=200)] | None
    youtube: Annotated[str, Field(max_length=200)] | None
    github: Annotated[str, Field(max_length=200)] | None
    bio: Opt[str] = MISSING
    languageCode: Opt[Annotated[str, Field(max_length=10)]] = MISSING
    isActive: bool
    isStaff: bool
    isSuperuser: bool
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    mainImagePath: str


class NotificationUserDetail(WireModel):
    id: int
    user: UserDetails
    notification: Notification
    seen: Opt[bool] = MISSING
    seenAt: Opt[IsoDateTime | None] = MISSING
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class NotificationUserWriteRequest(WireModel):
    seen: Opt[bool] = MISSING


OrderStatus = Literal["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "COMPLETED", "CANCELED", "RETURNED", "REFUNDED"]


class OrderItemDetail(WireModel):
    id: int
    uuid: Uuid
    order: int
    product: Product
    productName: str
    sku: str
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    quantity: Opt[Annotated[int, Field(ge=-2147483648, le=2147483647)]] = MISSING
    isRefunded: bool
    refundedQuantity: int
    netQuantity: int
    totalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    originalQuantity: int | None
    refundedAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    netPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    sortOrder: int | None
    notes: Opt[str] = MISSING


OrderDocumentType = Literal["RECEIPT", "INVOICE", "PROFORMA", "SHIPPING_LABEL", "RETURN_LABEL", "CREDIT_NOTE"]
PaymentStatusEnum = Literal[
    "PENDING", "PROCESSING", "COMPLETED", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED", "CANCELED"
]
PayWayKeyEnum = Literal[
    "CREDIT_CARD",
    "PAY_ON_DELIVERY",
    "BOX_NOW_PAY_ON_THE_GO",
    "PAY_ON_STORE",
    "PAY_PAL",
    "STRIPE",
    "BANK_TRANSFER",
    "APPLE_PAY",
    "GOOGLE_PAY",
    "VIVA_WALLET",
]


class OrderDeliveryMethod(WireModel):
    providerCode: str | None
    providerName: str | None
    kind: ShippingKind


OrderSourceType = Literal["direct", "campaign", "paid", "social", "search", "referral", "agent"]


class OrderAttribution(WireModel):
    """Where the order came from, as its attribution was classified."""

    sourceType: OrderSourceType
    source: str
    medium: str
    campaign: str


class Order(WireModel):
    id: int
    user: Opt[int | None] = MISSING
    country: str | None
    region: str | None
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    street: Annotated[str, Field(max_length=255)]
    streetNumber: Annotated[str, Field(max_length=255)]
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    payWay: int | None
    status: Opt[OrderStatus] = MISSING
    statusDisplay: str
    statusUpdatedAt: IsoDateTime | None
    firstName: Annotated[str, Field(max_length=255)]
    lastName: Annotated[str, Field(max_length=255)]
    email: Annotated[Email, Field(max_length=255)]
    zipcode: Annotated[str, Field(max_length=255)]
    city: Annotated[str, Field(max_length=255)]
    phone: str
    customerNotes: Opt[str] = MISSING
    amountDue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    items: list[OrderItemDetail]
    shippingPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    paymentMethodFee: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    documentType: Opt[OrderDocumentType] = MISSING
    billingVatId: str
    billingCountry: str
    billingCompanyName: str
    billingTaxOffice: str
    billingActivity: str
    billingStreet: str
    billingStreetNumber: str
    billingCity: str
    billingZipcode: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    totalPriceItems: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    totalPriceExtra: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    discountAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    loyaltyDiscount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    giftCardAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    fullAddress: str
    paymentId: Opt[Annotated[str, Field(max_length=255)] | None] = MISSING
    paymentStatus: Opt[PaymentStatusEnum | BlankEnum] = MISSING
    paymentStatusDisplay: str
    paymentMethod: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    payWayKey: PayWayKeyEnum | BlankEnum
    isOnlinePayment: bool
    isCollectedOnDelivery: bool
    deliveryMethod: OrderDeliveryMethod
    canBeCanceled: bool
    isPaid: bool
    attribution: OrderAttribution | None


class OrderAttributionInputRequest(WireModel):
    """The acquisition signals the storefront captured for this tab."""

    utmSource: Opt[str] = MISSING
    utmMedium: Opt[str] = MISSING
    utmCampaign: Opt[str] = MISSING
    clickIds: Opt[list[ClickIdsEnum]] = MISSING
    referrer: Opt[str] = MISSING
    landingPath: Opt[str] = MISSING
    agentProtocol: Opt[AgentProtocolEnum] = MISSING


OrderCancelErrorType = Literal["parcel_with_courier", "courier_unreachable"]


class OrderCancelErrorDetail(WireModel):
    type: OrderCancelErrorType


class OrderCancelError(WireModel):
    """The 400 and 503 body of ``POST /order/{id}/cancel``."""

    detail: Opt[str] = MISSING
    code: Opt[str] = MISSING
    error: Opt[OrderCancelErrorDetail] = MISSING


OrderCreateDocumentType = Literal["RECEIPT", "INVOICE"]
OrderCreateErrorType = Literal[
    "insufficient_stock",
    "cart_invalid",
    "reservation_unavailable",
    "invalid_order_data",
    "invalid_coupon",
    "invalid_gift_card",
    "legal_document_unavailable",
]


class OrderCreateErrorDetail(WireModel):
    type: OrderCreateErrorType
    productId: Opt[int] = MISSING
    available: Opt[int] = MISSING
    requested: Opt[int] = MISSING
    code: Opt[str] = MISSING
    document: Opt[str] = MISSING
    documents: Opt[list[str]] = MISSING
    reason: Opt[str] = MISSING
    quote: Opt[CheckoutQuote] = MISSING


class OrderCreateError(WireModel):
    """The 400 or 409 body of ``POST /order``."""

    detail: Opt[str] = MISSING
    code: Opt[str] = MISSING
    error: Opt[OrderCreateErrorDetail] = MISSING
    cart: Opt[list[str]] = MISSING
    fieldErrors: Opt[dict[str, list[str]]] = MISSING


class OrderCreateFromCartRequest(WireModel):
    """Serializer for creating orders from cart."""

    boxnowLockerId: Opt[Annotated[str, Field(max_length=64)]] = MISSING
    acsStationExternalId: Opt[Annotated[str, Field(max_length=32)]] = MISSING
    acsStationBranch: Opt[Annotated[str, Field(max_length=32)]] = MISSING
    payWayId: int
    firstName: Annotated[str, Field(min_length=1, max_length=150)]
    lastName: Annotated[str, Field(min_length=1, max_length=150)]
    email: Annotated[Email, Field(min_length=1)]
    street: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    streetNumber: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    city: Opt[Annotated[str, Field(max_length=100)]] = MISSING
    zipcode: Opt[Annotated[str, Field(max_length=20)]] = MISSING
    countryId: Annotated[str, Field(min_length=1)]
    regionId: Opt[str | None] = MISSING
    phone: Annotated[str, Field(min_length=1)]
    customerNotes: Opt[Annotated[str, Field(max_length=500)]] = MISSING
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    billingVatId: Opt[Annotated[str, Field(max_length=12)]] = MISSING
    billingCountry: Opt[Annotated[str, Field(max_length=2)]] = MISSING
    documentType: Opt[OrderCreateDocumentType] = MISSING
    billingCompanyName: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    billingTaxOffice: Opt[Annotated[str, Field(max_length=100)]] = MISSING
    billingActivity: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    billingStreet: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    billingStreetNumber: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    billingCity: Opt[Annotated[str, Field(max_length=100)]] = MISSING
    billingZipcode: Opt[Annotated[str, Field(max_length=20)]] = MISSING
    loyaltyPointsToRedeem: Opt[Annotated[int, Field(ge=0)] | None] = MISSING
    giftCardCodes: Opt[Annotated[list[Annotated[str, Field(min_length=1, max_length=32)]], Field(max_length=3)]] = (
        MISSING
    )
    shippingProviderCode: Opt[
        Annotated[str, Field(max_length=32, pattern=r"^[-a-zA-Z0-9_]+$")] | Annotated[str, Field(max_length=0)]
    ] = MISSING
    shippingKind: Opt[ShippingKind] = MISSING
    acsChargeType: Opt[AcsChargeType] = MISSING
    acsItemQuantity: Opt[Annotated[int, Field(ge=1, le=20)]] = MISSING


class OrderDetailOrderTimelineItem(WireModel):
    changeType: Opt[str] = MISSING
    timestamp: Opt[str] = MISSING
    description: Opt[str] = MISSING
    user: Opt[str | None] = MISSING
    previousValue: Opt[dict[str, Any] | None] = MISSING
    newValue: Opt[dict[str, Any] | None] = MISSING


class OrderDetailPricingBreakdown(WireModel):
    itemsSubtotal: Opt[float] = MISSING
    shippingCost: Opt[float] = MISSING
    paymentMethodFee: Opt[float] = MISSING
    extrasTotal: Opt[float] = MISSING
    discount: Opt[float] = MISSING
    loyaltyDiscount: Opt[float] = MISSING
    giftCardAmount: Opt[float] = MISSING
    grandTotal: Opt[float] = MISSING
    currency: Opt[str] = MISSING
    amountDue: Opt[float] = MISSING
    remainingAmount: Opt[float] = MISSING
    vatTotal: Opt[float] = MISSING


class OrderDetailTrackingDetails(WireModel):
    trackingNumber: Opt[str | None] = MISSING
    shippingCarrier: Opt[str | None] = MISSING
    hasTracking: Opt[bool] = MISSING
    estimatedDelivery: Opt[IsoDate | None] = MISSING
    trackingUrl: Opt[str | None] = MISSING


class OrderDetailCancellationShipmentCancel(WireModel):
    attempted: Opt[bool] = MISSING
    dispatched: Opt[bool] = MISSING
    error: Opt[str | None] = MISSING


class OrderDetailCancellation(WireModel):
    reason: Opt[str] = MISSING
    canceledAt: Opt[IsoDateTime] = MISSING
    previousStatus: Opt[str] = MISSING
    shipmentCancel: Opt[OrderDetailCancellationShipmentCancel | None] = MISSING


class OrderDetail(WireModel):
    id: int
    user: Opt[int | None] = MISSING
    country: str | None
    region: str | None
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    street: Annotated[str, Field(max_length=255)]
    streetNumber: Annotated[str, Field(max_length=255)]
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    payWay: int | None
    status: Opt[OrderStatus] = MISSING
    statusDisplay: str
    statusUpdatedAt: IsoDateTime | None
    firstName: Annotated[str, Field(max_length=255)]
    lastName: Annotated[str, Field(max_length=255)]
    email: Annotated[Email, Field(max_length=255)]
    zipcode: Annotated[str, Field(max_length=255)]
    city: Annotated[str, Field(max_length=255)]
    phone: str
    customerNotes: Opt[str] = MISSING
    amountDue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    items: list[OrderItemDetail]
    shippingPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    paymentMethodFee: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    documentType: Opt[OrderDocumentType] = MISSING
    billingVatId: str
    billingCountry: str
    billingCompanyName: str
    billingTaxOffice: str
    billingActivity: str
    billingStreet: str
    billingStreetNumber: str
    billingCity: str
    billingZipcode: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    totalPriceItems: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    totalPriceExtra: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    discountAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    loyaltyDiscount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    giftCardAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    fullAddress: str
    paymentId: Opt[Annotated[str, Field(max_length=255)] | None] = MISSING
    paymentStatus: Opt[PaymentStatusEnum | BlankEnum] = MISSING
    paymentStatusDisplay: str
    paymentMethod: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    payWayKey: PayWayKeyEnum | BlankEnum
    isOnlinePayment: bool
    isCollectedOnDelivery: bool
    deliveryMethod: OrderDeliveryMethod
    canBeCanceled: bool
    isPaid: bool
    attribution: OrderAttribution | None
    orderTimeline: list[OrderDetailOrderTimelineItem]
    pricingBreakdown: OrderDetailPricingBreakdown
    trackingDetails: OrderDetailTrackingDetails | None
    hasInvoice: bool
    hasSpecimenReceipt: bool
    boxnowShipment: BoxNowShipmentDetail | None
    acsShipment: AcsShipmentDetail | None
    shipment: dict[str, Any] | None
    shipmentProviderCode: str | None
    loyaltyPointsToEarn: int
    cancellation: OrderDetailCancellation | None
    appliedCouponCodes: list[str]
    trackingNumber: Annotated[str, Field(max_length=255)]
    shippingCarrier: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    customerFullName: str
    isCompleted: bool
    isCanceled: bool
    metaEventIds: dict[str, str]
    currency: str
    isFirstOrder: bool
    paymentHoldExpiresAt: IsoDateTime | None
    paymentDecidedBy: IsoDateTime | None
    paymentAwaitsReview: bool
    agentCheckout: Uuid | None
    analyticsPurchase: AnalyticsPurchase | None


class OrderItem(WireModel):
    id: int
    uuid: Uuid
    order: int
    product: int
    productName: str
    sku: str
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    quantity: Opt[Annotated[int, Field(ge=-2147483648, le=2147483647)]] = MISSING
    isRefunded: bool
    refundedQuantity: int
    netQuantity: int
    totalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class OrderItemCreateRequest(WireModel):
    product: int
    quantity: Opt[Annotated[int, Field(ge=-2147483648, le=2147483647)]] = MISSING
    notes: Opt[str] = MISSING


class OrderItemRestockRequest(WireModel):
    quantity: Opt[Annotated[int, Field(ge=1)]] = MISSING
    reason: Opt[Annotated[str, Field(max_length=150)]] = MISSING


class OrderItemRestockResponse(WireModel):
    detail: str
    item: OrderItem


class OrderLookupRequest(WireModel):
    orderId: Annotated[int, Field(ge=1)]
    email: Opt[Annotated[Email, Field(min_length=1, max_length=255)]] = MISSING


class OrderTrackingItem(WireModel):
    """An order line as an order lookup shows it: what was sold, under the name and SKU it was sold under, and its total."""

    productName: str
    sku: str
    quantity: int
    totalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]


class OrderTrackingPricingBreakdown(WireModel):
    itemsSubtotal: Opt[float] = MISSING
    shippingCost: Opt[float] = MISSING
    paymentMethodFee: Opt[float] = MISSING
    extrasTotal: Opt[float] = MISSING
    discount: Opt[float] = MISSING
    loyaltyDiscount: Opt[float] = MISSING
    giftCardAmount: Opt[float] = MISSING
    grandTotal: Opt[float] = MISSING
    currency: Opt[str] = MISSING
    amountDue: Opt[float] = MISSING
    remainingAmount: Opt[float] = MISSING
    vatTotal: Opt[float] = MISSING


class OrderTrackingTrackingDetails(WireModel):
    trackingNumber: Opt[str | None] = MISSING
    shippingCarrier: Opt[str | None] = MISSING
    hasTracking: Opt[bool] = MISSING
    estimatedDelivery: Opt[IsoDate | None] = MISSING
    trackingUrl: Opt[str | None] = MISSING


class OrderTracking(WireModel):
    """An order as ``POST /order/lookup`` answers it: where the order stands, what it holds and its tracking."""

    id: int
    status: OrderStatus
    statusDisplay: str
    paymentStatus: PaymentStatusEnum
    paymentStatusDisplay: str
    isPaid: bool
    createdAt: IsoDateTime
    items: list[OrderTrackingItem]
    pricingBreakdown: OrderTrackingPricingBreakdown
    trackingDetails: OrderTrackingTrackingDetails | None


OrderWithdrawalStatusEnum = Literal["submitted", "accepted", "rejected", "refunded"]


class OrderWithdrawalLine(WireModel):
    item: int
    name: str
    quantity: int


class OrderWithdrawal(WireModel):
    """A statement as its sender reads it: no staff note."""

    id: int
    orderId: int
    fullName: str
    email: Email
    reason: str
    status: OrderWithdrawalStatusEnum
    statusDisplay: str
    submittedAt: IsoDateTime
    lines: list[OrderWithdrawalLine]


class OrderWithdrawalLineRequestRequest(WireModel):
    item: Annotated[int, Field(ge=1)]
    quantity: Annotated[int, Field(ge=1)]


class OrderWithdrawalCreateRequest(WireModel):
    orderId: Annotated[int, Field(ge=1)]
    email: Opt[Annotated[Email, Field(min_length=1, max_length=255)]] = MISSING
    key: Uuid
    fullName: Annotated[str, Field(min_length=1, max_length=255)]
    lines: list[OrderWithdrawalLineRequestRequest]
    reason: Annotated[str, Field(max_length=1000)] = ""


class WithdrawableLine(WireModel):
    """One order line with units still open to a withdrawal (``order.withdrawals.service.WithdrawableLine``). Nothing else of the order: the public form answers with no more than it needs."""

    item: int
    name: str
    quantity: int


class OrderWithdrawalEligibility(WireModel):
    deadline: IsoDate | None
    lines: list[WithdrawableLine]


class OrderWithdrawalLookupRequest(WireModel):
    orderId: Annotated[int, Field(ge=1)]
    email: Annotated[Email, Field(min_length=1, max_length=255)]


class OrderWriteRequest(WireModel):
    country: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING
    region: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    street: Annotated[str, Field(min_length=1, max_length=255)]
    streetNumber: Annotated[str, Field(max_length=255)]
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    firstName: Annotated[str, Field(min_length=1, max_length=255)]
    lastName: Annotated[str, Field(min_length=1, max_length=255)]
    email: Annotated[Email, Field(min_length=1, max_length=255)]
    zipcode: Annotated[str, Field(min_length=1, max_length=255)]
    city: Annotated[str, Field(min_length=1, max_length=255)]
    phone: Annotated[str, Field(min_length=1)]
    customerNotes: Opt[str] = MISSING


class PaginatedAcsStationListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedAcsStationList(WireModel):
    links: Opt[PaginatedAcsStationListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[AcsStation]


class PaginatedAssetListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedAssetList(WireModel):
    links: Opt[PaginatedAssetListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Asset]


class PaginatedAttributeListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedAttributeList(WireModel):
    links: Opt[PaginatedAttributeListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Attribute]


class PaginatedAttributeValueListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedAttributeValueList(WireModel):
    links: Opt[PaginatedAttributeValueListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[AttributeValue]


class PaginatedBlogAuthorListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedBlogAuthorList(WireModel):
    links: Opt[PaginatedBlogAuthorListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[BlogAuthor]


class PaginatedBlogCategoryListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedBlogCategoryList(WireModel):
    links: Opt[PaginatedBlogCategoryListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[BlogCategory]


class PaginatedBlogCommentListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedBlogCommentList(WireModel):
    links: Opt[PaginatedBlogCommentListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[BlogComment]


class PaginatedBlogPostListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedBlogPostList(WireModel):
    links: Opt[PaginatedBlogPostListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[BlogPost]


class PaginatedBlogTagListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedBlogTagList(WireModel):
    links: Opt[PaginatedBlogTagListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[BlogTag]


class PaginatedBoxNowLockerListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedBoxNowLockerList(WireModel):
    links: Opt[PaginatedBoxNowLockerListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[BoxNowLocker]


class PaginatedBrandGuideHistoryEntryListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedBrandGuideHistoryEntryList(WireModel):
    links: Opt[PaginatedBrandGuideHistoryEntryListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[BrandGuideHistoryEntry]


class PaginatedBrandListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedBrandList(WireModel):
    links: Opt[PaginatedBrandListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Brand]


class PaginatedCartItemListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedCartItemList(WireModel):
    links: Opt[PaginatedCartItemListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[CartItem]


class PaginatedCartListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedCartList(WireModel):
    links: Opt[PaginatedCartListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Cart]


class PaginatedContentPageListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedContentPageList(WireModel):
    links: Opt[PaginatedContentPageListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ContentPage]


class PaginatedCountryListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedCountryList(WireModel):
    links: Opt[PaginatedCountryListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Country]


class PaginatedDocumentListListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedDocumentListList(WireModel):
    links: Opt[PaginatedDocumentListListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[DocumentList]


class PaginatedGiftCardListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedGiftCardList(WireModel):
    links: Opt[PaginatedGiftCardListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[GiftCard]


class PaginatedNotificationUserDetailListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedNotificationUserDetailList(WireModel):
    links: Opt[PaginatedNotificationUserDetailListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[NotificationUserDetail]


class PaginatedNotificationUserListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedNotificationUserList(WireModel):
    links: Opt[PaginatedNotificationUserListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[NotificationUser]


class PaginatedOrderItemListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedOrderItemList(WireModel):
    links: Opt[PaginatedOrderItemListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[OrderItem]


class PaginatedOrderListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedOrderList(WireModel):
    links: Opt[PaginatedOrderListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Order]


SettlementEnum = Literal["online", "courier_cash", "carrier_terminal", "offline_transfer"]


class PayWayTranslationsEl(WireModel):
    description: Opt[str] = MISSING
    instructions: Opt[str] = MISSING
    confirmationNote: Opt[str] = MISSING


class PayWayTranslationsEn(WireModel):
    description: Opt[str] = MISSING
    instructions: Opt[str] = MISSING
    confirmationNote: Opt[str] = MISSING


class PayWayTranslations(WireModel):
    el: Opt[PayWayTranslationsEl] = MISSING
    en: Opt[PayWayTranslationsEn] = MISSING


class PayWay(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: PayWayTranslations
    embeddedVideos: list[EmbeddedVideo]
    id: int
    key: PayWayKeyEnum
    active: Opt[bool] = MISSING
    cost: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    freeThreshold: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    icon: Opt[Url | None] = MISSING
    sortOrder: int | None
    mainImagePath: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    iconFilename: str
    providerCode: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    settlement: Opt[SettlementEnum] = MISSING


class PaginatedPayWayListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedPayWayList(WireModel):
    links: Opt[PaginatedPayWayListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[PayWay]


TransactionTypeEnum = Literal["EARN", "REDEEM", "EXPIRE", "ADJUST", "BONUS"]


class PointsTransaction(WireModel):
    """Serializer for points transaction history records."""

    id: int
    points: int
    transactionType: TransactionTypeEnum
    referenceOrder: int | None
    description: str
    createdAt: IsoDateTime


class PaginatedPointsTransactionListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedPointsTransactionList(WireModel):
    links: Opt[PaginatedPointsTransactionListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[PointsTransaction]


class ProductAlert(WireModel):
    id: int
    uuid: Uuid
    kind: ProductAlertKindEnum
    product: int
    user: int | None
    email: Opt[Annotated[Email, Field(max_length=254)] | None] = MISSING
    targetPrice: Opt[Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None] = MISSING
    isActive: bool
    notifiedAt: IsoDateTime | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class PaginatedProductAlertListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedProductAlertList(WireModel):
    links: Opt[PaginatedProductAlertListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ProductAlert]


class ProductCardTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class ProductCardTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class ProductCardTranslations(WireModel):
    el: Opt[ProductCardTranslationsEl] = MISSING
    en: Opt[ProductCardTranslationsEn] = MISSING


class ProductCard(WireModel):
    """The product list's row: what a product card, the sitemap and the RSS feed read."""

    id: int
    translations: ProductCardTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(pattern=r"^[-a-zA-Z0-9_]+$")]
    category: int | None
    brandName: str | None
    stock: int
    lowStockThreshold: int
    active: bool
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    effectivePrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    potentialPoints: Annotated[int, Field(ge=0)]
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    reviewAverage: float
    reviewCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class PaginatedProductCardListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedProductCardList(WireModel):
    links: Opt[PaginatedProductCardListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ProductCard]


class ProductCategoryImageTranslationsEl(WireModel):
    altText: Opt[str] = MISSING


class ProductCategoryImageTranslationsEn(WireModel):
    altText: Opt[str] = MISSING


class ProductCategoryImageTranslations(WireModel):
    el: Opt[ProductCategoryImageTranslationsEl] = MISSING
    en: Opt[ProductCategoryImageTranslationsEn] = MISSING


class ProductCategoryImage(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    category: int
    categoryName: str
    image: Url
    imageType: Opt[ImageTypeEnum] = MISSING
    active: Opt[bool] = MISSING
    sortOrder: int | None
    translations: ProductCategoryImageTranslations
    imagePath: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class PaginatedProductCategoryImageListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedProductCategoryImageList(WireModel):
    links: Opt[PaginatedProductCategoryImageListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ProductCategoryImage]


class ProductCategoryTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class ProductCategoryTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class ProductCategoryTranslations(WireModel):
    el: Opt[ProductCategoryTranslationsEl] = MISSING
    en: Opt[ProductCategoryTranslationsEn] = MISSING


class ProductCategory(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: ProductCategoryTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    active: Opt[bool] = MISSING
    parent: Opt[int | None] = MISSING
    level: int
    treeId: int
    mainImagePath: str
    mainImageAlt: str
    recursiveProductCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class PaginatedProductCategoryListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedProductCategoryList(WireModel):
    links: Opt[PaginatedProductCategoryListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ProductCategory]


class ProductDetailTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductDetailTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductDetailTranslations(WireModel):
    el: Opt[ProductDetailTranslationsEl] = MISSING
    en: Opt[ProductDetailTranslationsEn] = MISSING


class ProductDetailWeight(WireModel):
    unit: Opt[str] = MISSING
    value: Opt[float] = MISSING


class ProductDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: ProductDetailTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    gtin: str
    mpn: str
    category: int | None
    variantGroup: int | None
    brand: int | None
    brandName: str | None
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    vat: int
    viewCount: int
    stock: Annotated[int, Field(ge=0, le=2147483647)]
    lowStockThreshold: int
    active: bool
    weight: Opt[ProductDetailWeight | None] = MISSING
    vatPercent: float
    vatValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    effectivePrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    reductionStartedAt: IsoDateTime | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    potentialPoints: Annotated[int, Field(ge=0)]
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    imagePaths: list[str]
    reviewAverage: float
    reviewCount: int
    likesCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    attributes: list[ProductAttribute]
    offerKind: Opt[OfferKindEnum | NullEnum | None] = MISSING
    variantGroupTitle: str | None
    priceDropAlertsEnabled: bool


class ProductFavourite(WireModel):
    id: int
    userId: int
    userUsername: str | None
    product: ProductDetail
    createdAt: IsoDateTime
    uuid: Uuid


class PaginatedProductFavouriteListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedProductFavouriteList(WireModel):
    links: Opt[PaginatedProductFavouriteListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ProductFavourite]


class ProductFeedTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductFeedTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductFeedTranslations(WireModel):
    el: Opt[ProductFeedTranslationsEl] = MISSING
    en: Opt[ProductFeedTranslationsEn] = MISSING


class ProductFeedWeight(WireModel):
    unit: Opt[str] = MISSING
    value: Opt[float] = MISSING


class ProductFeed(WireModel):
    """A product as the catalogue feed (``/product/feed``) publishes it: ``ProductSerializer`` plus the identifier declaration and Google Merchant ``product_highlight`` list. Only the feed prefetches the highlights (``ProductQuerySet.for_feed``), so only the feed renders them."""

    id: int
    translations: ProductFeedTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    gtin: str
    mpn: str
    category: int | None
    variantGroup: int | None
    brand: int | None
    brandName: str | None
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    vat: int
    viewCount: int
    stock: Annotated[int, Field(ge=0, le=2147483647)]
    lowStockThreshold: int
    active: bool
    weight: Opt[ProductFeedWeight | None] = MISSING
    vatPercent: float
    vatValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    effectivePrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    reductionStartedAt: IsoDateTime | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    potentialPoints: Annotated[int, Field(ge=0)]
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    imagePaths: list[str]
    reviewAverage: float
    reviewCount: int
    likesCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    attributes: list[ProductAttribute]
    offerKind: Opt[OfferKindEnum | NullEnum | None] = MISSING
    variantGroupTitle: str | None
    highlights: list[str]
    hasNoIdentifiers: bool


class PaginatedProductFeedListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedProductFeedList(WireModel):
    links: Opt[PaginatedProductFeedListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ProductFeed]


class ProductImageTranslationsEl(WireModel):
    altText: Opt[str] = MISSING


class ProductImageTranslationsEn(WireModel):
    altText: Opt[str] = MISSING


class ProductImageTranslations(WireModel):
    el: Opt[ProductImageTranslationsEl] = MISSING
    en: Opt[ProductImageTranslationsEn] = MISSING


class ProductImage(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    uuid: Uuid
    product: int
    image: Url
    altText: str
    isMain: bool = False
    sortOrder: int | None
    translations: ProductImageTranslations
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    createdAt: IsoDateTime


class PaginatedProductImageListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedProductImageList(WireModel):
    links: Opt[PaginatedProductImageListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ProductImage]


class ProductBrief(WireModel):
    """Minimal product representation for use in list-level review serializer."""

    id: int
    name: str | None
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    mainImagePath: str


RateEnum = Literal[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
ReviewStatus = Literal["NEW", "TRUE", "FALSE"]


class ReviewAnswer(WireModel):
    """The store's answer as everybody reads it: signed with the store's name, never with the staff member's."""

    text: str
    language: str
    storeName: str
    createdAt: IsoDateTime
    editedAt: IsoDateTime | None


class ProductReviewTranslationsEl(WireModel):
    comment: Opt[str] = MISSING


class ProductReviewTranslationsEn(WireModel):
    comment: Opt[str] = MISSING


class ProductReviewTranslations(WireModel):
    el: Opt[ProductReviewTranslationsEl] = MISSING
    en: Opt[ProductReviewTranslationsEn] = MISSING


class ProductReview(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    product: ProductBrief
    user: UserPublic
    rate: RateEnum
    isVerifiedPurchase: bool
    status: Opt[ReviewStatus] = MISSING
    isPublished: Opt[bool] = MISSING
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    publishedAt: IsoDateTime | None
    uuid: Uuid
    translations: ProductReviewTranslations
    answer: Opt[ReviewAnswer | None] = MISSING


class PaginatedProductReviewListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedProductReviewList(WireModel):
    links: Opt[PaginatedProductReviewListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[ProductReview]


class RegionTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class RegionTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class RegionTranslations(WireModel):
    el: Opt[RegionTranslationsEl] = MISSING
    en: Opt[RegionTranslationsEn] = MISSING


class Region(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: RegionTranslations
    alpha: Annotated[str, Field(max_length=10)]
    country: str
    postcodePrefixes: list[Annotated[str, Field(max_length=10)]]
    sortOrder: int | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class PaginatedRegionListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedRegionList(WireModel):
    links: Opt[PaginatedRegionListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Region]


class ReleaseDocument(WireModel):
    key: str
    versionNumber: int
    changed: bool


class Release(WireModel):
    id: int
    number: int
    publishedAt: IsoDateTime
    publishedBy: Staff | None
    note: str
    rolledBackFrom: Annotated[int, Field(ge=0, le=2147483647)] | None
    versions: Any
    documents: list[ReleaseDocument]


class PaginatedReleaseListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedReleaseList(WireModel):
    links: Opt[PaginatedReleaseListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Release]


ScheduleStatusEnum = Literal["pending", "published", "cancelled", "failed"]


class Schedule(WireModel):
    id: int
    scheduledFor: IsoDateTime
    status: ScheduleStatusEnum
    documents: list[str]
    note: str
    scheduledBy: Staff | None
    executedAt: IsoDateTime | None
    release: Annotated[int, Field(ge=0, le=2147483647)] | None
    failure: list[PublishProblem] | None
    acknowledgedAt: IsoDateTime | None


class PaginatedScheduleListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedScheduleList(WireModel):
    links: Opt[PaginatedScheduleListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Schedule]


TopicCategory = Literal["MARKETING", "PRODUCT", "ACCOUNT", "SYSTEM", "NEWSLETTER", "PROMOTIONAL", "OTHER"]


class SubscriptionTopicTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class SubscriptionTopicTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class SubscriptionTopicTranslations(WireModel):
    el: Opt[SubscriptionTopicTranslationsEl] = MISSING
    en: Opt[SubscriptionTopicTranslationsEn] = MISSING


class SubscriptionTopic(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: SubscriptionTopicTranslations
    id: int
    uuid: Uuid
    slug: Annotated[str, Field(max_length=50, pattern=r"^[-a-zA-Z0-9_]+$")]
    category: Opt[TopicCategory] = MISSING
    isActive: Opt[bool] = MISSING
    isDefault: Opt[bool] = MISSING
    requiresConfirmation: Opt[bool] = MISSING
    subscriberCount: int


class PaginatedSubscriptionTopicListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedSubscriptionTopicList(WireModel):
    links: Opt[PaginatedSubscriptionTopicListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[SubscriptionTopic]


class TagTranslationsEl(WireModel):
    label: Opt[str] = MISSING


class TagTranslationsEn(WireModel):
    label: Opt[str] = MISSING


class TagTranslations(WireModel):
    el: Opt[TagTranslationsEl] = MISSING
    en: Opt[TagTranslationsEn] = MISSING


class Tag(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: TagTranslations
    active: Opt[bool] = MISSING
    sortOrder: int | None
    usageCount: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class PaginatedTagListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedTagList(WireModel):
    links: Opt[PaginatedTagListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[Tag]


class TaggedItem(WireModel):
    id: int
    tag: Tag
    contentType: int
    contentTypeName: str
    objectId: Annotated[int, Field(ge=0, le=2147483647)]
    contentObject: Product
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class PaginatedTaggedItemListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedTaggedItemList(WireModel):
    links: Opt[PaginatedTaggedItemListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[TaggedItem]


class UserAddress(WireModel):
    id: int
    title: Annotated[str, Field(max_length=255)]
    firstName: Annotated[str, Field(max_length=255)]
    lastName: Annotated[str, Field(max_length=255)]
    street: Annotated[str, Field(max_length=255)]
    streetNumber: Annotated[str, Field(max_length=255)]
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    city: Annotated[str, Field(max_length=255)]
    zipcode: Annotated[str, Field(max_length=255)]
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    phone: str
    notes: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    isMain: bool = False
    user: int
    country: str
    region: str | None
    shippable: bool
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class PaginatedUserAddressListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedUserAddressList(WireModel):
    links: Opt[PaginatedUserAddressListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[UserAddress]


class UserDataExport(WireModel):
    """Read-only view of a UserDataExport row for the privacy UI."""

    id: int
    status: str
    fileSize: int | None
    expiresAt: IsoDateTime | None
    createdAt: IsoDateTime


class PaginatedUserDataExportListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedUserDataExportList(WireModel):
    links: Opt[PaginatedUserDataExportListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[UserDataExport]


class PaginatedUserDetailsListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedUserDetailsList(WireModel):
    links: Opt[PaginatedUserDetailsListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[UserDetails]


SubscriptionStatus = Literal["ACTIVE", "PENDING", "UNSUBSCRIBED", "BOUNCED"]


class UserSubscription(WireModel):
    id: int
    user: int | None
    topic: int
    topicDetails: SubscriptionTopic
    status: Opt[SubscriptionStatus] = MISSING
    subscribedAt: IsoDateTime
    unsubscribedAt: IsoDateTime | None
    metadata: Opt[Any] = MISSING
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class PaginatedUserSubscriptionListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedUserSubscriptionList(WireModel):
    links: Opt[PaginatedUserSubscriptionListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[UserSubscription]


class VersionList(WireModel):
    id: int
    number: int
    kind: BuilderVersionKindEnum
    restoredFrom: int | None
    note: str
    createdAt: IsoDateTime
    createdBy: Staff | None
    agent: str | None
    assistant: bool
    sizeBytes: int
    blockTypes: list[Annotated[str, Field(max_length=80)]]
    catalogueHash: str


class PaginatedVersionListListLinks(WireModel):
    next: Opt[Url | None] = MISSING
    previous: Opt[Url | None] = MISSING


class PaginatedVersionListList(WireModel):
    links: Opt[PaginatedVersionListListLinks] = MISSING
    count: int
    totalPages: Opt[int] = MISSING
    pageSize: Opt[int] = MISSING
    pageTotalResults: Opt[int] = MISSING
    page: Opt[int] = MISSING
    results: list[VersionList]


class PatchedAssetUpdateRequest(WireModel):
    focalX: Opt[float | None] = MISSING
    focalY: Opt[float | None] = MISSING
    alt: Opt[Any] = MISSING


class PatchedBlogAuthorWriteRequestTranslationsEl(WireModel):
    bio: Opt[str] = MISSING


class PatchedBlogAuthorWriteRequestTranslationsEn(WireModel):
    bio: Opt[str] = MISSING


class PatchedBlogAuthorWriteRequestTranslations(WireModel):
    el: Opt[PatchedBlogAuthorWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedBlogAuthorWriteRequestTranslationsEn] = MISSING


class PatchedBlogAuthorWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedBlogAuthorWriteRequestTranslations] = MISSING
    user: Opt[int] = MISSING
    website: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    sameAs: Opt[Annotated[list[Annotated[Url, Field(min_length=1, max_length=500)]], Field(max_length=10)]] = MISSING


class PatchedBlogCategoryWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    introText: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class PatchedBlogCategoryWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    introText: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class PatchedBlogCategoryWriteRequestTranslations(WireModel):
    el: Opt[PatchedBlogCategoryWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedBlogCategoryWriteRequestTranslationsEn] = MISSING


class PatchedBlogCategoryWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedBlogCategoryWriteRequestTranslations] = MISSING
    slug: Opt[Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]] = MISSING
    parent: Opt[int | None] = MISSING
    image: Opt[str | None] = MISSING
    icon: Opt[Annotated[str, Field(max_length=100)]] = MISSING


class PatchedBlogCommentWriteRequestTranslationsEl(WireModel):
    content: Opt[str] = MISSING


class PatchedBlogCommentWriteRequestTranslationsEn(WireModel):
    content: Opt[str] = MISSING


class PatchedBlogCommentWriteRequestTranslations(WireModel):
    el: Opt[PatchedBlogCommentWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedBlogCommentWriteRequestTranslationsEn] = MISSING


class PatchedBlogCommentWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedBlogCommentWriteRequestTranslations] = MISSING
    post: Opt[int] = MISSING
    parent: Opt[int | None] = MISSING


class PatchedBlogPostWriteRequestTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING
    body: Opt[str] = MISSING


class PatchedBlogPostWriteRequestTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    subtitle: Opt[str] = MISSING
    body: Opt[str] = MISSING


class PatchedBlogPostWriteRequestTranslations(WireModel):
    el: Opt[PatchedBlogPostWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedBlogPostWriteRequestTranslationsEn] = MISSING


class PatchedBlogPostWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedBlogPostWriteRequestTranslations] = MISSING
    slug: Opt[Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]] = MISSING
    category: Opt[int] = MISSING
    tags: Opt[list[int]] = MISSING
    author: Opt[int] = MISSING
    featured: Opt[bool] = MISSING
    isPublished: Opt[bool] = MISSING


class PatchedBlogTagWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class PatchedBlogTagWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class PatchedBlogTagWriteRequestTranslations(WireModel):
    el: Opt[PatchedBlogTagWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedBlogTagWriteRequestTranslationsEn] = MISSING


class PatchedBlogTagWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedBlogTagWriteRequestTranslations] = MISSING
    active: Opt[bool] = MISSING


class PatchedCartItemUpdateRequest(WireModel):
    quantity: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING
    recommendationImpressionId: Opt[Uuid | None] = MISSING


class PatchedContentPageWriteRequestTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    body: Opt[str] = MISSING


class PatchedContentPageWriteRequestTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    title: Opt[str] = MISSING
    body: Opt[str] = MISSING


class PatchedContentPageWriteRequestTranslations(WireModel):
    el: Opt[PatchedContentPageWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedContentPageWriteRequestTranslationsEn] = MISSING


class PatchedContentPageWriteRequest(WireModel):
    """Enforce that the configured default-language translation is present."""

    translations: Opt[PatchedContentPageWriteRequestTranslations] = MISSING
    slug: Opt[Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]] = MISSING
    isPublished: Opt[bool] = MISSING


class PatchedCountryWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class PatchedCountryWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class PatchedCountryWriteRequestTranslations(WireModel):
    el: Opt[PatchedCountryWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedCountryWriteRequestTranslationsEn] = MISSING


class PatchedCountryWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedCountryWriteRequestTranslations] = MISSING
    alpha2: Opt[Annotated[str, Field(min_length=1, max_length=2, pattern=r"^[A-Z]{2}$")]] = MISSING
    alpha3: Opt[Annotated[str, Field(min_length=1, max_length=3, pattern=r"^[A-Z]{3}$")]] = MISSING
    isoCc: Opt[Annotated[int, Field(ge=0, le=32767)] | None] = MISSING
    phoneCode: Opt[Annotated[int, Field(ge=0, le=32767)] | None] = MISSING
    postalCodePattern: Opt[Annotated[str, Field(max_length=1000)]] = MISSING
    postalCodeExample: Opt[Annotated[str, Field(max_length=50)]] = MISSING


class PatchedEmailPreferencesWriteRequest(WireModel):
    types: Opt[list[EmailPreferenceChoiceRequest]] = MISSING


class PatchedNotificationUserWriteRequest(WireModel):
    seen: Opt[bool] = MISSING


class PatchedOrderWriteRequest(WireModel):
    country: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING
    region: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    street: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    streetNumber: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    firstName: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    lastName: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    email: Opt[Annotated[Email, Field(min_length=1, max_length=255)]] = MISSING
    zipcode: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    city: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    phone: Opt[Annotated[str, Field(min_length=1)]] = MISSING
    customerNotes: Opt[str] = MISSING


class PatchedPayWayWriteRequestTranslationsEl(WireModel):
    description: Opt[str] = MISSING
    instructions: Opt[str] = MISSING
    confirmationNote: Opt[str] = MISSING


class PatchedPayWayWriteRequestTranslationsEn(WireModel):
    description: Opt[str] = MISSING
    instructions: Opt[str] = MISSING
    confirmationNote: Opt[str] = MISSING


class PatchedPayWayWriteRequestTranslations(WireModel):
    el: Opt[PatchedPayWayWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedPayWayWriteRequestTranslationsEn] = MISSING


class PatchedPayWayWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedPayWayWriteRequestTranslations] = MISSING
    key: Opt[PayWayKeyEnum] = MISSING
    active: Opt[bool] = MISSING
    cost: Opt[Annotated[float, Field(gt=-1000000000, lt=1000000000)]] = MISSING
    freeThreshold: Opt[Annotated[float, Field(gt=-1000000000, lt=1000000000)]] = MISSING
    icon: Opt[str | None] = MISSING
    providerCode: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    settlement: Opt[SettlementEnum] = MISSING


class PatchedProductCategoryImageBulkUpdateRequest(WireModel):
    imageIds: Opt[list[int]] = MISSING
    active: Opt[bool] = MISSING
    sortOrder: Opt[int] = MISSING


class PatchedProductCategoryImageWriteRequestTranslationsEl(WireModel):
    altText: Opt[str] = MISSING


class PatchedProductCategoryImageWriteRequestTranslationsEn(WireModel):
    altText: Opt[str] = MISSING


class PatchedProductCategoryImageWriteRequestTranslations(WireModel):
    el: Opt[PatchedProductCategoryImageWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedProductCategoryImageWriteRequestTranslationsEn] = MISSING


class PatchedProductCategoryImageWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    category: Opt[int] = MISSING
    image: Opt[str] = MISSING
    imageType: Opt[ImageTypeEnum] = MISSING
    active: Opt[bool] = MISSING
    translations: Opt[PatchedProductCategoryImageWriteRequestTranslations] = MISSING


class PatchedProductCategoryWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class PatchedProductCategoryWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class PatchedProductCategoryWriteRequestTranslations(WireModel):
    el: Opt[PatchedProductCategoryWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedProductCategoryWriteRequestTranslationsEn] = MISSING


class PatchedProductCategoryWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedProductCategoryWriteRequestTranslations] = MISSING
    slug: Opt[Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]] = MISSING
    active: Opt[bool] = MISSING
    parent: Opt[int | None] = MISSING


class PatchedProductFavouriteWriteRequest(WireModel):
    product: Opt[int] = MISSING


class PatchedProductImageWriteRequestTranslationsEl(WireModel):
    altText: Opt[str] = MISSING


class PatchedProductImageWriteRequestTranslationsEn(WireModel):
    altText: Opt[str] = MISSING


class PatchedProductImageWriteRequestTranslations(WireModel):
    el: Opt[PatchedProductImageWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedProductImageWriteRequestTranslationsEn] = MISSING


class PatchedProductImageWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    product: Opt[int] = MISSING
    image: Opt[str] = MISSING
    isMain: Opt[bool] = MISSING
    translations: Opt[PatchedProductImageWriteRequestTranslations] = MISSING


class PatchedProductReviewWriteRequestTranslationsEl(WireModel):
    comment: Opt[Annotated[str, Field(max_length=1000)]] = MISSING


class PatchedProductReviewWriteRequestTranslationsEn(WireModel):
    comment: Opt[Annotated[str, Field(max_length=1000)]] = MISSING


class PatchedProductReviewWriteRequestTranslations(WireModel):
    el: Opt[PatchedProductReviewWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedProductReviewWriteRequestTranslationsEn] = MISSING


class PatchedProductReviewWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    product: Opt[int] = MISSING
    rate: Opt[RateEnum] = MISSING
    translations: Opt[PatchedProductReviewWriteRequestTranslations] = MISSING
    notifyOnAnswer: Opt[bool] = MISSING


class PatchedProductWriteRequestTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class PatchedProductWriteRequestTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class PatchedProductWriteRequestTranslations(WireModel):
    el: Opt[PatchedProductWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedProductWriteRequestTranslationsEn] = MISSING


class PatchedProductWriteRequestWeight(WireModel):
    unit: Opt[str] = MISSING
    value: Opt[float] = MISSING


class PatchedProductWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedProductWriteRequestTranslations] = MISSING
    slug: Opt[Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]] = MISSING
    gtin: Opt[Annotated[str, Field(max_length=14)]] = MISSING
    mpn: Opt[Annotated[str, Field(max_length=70)]] = MISSING
    category: Opt[int | None] = MISSING
    brand: Opt[int | None] = MISSING
    price: Opt[Annotated[float, Field(gt=-1000000000, lt=1000000000)]] = MISSING
    vat: Opt[int] = MISSING
    stock: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING
    weight: Opt[PatchedProductWriteRequestWeight | None] = MISSING
    netQuantity: Opt[Annotated[float, Field(gt=-1000000, lt=1000000)] | None] = MISSING
    netQuantityUnit: Opt[NetQuantityUnitEnum | BlankEnum] = MISSING
    discountPercent: Opt[Annotated[float, Field(gt=-1000000000, lt=1000000000)]] = MISSING
    active: Opt[bool] = MISSING


class PatchedRegionWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class PatchedRegionWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class PatchedRegionWriteRequestTranslations(WireModel):
    el: Opt[PatchedRegionWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedRegionWriteRequestTranslationsEn] = MISSING


class PatchedRegionWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedRegionWriteRequestTranslations] = MISSING
    alpha: Opt[Annotated[str, Field(min_length=1, max_length=10)]] = MISSING
    country: Opt[Annotated[str, Field(min_length=1)]] = MISSING


class PatchedRescheduleRequest(WireModel):
    scheduledFor: Opt[IsoDateTime] = MISSING


class PatchedSubscriptionTopicWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class PatchedSubscriptionTopicWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class PatchedSubscriptionTopicWriteRequestTranslations(WireModel):
    el: Opt[PatchedSubscriptionTopicWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedSubscriptionTopicWriteRequestTranslationsEn] = MISSING


class PatchedSubscriptionTopicWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedSubscriptionTopicWriteRequestTranslations] = MISSING
    slug: Opt[Annotated[str, Field(min_length=1, max_length=50, pattern=r"^[-a-zA-Z0-9_]+$")]] = MISSING
    category: Opt[TopicCategory] = MISSING
    isActive: Opt[bool] = MISSING
    isDefault: Opt[bool] = MISSING
    requiresConfirmation: Opt[bool] = MISSING


class PatchedTagWriteRequestTranslationsEl(WireModel):
    label: Opt[str] = MISSING


class PatchedTagWriteRequestTranslationsEn(WireModel):
    label: Opt[str] = MISSING


class PatchedTagWriteRequestTranslations(WireModel):
    el: Opt[PatchedTagWriteRequestTranslationsEl] = MISSING
    en: Opt[PatchedTagWriteRequestTranslationsEn] = MISSING


class PatchedTagWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: Opt[PatchedTagWriteRequestTranslations] = MISSING
    active: Opt[bool] = MISSING


class PatchedTaggedItemWriteRequest(WireModel):
    contentType: Opt[int] = MISSING
    objectId: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING


class PatchedUserAddressWriteRequest(WireModel):
    title: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    firstName: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    lastName: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    street: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    streetNumber: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    city: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    zipcode: Opt[Annotated[str, Field(min_length=1, max_length=255)]] = MISSING
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    phone: Opt[Annotated[str, Field(min_length=1)]] = MISSING
    notes: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    isMain: bool = False
    country: Opt[Annotated[str, Field(min_length=1)]] = MISSING
    region: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING


class PatchedUserSubscriptionWriteRequest(WireModel):
    topic: Opt[int] = MISSING
    metadata: Opt[Any] = MISSING


class PatchedUserWriteRequest(WireModel):
    firstName: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    lastName: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    username: Opt[
        Annotated[str, Field(max_length=30, pattern=r"^[A-Za-z0-9_.@+#-]+$")]
        | Annotated[str, Field(max_length=0)]
        | None
    ] = MISSING
    image: Opt[str | None] = MISSING
    phone: Opt[str] = MISSING
    city: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    zipcode: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    address: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    place: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    country: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING
    region: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING
    birthDate: Opt[IsoDate | None] = MISSING
    twitter: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    linkedin: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    facebook: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    instagram: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    website: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    youtube: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    github: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    bio: Opt[str] = MISSING
    languageCode: Opt[Annotated[str, Field(min_length=1, max_length=10)]] = MISSING


class PayWayWriteRequestTranslationsEl(WireModel):
    description: Opt[str] = MISSING
    instructions: Opt[str] = MISSING
    confirmationNote: Opt[str] = MISSING


class PayWayWriteRequestTranslationsEn(WireModel):
    description: Opt[str] = MISSING
    instructions: Opt[str] = MISSING
    confirmationNote: Opt[str] = MISSING


class PayWayWriteRequestTranslations(WireModel):
    el: Opt[PayWayWriteRequestTranslationsEl] = MISSING
    en: Opt[PayWayWriteRequestTranslationsEn] = MISSING


class PayWayWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: PayWayWriteRequestTranslations
    key: PayWayKeyEnum
    active: Opt[bool] = MISSING
    cost: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    freeThreshold: Opt[Annotated[float, Field(gt=-1000000000, lt=1000000000)]] = MISSING
    icon: Opt[str | None] = MISSING
    providerCode: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    settlement: Opt[SettlementEnum] = MISSING


class PaymentProviderError(WireModel):
    """The 400 body of creating a checkout session when the payment provider fails."""

    detail: str
    code: str
    error: dict[str, Any]


class PaymentStatusResponse(WireModel):
    paymentId: str
    status: str
    rawStatus: Opt[str] = MISSING
    provider: str
    amount: Opt[Annotated[float, Field(gt=-100000000, lt=100000000)]] = MISSING
    currency: Opt[str] = MISSING
    created: Opt[int] = MISSING
    lastUpdated: Opt[IsoDateTime | None] = MISSING
    error: Opt[str] = MISSING


class PerformanceMetrics(WireModel):
    """Serializer for search performance metrics."""

    avgProcessingTimeMs: float
    avgResultsCount: float


class PresenceEntry(WireModel):
    id: int
    name: str
    since: IsoDateTime
    agent: str | None


class Presence(WireModel):
    """``{documents: {key: [{id, name, since, agent}]}}``: who else has each of the documents named in the heartbeat open."""

    documents: dict[str, list[PresenceEntry]]


class PresenceWriteRequest(WireModel):
    documents: list[Annotated[str, Field(min_length=1, max_length=80)]]


class PreviewCopyRequest(WireModel):
    draft: Any
    i18n: Opt[Any] = MISSING


class PreviewLink(WireModel):
    """A link as the staff list shows it. The token is not here: it exists only in the answer that made the link."""

    id: int
    documents: list[str]
    note: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    createdBy: Staff | None
    agent: str | None
    createdAt: IsoDateTime
    expiresAt: IsoDateTime


class PreviewLinkCreated(WireModel):
    """The answer that makes a link: the token, once."""

    token: str
    id: int
    documents: list[str]
    note: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    createdBy: Staff | None
    agent: str | None
    createdAt: IsoDateTime
    expiresAt: IsoDateTime


class PreviewLinkWriteRequest(WireModel):
    documents: list[Annotated[str, Field(min_length=1, max_length=80)]]
    note: Annotated[str, Field(max_length=255)] = ""
    revisions: dict[str, Annotated[int, Field(ge=0)]]


class PreviewResolveRequest(WireModel):
    pageKey: Annotated[str, Field(min_length=1, max_length=64, pattern=r"^[-a-zA-Z0-9_]+$")]
    locale: Opt[str] = MISSING
    documents: Opt[dict[str, PreviewCopyRequest]] = MISSING


class ProductAlertRequest(WireModel):
    kind: ProductAlertKindEnum
    product: int
    email: Opt[Annotated[Email, Field(min_length=1, max_length=254)] | None] = MISSING
    targetPrice: Opt[Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None] = MISSING


class ProductCategoryDetailTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class ProductCategoryDetailTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class ProductCategoryDetailTranslations(WireModel):
    el: Opt[ProductCategoryDetailTranslationsEl] = MISSING
    en: Opt[ProductCategoryDetailTranslationsEn] = MISSING


class ProductCategoryDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: ProductCategoryDetailTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    active: Opt[bool] = MISSING
    parent: Opt[int | None] = MISSING
    level: int
    treeId: int
    mainImagePath: str
    mainImageAlt: str
    recursiveProductCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    children: list[ProductCategory]


class ProductCategoryImageBulkResponse(WireModel):
    success: bool
    message: str
    updatedCount: int


class ProductCategoryImageDetailTranslationsEl(WireModel):
    altText: Opt[str] = MISSING


class ProductCategoryImageDetailTranslationsEn(WireModel):
    altText: Opt[str] = MISSING


class ProductCategoryImageDetailTranslations(WireModel):
    el: Opt[ProductCategoryImageDetailTranslationsEl] = MISSING
    en: Opt[ProductCategoryImageDetailTranslationsEn] = MISSING


class ProductCategoryImageDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    category: int
    categoryName: str
    image: Url
    imageType: Opt[ImageTypeEnum] = MISSING
    active: Opt[bool] = MISSING
    sortOrder: int | None
    translations: ProductCategoryImageDetailTranslations
    imagePath: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class ProductCategoryImageWriteRequestTranslationsEl(WireModel):
    altText: Opt[str] = MISSING


class ProductCategoryImageWriteRequestTranslationsEn(WireModel):
    altText: Opt[str] = MISSING


class ProductCategoryImageWriteRequestTranslations(WireModel):
    el: Opt[ProductCategoryImageWriteRequestTranslationsEl] = MISSING
    en: Opt[ProductCategoryImageWriteRequestTranslationsEn] = MISSING


class ProductCategoryImageWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    category: int
    image: str
    imageType: Opt[ImageTypeEnum] = MISSING
    active: Opt[bool] = MISSING
    translations: ProductCategoryImageWriteRequestTranslations


class ProductCategoryWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class ProductCategoryWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    footerText: Opt[str] = MISSING
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING


class ProductCategoryWriteRequestTranslations(WireModel):
    el: Opt[ProductCategoryWriteRequestTranslationsEl] = MISSING
    en: Opt[ProductCategoryWriteRequestTranslationsEn] = MISSING


class ProductCategoryWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: ProductCategoryWriteRequestTranslations
    slug: Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    active: Opt[bool] = MISSING
    parent: Opt[int | None] = MISSING


class ProductDetailResponseTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductDetailResponseTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductDetailResponseTranslations(WireModel):
    el: Opt[ProductDetailResponseTranslationsEl] = MISSING
    en: Opt[ProductDetailResponseTranslationsEn] = MISSING


class ProductDetailResponseWeight(WireModel):
    unit: Opt[str] = MISSING
    value: Opt[float] = MISSING


class ProductDetailResponse(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: ProductDetailResponseTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    gtin: str
    mpn: str
    category: int | None
    variantGroup: int | None
    brand: int | None
    brandName: str | None
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    vat: int
    viewCount: int
    stock: Annotated[int, Field(ge=0, le=2147483647)]
    lowStockThreshold: int
    active: bool
    weight: Opt[ProductDetailResponseWeight | None] = MISSING
    vatPercent: float
    vatValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    effectivePrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    reductionStartedAt: IsoDateTime | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    potentialPoints: Annotated[int, Field(ge=0)]
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    imagePaths: list[str]
    reviewAverage: float
    reviewCount: int
    likesCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    attributes: list[ProductAttribute]
    offerKind: Opt[OfferKindEnum | NullEnum | None] = MISSING
    variantGroupTitle: str | None
    priceDropAlertsEnabled: bool


class ProductFavouriteByProductsRequestRequest(WireModel):
    productIds: Annotated[list[int], Field(max_length=100)]


class ProductFavouriteByProductsResponse(WireModel):
    id: int
    userId: int
    productId: int
    createdAt: IsoDateTime


class ProductFavouriteDetail(WireModel):
    id: int
    userId: int
    userUsername: str | None
    product: ProductDetail
    createdAt: IsoDateTime
    uuid: Uuid
    user: str
    updatedAt: IsoDateTime


class ProductFavouriteWrite(WireModel):
    id: int
    product: int


class ProductFavouriteWriteRequest(WireModel):
    product: int


class ProductImageDetailTranslationsEl(WireModel):
    altText: Opt[str] = MISSING


class ProductImageDetailTranslationsEn(WireModel):
    altText: Opt[str] = MISSING


class ProductImageDetailTranslations(WireModel):
    el: Opt[ProductImageDetailTranslationsEl] = MISSING
    en: Opt[ProductImageDetailTranslationsEn] = MISSING


class ProductImageDetailUsageContext(WireModel):
    isMain: Opt[bool] = MISSING
    positionInGallery: Opt[float] = MISSING
    totalProductImages: Opt[float] = MISSING
    recommendedFor: Opt[str] = MISSING


class ProductImageDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    uuid: Uuid
    product: Product
    image: Url
    altText: str
    isMain: Opt[bool] = MISSING
    sortOrder: int | None
    translations: ProductImageDetailTranslations
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    createdAt: IsoDateTime
    imageFormat: str
    usageContext: ProductImageDetailUsageContext
    updatedAt: IsoDateTime


class ProductImageWriteRequestTranslationsEl(WireModel):
    altText: Opt[str] = MISSING


class ProductImageWriteRequestTranslationsEn(WireModel):
    altText: Opt[str] = MISSING


class ProductImageWriteRequestTranslations(WireModel):
    el: Opt[ProductImageWriteRequestTranslationsEl] = MISSING
    en: Opt[ProductImageWriteRequestTranslationsEn] = MISSING


class ProductImageWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    product: int
    image: str
    isMain: Opt[bool] = MISSING
    translations: ProductImageWriteRequestTranslations


class ProductMeiliSearchResult(WireModel):
    id: int
    languageCode: str
    name: str
    description: str
    master: int
    slug: str
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    matchesPosition: Any
    rankingScore: float | None
    formatted: Any
    contentType: str
    finalPrice: float | None
    price: float | None
    effectivePrice: float | None
    priorPrice: float | None
    announcedDiscountPercent: int | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    offerKind: Opt[OfferKindEnum | NullEnum | None] = MISSING
    stock: int
    likesCount: int
    viewCount: int
    reviewAverage: float | None
    vatPercent: float | None
    categoryName: str | None
    brandName: str | None
    reviewCount: int
    createdAt: IsoDateTime | None
    lowStockThreshold: int | None


class ProductMeiliSearchResponse(WireModel):
    """Common disclosure fields every search response carries."""

    queryId: Uuid
    relaxedQuery: str | None
    limit: int
    offset: int
    estimatedTotalHits: int
    results: list[ProductMeiliSearchResult]
    facetDistribution: Opt[dict[str, dict[str, int]]] = MISSING
    facetStats: Opt[FacetStats] = MISSING


class ProductPoints(WireModel):
    """Serializer for product points preview response."""

    productId: int
    potentialPoints: int
    tierMultiplierApplied: bool


class ProductPriceSpell(WireModel):
    """One period the consumer gross unit price was constant; ``valid_to`` is ``null`` for the price in force now."""

    validFrom: IsoDateTime
    validTo: IsoDateTime | None
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]


class ProductPriceHistory(WireModel):
    """Payload for ``GET /product/{id}/price-history``: every spell the product was on sale, oldest first, so a client filters its own ranges. Time off sale is a gap between two spells."""

    currency: str
    spells: list[ProductPriceSpell]


RelationEnum = Literal["PRODUCT", "REWARD", "CATEGORY", "ORDER"]
StandingEnum = Literal["PRICE", "OUTDONE", "UNAVAILABLE", "TERMS"]


class ProductPromotion(WireModel):
    """A public offer, plus why it is relevant to one product."""

    id: int
    name: str
    description: str
    trigger: TriggerEnum
    benefitType: BenefitTypeEnum
    benefitValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    targetScope: TargetScopeEnum
    code: str | None
    minSubtotal: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    maxDiscountAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    minQuantity: int | None
    buyQuantity: int | None
    getQuantity: int | None
    getDiscountPercent: Annotated[float, Field(gt=-1000, lt=1000)]
    excludeDiscountedProducts: bool
    firstOrderOnly: bool
    usageLimitPerCustomer: int | None
    stackable: bool
    endsAt: IsoDateTime | None
    rewardProducts: list[PromotionProductRef]
    eligibleProducts: list[PromotionProductRef]
    eligibleProductCount: int
    eligibleCategories: list[PromotionCategoryRef]
    relation: RelationEnum
    standing: StandingEnum
    validUntil: IsoDateTime | None
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    pricePerUnit: PricePerUnit | None


class RatingDistribution(WireModel):
    rate: int
    count: int


class SafetyContact(WireModel):
    """Who makes the product or answers for it in the European Union."""

    name: str | None
    postalAddress: str | None
    email: str | None
    website: Url | None


class ProductSafetyTranslationsEl(WireModel):
    safetyInformation: Opt[str] = MISSING


class ProductSafetyTranslationsEn(WireModel):
    safetyInformation: Opt[str] = MISSING


class ProductSafetyTranslations(WireModel):
    el: Opt[ProductSafetyTranslationsEl] = MISSING
    en: Opt[ProductSafetyTranslationsEn] = MISSING


class ProductSafety(WireModel):
    """What Regulation (EU) 2023/988 art. 19 asks an offer to show."""

    manufacturer: SafetyContact | None
    responsiblePerson: SafetyContact | None
    translations: ProductSafetyTranslations


class ProductRetrieveTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductRetrieveTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductRetrieveTranslations(WireModel):
    el: Opt[ProductRetrieveTranslationsEl] = MISSING
    en: Opt[ProductRetrieveTranslationsEn] = MISSING


class ProductRetrieveWeight(WireModel):
    unit: Opt[str] = MISSING
    value: Opt[float] = MISSING


class ProductRetrieve(WireModel):
    """The product page's own payload."""

    id: int
    translations: ProductRetrieveTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    gtin: str
    mpn: str
    category: int | None
    variantGroup: int | None
    brand: int | None
    brandName: str | None
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    vat: int
    viewCount: int
    stock: Annotated[int, Field(ge=0, le=2147483647)]
    lowStockThreshold: int
    active: bool
    weight: Opt[ProductRetrieveWeight | None] = MISSING
    vatPercent: float
    vatValue: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    effectivePrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    reductionStartedAt: IsoDateTime | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    potentialPoints: Annotated[int, Field(ge=0)]
    mainImagePath: str
    mainImageWidth: int | None
    mainImageHeight: int | None
    imagePaths: list[str]
    reviewAverage: float
    reviewCount: int
    likesCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    attributes: list[ProductAttribute]
    offerKind: Opt[OfferKindEnum | NullEnum | None] = MISSING
    variantGroupTitle: str | None
    priceDropAlertsEnabled: bool
    ratingDistribution: list[RatingDistribution]
    productSafety: ProductSafety | None


class ProductReviewDetailTranslationsEl(WireModel):
    comment: Opt[str] = MISSING


class ProductReviewDetailTranslationsEn(WireModel):
    comment: Opt[str] = MISSING


class ProductReviewDetailTranslations(WireModel):
    el: Opt[ProductReviewDetailTranslationsEl] = MISSING
    en: Opt[ProductReviewDetailTranslationsEn] = MISSING


class ProductReviewDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    product: Product
    user: UserPublic
    rate: RateEnum
    isVerifiedPurchase: bool
    status: Opt[ReviewStatus] = MISSING
    isPublished: Opt[bool] = MISSING
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    publishedAt: IsoDateTime | None
    uuid: Uuid
    translations: ProductReviewDetailTranslations
    answer: Opt[ReviewAnswer | None] = MISSING
    notifyOnAnswer: Opt[bool | None] = MISSING


class ProductReviewWriteRequestTranslationsEl(WireModel):
    comment: Opt[Annotated[str, Field(max_length=1000)]] = MISSING


class ProductReviewWriteRequestTranslationsEn(WireModel):
    comment: Opt[Annotated[str, Field(max_length=1000)]] = MISSING


class ProductReviewWriteRequestTranslations(WireModel):
    el: Opt[ProductReviewWriteRequestTranslationsEl] = MISSING
    en: Opt[ProductReviewWriteRequestTranslationsEn] = MISSING


class ProductReviewWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    product: int
    rate: RateEnum
    translations: ProductReviewWriteRequestTranslations
    notifyOnAnswer: Opt[bool] = MISSING


class ProductShippingEstimate(WireModel):
    """The cheapest delivery of one product bought on its own."""

    countryCode: Annotated[str, Field(max_length=2)]
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: Annotated[str, Field(max_length=3)]
    free: bool
    freeShippingThreshold: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    estimatedDelivery: IsoDate | None
    estimatedDeliveryValidUntil: IsoDateTime | None


class ProductShipping(WireModel):
    """Response payload of the product shipping endpoint."""

    estimate: ProductShippingEstimate | None


class ProductVariantTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductVariantTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductVariantTranslations(WireModel):
    el: Opt[ProductVariantTranslationsEl] = MISSING
    en: Opt[ProductVariantTranslationsEn] = MISSING


class ProductVariant(WireModel):
    """A single sibling product within a variant group, trimmed to what a storefront swatch card needs: identity, image, price and its variant-axis attribute values (Colour, Memory, …). Its price fields are the product's, so a variant shows what a shopper pays and the Omnibus-lawful announcement exactly as the product card does."""

    id: int
    translations: ProductVariantTranslations
    embeddedVideos: list[EmbeddedVideo]
    slug: Annotated[str, Field(pattern=r"^[-a-zA-Z0-9_]+$")]
    active: bool
    stock: int
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    finalPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    discountPercent: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    effectivePrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    priorPrice: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    announcedDiscountPercent: int | None
    reductionStartedAt: IsoDateTime | None
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    mainImagePath: str
    attributeValues: list[ProductAttribute]


class VariantAxisValue(WireModel):
    """One selectable value on a variant axis (an ``AttributeValue``)."""

    id: int
    value: str


class VariantAxis(WireModel):
    """A variant axis (an ``Attribute`` flagged ``is_variant``) plus the distinct values present across the group, both ordered by ``sort_order``."""

    id: int
    name: str
    schemaProperty: SchemaPropertyEnum | BlankEnum
    values: list[VariantAxisValue]


class ProductVariantsResponse(WireModel):
    """Payload for ``GET /product/{id}/variants`` — the axes to render and the sibling products that fill them."""

    axes: list[VariantAxis]
    variants: list[ProductVariant]


class ProductWriteRequestTranslationsEl(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductWriteRequestTranslationsEn(WireModel):
    seoTitle: Opt[str] = MISSING
    seoDescription: Opt[str] = MISSING
    seoKeywords: Opt[str] = MISSING
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING
    feedTitle: Opt[str] = MISSING


class ProductWriteRequestTranslations(WireModel):
    el: Opt[ProductWriteRequestTranslationsEl] = MISSING
    en: Opt[ProductWriteRequestTranslationsEn] = MISSING


class ProductWriteRequestWeight(WireModel):
    unit: Opt[str] = MISSING
    value: Opt[float] = MISSING


class ProductWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: ProductWriteRequestTranslations
    slug: Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[-a-zA-Z0-9_]+$")]
    gtin: Opt[Annotated[str, Field(max_length=14)]] = MISSING
    mpn: Opt[Annotated[str, Field(max_length=70)]] = MISSING
    category: Opt[int | None] = MISSING
    brand: Opt[int | None] = MISSING
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    vat: int
    stock: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING
    weight: Opt[ProductWriteRequestWeight | None] = MISSING
    netQuantity: Opt[Annotated[float, Field(gt=-1000000, lt=1000000)] | None] = MISSING
    netQuantityUnit: Opt[NetQuantityUnitEnum | BlankEnum] = MISSING
    discountPercent: Opt[Annotated[float, Field(gt=-1000000000, lt=1000000000)]] = MISSING
    active: Opt[bool] = MISSING


class StoreOfficeOverride(WireModel):
    """A serializer that refuses a key it does not declare."""

    label: Opt[str] = MISSING
    street: Opt[str] = MISSING
    area: Opt[str] = MISSING
    city: Opt[str] = MISSING
    role: Opt[str] = MISSING


class StoreOffice(WireModel):
    """A public office or branch address."""

    label: str
    street: str
    area: Opt[str] = MISSING
    postal: Opt[str] = MISSING
    city: Opt[str] = MISSING
    role: Opt[str] = MISSING
    phones: Opt[Annotated[list[str], Field(max_length=6)]] = MISSING
    i18n: Opt[dict[str, StoreOfficeOverride]] = MISSING


ReturnFeesEnum = Literal["customer", "free"]


class PublicValues(WireModel):
    contactAttachmentsMaxCount: int
    contactAttachmentsMaxMb: int
    contactEmail: str
    demoAccountB2bEmail: str
    demoAccountB2bPassword: str
    demoAccountEmail: str
    demoAccountPassword: str
    dispatchCutoff: str
    formAnswersRetentionDays: int
    giftCardMaxAmount: float
    giftCardMinAmount: float
    giftCardValidityDays: int
    loyaltyNewCustomerBonusEnabled: bool
    loyaltyNewCustomerBonusPoints: int
    loyaltyPointsExpirationDays: int
    loyaltyPointsFactor: float
    loyaltyQuizDailyLimit: int
    loyaltyQuizPoints: int
    loyaltyRedemptionRatioEur: float
    loyaltyReferralFriendPoints: int
    loyaltyReferralMaxFriends: int
    loyaltyReferralReferrerPoints: int
    loyaltyStreakDays: int
    loyaltyStreakGraceDays: int
    loyaltyStreakPoints: int
    loyaltyTierMultiplierEnabled: bool
    loyaltyXpPerLevel: int
    returnFees: ReturnFeesEnum | BlankEnum
    returnWindowDays: int
    storeGeoLat: float | None
    storeGeoLng: float | None


class PublicSettings(WireModel):
    """Every public store setting, keyed by name."""

    settings: dict[str, str]
    announcementBar: AnnouncementBar | None
    authPanel: AuthPanel | None
    fundingBanner: FundingBanner
    storeOffices: list[StoreOffice]
    businessHours: BusinessHours | None
    values: PublicValues
    contactAttachmentsTypes: list[str]
    withdrawalPeriodDays: int
    withdrawalTakesGiftCards: bool


class PublishCheck(WireModel):
    ok: bool
    changed: list[str]
    problems: list[PublishProblem]


class PublishCheckWriteRequest(WireModel):
    """``POST publish/check``: the documents a publish would name. It writes nothing, so it takes no note and no reviewed revisions."""

    documents: list[Annotated[str, Field(min_length=1, max_length=80)]]


class PublishVersionWriteRequest(WireModel):
    note: Annotated[str, Field(max_length=255)] = ""


class PublishWriteRequest(WireModel):
    documents: list[Annotated[str, Field(min_length=1, max_length=80)]]
    note: Annotated[str, Field(max_length=255)] = ""
    revisions: dict[str, Annotated[int, Field(ge=0)]]


class ResolvedDocument(WireModel):
    """A document of the current release as the public read answers it. The envelope is ours; the section trees in ``sections`` are shaped by the storefront's block catalogue, so they stay open."""

    key: str
    version: int
    sections: dict[str, Any]
    order: list[str]
    settings: Opt[dict[str, Any]] = MISSING


class PublishedPageEntry(WireModel):
    key: str
    kind: BuilderPageKindEnum
    updatedAt: IsoDateTime


class PublishedIndex(WireModel):
    """``GET published``: the chrome and the list of pages."""

    release: int
    locale: str
    theme: ResolvedDocument | None
    groups: dict[str, ResolvedDocument]
    pages: list[PublishedPageEntry]
    embeddedVideos: list[EmbeddedVideo]


class PublishedPage(WireModel):
    """``GET published/<pageKey>`` and ``POST preview/resolve``."""

    release: int
    locale: str
    theme: ResolvedDocument | None
    groups: dict[str, ResolvedDocument]
    page: ResolvedDocument
    embeddedVideos: list[EmbeddedVideo]


class PushDevice(WireModel):
    id: int
    family: str
    language: str
    created: IsoDateTime
    lastDelivered: IsoDateTime | None
    current: bool


class PushEndpointRequest(WireModel):
    endpoint: Annotated[str, Field(min_length=1, max_length=8192)]


class PushKeysRequest(WireModel):
    p256dh: Annotated[str, Field(min_length=1, max_length=87, pattern=r"^[A-Za-z0-9_-]+$")]
    auth: Annotated[str, Field(min_length=1, max_length=22, pattern=r"^[A-Za-z0-9_-]+$")]


class PushListRequest(WireModel):
    endpoint: Opt[Annotated[str, Field(min_length=1, max_length=8192)]] = MISSING


class PushSubscribeRequest(WireModel):
    language: LanguageEnum


class ReauthenticationFlow(WireModel):
    """One way the customer can confirm it is them: allauth's reauthentication flow, as its own 401 lists it."""

    id: str
    types: Opt[list[str]] = MISSING


class ReauthenticationRequired(WireModel):
    """A refusal that waits for the customer to confirm it is them."""

    detail: str
    code: Opt[str] = MISSING
    flows: Opt[list[ReauthenticationFlow]] = MISSING


StrategyEnum = Literal["curated", "variant_group", "category", "attributes", "co_purchase", "popular"]


class RecommendationEventItemRequest(WireModel):
    productId: Annotated[int, Field(ge=1)]
    strategy: StrategyEnum
    position: Opt[Annotated[int, Field(ge=0)]] = MISSING


RecommendationEventRequestKindEnum = Literal["impression", "click"]
SurfaceEnum = Literal["pdp", "cart", "out_of_stock", "empty_cart", "order_email"]


class RecommendationEventRequestRequest(WireModel):
    impressionId: Opt[Uuid] = MISSING
    surface: SurfaceEnum
    kind: RecommendationEventRequestKindEnum
    seedId: Opt[Annotated[int, Field(ge=1)]] = MISSING
    items: list[RecommendationEventItemRequest]


class RecommendationEventResponse(WireModel):
    detail: str
    impressionId: Uuid


RelationTypeEnum = Literal["similar", "complementary", "accessory", "replacement", "bundle"]


class RecommendationReason(WireModel):
    strategy: StrategyEnum
    relationType: RelationTypeEnum | NullEnum | None
    score: float


class RecommendationItem(WireModel):
    product: Product
    reason: RecommendationReason


class RecommendationResponse(WireModel):
    surface: SurfaceEnum
    items: list[RecommendationItem]


class RedeemPointsRequestRequest(WireModel):
    """Serializer for validating a points redemption request."""

    pointsAmount: Annotated[int, Field(ge=1)]
    currency: CurrencyEnum
    orderId: Annotated[int, Field(ge=1)]


class RedeemPointsResponse(WireModel):
    """Serializer for the points redemption response."""

    discountAmount: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: str
    pointsRedeemed: int
    remainingBalance: int


class ReferralSummary(WireModel):
    """The signed-in shopper's referral code and what it has earned."""

    code: str
    shareUrl: Url
    rewardedFriends: int
    pointsEarned: int


class RegionDetailTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class RegionDetailTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class RegionDetailTranslations(WireModel):
    el: Opt[RegionDetailTranslationsEl] = MISSING
    en: Opt[RegionDetailTranslationsEn] = MISSING


class RegionDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: RegionDetailTranslations
    alpha: Annotated[str, Field(max_length=10)]
    country: str
    postcodePrefixes: list[Annotated[str, Field(max_length=10)]]
    sortOrder: int | None
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class RegionWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING


class RegionWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING


class RegionWriteRequestTranslations(WireModel):
    el: Opt[RegionWriteRequestTranslationsEl] = MISSING
    en: Opt[RegionWriteRequestTranslationsEn] = MISSING


class RegionWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: RegionWriteRequestTranslations
    alpha: Annotated[str, Field(min_length=1, max_length=10)]
    country: Annotated[str, Field(min_length=1)]


class ReleaseReservationsRequestRequest(WireModel):
    """Serializer for releasing stock reservations."""

    reservationIds: Annotated[list[int], Field(max_length=100)]


class ReleaseReservationsResponse(WireModel):
    """Serializer for release reservations response."""

    message: str
    releasedCount: int
    failedReleases: Opt[list[dict[str, Any]]] = MISSING


class ReorderItem(WireModel):
    productId: int
    requestedQuantity: int
    addedQuantity: int = 0
    reason: str = ""


class ReorderResponse(WireModel):
    cartId: int | None
    addedItems: list[ReorderItem]
    skippedItems: list[ReorderItem]


class ReserveStockResponse(WireModel):
    """Serializer for reserve stock response."""

    reservationIds: list[int]
    message: str


class ResolvedAsset(WireModel):
    id: int
    path: str
    width: int
    height: int
    mime: str
    focalX: float
    focalY: float
    alt: str


class ResolvedMedia(WireModel):
    results: list[ResolvedAsset]


ResultTypeEnum = Literal["product", "blog_post"]


class RollbackWriteRequest(WireModel):
    release: Annotated[int, Field(ge=1)]
    note: Annotated[str, Field(max_length=255)] = ""


class ScheduleWriteRequest(WireModel):
    documents: list[Annotated[str, Field(min_length=1, max_length=80)]]
    scheduledFor: IsoDateTime
    note: Annotated[str, Field(max_length=255)] = ""
    revisions: dict[str, Annotated[int, Field(ge=0)]]


class TopQuery(WireModel):
    """Serializer for top query analytics."""

    query: str
    count: int
    avgResults: float
    clickThroughRate: float


class ZeroResultQuery(WireModel):
    """Serializer for zero-result query analytics."""

    query: str
    count: int
    languageCode: str


class SearchVolume(WireModel):
    """Serializer for search volume metrics."""

    total: int
    byContentType: dict[str, int]
    byLanguage: dict[str, int]


class SearchAnalyticsResponse(WireModel):
    """Serializer for search analytics response."""

    dateRange: DateRange
    topQueries: list[TopQuery]
    zeroResultQueries: list[ZeroResultQuery]
    searchVolume: SearchVolume
    performance: PerformanceMetrics
    clickThroughRate: float


class SearchClickRequestRequest(WireModel):
    """Payload for attributing a result click to a search query."""

    queryId: Uuid
    resultId: Annotated[str, Field(min_length=1, max_length=100)]
    resultType: ResultTypeEnum
    position: Annotated[int, Field(ge=0)]


class SearchClickResponse(WireModel):
    detail: str


class Setting(WireModel):
    name: str
    value: str
    type: str


class SettingDetail(WireModel):
    name: str
    value: str


class ShipmentCancelRequestRequest(WireModel):
    reason: Annotated[str, Field(max_length=500)] = ""


class ShippingOptionPayWay(WireModel):
    """A payment method this shipping option can settle."""

    id: int
    key: str


class ShippingOption(WireModel):
    """One row in the checkout shipping-method radio."""

    providerCode: str
    providerName: str
    kind: ShippingKind
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: Annotated[str, Field(max_length=3)]
    liveMode: bool
    priority: int
    countryCode: Annotated[str, Field(max_length=2)]
    maxWeightGrams: int | None
    exceedsMaxWeight: bool
    exceedsParcelSize: bool
    deliveryDaysMin: int | None
    deliveryDaysMax: int | None
    logoPath: Opt[str | None] = MISSING
    metadata: dict[str, Any]
    payWays: list[ShippingOptionPayWay]


class ShippingPolicyEntry(WireModel):
    """One offer of a (provider, kind) to a country, or to some of its regions."""

    countryCode: Annotated[str, Field(max_length=2)]
    regionCodes: list[str]
    excludedRegionCodes: list[str]
    payWayKeys: list[str]
    kind: ShippingKind
    providerCode: str
    providerName: str
    price: Annotated[float, Field(gt=-1000000000, lt=1000000000)]
    currency: Annotated[str, Field(max_length=3)]
    freeShippingThreshold: Annotated[float, Field(gt=-1000000000, lt=1000000000)] | None
    deliveryDaysMin: int | None
    deliveryDaysMax: int | None
    maxWeightGrams: int | None


class ShippingProvider(WireModel):
    id: int
    code: Annotated[str, Field(pattern=r"^[-a-zA-Z0-9_]+$")]
    name: str
    isActive: bool
    supportsHomeDelivery: bool
    supportsPickupPoint: bool
    liveMode: bool
    priority: int
    logo: Url | None
    logoPickupPoint: Url | None
    mainImagePath: str
    logoFilename: str
    logoPickupPointFilename: str
    metadata: Any
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class ShownLegalDocumentRequest(WireModel):
    """The version of a checkout legal text the buyer was shown."""

    slug: CheckoutLegalDocumentEnum
    contentHash: Annotated[str, Field(min_length=1, pattern=r"^[0-9a-f]{64}$")]


class StaffAction(WireModel):
    name: str
    title: str
    description: str
    tier: AgentActionTierEnum
    scope: str
    destructiveHint: bool
    idempotentHint: bool
    readOnlyHint: bool
    inputSchema: dict[str, Any]


class StaffActionCatalogue(WireModel):
    version: str
    actions: list[StaffAction]


class StaffActionProposal(WireModel):
    """The answer to a tier B or C action: nothing changed yet."""

    action: str
    tier: AgentActionTierEnum
    state: AgentChangeStateEnum
    change: Uuid
    expiresAt: IsoDateTime
    adminUrl: Url


class StaffActionReadResult(WireModel):
    action: str
    result: dict[str, Any]


class StaffActionResult(WireModel):
    action: str
    tier: AgentActionTierEnum
    state: AgentChangeStateEnum
    change: Uuid
    result: dict[str, Any]


class StaffCustomer(WireModel):
    id: int
    name: str
    email: Email
    joinedAt: IsoDateTime
    isActive: bool
    orders: int
    lastOrderAt: IsoDateTime | None


class StaffScope(WireModel):
    scope: str
    description: str
    granted: bool
    allowed: bool


class StaffMe(WireModel):
    email: Email
    role: str
    roleDisplay: str
    storeName: str
    storeDomain: str
    scopes: list[StaffScope]
    actionsVersion: str


class StaffMessage(WireModel):
    id: int
    name: str
    email: Email
    subject: str
    createdAt: IsoDateTime
    message: str


class StaffOrder(WireModel):
    id: int
    uuid: Uuid
    status: str
    statusDisplay: str
    paymentStatus: str
    paymentMethod: str
    placedAt: IsoDateTime
    shippedAt: IsoDateTime | None
    customerName: str
    customerEmail: Email
    total: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    currency: str


class StaffOrderLine(WireModel):
    productId: int | None
    name: str
    sku: str
    quantity: int
    unitPrice: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    lineTotal: Annotated[float, Field(gt=-10000000000, lt=10000000000)]


class StaffOrderDetail(WireModel):
    id: int
    uuid: Uuid
    status: str
    statusDisplay: str
    paymentStatus: str
    paymentMethod: str
    placedAt: IsoDateTime
    shippedAt: IsoDateTime | None
    customerName: str
    customerEmail: Email
    total: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    currency: str
    itemsTotal: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    shipping: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    paymentFee: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    discount: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    shippingCarrier: str
    trackingNumber: str
    city: str
    country: str | None
    customerNotes: str
    lines: list[StaffOrderLine]


class StaffProduct(WireModel):
    id: int
    name: str
    sku: str
    price: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    finalPrice: Annotated[float, Field(gt=-10000000000, lt=10000000000)]
    pricePerUnit: Opt[PricePerUnit | None] = MISSING
    currency: str
    stock: int
    lowStockThreshold: int
    lowStock: bool
    published: bool


class StaffProfitRow(WireModel):
    period: IsoDate | None
    revenue: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    cogs: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    grossProfit: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    grossMargin: float | None
    paymentFees: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    deliveryCosts: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    otherExpenses: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    operatingProfit: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    costCoverage: Annotated[float, Field(gt=-100000, lt=100000)] | None
    feeCoverage: Annotated[float, Field(gt=-100000, lt=100000)] | None


class StaffProfitReport(WireModel):
    start: IsoDate
    end: IsoDate
    bucket: str | None
    currency: str
    rows: list[StaffProfitRow]
    total: StaffProfitRow


class StaffProposal(WireModel):
    """How a proposal stands, for the AI app that made it."""

    action: str
    tier: AgentActionTierEnum
    state: AgentChangeStateEnum
    change: Uuid
    expiresAt: IsoDateTime
    decidedAt: IsoDateTime | None
    adminUrl: Url


class StaffReview(WireModel):
    id: int
    productId: int
    productName: str
    rating: int
    status: str
    statusDisplay: str
    published: bool
    createdAt: IsoDateTime
    comment: str
    answer: Opt[str] = MISSING
    answeredAt: Opt[IsoDateTime | None] = MISSING


class StaffSalesRow(WireModel):
    period: IsoDate | None
    orders: int
    units: int
    salesNet: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    salesGross: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    returnsNet: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    turnover: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    vat: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    averageOrderValue: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]
    awaitingCollection: Annotated[float, Field(gt=-1000000000000, lt=1000000000000)]


class StaffSalesReport(WireModel):
    start: IsoDate
    end: IsoDate
    bucket: str | None
    currency: str
    rows: list[StaffSalesRow]
    total: StaffSalesRow


StaffSessionRoleEnum = Literal["staff", "admin", "owner", "superuser"]


class StaffSessionStaff(WireModel):
    id: int
    name: str
    role: StaffSessionRoleEnum


class StaffSessionInfo(WireModel):
    expiresAt: IsoDateTime
    staff: StaffSessionStaff


class StaffSessionResponse(WireModel):
    expiresAt: IsoDateTime
    staff: StaffSessionStaff
    token: str


class StaffSessionTicketRequest(WireModel):
    ticket: Annotated[str, Field(min_length=1, max_length=128)]


class StoreFeatures(WireModel):
    """Each optional feature's effective state for the store: its plan flag AND its store settings (``src/tenant/features.py``), so a client reads one answer instead of combining the two tiers and copying defaults."""

    customerAccounts: bool
    blog: bool
    blogComments: bool
    webPush: bool
    productReviews: bool
    accountReviews: bool
    favourites: bool
    newsletter: bool
    feedback: bool
    loyalty: bool
    promotions: bool
    giftCards: bool
    wholesale: bool
    b2bInvoicing: bool
    productSuggestions: bool
    productAlerts: bool
    priceHistory: bool
    contactAttachments: bool
    chatWidget: bool
    staffAiAccess: bool
    catalogue: bool
    cart: bool


class StorePreferences(WireModel):
    """Each store preference's state (``src/tenant/features.py``): a switch the API does not refuse on, served here so a client learns it from the tenant payload instead of a settings read that can fail."""

    mobileBottomNav: bool
    stickyAddToCart: bool
    cartDrawerSuggestions: bool
    recentlyViewed: bool
    productAssurances: bool
    demoAccount: bool
    externalLinksNewTab: bool
    blogFaqFirstOpen: bool
    blogReadingAids: bool
    blogListen: bool
    newsSitemap: bool
    checkoutReminders: bool


class SubscriptionTopicDetailTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class SubscriptionTopicDetailTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class SubscriptionTopicDetailTranslations(WireModel):
    el: Opt[SubscriptionTopicDetailTranslationsEl] = MISSING
    en: Opt[SubscriptionTopicDetailTranslationsEn] = MISSING


class SubscriptionTopicDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: SubscriptionTopicDetailTranslations
    id: int
    uuid: Uuid
    slug: Annotated[str, Field(max_length=50, pattern=r"^[-a-zA-Z0-9_]+$")]
    category: Opt[TopicCategory] = MISSING
    isActive: Opt[bool] = MISSING
    isDefault: Opt[bool] = MISSING
    requiresConfirmation: Opt[bool] = MISSING
    subscriberCount: int
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class SubscriptionTopicWriteRequestTranslationsEl(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class SubscriptionTopicWriteRequestTranslationsEn(WireModel):
    name: Opt[str] = MISSING
    description: Opt[str] = MISSING


class SubscriptionTopicWriteRequestTranslations(WireModel):
    el: Opt[SubscriptionTopicWriteRequestTranslationsEl] = MISSING
    en: Opt[SubscriptionTopicWriteRequestTranslationsEn] = MISSING


class SubscriptionTopicWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: SubscriptionTopicWriteRequestTranslations
    slug: Annotated[str, Field(min_length=1, max_length=50, pattern=r"^[-a-zA-Z0-9_]+$")]
    category: Opt[TopicCategory] = MISSING
    isActive: Opt[bool] = MISSING
    isDefault: Opt[bool] = MISSING
    requiresConfirmation: Opt[bool] = MISSING


class TagDetailTranslationsEl(WireModel):
    label: Opt[str] = MISSING


class TagDetailTranslationsEn(WireModel):
    label: Opt[str] = MISSING


class TagDetailTranslations(WireModel):
    el: Opt[TagDetailTranslationsEl] = MISSING
    en: Opt[TagDetailTranslationsEn] = MISSING


class TagDetail(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    id: int
    translations: TagDetailTranslations
    active: Opt[bool] = MISSING
    sortOrder: int | None
    usageCount: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid
    contentTypes: str


class TagWriteRequestTranslationsEl(WireModel):
    label: Opt[str] = MISSING


class TagWriteRequestTranslationsEn(WireModel):
    label: Opt[str] = MISSING


class TagWriteRequestTranslations(WireModel):
    el: Opt[TagWriteRequestTranslationsEl] = MISSING
    en: Opt[TagWriteRequestTranslationsEn] = MISSING


class TagWriteRequest(WireModel):
    """Serializer that saves :class:`TranslatedFieldsField` automatically."""

    translations: TagWriteRequestTranslations
    active: Opt[bool] = MISSING


class TaggedItemDetail(WireModel):
    id: int
    tag: TagDetail
    contentType: int
    contentTypeName: str
    objectId: Annotated[int, Field(ge=0, le=2147483647)]
    contentObject: Product
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class TaggedItemWriteRequest(WireModel):
    contentType: int
    objectId: Annotated[int, Field(ge=0, le=2147483647)]


class TenantShippingCarrier(WireModel):
    """What a footer 'Delivered by' badge needs, and nothing more."""

    code: str
    name: str


class TenantConfig(WireModel):
    """Public (AllowAny) serializer for the /api/v1/tenant/resolve endpoint."""

    schemaName: str
    name: str
    storeName: str
    storeDescription: str
    storeDescriptionI18n: Opt[dict[str, str]] = MISSING
    logoLightUrl: str
    logoDarkUrl: str
    faviconUrl: str
    isPlatformStorefront: Opt[bool] = MISSING
    seoAuthor: Opt[str] = MISSING
    googleSiteVerification: Opt[str] = MISSING
    bingSiteVerification: Opt[str] = MISSING
    pinterestDomainVerify: Opt[str] = MISSING
    defaultLocale: str
    availableLocales: Opt[list[str]] = MISSING
    defaultCurrency: str
    shippingCarriers: Opt[list[TenantShippingCarrier]] = MISSING
    primaryDomain: str
    apiDomain: str
    assetsDomain: str
    staticDomain: str
    features: StoreFeatures
    preferences: StorePreferences
    blogCoverCropPosition: BlogCoverCropPositionEnum
    loyaltyEnabled: bool
    blogEnabled: bool
    promotionsEnabled: bool
    giftCardsEnabled: bool
    b2bEnabled: bool
    recommendationsEnabled: Opt[bool] = MISSING
    codeResendCooldownSeconds: Opt[int] = MISSING
    agentCommerceEnabled: bool
    productFeedsEnabled: bool
    agentHostedPaymentEnabled: bool
    agentPaymentInstruments: list[str]
    stripePublishableKey: str
    allowedCspSources: list[str]
    metaPixelId: str
    tiktokPixelId: str
    openaiPixelId: Opt[str] = MISSING
    clarityProjectId: Opt[str] = MISSING
    gaTrackingId: str
    googleAdsConversionId: str
    googleAdsPurchaseLabel: str
    googleAdsAddToCartLabel: str
    googleAdsBeginCheckoutLabel: str
    googleAdsAddPaymentInfoLabel: Opt[str] = MISSING
    googleAdsPageViewLabel: str
    vapidPublicKey: Opt[str] = MISSING
    indexnowKey: Opt[str] = MISSING
    totpIssuer: str
    socialsDiscord: str
    socialsFacebook: str
    socialsInstagram: str
    socialsPinterest: str
    socialsReddit: str
    socialsTiktok: str
    socialsLinkedin: str
    socialsTwitter: str
    socialsYoutube: str


class TrendingSearchItem(WireModel):
    """One trending search result: a query string + its occurrence count."""

    query: str
    count: int


class TrendingSearchResponse(WireModel):
    """Response payload for ``listTrendingSearches``."""

    windowHours: int
    contentType: str
    languageCode: Opt[str | None] = MISSING
    results: list[TrendingSearchItem]


class UpdateStatusRequest(WireModel):
    status: OrderStatus
    dropVoucherRequest: bool = False


class UserAddressDetail(WireModel):
    id: int
    title: Annotated[str, Field(max_length=255)]
    firstName: Annotated[str, Field(max_length=255)]
    lastName: Annotated[str, Field(max_length=255)]
    street: Annotated[str, Field(max_length=255)]
    streetNumber: Annotated[str, Field(max_length=255)]
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    city: Annotated[str, Field(max_length=255)]
    zipcode: Annotated[str, Field(max_length=255)]
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    phone: str
    notes: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    isMain: bool = False
    user: int
    country: str
    region: str | None
    shippable: bool
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    uuid: Uuid


class UserAddressWriteRequest(WireModel):
    title: Annotated[str, Field(min_length=1, max_length=255)]
    firstName: Annotated[str, Field(min_length=1, max_length=255)]
    lastName: Annotated[str, Field(min_length=1, max_length=255)]
    street: Annotated[str, Field(min_length=1, max_length=255)]
    streetNumber: Annotated[str, Field(min_length=1, max_length=255)]
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    city: Annotated[str, Field(min_length=1, max_length=255)]
    zipcode: Annotated[str, Field(min_length=1, max_length=255)]
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    phone: Annotated[str, Field(min_length=1)]
    notes: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    isMain: bool = False
    country: Annotated[str, Field(min_length=1)]
    region: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING


class UserSubscriptionDetail(WireModel):
    id: int
    user: int | None
    topic: int
    topicDetails: SubscriptionTopic
    status: Opt[SubscriptionStatus] = MISSING
    subscribedAt: IsoDateTime
    unsubscribedAt: IsoDateTime | None
    metadata: Opt[Any] = MISSING
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class UserSubscriptionWriteRequest(WireModel):
    topic: int
    metadata: Opt[Any] = MISSING


class UserWriteRequest(WireModel):
    firstName: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    lastName: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    username: Opt[
        Annotated[str, Field(max_length=30, pattern=r"^[A-Za-z0-9_.@+#-]+$")]
        | Annotated[str, Field(max_length=0)]
        | None
    ] = MISSING
    image: Opt[str | None] = MISSING
    phone: Opt[str] = MISSING
    city: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    zipcode: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    address: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    place: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    country: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING
    region: Opt[Annotated[str, Field(min_length=1)] | None] = MISSING
    birthDate: Opt[IsoDate | None] = MISSING
    twitter: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    linkedin: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    facebook: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    instagram: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    website: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    youtube: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    github: Opt[Annotated[Url, Field(max_length=200)] | Annotated[str, Field(max_length=0)]] = MISSING
    bio: Opt[str] = MISSING
    languageCode: Opt[Annotated[str, Field(min_length=1, max_length=10)]] = MISSING


class UsernameUpdateRequest(WireModel):
    username: Annotated[str, Field(min_length=1, max_length=30, pattern=r"^[A-Za-z0-9_.@+#-]+$")]


class UsernameUpdateResponse(WireModel):
    detail: str


class VersionDetail(WireModel):
    id: int
    number: int
    kind: BuilderVersionKindEnum
    restoredFrom: int | None
    note: str
    createdAt: IsoDateTime
    createdBy: Staff | None
    agent: str | None
    assistant: bool
    sizeBytes: int
    blockTypes: list[Annotated[str, Field(max_length=80)]]
    catalogueHash: str
    data: Any
    i18n: Any
    refs: Any


class ViewContentRequestRequest(WireModel):
    productId: int


VivaReturnGiftCardPurchaseResponseKindEnum = Literal["gift_card_purchase"]


class VivaReturnGiftCardPurchaseResponse(WireModel):
    """A Smart Checkout return that resolved to a gift-card PURCHASE."""

    kind: VivaReturnGiftCardPurchaseResponseKindEnum
    purchaseUuid: Uuid
    purchaseStatus: str


VivaReturnOrderResponseKindEnum = Literal["order"]


class VivaReturnOrderResponse(WireModel):
    """A Smart Checkout return that resolved to an order (PII-free)."""

    kind: VivaReturnOrderResponseKindEnum
    id: int
    uuid: Uuid
    status: str
    paymentStatus: str


class VivaReturnLookupResponse1(VivaReturnOrderResponse):
    kind: Literal["order"]


class VivaReturnLookupResponse2(VivaReturnGiftCardPurchaseResponse):
    kind: Literal["gift_card_purchase"]


VivaReturnLookupResponse = Annotated[
    VivaReturnLookupResponse1 | VivaReturnLookupResponse2, Field(union_mode="left_to_right")
]


class WebSocketTicketResponse(WireModel):
    ticket: str
    expiresIn: int


class WhatsNewSummary(WireModel):
    unread: Annotated[int, Field(ge=0)]
    url: Url


class ApiFieldError(WireModel):
    """One message under a field and its stable code. Show ``message``; branch on ``code``."""

    message: str
    code: str


type ApiFieldErrors = Annotated[
    list[Annotated[ApiFieldError | ApiFieldErrors, Field(union_mode="left_to_right")]] | dict[str, ApiFieldErrors],
    Field(union_mode="left_to_right"),
]


class ApiError(WireModel):
    """A plain API error. ``code`` is stable; ``detail`` is in the request's language."""

    detail: str
    code: str


class ApiValidationError(WireModel):
    """A validation error: the field keys DRF always sent, plus ``code`` (the one code all errors share, else ``invalid``; when a field is itself named ``code``, that field's messages instead) and ``fields``, each field's messages with their codes. A field of a nested serializer holds the nested object."""

    code: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    fields: dict[str, ApiFieldErrors]


GetAgentInternalBrandGuideResponse = ChatBrandGuide


class GetAgentInternalOrderPath(WireModel):
    uuid: Uuid


GetAgentInternalOrderResponse = OrderDetail
GetAgentProfileResponse = AgentProfile
ListAgentFavouritesResponse = list[AgentFavourite]
GetAgentLoyaltySummaryResponse = LoyaltySummary
ListAgentOrdersResponse = list[Order]
ListAgentStaffActionsResponse = StaffActionCatalogue
RunAgentStaffActionBody = dict[str, Any]


class RunAgentStaffActionPath(WireModel):
    name: str


RunAgentStaffActionResponse = Annotated[StaffActionResult | StaffActionProposal, Field(union_mode="left_to_right")]
ReadAgentStaffActionBody = dict[str, Any]


class ReadAgentStaffActionPath(WireModel):
    name: str


ReadAgentStaffActionResponse = StaffActionReadResult


class ListAgentStaffCustomersQuery(WireModel):
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING


ListAgentStaffCustomersResponse = list[StaffCustomer]
GetAgentStaffProfileResponse = StaffMe


class ListAgentStaffMessagesQuery(WireModel):
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListAgentStaffMessagesResponse = list[StaffMessage]


class ListAgentStaffOrdersQuery(WireModel):
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paymentStatus: Opt[
        Literal["CANCELED", "COMPLETED", "FAILED", "PARTIALLY_REFUNDED", "PENDING", "PROCESSING", "REFUNDED"]
    ] = MISSING
    placedFrom: Opt[IsoDate] = MISSING
    placedTo: Opt[IsoDate] = MISSING
    search: Opt[str] = MISSING
    status: Opt[
        Literal["CANCELED", "COMPLETED", "DELIVERED", "PENDING", "PROCESSING", "REFUNDED", "RETURNED", "SHIPPED"]
    ] = MISSING


ListAgentStaffOrdersResponse = list[StaffOrder]


class GetAgentStaffOrderPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


GetAgentStaffOrderResponse = StaffOrderDetail


class ListAgentStaffProductsQuery(WireModel):
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lowStock: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    search: Opt[str] = MISSING


ListAgentStaffProductsResponse = list[StaffProduct]


class GetAgentStaffProfitReportQuery(WireModel):
    bucket: Opt[Literal["day", "month", "quarter", "week"]] = MISSING
    end: Opt[IsoDate] = MISSING
    start: Opt[IsoDate] = MISSING


GetAgentStaffProfitReportResponse = StaffProfitReport


class GetAgentStaffProposalPath(WireModel):
    id: Uuid


GetAgentStaffProposalResponse = StaffProposal


class ListAgentStaffReviewsQuery(WireModel):
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    status: Opt[Literal["FALSE", "NEW", "TRUE"]] = MISSING


ListAgentStaffReviewsResponse = list[StaffReview]


class GetAgentStaffSalesReportQuery(WireModel):
    bucket: Opt[Literal["day", "month", "quarter", "week"]] = MISSING
    end: Opt[IsoDate] = MISSING
    start: Opt[IsoDate] = MISSING


GetAgentStaffSalesReportResponse = StaffSalesReport


class GetB2bPricesQuery(WireModel):
    ids: str
    search: Opt[str] = MISSING


GetB2bPricesResponse = list[B2bPrice]
GetB2bProfileResponse = BusinessProfile
SubmitB2bProfileBody = BusinessProfileWriteRequest
SubmitB2bProfileResponse = BusinessProfile


class ListBlogAuthorQuery(WireModel):
    bio: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    hasLikes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasPosts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasWebsite: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    languageCode: Literal["el", "en"] = "el"
    maxPosts: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minPosts: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTotalLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|user_FirstName|\-user_FirstName|user_LastName|\-user_LastName|website|\-website|numberOfPosts|\-numberOfPosts|totalLikesReceived|\-totalLikesReceived)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|user_FirstName|\-user_FirstName|user_LastName|\-user_LastName|website|\-website|numberOfPosts|\-numberOfPosts|totalLikesReceived|\-totalLikesReceived))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    uuid: Opt[Uuid] = MISSING
    website: Opt[str] = MISSING
    website_Icontains: Opt[str] = MISSING


ListBlogAuthorResponse = PaginatedBlogAuthorList
CreateBlogAuthorBody = BlogAuthorWriteRequest


class CreateBlogAuthorQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateBlogAuthorResponse = BlogAuthorDetail


class RetrieveBlogAuthorPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveBlogAuthorQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveBlogAuthorResponse = BlogAuthorDetail
UpdateBlogAuthorBody = BlogAuthorWriteRequest


class UpdateBlogAuthorPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateBlogAuthorQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateBlogAuthorResponse = BlogAuthorDetail
PartialUpdateBlogAuthorBody = PatchedBlogAuthorWriteRequest


class PartialUpdateBlogAuthorPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateBlogAuthorQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateBlogAuthorResponse = BlogAuthorDetail


class DestroyBlogAuthorPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyBlogAuthorResponse = None


class GetBlogAuthorPostsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetBlogAuthorPostsQuery(WireModel):
    author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    categoryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    currentlyPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    cursor: Opt[str] = MISSING
    featured: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    minComments: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTags: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt|viewCount|\-viewCount|featured|\-featured)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt|viewCount|\-viewCount|featured|\-featured))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    publishedAfter: Opt[IsoDateTime] = MISSING
    publishedAt_Date: Opt[IsoDate] = MISSING
    publishedAt_Gte: Opt[IsoDateTime] = MISSING
    publishedAt_Lte: Opt[IsoDateTime] = MISSING
    publishedBefore: Opt[IsoDateTime] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    tagName: Opt[str] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    title: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


GetBlogAuthorPostsResponse = PaginatedBlogPostList


class ListBlogCategoryQuery(WireModel):
    ancestorOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    descendantOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    description: Opt[str] = MISSING
    hasChildren: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasImage: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasPosts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasRecursivePosts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isLeaf: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    level: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxPostCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minPostCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minRecursivePostCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    name: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|level|\-level|lft|\-lft|rght|\-rght|treeId|\-treeId|name|\-name)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|level|\-level|lft|\-lft|rght|\-rght|treeId|\-treeId|name|\-name))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    parent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    parent_Isnull: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    rght: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    treeId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListBlogCategoryResponse = PaginatedBlogCategoryList
CreateBlogCategoryBody = BlogCategoryWriteRequest


class CreateBlogCategoryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateBlogCategoryResponse = BlogCategoryDetail


class RetrieveBlogCategoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveBlogCategoryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveBlogCategoryResponse = BlogCategoryDetail
UpdateBlogCategoryBody = BlogCategoryWriteRequest


class UpdateBlogCategoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateBlogCategoryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateBlogCategoryResponse = BlogCategoryDetail
PartialUpdateBlogCategoryBody = PatchedBlogCategoryWriteRequest


class PartialUpdateBlogCategoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateBlogCategoryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateBlogCategoryResponse = BlogCategoryDetail


class DestroyBlogCategoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyBlogCategoryResponse = None


class ListBlogCategoryAncestorsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListBlogCategoryAncestorsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListBlogCategoryAncestorsResponse = PaginatedBlogCategoryList


class ListBlogCategoryChildrenPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListBlogCategoryChildrenQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListBlogCategoryChildrenResponse = PaginatedBlogCategoryList


class ListBlogCategoryDescendantsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListBlogCategoryDescendantsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListBlogCategoryDescendantsResponse = PaginatedBlogCategoryList


class ListBlogCategoryPostsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListBlogCategoryPostsQuery(WireModel):
    author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    categoryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    currentlyPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    featured: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    minComments: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTags: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt|viewCount|\-viewCount|featured|\-featured)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt|viewCount|\-viewCount|featured|\-featured))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    publishedAfter: Opt[IsoDateTime] = MISSING
    publishedAt_Date: Opt[IsoDate] = MISSING
    publishedAt_Gte: Opt[IsoDateTime] = MISSING
    publishedAt_Lte: Opt[IsoDateTime] = MISSING
    publishedBefore: Opt[IsoDateTime] = MISSING
    recursive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    tagName: Opt[str] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    title: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListBlogCategoryPostsResponse = PaginatedBlogPostList


class ListBlogCategorySiblingsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListBlogCategorySiblingsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListBlogCategorySiblingsResponse = PaginatedBlogCategoryList
ReorderBlogCategoriesBody = BlogCategoryReorderRequestRequest
ReorderBlogCategoriesResponse = BlogCategoryReorderResponse


class GetBlogCategoryTreeQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


GetBlogCategoryTreeResponse = PaginatedBlogCategoryList


class ListBlogCommentQuery(WireModel):
    ancestorOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    approved: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    content: Opt[str] = MISSING
    contentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    descendantOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    hasContent: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasLikes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasReplies: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isAnonymous: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isLeaf: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    level: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxContentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxReplies: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minContentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minReplies: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|level|\-level|lft|\-lft|approved|\-approved|likesCount|\-likesCount|repliesCount|\-repliesCount)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|level|\-level|lft|\-lft|approved|\-approved|likesCount|\-likesCount|repliesCount|\-repliesCount))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    parent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    parent_Isnull: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    post: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category_Slug: Opt[str] = MISSING
    post_IsPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    post_Slug: Opt[str] = MISSING
    post_Title: Opt[str] = MISSING
    rght: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    treeId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    uuid: Opt[Uuid] = MISSING


ListBlogCommentResponse = PaginatedBlogCommentList
CreateBlogCommentBody = BlogCommentWriteRequest


class CreateBlogCommentQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateBlogCommentResponse = BlogCommentDetail


class RetrieveBlogCommentPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveBlogCommentQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveBlogCommentResponse = BlogCommentDetail
UpdateBlogCommentBody = BlogCommentWriteRequest


class UpdateBlogCommentPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateBlogCommentQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateBlogCommentResponse = BlogCommentDetail
PartialUpdateBlogCommentBody = PatchedBlogCommentWriteRequest


class PartialUpdateBlogCommentPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateBlogCommentQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateBlogCommentResponse = BlogCommentDetail


class DestroyBlogCommentPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyBlogCommentResponse = None


class LikeBlogCommentPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


LikeBlogCommentResponse = BlogLikeResponse


class UnlikeBlogCommentPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


UnlikeBlogCommentResponse = BlogLikeResponse


class GetBlogCommentPostPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


GetBlogCommentPostResponse = BlogPostDetail


class ListBlogCommentRepliesPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListBlogCommentRepliesQuery(WireModel):
    ancestorOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    approved: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    content: Opt[str] = MISSING
    contentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    descendantOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    hasContent: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasLikes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasReplies: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isAnonymous: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isLeaf: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    level: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxContentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxReplies: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minContentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minReplies: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    parent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    parent_Isnull: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    post: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category_Slug: Opt[str] = MISSING
    post_IsPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    post_Slug: Opt[str] = MISSING
    post_Title: Opt[str] = MISSING
    rght: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    treeId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    uuid: Opt[Uuid] = MISSING


ListBlogCommentRepliesResponse = PaginatedBlogCommentList


class GetBlogCommentThreadPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetBlogCommentThreadQuery(WireModel):
    ancestorOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    approved: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    content: Opt[str] = MISSING
    contentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    descendantOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    hasContent: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasLikes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasReplies: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isAnonymous: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isLeaf: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    level: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxContentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxReplies: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minContentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minReplies: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    parent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    parent_Isnull: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    post: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category_Slug: Opt[str] = MISSING
    post_IsPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    post_Slug: Opt[str] = MISSING
    post_Title: Opt[str] = MISSING
    rght: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    treeId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    uuid: Opt[Uuid] = MISSING


GetBlogCommentThreadResponse = PaginatedBlogCommentList


class ToggleBlogCommentLikePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ToggleBlogCommentLikeResponse = BlogCommentDetail
CheckBlogCommentLikesBody = BlogCommentLikedCommentsRequestRequest
CheckBlogCommentLikesResponse = BlogCommentLikedCommentsResponse


class ListMyBlogCommentsQuery(WireModel):
    ancestorOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    approved: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    content: Opt[str] = MISSING
    contentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    descendantOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    hasContent: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasLikes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasReplies: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isAnonymous: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isLeaf: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    level: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    lft_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxContentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxReplies: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minContentLength: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minReplies: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    parent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    parent_Isnull: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    post: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category_Slug: Opt[str] = MISSING
    post_IsPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    post_Slug: Opt[str] = MISSING
    post_Title: Opt[str] = MISSING
    rght: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rght_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    treeId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    uuid: Opt[Uuid] = MISSING


ListMyBlogCommentsResponse = PaginatedBlogCommentList


class ListBlogPostQuery(WireModel):
    author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    categoryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    currentlyPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    cursor: Opt[str] = MISSING
    featured: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    minComments: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTags: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt|viewCount|\-viewCount|featured|\-featured)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt|viewCount|\-viewCount|featured|\-featured))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    publishedAfter: Opt[IsoDateTime] = MISSING
    publishedAt_Date: Opt[IsoDate] = MISSING
    publishedAt_Gte: Opt[IsoDateTime] = MISSING
    publishedAt_Lte: Opt[IsoDateTime] = MISSING
    publishedBefore: Opt[IsoDateTime] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    tagName: Opt[str] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    title: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListBlogPostResponse = PaginatedBlogPostList
CreateBlogPostBody = BlogPostWriteRequest


class CreateBlogPostQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateBlogPostResponse = BlogPostDetail


class RetrieveBlogPostPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveBlogPostQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveBlogPostResponse = BlogPostDetail
UpdateBlogPostBody = BlogPostWriteRequest


class UpdateBlogPostPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateBlogPostQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateBlogPostResponse = BlogPostDetail
PartialUpdateBlogPostBody = PatchedBlogPostWriteRequest


class PartialUpdateBlogPostPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateBlogPostQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateBlogPostResponse = BlogPostDetail


class DestroyBlogPostPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyBlogPostResponse = None


class ListBlogPostCommentsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListBlogPostCommentsQuery(WireModel):
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    parent: Opt[str] = MISSING
    parent_Isnull: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    search: Opt[str] = MISSING


ListBlogPostCommentsResponse = PaginatedBlogCommentList


class LikeBlogPostPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


LikeBlogPostResponse = BlogLikeResponse


class UnlikeBlogPostPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


UnlikeBlogPostResponse = BlogLikeResponse


class CompleteBlogPostQuizPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


CompleteBlogPostQuizResponse = BlogQuizReward


class ListBlogPostRelatedPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListBlogPostRelatedQuery(WireModel):
    author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    categoryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    currentlyPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    featured: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    minComments: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTags: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    publishedAfter: Opt[IsoDateTime] = MISSING
    publishedAt_Date: Opt[IsoDate] = MISSING
    publishedAt_Gte: Opt[IsoDateTime] = MISSING
    publishedAt_Lte: Opt[IsoDateTime] = MISSING
    publishedBefore: Opt[IsoDateTime] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    tagName: Opt[str] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    title: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListBlogPostRelatedResponse = list[BlogPost]


class ToggleBlogPostLikePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ToggleBlogPostLikeResponse = BlogPostDetail


class IncrementBlogPostViewsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


IncrementBlogPostViewsResponse = None


class ListFeaturedBlogPostsQuery(WireModel):
    author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    categoryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    currentlyPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    cursor: Opt[str] = MISSING
    featured: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    minComments: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTags: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    publishedAfter: Opt[IsoDateTime] = MISSING
    publishedAt_Date: Opt[IsoDate] = MISSING
    publishedAt_Gte: Opt[IsoDateTime] = MISSING
    publishedAt_Lte: Opt[IsoDateTime] = MISSING
    publishedBefore: Opt[IsoDateTime] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    tagName: Opt[str] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    title: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListFeaturedBlogPostsResponse = PaginatedBlogPostList


class ListBlogPostFeedQuery(WireModel):
    count: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListBlogPostFeedResponse = list[BlogPostFeed]
CheckBlogPostLikesBody = BlogPostLikedPostsRequestRequest
CheckBlogPostLikesResponse = BlogPostLikedPostsResponse


class ListPopularBlogPostsQuery(WireModel):
    author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    categoryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    currentlyPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    cursor: Opt[str] = MISSING
    featured: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    minComments: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTags: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    publishedAfter: Opt[IsoDateTime] = MISSING
    publishedAt_Date: Opt[IsoDate] = MISSING
    publishedAt_Gte: Opt[IsoDateTime] = MISSING
    publishedAt_Lte: Opt[IsoDateTime] = MISSING
    publishedBefore: Opt[IsoDateTime] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    tagName: Opt[str] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    title: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListPopularBlogPostsResponse = PaginatedBlogPostList


class ListTrendingBlogPostsQuery(WireModel):
    author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    categoryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    currentlyPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    days: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    featured: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    minComments: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTags: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    publishedAfter: Opt[IsoDateTime] = MISSING
    publishedAt_Date: Opt[IsoDate] = MISSING
    publishedAt_Gte: Opt[IsoDateTime] = MISSING
    publishedAt_Lte: Opt[IsoDateTime] = MISSING
    publishedBefore: Opt[IsoDateTime] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    tagName: Opt[str] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    title: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListTrendingBlogPostsResponse = PaginatedBlogPostList


class ListBlogTagQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    hasLikedPosts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasName: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasPosts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    languageCode: Literal["el", "en"] = "el"
    maxPosts: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minPosts: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTotalLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    name: Opt[str] = MISSING
    name_Exact: Opt[str] = MISSING
    name_Startswith: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|active|\-active|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|name|\-name|postsCount|\-postsCount|totalLikes|\-totalLikes)(?:,(?:id|\-id|active|\-active|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|name|\-name|postsCount|\-postsCount|totalLikes|\-totalLikes))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    post: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Author: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_Category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    post_IsPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    search: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    translations_Name: Opt[str] = MISSING
    translations_Name_Icontains: Opt[str] = MISSING
    translations_Name_Istartswith: Opt[str] = MISSING
    unused: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListBlogTagResponse = PaginatedBlogTagList
CreateBlogTagBody = BlogTagWriteRequest


class CreateBlogTagQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateBlogTagResponse = BlogTagDetail


class RetrieveBlogTagPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveBlogTagQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveBlogTagResponse = BlogTagDetail
UpdateBlogTagBody = BlogTagWriteRequest


class UpdateBlogTagPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateBlogTagQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateBlogTagResponse = BlogTagDetail
PartialUpdateBlogTagBody = PatchedBlogTagWriteRequest


class PartialUpdateBlogTagPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateBlogTagQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateBlogTagResponse = BlogTagDetail


class DestroyBlogTagPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyBlogTagResponse = None
ApiV1BuilderAssistantRetrieveResponse = AssistantState


class ApiV1BuilderBrainReviewsRetrieveQuery(WireModel):
    locale: Opt[str] = MISSING
    product: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    q: Opt[str] = MISSING


ApiV1BuilderBrainReviewsRetrieveResponse = BrainReviewSummary


class ApiV1BuilderBrainSearchRetrieveQuery(WireModel):
    kinds: Opt[str] = MISSING
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    locale: Opt[str] = MISSING
    q: str


ApiV1BuilderBrainSearchRetrieveResponse = BrainSearchResponse
ApiV1BuilderBrandGuideRetrieveResponse = BrandGuide
ApiV1BuilderBrandGuideUpdateBody = BrandGuideWriteRequest


class ApiV1BuilderBrandGuideUpdateHeaders(WireModel):
    if_match: str = Field(alias="If-Match")


ApiV1BuilderBrandGuideUpdateResponse = BrandGuide


class ApiV1BuilderBrandGuideHistoryListQuery(WireModel):
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING


ApiV1BuilderBrandGuideHistoryListResponse = PaginatedBrandGuideHistoryEntryList


class ApiV1BuilderBrandGuideHistoryRetrievePath(WireModel):
    history_id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderBrandGuideHistoryRetrieveResponse = BrandGuide


class ApiV1BuilderBrandGuideHistoryRestoreCreatePath(WireModel):
    history_id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ApiV1BuilderBrandGuideHistoryRestoreCreateHeaders(WireModel):
    if_match: str = Field(alias="If-Match")


ApiV1BuilderBrandGuideHistoryRestoreCreateResponse = BrandGuide
ApiV1BuilderCatalogueRetrieveResponse = BuilderCatalogue


class ApiV1BuilderDocumentsListQuery(WireModel):
    kind: Opt[Literal["group", "page", "template", "theme"]] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING


ApiV1BuilderDocumentsListResponse = PaginatedDocumentListList


class ApiV1BuilderDocumentsRetrievePath(WireModel):
    key: str


ApiV1BuilderDocumentsRetrieveResponse = DocumentDetail


class ApiV1BuilderDocumentsDestroyPath(WireModel):
    key: str


class ApiV1BuilderDocumentsDestroyHeaders(WireModel):
    if_match: str = Field(alias="If-Match")


ApiV1BuilderDocumentsDestroyResponse = None
ApiV1BuilderDocumentsCheckpointCreateBody = CheckpointWriteRequest


class ApiV1BuilderDocumentsCheckpointCreatePath(WireModel):
    key: str


ApiV1BuilderDocumentsCheckpointCreateResponse = VersionList


class ApiV1BuilderDocumentsDiscardCreatePath(WireModel):
    key: str


class ApiV1BuilderDocumentsDiscardCreateHeaders(WireModel):
    if_match: str = Field(alias="If-Match")


ApiV1BuilderDocumentsDiscardCreateResponse = DocumentDetail
ApiV1BuilderDocumentsDraftUpdateBody = DraftWriteRequest


class ApiV1BuilderDocumentsDraftUpdatePath(WireModel):
    key: str


class ApiV1BuilderDocumentsDraftUpdateHeaders(WireModel):
    if_match: str = Field(alias="If-Match")


ApiV1BuilderDocumentsDraftUpdateResponse = DocumentDetail


class ApiV1BuilderDocumentsVersionsListPath(WireModel):
    key: str


class ApiV1BuilderDocumentsVersionsListQuery(WireModel):
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING


ApiV1BuilderDocumentsVersionsListResponse = PaginatedVersionListList


class ApiV1BuilderDocumentsVersionsRetrievePath(WireModel):
    key: str
    number: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderDocumentsVersionsRetrieveResponse = VersionDetail
ApiV1BuilderDocumentsVersionsPublishCreateBody = PublishVersionWriteRequest


class ApiV1BuilderDocumentsVersionsPublishCreatePath(WireModel):
    key: str
    number: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderDocumentsVersionsPublishCreateResponse = Release


class ApiV1BuilderDocumentsVersionsRestoreCreatePath(WireModel):
    key: str
    number: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ApiV1BuilderDocumentsVersionsRestoreCreateHeaders(WireModel):
    if_match: str = Field(alias="If-Match")


ApiV1BuilderDocumentsVersionsRestoreCreateResponse = DocumentDetail
ApiV1BuilderFeaturesRetrieveResponse = BuilderFeatures


class ApiV1BuilderLinkLabelsRetrieveQuery(WireModel):
    blogCategory: Opt[str] = MISSING
    blogPost: Opt[str] = MISSING
    category: Opt[str] = MISSING
    contentPage: Opt[str] = MISSING
    locale: Opt[str] = MISSING
    page: Opt[str] = MISSING
    product: Opt[str] = MISSING
    topic: Opt[str] = MISSING


ApiV1BuilderLinkLabelsRetrieveResponse = LinkLabelsResponse


class ApiV1BuilderLinkSearchRetrieveQuery(WireModel):
    kinds: Opt[str] = MISSING
    locale: Opt[str] = MISSING
    q: Opt[str] = MISSING


ApiV1BuilderLinkSearchRetrieveResponse = LinkSearchResponse


class ApiV1BuilderLinkTargetsRetrieveQuery(WireModel):
    blogCategory: Opt[str] = MISSING
    blogPost: Opt[str] = MISSING
    category: Opt[str] = MISSING
    product: Opt[str] = MISSING


ApiV1BuilderLinkTargetsRetrieveResponse = LinkTargetsResponse


class ApiV1BuilderMediaListQuery(WireModel):
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:createdAt|\-createdAt|sizeBytes|\-sizeBytes)(?:,(?:createdAt|\-createdAt|sizeBytes|\-sizeBytes))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING


ApiV1BuilderMediaListResponse = PaginatedAssetList
ApiV1BuilderMediaCreateBody = AssetUploadRequest
ApiV1BuilderMediaCreateResponse = AssetStored


class ApiV1BuilderMediaRetrievePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderMediaRetrieveResponse = Asset
ApiV1BuilderMediaPartialUpdateBody = PatchedAssetUpdateRequest


class ApiV1BuilderMediaPartialUpdatePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderMediaPartialUpdateResponse = Asset


class ApiV1BuilderMediaDestroyPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderMediaDestroyResponse = None
ApiV1BuilderMediaImportCreateBody = AssetImportRequest
ApiV1BuilderMediaImportCreateResponse = AssetStored


class ApiV1BuilderMediaResolveRetrieveQuery(WireModel):
    ids: str
    locale: Opt[str] = MISSING


ApiV1BuilderMediaResolveRetrieveResponse = ResolvedMedia


class ApiV1BuilderMediaStaffResolveRetrieveQuery(WireModel):
    ids: str
    locale: Opt[str] = MISSING


ApiV1BuilderMediaStaffResolveRetrieveResponse = ResolvedMedia
ApiV1BuilderPresenceCreateBody = PresenceWriteRequest
ApiV1BuilderPresenceCreateResponse = Presence
ApiV1BuilderPresenceDestroyResponse = None
ApiV1BuilderPreviewLinksListResponse = list[PreviewLink]
ApiV1BuilderPreviewLinksCreateBody = PreviewLinkWriteRequest
ApiV1BuilderPreviewLinksCreateResponse = PreviewLinkCreated


class ApiV1BuilderPreviewLinksDestroyPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderPreviewLinksDestroyResponse = None


class ApiV1BuilderPreviewMediaRetrievePath(WireModel):
    token: str


class ApiV1BuilderPreviewMediaRetrieveQuery(WireModel):
    ids: str
    locale: Opt[str] = MISSING


ApiV1BuilderPreviewMediaRetrieveResponse = ResolvedMedia


class ApiV1BuilderPreviewRetrievePath(WireModel):
    page_key: str
    token: str


class ApiV1BuilderPreviewRetrieveQuery(WireModel):
    locale: Opt[str] = MISSING


ApiV1BuilderPreviewRetrieveResponse = PublishedPage
ApiV1BuilderPreviewResolveCreateBody = PreviewResolveRequest
ApiV1BuilderPreviewResolveCreateResponse = PublishedPage
ApiV1BuilderPublishCreateBody = PublishWriteRequest
ApiV1BuilderPublishCreateResponse = Release
ApiV1BuilderPublishCheckCreateBody = PublishCheckWriteRequest
ApiV1BuilderPublishCheckCreateResponse = PublishCheck


class BuilderPublishedIndexQuery(WireModel):
    locale: Opt[str] = MISSING


BuilderPublishedIndexResponse = PublishedIndex


class ApiV1BuilderPublishedRetrievePath(WireModel):
    page_key: str


class ApiV1BuilderPublishedRetrieveQuery(WireModel):
    locale: Opt[str] = MISSING


ApiV1BuilderPublishedRetrieveResponse = PublishedPage


class ApiV1BuilderReleasesListQuery(WireModel):
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING


ApiV1BuilderReleasesListResponse = PaginatedReleaseList
ApiV1BuilderRollbackCreateBody = RollbackWriteRequest
ApiV1BuilderRollbackCreateResponse = Release


class ApiV1BuilderSchedulesListQuery(WireModel):
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    status: Opt[Literal["cancelled", "failed", "pending", "published"]] = MISSING


ApiV1BuilderSchedulesListResponse = PaginatedScheduleList
ApiV1BuilderSchedulesCreateBody = ScheduleWriteRequest


class ApiV1BuilderSchedulesCreateQuery(WireModel):
    status: Opt[Literal["cancelled", "failed", "pending", "published"]] = MISSING


ApiV1BuilderSchedulesCreateResponse = Schedule


class ApiV1BuilderSchedulesRetrievePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderSchedulesRetrieveResponse = Schedule
ApiV1BuilderSchedulesPartialUpdateBody = PatchedRescheduleRequest


class ApiV1BuilderSchedulesPartialUpdatePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderSchedulesPartialUpdateResponse = Schedule


class ApiV1BuilderSchedulesDestroyPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderSchedulesDestroyResponse = Schedule


class ApiV1BuilderSchedulesAcknowledgeCreatePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1BuilderSchedulesAcknowledgeCreateResponse = Schedule
ApiV1BuilderStaffSessionRetrieveResponse = StaffSessionInfo
ApiV1BuilderStaffSessionCreateBody = StaffSessionTicketRequest
ApiV1BuilderStaffSessionCreateResponse = StaffSessionResponse
ApiV1BuilderStaffSessionDestroyResponse = None


class RetrieveCartHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


RetrieveCartResponse = Cart


class UpdateCartHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


UpdateCartResponse = Cart


class PartialUpdateCartHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


PartialUpdateCartResponse = Cart


class DestroyCartHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


DestroyCartResponse = None
CreateCartAgentTokenResponse = CartAgentTokenResponse
RequestCheckoutReminderBody = CheckoutReminderRequestRequest


class RequestCheckoutReminderHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


RequestCheckoutReminderResponse = None


class WithdrawCheckoutReminderHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


WithdrawCheckoutReminderResponse = None
ClaimCartBody = CartClaimRequestRequest


class ClaimCartHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


ClaimCartResponse = CartClaim
ApplyCartCouponBody = CouponApplyRequestRequest


class ApplyCartCouponHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


ApplyCartCouponResponse = Cart


class RemoveCartCouponHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


RemoveCartCouponResponse = Cart


class ListCartCouponsHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


ListCartCouponsResponse = list[CartCoupon]


class ListCartItemQuery(WireModel):
    cart: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    cart_IsGuest: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    cart_User: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    cart_User_Email: Opt[str] = MISSING
    cart_User_Name: Opt[str] = MISSING
    cart_Uuid: Opt[Uuid] = MISSING
    cartLastActivityAfter: Opt[IsoDateTime] = MISSING
    cartLastActivityBefore: Opt[IsoDateTime] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    inAbandonedCarts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    inActiveCarts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    maxDiscountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxPrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxQuantity: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxTotalPrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minDiscountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minPrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minQuantity: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    minTotalPrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|quantity|\-quantity|cart_Id|\-cart_Id|cart_LastActivity|\-cart_LastActivity|product_Id|\-product_Id)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|quantity|\-quantity|cart_Id|\-cart_Id|cart_LastActivity|\-cart_LastActivity|product_Id|\-product_Id))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    product: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    product_Active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    product_Category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    product_Category_Slug: Opt[str] = MISSING
    product_Name: Opt[str] = MISSING
    product_Sku: Opt[str] = MISSING
    product_Uuid: Opt[Uuid] = MISSING
    quantity: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    quantity_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    quantity_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    withDiscounts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING


class ListCartItemHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


ListCartItemResponse = PaginatedCartItemList


class CartItemCreateRequestWritable(WireModel):
    """As a request sends it."""

    product: int
    quantity: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING
    recommendationImpressionId: Opt[Uuid | None] = MISSING
    attribution: Opt[OrderAttributionInputRequest] = MISSING


CreateCartItemBody = CartItemCreateRequestWritable


class CreateCartItemHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


CreateCartItemResponse = CartItemMutationResponse


class CartListRequestWritable(WireModel):
    """As a request sends it."""

    items: list[CartListLineRequest]
    attribution: Opt[OrderAttributionInputRequest] = MISSING


ReplaceCartItemsBody = CartListRequestWritable


class ReplaceCartItemsHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


ReplaceCartItemsResponse = Cart


class RetrieveCartItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveCartItemQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


class RetrieveCartItemHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


RetrieveCartItemResponse = CartItem
UpdateCartItemBody = CartItemUpdateRequest


class UpdateCartItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateCartItemHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


UpdateCartItemResponse = CartItemMutationResponse
PartialUpdateCartItemBody = PatchedCartItemUpdateRequest


class PartialUpdateCartItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateCartItemQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


class PartialUpdateCartItemHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


PartialUpdateCartItemResponse = CartItemMutationResponse


class DestroyCartItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class DestroyCartItemHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


DestroyCartItemResponse = None


class ListCartQuery(WireModel):
    cartType: Opt[Literal["anonymous", "guest", "user"]] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    daysInactive: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    hasDiscounts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasItems: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isAbandoned: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isActive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isGuest: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    lastActivity: Opt[IsoDateTime] = MISSING
    lastActivity_Date: Opt[IsoDate] = MISSING
    lastActivity_Gte: Opt[IsoDateTime] = MISSING
    lastActivity_Lte: Opt[IsoDateTime] = MISSING
    lastActivityAfter: Opt[IsoDateTime] = MISSING
    lastActivityBefore: Opt[IsoDateTime] = MISSING
    maxItems: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxTotalValue: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxUniqueItems: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minItems: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minTotalValue: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minUniqueItems: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|user|\-user|createdAt|\-createdAt|updatedAt|\-updatedAt|lastActivity|\-lastActivity)(?:,(?:id|\-id|user|\-user|createdAt|\-createdAt|updatedAt|\-updatedAt|lastActivity|\-lastActivity))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    user_IsActive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    user_Isnull: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    userEmail: Opt[str] = MISSING
    userName: Opt[str] = MISSING
    uuid: Opt[Uuid] = MISSING


class ListCartHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


ListCartResponse = PaginatedCartList
QuoteCartBody = CartQuoteRequestRequest


class QuoteCartHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


QuoteCartResponse = CartQuote
ReleaseCartReservationsBody = ReleaseReservationsRequestRequest


class ReleaseCartReservationsHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


ReleaseCartReservationsResponse = ReleaseReservationsResponse


class ReserveCartStockHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


ReserveCartStockResponse = ReserveStockResponse


class ContactWriteRequestWritable(WireModel):
    """As a request sends it."""

    name: Annotated[str, Field(min_length=1, max_length=100)]
    email: Annotated[Email, Field(min_length=1, max_length=254)]
    message: Annotated[str, Field(min_length=1)]
    company: Opt[Annotated[str, Field(max_length=150)]] = MISSING
    phone: Opt[Annotated[str, Field(max_length=30)]] = MISSING
    subject: Opt[Annotated[str, Field(max_length=60)]] = MISSING
    attachmentIds: Opt[Annotated[list[Uuid], Field(max_length=20)]] = MISSING


CreateContactBody = ContactWriteRequestWritable
CreateContactResponse = ContactWrite


class CreateContactAttachmentBody(WireModel):
    file: str


CreateContactAttachmentResponse = ContactAttachment


class ListContentPageQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:slug|\-slug|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt)(?:,(?:slug|\-slug|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListContentPageResponse = PaginatedContentPageList
CreateContentPageBody = ContentPageWriteRequest


class CreateContentPageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateContentPageResponse = ContentPageDetail


class RetrieveContentPagePath(WireModel):
    slug: str


class RetrieveContentPageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveContentPageResponse = ContentPageDetail
UpdateContentPageBody = ContentPageWriteRequest


class UpdateContentPagePath(WireModel):
    slug: str


class UpdateContentPageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateContentPageResponse = ContentPageDetail
PartialUpdateContentPageBody = PatchedContentPageWriteRequest


class PartialUpdateContentPagePath(WireModel):
    slug: str


class PartialUpdateContentPageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateContentPageResponse = ContentPageDetail


class DestroyContentPagePath(WireModel):
    slug: str


DestroyContentPageResponse = None


class ListCountryQuery(WireModel):
    alpha2: Opt[str] = MISSING
    alpha2_Icontains: Opt[str] = MISSING
    alpha2_Iexact: Opt[str] = MISSING
    alpha2_In: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    alpha3: Opt[str] = MISSING
    alpha3_Icontains: Opt[str] = MISSING
    alpha3_Iexact: Opt[str] = MISSING
    alpha3_In: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    continent: Opt[Literal["AF", "AN", "AS", "EU", "NA", "OC", "SA"]] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    hasAllData: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasFlagImage: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasIsoCc: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasName: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasPhoneCode: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    homeDelivery: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isEu: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isoCc: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isoCc_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isoCc_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isoCc_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isoCcMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isoCcMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    languageCode: Literal["el", "en"] = "el"
    multipleCodes: Opt[str] = MISSING
    name: Opt[str] = MISSING
    name_Exact: Opt[str] = MISSING
    name_Startswith: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:alpha2|\-alpha2|alpha3|\-alpha3|isoCc|\-isoCc|phoneCode|\-phoneCode|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|translations_Name|\-translations_Name)(?:,(?:alpha2|\-alpha2|alpha3|\-alpha3|isoCc|\-isoCc|phoneCode|\-phoneCode|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|translations_Name|\-translations_Name))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pagination: Literal["false", "true"] = "true"
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    phoneCode: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    phoneCode_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    phoneCode_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    phoneCode_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    phoneCodeMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    phoneCodeMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    shippable: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListCountryResponse = PaginatedCountryList
CreateCountryBody = CountryWriteRequest


class CreateCountryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateCountryResponse = CountryDetail


class RetrieveCountryPath(WireModel):
    alpha_2: str


class RetrieveCountryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveCountryResponse = CountryDetail
UpdateCountryBody = CountryWriteRequest


class UpdateCountryPath(WireModel):
    alpha_2: str


class UpdateCountryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateCountryResponse = CountryDetail
PartialUpdateCountryBody = PatchedCountryWriteRequest


class PartialUpdateCountryPath(WireModel):
    alpha_2: str


class PartialUpdateCountryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateCountryResponse = CountryDetail


class DestroyCountryPath(WireModel):
    alpha_2: str


DestroyCountryResponse = None


class ListAllCountriesQuery(WireModel):
    alpha2: Opt[str] = MISSING
    alpha2_Icontains: Opt[str] = MISSING
    alpha2_Iexact: Opt[str] = MISSING
    alpha2_In: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    alpha3: Opt[str] = MISSING
    alpha3_Icontains: Opt[str] = MISSING
    alpha3_Iexact: Opt[str] = MISSING
    alpha3_In: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    continent: Opt[Literal["AF", "AN", "AS", "EU", "NA", "OC", "SA"]] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    hasAllData: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasFlagImage: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasIsoCc: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasName: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasPhoneCode: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    homeDelivery: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isEu: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isoCc: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isoCc_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isoCc_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isoCc_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isoCcMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isoCcMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    languageCode: Literal["el", "en"] = "el"
    multipleCodes: Opt[str] = MISSING
    name: Opt[str] = MISSING
    name_Exact: Opt[str] = MISSING
    name_Startswith: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:alpha2|\-alpha2|alpha3|\-alpha3|isoCc|\-isoCc|phoneCode|\-phoneCode|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|translations_Name|\-translations_Name)(?:,(?:alpha2|\-alpha2|alpha3|\-alpha3|isoCc|\-isoCc|phoneCode|\-phoneCode|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|translations_Name|\-translations_Name))*$"
            ),
        ]
    ] = MISSING
    phoneCode: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    phoneCode_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    phoneCode_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    phoneCode_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    phoneCodeMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    phoneCodeMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    shippable: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListAllCountriesResponse = list[Country]


class ConfirmUnsubscribeFromEmailPath(WireModel):
    token: str


class UnsubscribeFromEmailOneClickPath(WireModel):
    token: str


UnsubscribeFromEmailOneClickResponse = None


class UnsubscribeFromAllMarketingEmailPath(WireModel):
    token: str


UnsubscribeFromAllMarketingEmailResponse = None
CreateFeedbackBody = FeedbackWriteRequest
CreateFeedbackResponse = FeedbackWrite
CreateFormAnswerBody = FormAnswerRequest
CreateFormAnswerResponse = FormAnswerTaken
CheckGiftCardBody = GiftCardCheckRequestRequest


class CheckGiftCardHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


CheckGiftCardResponse = GiftCardCheckResponse


class ListMyGiftCardsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pagination: Literal["false", "true"] = "true"
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListMyGiftCardsResponse = PaginatedGiftCardList


class ListAllMyGiftCardsQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


ListAllMyGiftCardsResponse = list[GiftCard]


class GiftCardPurchaseRequestRequestWritable(WireModel):
    """As a request sends it."""

    legalDocuments: list[ShownLegalDocumentRequest]
    amount: Annotated[float, Field(ge=0, lt=1000000000)]
    buyerEmail: Opt[Email | Annotated[str, Field(max_length=0)]] = MISSING
    recipientEmail: Annotated[Email, Field(min_length=1)]
    recipientName: Annotated[str, Field(max_length=255)] = ""
    senderName: Annotated[str, Field(max_length=255)] = ""
    message: Annotated[str, Field(max_length=2000)] = ""
    deliverAt: Opt[IsoDateTime | None] = MISSING
    paymentProvider: Opt[PaymentProviderEnum] = MISSING


PurchaseGiftCardBody = GiftCardPurchaseRequestRequestWritable
PurchaseGiftCardResponse = GiftCardPurchaseResponse
GetGiftCardPurchaseStatusResponse = GiftCardPurchaseStatusResponse
CreateGiftCardWithdrawalBody = GiftCardWithdrawalCreateRequest
CreateGiftCardWithdrawalResponse = GiftCardWithdrawal
LookupGiftCardWithdrawalBody = GiftCardWithdrawalLookupRequest
LookupGiftCardWithdrawalResponse = GiftCardWithdrawalOffer
ApiV1HealthRetrieveResponse = HealthCheckResponse


class GetProductLoyaltyPointsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


GetProductLoyaltyPointsResponse = ProductPoints


class GetProductsLoyaltyPointsQuery(WireModel):
    productIds: str
    search: Opt[str] = MISSING


GetProductsLoyaltyPointsResponse = list[ProductPoints]
RedeemLoyaltyPointsBody = RedeemPointsRequestRequest
RedeemLoyaltyPointsResponse = RedeemPointsResponse
GetLoyaltyReferralResponse = ReferralSummary
SetReadingBadgeBody = BadgePreferenceRequest
SetReadingBadgeResponse = ReadingStreak
RecordReadingDayResponse = ReadingStreak
GetLoyaltySummaryResponse = CustomerLoyaltySummary


class ListLoyaltyTiersQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


ListLoyaltyTiersResponse = list[LoyaltyTier]


class ListLoyaltyTransactionsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListLoyaltyTransactionsResponse = PaginatedPointsTransactionList
ReportViewContentBody = ViewContentRequestRequest
ReportViewContentResponse = Detail
GetNotificationsByIdsBody = NotificationIdsRequest


class GetNotificationsByIdsQuery(WireModel):
    seen: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING


GetNotificationsByIdsResponse = list[Notification]
ApiV1NotificationPushDevicesCreateBody = PushListRequest
ApiV1NotificationPushDevicesCreateResponse = list[PushDevice]


class ApiV1NotificationPushDevicesDestroyPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ApiV1NotificationPushDevicesDestroyResponse = None


class PushSubscribeRequestWritable(WireModel):
    """As a request sends it."""

    endpoint: Annotated[str, Field(min_length=1, max_length=8192)]
    language: LanguageEnum
    keys: PushKeysRequest


ApiV1NotificationPushSubscribeCreateBody = PushSubscribeRequestWritable
ApiV1NotificationPushSubscribeCreateResponse = None
ApiV1NotificationPushUnsubscribeCreateBody = PushEndpointRequest
ApiV1NotificationPushUnsubscribeCreateResponse = None


class ListNotificationUserQuery(WireModel):
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    hasSeenAt: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    highPriority: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    languageCode: Literal["el", "en"] = "el"
    notification: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    notification_Category: Opt[str] = MISSING
    notification_ExpiresAfter: Opt[IsoDateTime] = MISSING
    notification_ExpiresBefore: Opt[IsoDateTime] = MISSING
    notification_IsExpired: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    notification_Kind: Opt[str] = MISSING
    notification_Link: Opt[str] = MISSING
    notification_Message: Opt[str] = MISSING
    notification_Priority: Opt[str] = MISSING
    notification_Title: Opt[str] = MISSING
    notification_Type: Opt[str] = MISSING
    notificationIds: Opt[str] = MISSING
    notificationKind: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|user|\-user|user_Email|\-user_Email|user_FirstName|\-user_FirstName|user_LastName|\-user_LastName|notification|\-notification|notification_Kind|\-notification_Kind|notification_Category|\-notification_Category|notification_Priority|\-notification_Priority|notification_CreatedAt|\-notification_CreatedAt|seen|\-seen|seenAt|\-seenAt|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|user|\-user|user_Email|\-user_Email|user_FirstName|\-user_FirstName|user_LastName|\-user_LastName|notification|\-notification|notification_Kind|\-notification_Kind|notification_Category|\-notification_Category|notification_Priority|\-notification_Priority|notification_CreatedAt|\-notification_CreatedAt|seen|\-seen|seenAt|\-seenAt|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    recentNotifications: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    search: Opt[str] = MISSING
    seen: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    seenAfter: Opt[IsoDateTime] = MISSING
    seenAt_Date: Opt[IsoDate] = MISSING
    seenAt_Gte: Opt[IsoDateTime] = MISSING
    seenAt_Lte: Opt[IsoDateTime] = MISSING
    seenBefore: Opt[IsoDateTime] = MISSING
    seenOnly: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    unseenOnly: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    user_Email: Opt[str] = MISSING
    user_FirstName: Opt[str] = MISSING
    user_IsActive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    user_IsStaff: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    user_LastName: Opt[str] = MISSING
    userIds: Opt[str] = MISSING
    uuid: Opt[Uuid] = MISSING


ListNotificationUserResponse = PaginatedNotificationUserList


class RetrieveNotificationUserPath(WireModel):
    id: str


class RetrieveNotificationUserQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveNotificationUserResponse = NotificationUserDetail
UpdateNotificationUserBody = NotificationUserWriteRequest


class UpdateNotificationUserPath(WireModel):
    id: str


class UpdateNotificationUserQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateNotificationUserResponse = NotificationUserDetail
PartialUpdateNotificationUserBody = PatchedNotificationUserWriteRequest


class PartialUpdateNotificationUserPath(WireModel):
    id: str


class PartialUpdateNotificationUserQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateNotificationUserResponse = NotificationUserDetail


class DestroyNotificationUserPath(WireModel):
    id: str


DestroyNotificationUserResponse = None
MarkAllNotificationUsersAsSeenResponse = NotificationSuccessResponse
MarkAllNotificationUsersAsUnseenResponse = NotificationSuccessResponse
MarkNotificationUsersAsSeenBody = NotificationUserActionRequest
MarkNotificationUsersAsSeenResponse = NotificationSuccessResponse
MarkNotificationUsersAsUnseenBody = NotificationUserActionRequest
MarkNotificationUsersAsUnseenResponse = NotificationSuccessResponse
GetNotificationUserUnseenCountResponse = NotificationCountResponse


class ListOrderQuery(WireModel):
    activeOrders: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    amountDue_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    amountDue_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    amountDueMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    amountDueMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    city: Opt[str] = MISSING
    city_Icontains: Opt[str] = MISSING
    country: Opt[str] = MISSING
    country_Alpha2: Opt[str] = MISSING
    country_Name: Opt[str] = MISSING
    countryIds: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    customerNotes: Opt[str] = MISSING
    customerNotes_Icontains: Opt[str] = MISSING
    documentType: Opt[str] = MISSING
    email: Opt[str] = MISSING
    email_Icontains: Opt[str] = MISSING
    finalOrders: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    firstName: Opt[str] = MISSING
    firstName_Icontains: Opt[str] = MISSING
    floor: Opt[str] = MISSING
    hasCustomerNotes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasPaymentId: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasStatusUpdatedAt: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasTracking: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasUser: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isCanceled: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isCompleted: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isPaid: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    lastName: Opt[str] = MISSING
    lastName_Icontains: Opt[str] = MISSING
    locationType: Opt[str] = MISSING
    needsProcessing: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|status|\-status|statusUpdatedAt|\-statusUpdatedAt|amountDue|\-amountDue|shippingPrice|\-shippingPrice|paymentStatus|\-paymentStatus|user_FirstName|\-user_FirstName|user_LastName|\-user_LastName)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|status|\-status|statusUpdatedAt|\-statusUpdatedAt|amountDue|\-amountDue|shippingPrice|\-shippingPrice|paymentStatus|\-paymentStatus|user_FirstName|\-user_FirstName|user_LastName|\-user_LastName))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    payWay: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    payWay_Key: Opt[str] = MISSING
    paymentId: Opt[str] = MISSING
    paymentId_Icontains: Opt[str] = MISSING
    paymentMethod: Opt[str] = MISSING
    paymentMethod_Icontains: Opt[str] = MISSING
    paymentStatus: Opt[
        Literal["CANCELED", "COMPLETED", "FAILED", "PARTIALLY_REFUNDED", "PENDING", "PROCESSING", "REFUNDED"]
    ] = MISSING
    paymentStatus_In: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    phone: Opt[str] = MISSING
    phone_Icontains: Opt[str] = MISSING
    recentOrders: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    region: Opt[str] = MISSING
    region_Name: Opt[str] = MISSING
    search: Opt[str] = MISSING
    shippingCarrier: Opt[str] = MISSING
    shippingCarrier_Icontains: Opt[str] = MISSING
    shippingPrice_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    shippingPrice_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    shippingPriceMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    shippingPriceMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    source: Opt[str] = MISSING
    sourceType: Opt[Literal["agent", "campaign", "direct", "paid", "referral", "search", "social"]] = MISSING
    status: Opt[
        Literal["CANCELED", "COMPLETED", "DELIVERED", "PENDING", "PROCESSING", "REFUNDED", "RETURNED", "SHIPPED"]
    ] = MISSING
    status_In: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    statusList: Opt[str] = MISSING
    statusUpdatedAfter: Opt[IsoDateTime] = MISSING
    statusUpdatedAt_Date: Opt[IsoDate] = MISSING
    statusUpdatedAt_Gte: Opt[IsoDateTime] = MISSING
    statusUpdatedAt_Lte: Opt[IsoDateTime] = MISSING
    statusUpdatedBefore: Opt[IsoDateTime] = MISSING
    street: Opt[str] = MISSING
    street_Icontains: Opt[str] = MISSING
    streetNumber: Opt[str] = MISSING
    streetNumber_Icontains: Opt[str] = MISSING
    trackingNumber: Opt[str] = MISSING
    trackingNumber_Icontains: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    user_Email: Opt[str] = MISSING
    user_FirstName: Opt[str] = MISSING
    user_IsActive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    user_LastName: Opt[str] = MISSING
    userIds: Opt[str] = MISSING
    uuid: Opt[Uuid] = MISSING
    zipcode: Opt[str] = MISSING


ListOrderResponse = PaginatedOrderList


class OrderCreateFromCartRequestWritable(WireModel):
    """As a request sends it."""

    boxnowLockerId: Opt[Annotated[str, Field(max_length=64)]] = MISSING
    acsStationExternalId: Opt[Annotated[str, Field(max_length=32)]] = MISSING
    acsStationBranch: Opt[Annotated[str, Field(max_length=32)]] = MISSING
    legalDocuments: list[ShownLegalDocumentRequest]
    payWayId: int
    firstName: Annotated[str, Field(min_length=1, max_length=150)]
    lastName: Annotated[str, Field(min_length=1, max_length=150)]
    email: Annotated[Email, Field(min_length=1)]
    street: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    streetNumber: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    addressLine2: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    city: Opt[Annotated[str, Field(max_length=100)]] = MISSING
    zipcode: Opt[Annotated[str, Field(max_length=20)]] = MISSING
    countryId: Annotated[str, Field(min_length=1)]
    regionId: Opt[str | None] = MISSING
    phone: Annotated[str, Field(min_length=1)]
    customerNotes: Opt[Annotated[str, Field(max_length=500)]] = MISSING
    floor: Opt[FloorEnum | BlankEnum] = MISSING
    locationType: Opt[LocationTypeEnum | BlankEnum] = MISSING
    billingVatId: Opt[Annotated[str, Field(max_length=12)]] = MISSING
    billingCountry: Opt[Annotated[str, Field(max_length=2)]] = MISSING
    documentType: Opt[OrderCreateDocumentType] = MISSING
    billingCompanyName: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    billingTaxOffice: Opt[Annotated[str, Field(max_length=100)]] = MISSING
    billingActivity: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    billingStreet: Opt[Annotated[str, Field(max_length=255)]] = MISSING
    billingStreetNumber: Opt[Annotated[str, Field(max_length=50)]] = MISSING
    billingCity: Opt[Annotated[str, Field(max_length=100)]] = MISSING
    billingZipcode: Opt[Annotated[str, Field(max_length=20)]] = MISSING
    loyaltyPointsToRedeem: Opt[Annotated[int, Field(ge=0)] | None] = MISSING
    giftCardCodes: Opt[Annotated[list[Annotated[str, Field(min_length=1, max_length=32)]], Field(max_length=3)]] = (
        MISSING
    )
    shippingProviderCode: Opt[
        Annotated[str, Field(max_length=32, pattern=r"^[-a-zA-Z0-9_]+$")] | Annotated[str, Field(max_length=0)]
    ] = MISSING
    shippingKind: Opt[ShippingKind] = MISSING
    acsChargeType: Opt[AcsChargeType] = MISSING
    acsItemQuantity: Opt[Annotated[int, Field(ge=1, le=20)]] = MISSING
    expectedTotal: ExpectedTotalRequest
    expectedCartDigest: Annotated[str, Field(min_length=1, max_length=64)]
    meta: Opt[dict[str, Any] | None] = MISSING
    ga4: Opt[Ga4ContextRequest] = MISSING
    googleAds: Opt[GoogleAdsContextRequest] = MISSING
    agentCheckout: Opt[Uuid] = MISSING
    attribution: Opt[OrderAttributionInputRequest] = MISSING
    termsAccepted: bool
    marketingOptOut: bool = False


CreateOrderBody = OrderCreateFromCartRequestWritable


class CreateOrderQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


class CreateOrderHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")


CreateOrderResponse = OrderDetail


class ListOrderItemQuery(WireModel):
    bulkItems: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    hasNotes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasRefundedQuantity: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    highValueItems: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isFullyRefunded: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isPartiallyRefunded: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isRefunded: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    notes: Opt[str] = MISSING
    notes_Icontains: Opt[str] = MISSING
    order: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    order_Country: Opt[str] = MISSING
    order_Email: Opt[str] = MISSING
    order_FirstName: Opt[str] = MISSING
    order_LastName: Opt[str] = MISSING
    order_PaymentStatus: Opt[
        Literal["CANCELED", "COMPLETED", "FAILED", "PARTIALLY_REFUNDED", "PENDING", "PROCESSING", "REFUNDED"]
    ] = MISSING
    order_Region: Opt[str] = MISSING
    order_Status: Opt[
        Literal["CANCELED", "COMPLETED", "DELIVERED", "PENDING", "PROCESSING", "REFUNDED", "RETURNED", "SHIPPED"]
    ] = MISSING
    order_User: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    order_User_Email: Opt[str] = MISSING
    orderIds: Opt[str] = MISSING
    orderStatuses: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|quantity|\-quantity|price|\-price|sortOrder|\-sortOrder)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|quantity|\-quantity|price|\-price|sortOrder|\-sortOrder))*$"
            ),
        ]
    ] = MISSING
    originalQuantity: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    originalQuantity_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    originalQuantity_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    originalQuantityMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    originalQuantityMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    price: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    price_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    price_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    priceExact: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    priceMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    priceMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    product: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    product_Active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    product_Category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    product_Category_Name: Opt[str] = MISSING
    product_Name: Opt[str] = MISSING
    product_Sku: Opt[str] = MISSING
    productIds: Opt[str] = MISSING
    quantity: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    quantity_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    quantity_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    quantityExact: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    quantityMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    quantityMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    recentItems: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    refundedQuantity: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    refundedQuantity_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    refundedQuantity_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    refundedQuantityMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    refundedQuantityMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListOrderItemResponse = PaginatedOrderItemList


class RetrieveOrderItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveOrderItemQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveOrderItemResponse = OrderItemDetail
RestockOrderItemBody = OrderItemRestockRequest


class RestockOrderItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


RestockOrderItemResponse = OrderItemRestockResponse


class RetrieveOrderPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveOrderQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveOrderResponse = OrderDetail
UpdateOrderBody = OrderWriteRequest


class UpdateOrderPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateOrderQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateOrderResponse = OrderDetail
PartialUpdateOrderBody = PatchedOrderWriteRequest


class PartialUpdateOrderPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateOrderQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateOrderResponse = OrderDetail
AddOrderTrackingBody = AddTrackingRequest


class AddOrderTrackingPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


AddOrderTrackingResponse = OrderDetail
CancelOrderBody = CancelOrderRequestRequest


class CancelOrderPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class CancelOrderQuery(WireModel):
    uuid: Opt[Uuid] = MISSING


CancelOrderResponse = OrderDetail
CreateOrderCheckoutSessionBody = CreateCheckoutSessionRequestRequest


class CreateOrderCheckoutSessionPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class CreateOrderCheckoutSessionQuery(WireModel):
    uuid: Opt[Uuid] = MISSING


CreateOrderCheckoutSessionResponse = CreateCheckoutSessionResponse


class RetrieveOrderInvoicePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveOrderInvoiceQuery(WireModel):
    uuid: Opt[Uuid] = MISSING


RetrieveOrderInvoiceResponse = InvoiceDownloadResponse


class DownloadOrderInvoicePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class DownloadOrderInvoiceQuery(WireModel):
    uuid: Opt[Uuid] = MISSING


DownloadOrderInvoiceResponse = str


class GetOrderPaymentStatusPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetOrderPaymentStatusQuery(WireModel):
    uuid: Opt[Uuid] = MISSING


GetOrderPaymentStatusResponse = PaymentStatusResponse


class ReorderOrderPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ReorderOrderResponse = ReorderResponse
CancelShipmentForOrderBody = ShipmentCancelRequestRequest


class CancelShipmentForOrderPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


CancelShipmentForOrderResponse = OrderDetail


class GetShipmentLabelForOrderPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


GetShipmentLabelForOrderResponse = str


class DownloadOrderSpecimenReceiptPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class DownloadOrderSpecimenReceiptQuery(WireModel):
    uuid: Opt[Uuid] = MISSING


DownloadOrderSpecimenReceiptResponse = str
UpdateOrderStatusBody = UpdateStatusRequest


class UpdateOrderStatusPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


UpdateOrderStatusResponse = OrderDetail


class RetrieveOrderWithdrawalEligibilityPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


RetrieveOrderWithdrawalEligibilityResponse = OrderWithdrawalEligibility


class ListOrderWithdrawalsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ListOrderWithdrawalsResponse = list[OrderWithdrawal]
LookupOrderBody = OrderLookupRequest


class LookupOrderHeaders(WireModel):
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


LookupOrderResponse = OrderTracking


class ListMyOrdersQuery(WireModel):
    activeOrders: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    amountDue_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    amountDue_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    amountDueMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    amountDueMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    city: Opt[str] = MISSING
    city_Icontains: Opt[str] = MISSING
    country: Opt[str] = MISSING
    country_Alpha2: Opt[str] = MISSING
    country_Name: Opt[str] = MISSING
    countryIds: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    customerNotes: Opt[str] = MISSING
    customerNotes_Icontains: Opt[str] = MISSING
    documentType: Opt[str] = MISSING
    email: Opt[str] = MISSING
    email_Icontains: Opt[str] = MISSING
    finalOrders: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    firstName: Opt[str] = MISSING
    firstName_Icontains: Opt[str] = MISSING
    floor: Opt[str] = MISSING
    hasCustomerNotes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasPaymentId: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasStatusUpdatedAt: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasTracking: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasUser: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isCanceled: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isCompleted: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isPaid: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    lastName: Opt[str] = MISSING
    lastName_Icontains: Opt[str] = MISSING
    locationType: Opt[str] = MISSING
    needsProcessing: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|status|\-status|statusUpdatedAt|\-statusUpdatedAt|amountDue|\-amountDue|shippingPrice|\-shippingPrice|paymentStatus|\-paymentStatus|user_FirstName|\-user_FirstName|user_LastName|\-user_LastName)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|status|\-status|statusUpdatedAt|\-statusUpdatedAt|amountDue|\-amountDue|shippingPrice|\-shippingPrice|paymentStatus|\-paymentStatus|user_FirstName|\-user_FirstName|user_LastName|\-user_LastName))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    payWay: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    payWay_Key: Opt[str] = MISSING
    paymentId: Opt[str] = MISSING
    paymentId_Icontains: Opt[str] = MISSING
    paymentMethod: Opt[str] = MISSING
    paymentMethod_Icontains: Opt[str] = MISSING
    paymentStatus: Opt[
        Literal["CANCELED", "COMPLETED", "FAILED", "PARTIALLY_REFUNDED", "PENDING", "PROCESSING", "REFUNDED"]
    ] = MISSING
    paymentStatus_In: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    phone: Opt[str] = MISSING
    phone_Icontains: Opt[str] = MISSING
    recentOrders: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    region: Opt[str] = MISSING
    region_Name: Opt[str] = MISSING
    search: Opt[str] = MISSING
    shippingCarrier: Opt[str] = MISSING
    shippingCarrier_Icontains: Opt[str] = MISSING
    shippingPrice_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    shippingPrice_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    shippingPriceMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    shippingPriceMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    source: Opt[str] = MISSING
    sourceType: Opt[Literal["agent", "campaign", "direct", "paid", "referral", "search", "social"]] = MISSING
    status: Opt[
        Literal["CANCELED", "COMPLETED", "DELIVERED", "PENDING", "PROCESSING", "REFUNDED", "RETURNED", "SHIPPED"]
    ] = MISSING
    status_In: Opt[Annotated[str | list[str], Field(union_mode="left_to_right")]] = MISSING
    statusList: Opt[str] = MISSING
    statusUpdatedAfter: Opt[IsoDateTime] = MISSING
    statusUpdatedAt_Date: Opt[IsoDate] = MISSING
    statusUpdatedAt_Gte: Opt[IsoDateTime] = MISSING
    statusUpdatedAt_Lte: Opt[IsoDateTime] = MISSING
    statusUpdatedBefore: Opt[IsoDateTime] = MISSING
    street: Opt[str] = MISSING
    street_Icontains: Opt[str] = MISSING
    streetNumber: Opt[str] = MISSING
    streetNumber_Icontains: Opt[str] = MISSING
    trackingNumber: Opt[str] = MISSING
    trackingNumber_Icontains: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    user_Email: Opt[str] = MISSING
    user_FirstName: Opt[str] = MISSING
    user_IsActive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    user_LastName: Opt[str] = MISSING
    userIds: Opt[str] = MISSING
    uuid: Opt[Uuid] = MISSING
    zipcode: Opt[str] = MISSING


ListMyOrdersResponse = PaginatedOrderList


class RetrieveOrderByUuidPath(WireModel):
    uuid: Uuid


RetrieveOrderByUuidResponse = OrderDetail


class VivaReturnLookupQuery(WireModel):
    s: Opt[str] = MISSING
    t: Opt[str] = MISSING


CreateOrderWithdrawalBody = OrderWithdrawalCreateRequest
CreateOrderWithdrawalResponse = OrderWithdrawal
LookupOrderWithdrawalBody = OrderWithdrawalLookupRequest
LookupOrderWithdrawalResponse = OrderWithdrawalEligibility


class ListPayWayQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    cost_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    cost_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    costMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    costMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    country: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    description: Opt[str] = MISSING
    freeThreshold_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    freeThreshold_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    freeThresholdMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    freeThresholdMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    hasIcon: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    key: Opt[
        Literal[
            "APPLE_PAY",
            "BANK_TRANSFER",
            "BOX_NOW_PAY_ON_THE_GO",
            "CREDIT_CARD",
            "GOOGLE_PAY",
            "PAY_ON_DELIVERY",
            "PAY_ON_STORE",
            "PAY_PAL",
            "STRIPE",
            "VIVA_WALLET",
        ]
    ] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|cost|\-cost|freeThreshold|\-freeThreshold|providerCode|\-providerCode|sortOrder|\-sortOrder)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|cost|\-cost|freeThreshold|\-freeThreshold|providerCode|\-providerCode|sortOrder|\-sortOrder))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    providerCode: Opt[str] = MISSING
    providerCode_Icontains: Opt[str] = MISSING
    search: Opt[str] = MISSING
    settlement: Opt[Literal["carrier_terminal", "courier_cash", "offline_transfer", "online"]] = MISSING
    shippingKind: Opt[str] = MISSING
    shippingProviderCode: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListPayWayResponse = PaginatedPayWayList
CreatePayWayBody = PayWayWriteRequest


class CreatePayWayQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreatePayWayResponse = PayWay


class RetrievePayWayPath(WireModel):
    id: str


class RetrievePayWayQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrievePayWayResponse = PayWay
UpdatePayWayBody = PayWayWriteRequest


class UpdatePayWayPath(WireModel):
    id: str


class UpdatePayWayQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdatePayWayResponse = PayWay
PartialUpdatePayWayBody = PatchedPayWayWriteRequest


class PartialUpdatePayWayPath(WireModel):
    id: str


class PartialUpdatePayWayQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdatePayWayResponse = PayWay


class DestroyPayWayPath(WireModel):
    id: str


DestroyPayWayResponse = None


class ListProductQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    attribute: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    attribute_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    attributeValue: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    attributeValue_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    brand: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    category: Opt[str] = MISSING
    categoryId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    deletedAt_Date: Opt[IsoDate] = MISSING
    deletedAt_Gte: Opt[IsoDateTime] = MISSING
    deletedAt_Lte: Opt[IsoDateTime] = MISSING
    discountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    discountPercent_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    discountPercent_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    hasDiscount: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    inStock: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isDeleted: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    maxDiscount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxDiscountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxEffectivePrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxPrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxReviewAverage: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxStock: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxWeight: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    metadataContains: Opt[str] = MISSING
    metadataHasAnyKeys: Opt[str] = MISSING
    metadataHasKey: Opt[str] = MISSING
    metadataHasKeys: Opt[str] = MISSING
    minAnnouncedDiscountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minDiscount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minDiscountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minEffectivePrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minPrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minReviewAverage: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minStock: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    minWeight: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    onOffer: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:price|\-price|effectivePrice|\-effectivePrice|createdAt|\-createdAt|active|\-active|availabilityPriority|\-availabilityPriority|viewCount|\-viewCount|stock|\-stock|likesCount|\-likesCount|reviewAverage|\-reviewAverage|discountPercent|\-discountPercent|announcedDiscountPercent|\-announcedDiscountPercent)(?:,(?:price|\-price|effectivePrice|\-effectivePrice|createdAt|\-createdAt|active|\-active|availabilityPriority|\-availabilityPriority|viewCount|\-viewCount|stock|\-stock|likesCount|\-likesCount|reviewAverage|\-reviewAverage|discountPercent|\-discountPercent|announcedDiscountPercent|\-announcedDiscountPercent))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    price: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    price_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    price_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    privateMetadataHasKey: Opt[str] = MISSING
    search: Opt[str] = MISSING
    sku: Opt[str] = MISSING
    sku_Icontains: Opt[str] = MISSING
    stock: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    stock_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    stock_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    weight: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    weight_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    weight_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING


ListProductResponse = PaginatedProductCardList
CreateProductBody = ProductWriteRequest


class CreateProductQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateProductResponse = ProductRetrieve


class RetrieveProductPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveProductQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveProductResponse = ProductRetrieve
UpdateProductBody = ProductWriteRequest


class UpdateProductPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateProductQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateProductResponse = ProductRetrieve
PartialUpdateProductBody = PatchedProductWriteRequest


class PartialUpdateProductPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateProductQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateProductResponse = ProductRetrieve


class DestroyProductPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyProductResponse = None


class ListProductImagesPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListProductImagesQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"
    search: Opt[str] = MISSING


ListProductImagesResponse = list[ProductImage]


class ListProductPriceHistoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ListProductPriceHistoryResponse = ProductPriceHistory


class ListProductReviewsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListProductReviewsQuery(WireModel):
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|userId|\-userId|productId|\-productId|rate|\-rate|status|\-status|isPublished|\-isPublished|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt)(?:,(?:id|\-id|userId|\-userId|productId|\-productId|rate|\-rate|status|\-status|isPublished|\-isPublished|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListProductReviewsResponse = PaginatedProductReviewList


class ListProductTagsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListProductTagsQuery(WireModel):
    search: Opt[str] = MISSING


ListProductTagsResponse = list[Tag]


class IncrementProductViewsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


IncrementProductViewsResponse = None


class ListProductVariantsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListProductVariantsQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


ListProductVariantsResponse = ProductVariantsResponse


class ListProductAlertQuery(WireModel):
    cursor: Opt[str] = MISSING
    isActive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    kind: Opt[Literal["price_drop", "restock"]] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|notifiedAt|\-notifiedAt)(?:,(?:id|\-id|createdAt|\-createdAt|notifiedAt|\-notifiedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    product: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING


ListProductAlertResponse = PaginatedProductAlertList
CreateProductAlertBody = ProductAlertRequest


class CreateProductAlertQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateProductAlertResponse = Annotated[ProductAlert | Detail, Field(union_mode="left_to_right")]


class RetrieveProductAlertPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveProductAlertQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveProductAlertResponse = ProductAlert


class DestroyProductAlertPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyProductAlertResponse = None


class ConfirmProductAlertByTokenPath(WireModel):
    token: str


ConfirmProductAlertByTokenResponse = ConfirmProductAlertResponse


class ListAttributeQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    hasValues: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    languageCode: Literal["el", "en"] = "el"
    name: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|sortOrder|\-sortOrder|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|sortOrder|\-sortOrder|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListAttributeResponse = PaginatedAttributeList


class CreateAttributeQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateAttributeResponse = Attribute


class RetrieveAttributePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveAttributeQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveAttributeResponse = Attribute


class UpdateAttributePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateAttributeQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateAttributeResponse = Attribute


class PartialUpdateAttributePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateAttributeQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateAttributeResponse = Attribute


class DestroyAttributePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyAttributeResponse = None


class ListAttributeValueQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    attribute: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    attribute_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|attribute|\-attribute|sortOrder|\-sortOrder|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|attribute|\-attribute|sortOrder|\-sortOrder|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    value: Opt[str] = MISSING


ListAttributeValueResponse = PaginatedAttributeValueList


class CreateAttributeValueQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateAttributeValueResponse = AttributeValue


class RetrieveAttributeValuePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveAttributeValueQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveAttributeValueResponse = AttributeValue


class UpdateAttributeValuePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateAttributeValueQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateAttributeValueResponse = AttributeValue


class PartialUpdateAttributeValuePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateAttributeValueQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateAttributeValueResponse = AttributeValue


class DestroyAttributeValuePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyAttributeValueResponse = None


class ListBrandQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[Annotated[str, Field(pattern=r"^(?:id|\-id|name|\-name)(?:,(?:id|\-id|name|\-name))*$")]] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListBrandResponse = PaginatedBrandList


class RetrieveBrandPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveBrandQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveBrandResponse = Brand
ListAllBrandResponse = list[Brand]


class ListProductCategoryQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    ancestorOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    descendantOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    hasChildren: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasProducts: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isLeaf: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isRoot: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    level: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    level_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxLevel: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxProductCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLevel: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    minProductCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|sortOrder|\-sortOrder|level|\-level|lft|\-lft|rght|\-rght|treeId|\-treeId|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|sortOrder|\-sortOrder|level|\-level|lft|\-lft|rght|\-rght|treeId|\-treeId|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    parent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    parentSlug: Opt[str] = MISSING
    search: Opt[str] = MISSING
    siblingOf: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListProductCategoryResponse = PaginatedProductCategoryList
CreateProductCategoryBody = ProductCategoryWriteRequest


class CreateProductCategoryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateProductCategoryResponse = ProductCategoryDetail


class RetrieveProductCategoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveProductCategoryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveProductCategoryResponse = ProductCategoryDetail
UpdateProductCategoryBody = ProductCategoryWriteRequest


class UpdateProductCategoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateProductCategoryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateProductCategoryResponse = ProductCategoryDetail
PartialUpdateProductCategoryBody = PatchedProductCategoryWriteRequest


class PartialUpdateProductCategoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateProductCategoryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateProductCategoryResponse = ProductCategoryDetail


class DestroyProductCategoryPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyProductCategoryResponse = None
ListAllProductCategoryResponse = list[ProductCategory]


class ListProductCategoryImageQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    cursor: Opt[str] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    imageType: Opt[
        Literal[
            "BACKGROUND", "BANNER", "FEATURE", "GALLERY", "HERO", "ICON", "MAIN", "PROMOTIONAL", "SEASONAL", "THUMBNAIL"
        ]
    ] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:createdAt|\-createdAt|imageType|\-imageType|sortOrder|\-sortOrder)(?:,(?:createdAt|\-createdAt|imageType|\-imageType|sortOrder|\-sortOrder))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListProductCategoryImageResponse = PaginatedProductCategoryImageList
CreateProductCategoryImageBody = ProductCategoryImageWriteRequest


class CreateProductCategoryImageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateProductCategoryImageResponse = ProductCategoryImageDetail


class RetrieveProductCategoryImagePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveProductCategoryImageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveProductCategoryImageResponse = ProductCategoryImageDetail
UpdateProductCategoryImageBody = ProductCategoryImageWriteRequest


class UpdateProductCategoryImagePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateProductCategoryImageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateProductCategoryImageResponse = ProductCategoryImageDetail
PartialUpdateProductCategoryImageBody = PatchedProductCategoryImageWriteRequest


class PartialUpdateProductCategoryImagePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateProductCategoryImageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateProductCategoryImageResponse = ProductCategoryImageDetail


class DestroyProductCategoryImagePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyProductCategoryImageResponse = None
BulkUpdateProductCategoryImagesBody = PatchedProductCategoryImageBulkUpdateRequest
BulkUpdateProductCategoryImagesResponse = ProductCategoryImageBulkResponse


class GetProductCategoryImagesByCategoryQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    imageType: Opt[
        Literal[
            "BACKGROUND", "BANNER", "FEATURE", "GALLERY", "HERO", "ICON", "MAIN", "PROMOTIONAL", "SEASONAL", "THUMBNAIL"
        ]
    ] = MISSING
    languageCode: Literal["el", "en"] = "el"
    search: Opt[str] = MISSING


GetProductCategoryImagesByCategoryResponse = list[ProductCategoryImage]


class GetProductCategoryImagesByTypeQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    category: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    imageType: Opt[
        Literal[
            "BACKGROUND", "BANNER", "FEATURE", "GALLERY", "HERO", "ICON", "MAIN", "PROMOTIONAL", "SEASONAL", "THUMBNAIL"
        ]
    ] = MISSING
    languageCode: Literal["el", "en"] = "el"
    search: Opt[str] = MISSING


GetProductCategoryImagesByTypeResponse = list[ProductCategoryImage]


class ListProductFavouriteQuery(WireModel):
    createdAfter: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|userId|\-userId|productId|\-productId|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|userId|\-userId|productId|\-productId|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    product: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    productId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    userId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    uuid: Opt[Uuid] = MISSING


ListProductFavouriteResponse = PaginatedProductFavouriteList
CreateProductFavouriteBody = ProductFavouriteWriteRequest


class CreateProductFavouriteQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateProductFavouriteResponse = ProductFavouriteWrite


class RetrieveProductFavouritePath(WireModel):
    id: str


class RetrieveProductFavouriteQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveProductFavouriteResponse = ProductFavouriteDetail
UpdateProductFavouriteBody = ProductFavouriteWriteRequest


class UpdateProductFavouritePath(WireModel):
    id: str


class UpdateProductFavouriteQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateProductFavouriteResponse = ProductFavouriteWrite
PartialUpdateProductFavouriteBody = PatchedProductFavouriteWriteRequest


class PartialUpdateProductFavouritePath(WireModel):
    id: str


class PartialUpdateProductFavouriteQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateProductFavouriteResponse = ProductFavouriteWrite


class DestroyProductFavouritePath(WireModel):
    id: str


DestroyProductFavouriteResponse = None


class GetProductFavouriteProductPath(WireModel):
    id: str


GetProductFavouriteProductResponse = ProductDetailResponse
GetProductFavouritesByProductsBody = ProductFavouriteByProductsRequestRequest


class GetProductFavouritesByProductsQuery(WireModel):
    createdAfter: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    product: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    productId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    userId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    uuid: Opt[Uuid] = MISSING


GetProductFavouritesByProductsResponse = list[ProductFavouriteByProductsResponse]


class ListProductFeedQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    attribute: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    attribute_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    attributeValue: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    attributeValue_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    brand: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    category: Opt[str] = MISSING
    categoryId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    deletedAt_Date: Opt[IsoDate] = MISSING
    deletedAt_Gte: Opt[IsoDateTime] = MISSING
    deletedAt_Lte: Opt[IsoDateTime] = MISSING
    discountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    discountPercent_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    discountPercent_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    hasDiscount: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    inStock: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isDeleted: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    maxDiscount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxDiscountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxEffectivePrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxPrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxReviewAverage: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    maxStock: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    maxWeight: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    metadataContains: Opt[str] = MISSING
    metadataHasAnyKeys: Opt[str] = MISSING
    metadataHasKey: Opt[str] = MISSING
    metadataHasKeys: Opt[str] = MISSING
    minAnnouncedDiscountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minDiscount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minDiscountPercent: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minEffectivePrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minLikes: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minPrice: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minReviewAverage: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minStock: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    minViewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    minWeight: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    onOffer: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:price|\-price|effectivePrice|\-effectivePrice|createdAt|\-createdAt|active|\-active|availabilityPriority|\-availabilityPriority|viewCount|\-viewCount|stock|\-stock|likesCount|\-likesCount|reviewAverage|\-reviewAverage|discountPercent|\-discountPercent|announcedDiscountPercent|\-announcedDiscountPercent)(?:,(?:price|\-price|effectivePrice|\-effectivePrice|createdAt|\-createdAt|active|\-active|availabilityPriority|\-availabilityPriority|viewCount|\-viewCount|stock|\-stock|likesCount|\-likesCount|reviewAverage|\-reviewAverage|discountPercent|\-discountPercent|announcedDiscountPercent|\-announcedDiscountPercent))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    price: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    price_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    price_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    privateMetadataHasKey: Opt[str] = MISSING
    search: Opt[str] = MISSING
    sku: Opt[str] = MISSING
    sku_Icontains: Opt[str] = MISSING
    stock: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    stock_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    stock_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    tags: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    viewCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    viewCount_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    weight: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    weight_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    weight_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING


ListProductFeedResponse = PaginatedProductFeedList


class ListProductImageQuery(WireModel):
    createdAt: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isMain: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|isMain|\-isMain|sortOrder|\-sortOrder)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|isMain|\-isMain|sortOrder|\-sortOrder))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    product: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAt: Opt[IsoDateTime] = MISSING


ListProductImageResponse = PaginatedProductImageList
CreateProductImageBody = ProductImageWriteRequest


class CreateProductImageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateProductImageResponse = ProductImageDetail


class RetrieveProductImagePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveProductImageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveProductImageResponse = ProductImageDetail
UpdateProductImageBody = ProductImageWriteRequest


class UpdateProductImagePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateProductImageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateProductImageResponse = ProductImageDetail
PartialUpdateProductImageBody = PatchedProductImageWriteRequest


class PartialUpdateProductImagePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateProductImageQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateProductImageResponse = ProductImageDetail


class DestroyProductImagePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyProductImageResponse = None


class ListProductReviewQuery(WireModel):
    comment: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    currentlyPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    cursor: Opt[str] = MISSING
    hasComment: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    isPublished: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    maxRate: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    minRate: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|userId|\-userId|productId|\-productId|rate|\-rate|status|\-status|isPublished|\-isPublished|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt)(?:,(?:id|\-id|userId|\-userId|productId|\-productId|rate|\-rate|status|\-status|isPublished|\-isPublished|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    product: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    productActive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    productAvgRatingMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    productAvgRatingMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    productCategory: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    productId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    productName: Opt[str] = MISSING
    publishedAfter: Opt[IsoDateTime] = MISSING
    publishedAt_Date: Opt[IsoDate] = MISSING
    publishedAt_Gte: Opt[IsoDateTime] = MISSING
    publishedAt_Lte: Opt[IsoDateTime] = MISSING
    publishedBefore: Opt[IsoDateTime] = MISSING
    publishedRecentDays: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rate: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rate_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rate_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rateMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    rateMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    recentDays: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    status: Opt[Literal["FALSE", "NEW", "TRUE"]] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    user: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    userId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    userReviewCountMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    uuid: Opt[Uuid] = MISSING
    verifiedPurchase: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING


ListProductReviewResponse = PaginatedProductReviewList
CreateProductReviewBody = ProductReviewWriteRequest


class CreateProductReviewQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateProductReviewResponse = ProductReviewDetail


class RetrieveProductReviewPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveProductReviewQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveProductReviewResponse = ProductReviewDetail
UpdateProductReviewBody = ProductReviewWriteRequest


class UpdateProductReviewPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateProductReviewQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateProductReviewResponse = ProductReviewDetail
PartialUpdateProductReviewBody = PatchedProductReviewWriteRequest


class PartialUpdateProductReviewPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateProductReviewQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateProductReviewResponse = ProductReviewDetail


class DestroyProductReviewPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyProductReviewResponse = None


class GetProductReviewProductPath(WireModel):
    id: str


GetProductReviewProductResponse = Product


class GetUserProductReviewPath(WireModel):
    id: str


GetUserProductReviewResponse = ProductReviewDetail


class ListPublicPromotionsQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


ListPublicPromotionsResponse = list[PublicPromotion]


class ListProductPromotionsPath(WireModel):
    product_id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListProductPromotionsQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


ListProductPromotionsResponse = list[ProductPromotion]


class ApiV1RecommendationsRetrieveQuery(WireModel):
    exclude: Opt[str] = MISSING
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    seed: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    seeds: Opt[str] = MISSING
    surface: Literal["pdp", "cart", "out_of_stock", "empty_cart", "order_email"] = "pdp"


ApiV1RecommendationsRetrieveResponse = RecommendationResponse
ApiV1RecommendationsEventsCreateBody = RecommendationEventRequestRequest
ApiV1RecommendationsEventsCreateResponse = RecommendationEventResponse


class ApiV1RedirectsRetrieveResponseValue(WireModel):
    to: str
    permanent: bool


ApiV1RedirectsRetrieveResponse = dict[str, ApiV1RedirectsRetrieveResponseValue]


class ListRegionQuery(WireModel):
    alpha: Opt[str] = MISSING
    alpha_Icontains: Opt[str] = MISSING
    alphaExact: Opt[str] = MISSING
    country: Opt[str] = MISSING
    countryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    name: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:createdAt|\-createdAt|alpha|\-alpha|sortOrder|\-sortOrder)(?:,(?:createdAt|\-createdAt|alpha|\-alpha|sortOrder|\-sortOrder))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING
    shippable: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListRegionResponse = PaginatedRegionList
CreateRegionBody = RegionWriteRequest


class CreateRegionQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateRegionResponse = RegionDetail


class RetrieveRegionPath(WireModel):
    alpha: str


class RetrieveRegionQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveRegionResponse = RegionDetail
UpdateRegionBody = RegionWriteRequest


class UpdateRegionPath(WireModel):
    alpha: str


class UpdateRegionQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateRegionResponse = RegionDetail
PartialUpdateRegionBody = PatchedRegionWriteRequest


class PartialUpdateRegionPath(WireModel):
    alpha: str


class PartialUpdateRegionQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateRegionResponse = RegionDetail


class DestroyRegionPath(WireModel):
    alpha: str


DestroyRegionResponse = None


class ListRegionsByCountryPath(WireModel):
    alpha: str


class ListRegionsByCountryQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"
    shippable: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING


ListRegionsByCountryResponse = list[Region]


class ApiV1SearchAnalyticsRetrieveQuery(WireModel):
    contentType: Opt[str] = MISSING
    endDate: Opt[str] = MISSING
    startDate: Opt[str] = MISSING


ApiV1SearchAnalyticsRetrieveResponse = SearchAnalyticsResponse


class ApiV1SearchBlogPostRetrieveQuery(WireModel):
    languageCode: Opt[str] = MISSING
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    offset: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    query: str


ApiV1SearchBlogPostRetrieveResponse = BlogPostMeiliSearchResponse
ApiV1SearchClickCreateBody = SearchClickRequestRequest
ApiV1SearchClickCreateResponse = SearchClickResponse


class ApiV1SearchProductRetrieveQuery(WireModel):
    attributeValues: Opt[str] = MISSING
    brands: Opt[str] = MISSING
    categories: Opt[str] = MISSING
    facets: Opt[str] = MISSING
    inStock: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Opt[str] = MISSING
    likesMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    offset: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    onOffer: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    priceMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    priceMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    query: Opt[str] = MISSING
    scopeCategory: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sidebarFacets: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    sort: Opt[str] = MISSING
    viewsMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ApiV1SearchProductRetrieveResponse = ProductMeiliSearchResponse


class ListTrendingSearchesQuery(WireModel):
    contentType: Opt[str] = MISSING
    languageCode: Opt[str] = MISSING
    limit: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ListTrendingSearchesResponse = TrendingSearchResponse
ApiV1SettingsListResponse = list[Setting]


class ApiV1SettingsGetRetrieveQuery(WireModel):
    key: str


ApiV1SettingsGetRetrieveResponse = SettingDetail
ApiV1SettingsPublicRetrieveResponse = PublicSettings
ValidateAcsAddressBody = AcsAddressValidationRequestRequest
ValidateAcsAddressResponse = AcsAddressValidationResponse


class GetAcsPickupListManifestPath(WireModel):
    pickup_list_no: str


GetAcsPickupListManifestResponse = str
IssueAcsPickupListResponse = AcsPickupList | None
CancelAcsShipmentBody = ShipmentCancelRequestRequest


class CancelAcsShipmentPath(WireModel):
    voucher_no: str


CancelAcsShipmentResponse = AcsCancelResponse


class GetAcsLabelPath(WireModel):
    voucher_no: str


GetAcsLabelResponse = str


class GetAcsTrackingPath(WireModel):
    voucher_no: str


GetAcsTrackingResponse = AcsShipmentDetail


class ApiV1ShippingAcsStationsListQuery(WireModel):
    branch: Opt[str] = MISSING
    countryCode: Opt[str] = MISSING
    externalId: Opt[str] = MISSING
    ordering: Opt[str] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    postalCode: Opt[str] = MISSING
    search: Opt[str] = MISSING
    shopKind: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


ApiV1ShippingAcsStationsListResponse = PaginatedAcsStationList


class ApiV1ShippingAcsStationsRetrievePath(WireModel):
    uuid: Uuid


ApiV1ShippingAcsStationsRetrieveResponse = AcsStationDetail


class FindNearestAcsStationsQuery(WireModel):
    city: Opt[str] = MISSING
    countryCode: Opt[str] = MISSING
    postalCode: str
    shopKind: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


FindNearestAcsStationsResponse = list[AcsStation]


class ListBoxNowLockerQuery(WireModel):
    compartmentSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    countryCode: Opt[str] = MISSING
    cursor: Opt[str] = MISSING
    externalId: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:externalId|\-externalId|postalCode|\-postalCode|lastSyncedAt|\-lastSyncedAt|createdAt|\-createdAt)(?:,(?:externalId|\-externalId|postalCode|\-postalCode|lastSyncedAt|\-lastSyncedAt|createdAt|\-createdAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListBoxNowLockerResponse = PaginatedBoxNowLockerList


class RetrieveBoxNowLockerPath(WireModel):
    id: str


class RetrieveBoxNowLockerQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveBoxNowLockerResponse = BoxNowLockerDetail
NearestBoxNowLockerBody = BoxNowNearestLockerRequestRequest


class NearestBoxNowLockerHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


NearestBoxNowLockerResponse = BoxNowNearestLockerResponse
CancelBoxNowShipmentBody = ShipmentCancelRequestRequest


class CancelBoxNowShipmentPath(WireModel):
    parcel_id: str


CancelBoxNowShipmentResponse = BoxNowCancelResponse


class GetBoxNowLabelPath(WireModel):
    parcel_id: str


GetBoxNowLabelResponse = str


class GetCartShippingHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


GetCartShippingResponse = CartShipping


class GetFreeShippingInfoQuery(WireModel):
    countryCode: Opt[str] = MISSING
    currency: Opt[str] = MISSING


GetFreeShippingInfoResponse = FreeShippingInfo


class ListShippingOptionsQuery(WireModel):
    countryCode: str
    currency: Opt[str] = MISSING
    orderValueAmount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    regionId: Opt[str] = MISSING
    weightGrams: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


class ListShippingOptionsHeaders(WireModel):
    x_cart_id: Opt[Uuid] = Field(MISSING, alias="X-Cart-Id")
    x_cart_token: Opt[str] = Field(MISSING, alias="X-Cart-Token")


ListShippingOptionsResponse = list[ShippingOption]
GetShippingPolicyResponse = list[ShippingPolicyEntry]


class GetProductShippingPath(WireModel):
    product_id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


GetProductShippingResponse = ProductShipping


class ApiV1ShippingProvidersListQuery(WireModel):
    search: Opt[str] = MISSING


ApiV1ShippingProvidersListResponse = list[ShippingProvider]


class ListTagQuery(WireModel):
    active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    contentType: Opt[str] = MISSING
    contentType_AppLabel: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    hasLabel: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    hasUsage: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    label: Opt[str] = MISSING
    label_Exact: Opt[str] = MISSING
    label_Startswith: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    maxUsageCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    minUsageCount: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+(\.[0-9]+)?$")] | float] = MISSING
    objectId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|active|\-active|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|translations_Label|\-translations_Label|usageCount|\-usageCount)(?:,(?:id|\-id|active|\-active|createdAt|\-createdAt|updatedAt|\-updatedAt|sortOrder|\-sortOrder|translations_Label|\-translations_Label|usageCount|\-usageCount))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING
    sortOrder: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Gte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrder_Lte: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMax: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    sortOrderMin: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    translations_Label: Opt[str] = MISSING
    translations_Label_Icontains: Opt[str] = MISSING
    translations_Label_Istartswith: Opt[str] = MISSING
    unused: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListTagResponse = PaginatedTagList
CreateTagBody = TagWriteRequest


class CreateTagQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateTagResponse = TagDetail


class RetrieveTagPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveTagQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveTagResponse = TagDetail
UpdateTagBody = TagWriteRequest


class UpdateTagPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateTagQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateTagResponse = TagDetail
PartialUpdateTagBody = PatchedTagWriteRequest


class PartialUpdateTagPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateTagQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateTagResponse = TagDetail


class DestroyTagPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyTagResponse = None


class ListTaggedItemQuery(WireModel):
    contentType: Opt[str] = MISSING
    contentType_AppLabel: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    languageCode: Literal["el", "en"] = "el"
    objectId: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    objectId_In: Opt[
        Annotated[str | list[Annotated[int, Field(ge=0, le=2147483647)]], Field(union_mode="left_to_right")]
    ] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|objectId|\-objectId|tag_Translations_Label|\-tag_Translations_Label)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|objectId|\-objectId|tag_Translations_Label|\-tag_Translations_Label))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING
    tag: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    tag_Active: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    tag_Label: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListTaggedItemResponse = PaginatedTaggedItemList


class TaggedItemWriteRequestWritable(WireModel):
    """As a request sends it."""

    tagId: int
    contentType: int
    objectId: Annotated[int, Field(ge=0, le=2147483647)]


CreateTaggedItemBody = TaggedItemWriteRequestWritable


class CreateTaggedItemQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateTaggedItemResponse = TaggedItemDetail


class RetrieveTaggedItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveTaggedItemQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveTaggedItemResponse = TaggedItemDetail
UpdateTaggedItemBody = TaggedItemWriteRequestWritable


class UpdateTaggedItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateTaggedItemQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateTaggedItemResponse = TaggedItemDetail


class PatchedTaggedItemWriteRequestWritable(WireModel):
    """As a request sends it."""

    tagId: Opt[int] = MISSING
    contentType: Opt[int] = MISSING
    objectId: Opt[Annotated[int, Field(ge=0, le=2147483647)]] = MISSING


PartialUpdateTaggedItemBody = PatchedTaggedItemWriteRequestWritable


class PartialUpdateTaggedItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateTaggedItemQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateTaggedItemResponse = TaggedItemDetail


class DestroyTaggedItemPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyTaggedItemResponse = None


class ApiV1TenantAiUsageRetrieveQuery(WireModel):
    schemaName: str


ApiV1TenantAiUsageRetrieveResponse = AiBudget
ApiV1TenantAiUsageCreateBody = AiUsageReportRequest
ApiV1TenantAiUsageCreateResponse = AiBudget
ApiV1TenantLegalIdentityRetrieveResponse = MerchantLegalIdentity


class ApiV1TenantMembershipsMineRetrieveResponseItem(WireModel):
    schemaName: Opt[str] = MISSING
    name: Opt[str] = MISSING
    storeName: Opt[str] = MISSING
    primaryDomain: Opt[str] = MISSING
    role: Opt[Literal["staff", "admin", "owner"]] = MISSING


ApiV1TenantMembershipsMineRetrieveResponse = list[ApiV1TenantMembershipsMineRetrieveResponseItem]


class ApiV1TenantResolveRetrieveQuery(WireModel):
    domain: str


ApiV1TenantResolveRetrieveResponse = TenantConfig


class ApiV1TextsOverridesRetrieveQuery(WireModel):
    language: str


ApiV1TextsOverridesRetrieveResponse = dict[str, dict[str, str]]


class ListUserAccountQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|email|\-email|username|\-username|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|email|\-email|username|\-username|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListUserAccountResponse = PaginatedUserDetailsList


class RetrieveUserAccountPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveUserAccountQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveUserAccountResponse = UserDetails
UpdateUserAccountBody = UserWriteRequest


class UpdateUserAccountPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateUserAccountQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateUserAccountResponse = UserDetails
PartialUpdateUserAccountBody = PatchedUserWriteRequest


class PartialUpdateUserAccountPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateUserAccountQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateUserAccountResponse = UserDetails


class GetUserAccountAddressesPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetUserAccountAddressesQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|isMain|\-isMain)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|isMain|\-isMain))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


GetUserAccountAddressesResponse = PaginatedUserAddressList


class GetUserAccountBlogPostCommentsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetUserAccountBlogPostCommentsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


GetUserAccountBlogPostCommentsResponse = PaginatedBlogCommentList
ChangeUserAccountUsernameBody = UsernameUpdateRequest


class ChangeUserAccountUsernamePath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ChangeUserAccountUsernameResponse = UsernameUpdateResponse


class ListUserAccountDataExportsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class ListUserAccountDataExportsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


ListUserAccountDataExportsResponse = PaginatedUserDataExportList


class DownloadUserAccountDataExportPath(WireModel):
    export_id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DownloadUserAccountDataExportResponse = str
DeleteUserAccountGdprBody = DeleteAccountRequestRequest


class DeleteUserAccountGdprPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class DeleteUserAccountGdprHeaders(WireModel):
    x_session_token: Opt[str] = Field(MISSING, alias="X-Session-Token")


DeleteUserAccountGdprResponse = DeleteAccountResponse


class GetUserAccountFavouriteProductsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetUserAccountFavouriteProductsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


GetUserAccountFavouriteProductsResponse = PaginatedProductFavouriteList


class GetUserAccountLikedBlogPostsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetUserAccountLikedBlogPostsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt|viewCount|\-viewCount|featured|\-featured)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|publishedAt|\-publishedAt|viewCount|\-viewCount|featured|\-featured))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


GetUserAccountLikedBlogPostsResponse = PaginatedBlogPostList


class GetUserAccountNotificationsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetUserAccountNotificationsQuery(WireModel):
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    search: Opt[str] = MISSING
    seen: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING


GetUserAccountNotificationsResponse = PaginatedNotificationUserDetailList


class GetUserAccountOrdersPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetUserAccountOrdersQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|status|\-status|statusUpdatedAt|\-statusUpdatedAt|paymentStatus|\-paymentStatus|amountDue|\-amountDue)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|status|\-status|statusUpdatedAt|\-statusUpdatedAt|paymentStatus|\-paymentStatus|amountDue|\-amountDue))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


GetUserAccountOrdersResponse = PaginatedOrderList


class GetUserAccountProductReviewsPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class GetUserAccountProductReviewsQuery(WireModel):
    cursor: Opt[str] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|rate|\-rate)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|rate|\-rate))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING


GetUserAccountProductReviewsResponse = PaginatedProductReviewList


class RequestUserAccountDataExportPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


RequestUserAccountDataExportResponse = UserDataExport


class ListUserAddressQuery(WireModel):
    city: Opt[str] = MISSING
    city_Icontains: Opt[str] = MISSING
    country: Opt[str] = MISSING
    countryCode: Opt[str] = MISSING
    countryName: Opt[str] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    firstName: Opt[str] = MISSING
    firstName_Icontains: Opt[str] = MISSING
    floor: Opt[
        Literal[
            "",
            "BASEMENT",
            "FIFTH_FLOOR",
            "FIRST_FLOOR",
            "FOURTH_FLOOR",
            "GROUND_FLOOR",
            "SECOND_FLOOR",
            "SIXTH_FLOOR_PLUS",
            "THIRD_FLOOR",
        ]
    ] = MISSING
    fullName: Opt[str] = MISSING
    hasNotes: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isMain: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    lastName: Opt[str] = MISSING
    lastName_Icontains: Opt[str] = MISSING
    locationType: Opt[str] = MISSING
    locationType_Icontains: Opt[str] = MISSING
    locationTypeContains: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|city|\-city|zipcode|\-zipcode|isMain|\-isMain)(?:,(?:id|\-id|createdAt|\-createdAt|updatedAt|\-updatedAt|city|\-city|zipcode|\-zipcode|isMain|\-isMain))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    phone: Opt[str] = MISSING
    phone_Icontains: Opt[str] = MISSING
    region: Opt[str] = MISSING
    regionCode: Opt[str] = MISSING
    regionName: Opt[str] = MISSING
    search: Opt[str] = MISSING
    street: Opt[str] = MISSING
    street_Icontains: Opt[str] = MISSING
    streetNumber: Opt[str] = MISSING
    streetNumber_Icontains: Opt[str] = MISSING
    title: Opt[str] = MISSING
    title_Icontains: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING
    zipcode: Opt[str] = MISSING
    zipcode_Icontains: Opt[str] = MISSING
    zipcodeExact: Opt[str] = MISSING


ListUserAddressResponse = PaginatedUserAddressList
CreateUserAddressBody = UserAddressWriteRequest


class CreateUserAddressQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateUserAddressResponse = UserAddressDetail


class RetrieveUserAddressPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveUserAddressQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveUserAddressResponse = UserAddressDetail
UpdateUserAddressBody = UserAddressWriteRequest


class UpdateUserAddressPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateUserAddressQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateUserAddressResponse = UserAddressDetail
PartialUpdateUserAddressBody = PatchedUserAddressWriteRequest


class PartialUpdateUserAddressPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateUserAddressQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateUserAddressResponse = UserAddressDetail


class DestroyUserAddressPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyUserAddressResponse = None


class SetMainUserAddressPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


SetMainUserAddressResponse = UserAddressDetail
GetEmailPreferencesResponse = EmailPreferences
UpdateEmailPreferencesBody = PatchedEmailPreferencesWriteRequest
UpdateEmailPreferencesResponse = EmailPreferences


class ListUserSubscriptionQuery(WireModel):
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    hasMetadata: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isConfirmed: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:subscribedAt|\-subscribedAt|unsubscribedAt|\-unsubscribedAt|createdAt|\-createdAt|updatedAt|\-updatedAt|status|\-status|topic_Category|\-topic_Category)(?:,(?:subscribedAt|\-subscribedAt|unsubscribedAt|\-unsubscribedAt|createdAt|\-createdAt|updatedAt|\-updatedAt|status|\-status|topic_Category|\-topic_Category))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    search: Opt[str] = MISSING
    status: Opt[Literal["ACTIVE", "BOUNCED", "PENDING", "UNSUBSCRIBED"]] = MISSING
    subscribedAfter: Opt[IsoDateTime] = MISSING
    subscribedAt_Date: Opt[IsoDate] = MISSING
    subscribedAt_Gte: Opt[IsoDateTime] = MISSING
    subscribedAt_Lte: Opt[IsoDateTime] = MISSING
    subscribedBefore: Opt[IsoDateTime] = MISSING
    topic: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    topicCategory: Opt[Literal["ACCOUNT", "MARKETING", "NEWSLETTER", "OTHER", "PRODUCT", "PROMOTIONAL", "SYSTEM"]] = (
        MISSING
    )
    topicDescription: Opt[str] = MISSING
    topicName: Opt[str] = MISSING
    topicSlug: Opt[str] = MISSING
    topicSlugExact: Opt[str] = MISSING
    unsubscribedAfter: Opt[IsoDateTime] = MISSING
    unsubscribedAt_Date: Opt[IsoDate] = MISSING
    unsubscribedAt_Gte: Opt[IsoDateTime] = MISSING
    unsubscribedAt_Lte: Opt[IsoDateTime] = MISSING
    unsubscribedBefore: Opt[IsoDateTime] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListUserSubscriptionResponse = PaginatedUserSubscriptionList
CreateUserSubscriptionBody = UserSubscriptionWriteRequest


class CreateUserSubscriptionQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateUserSubscriptionResponse = UserSubscriptionDetail


class RetrieveUserSubscriptionPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveUserSubscriptionQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveUserSubscriptionResponse = UserSubscriptionDetail
UpdateUserSubscriptionBody = UserSubscriptionWriteRequest


class UpdateUserSubscriptionPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateUserSubscriptionQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateUserSubscriptionResponse = UserSubscriptionDetail
PartialUpdateUserSubscriptionBody = PatchedUserSubscriptionWriteRequest


class PartialUpdateUserSubscriptionPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateUserSubscriptionQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateUserSubscriptionResponse = UserSubscriptionDetail


class DestroyUserSubscriptionPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroyUserSubscriptionResponse = None
ConfirmUserSubscriptionBody = ConfirmUserSubscriptionRequest


class ConfirmUserSubscriptionPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


ConfirmUserSubscriptionResponse = UserSubscriptionDetail
BulkUpdateUserSubscriptionsBody = BulkSubscriptionRequest
BulkUpdateUserSubscriptionsResponse = BulkSubscriptionResult


class ConfirmSubscriptionByTokenPath(WireModel):
    token: str


ConfirmSubscriptionByTokenResponse = ConfirmResponse


class GetNewsletterAvailabilityQuery(WireModel):
    topic: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING


GetNewsletterAvailabilityResponse = NewsletterAvailability
SubscribeToNewsletterBody = NewsletterSubscribeRequest
SubscribeToNewsletterResponse = NewsletterSubscribeResponse


class ListSubscriptionTopicQuery(WireModel):
    category: Opt[Literal["ACCOUNT", "MARKETING", "NEWSLETTER", "OTHER", "PRODUCT", "PROMOTIONAL", "SYSTEM"]] = MISSING
    createdAfter: Opt[IsoDateTime] = MISSING
    createdAt_Date: Opt[IsoDate] = MISSING
    createdAt_Gte: Opt[IsoDateTime] = MISSING
    createdAt_Lte: Opt[IsoDateTime] = MISSING
    createdBefore: Opt[IsoDateTime] = MISSING
    cursor: Opt[str] = MISSING
    description: Opt[str] = MISSING
    hasSubscribers: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    id: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    id_In: Opt[Annotated[str | list[int], Field(union_mode="left_to_right")]] = MISSING
    isActive: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    isDefault: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    languageCode: Literal["el", "en"] = "el"
    name: Opt[str] = MISSING
    ordering: Opt[
        Annotated[
            str,
            Field(
                pattern=r"^(?:category|\-category|createdAt|\-createdAt|updatedAt|\-updatedAt|slug|\-slug)(?:,(?:category|\-category|createdAt|\-createdAt|updatedAt|\-updatedAt|slug|\-slug))*$"
            ),
        ]
    ] = MISSING
    page: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    pageSize: Opt[Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int] = MISSING
    paginationType: Literal["cursor", "limitOffset", "pageNumber"] = "pageNumber"
    requiresConfirmation: Opt[Literal["true", "false", "1", "0"] | bool] = MISSING
    search: Opt[str] = MISSING
    slug: Opt[str] = MISSING
    slug_Icontains: Opt[str] = MISSING
    slugExact: Opt[str] = MISSING
    updatedAfter: Opt[IsoDateTime] = MISSING
    updatedAt_Date: Opt[IsoDate] = MISSING
    updatedAt_Gte: Opt[IsoDateTime] = MISSING
    updatedAt_Lte: Opt[IsoDateTime] = MISSING
    updatedBefore: Opt[IsoDateTime] = MISSING
    uuid: Opt[Uuid] = MISSING


ListSubscriptionTopicResponse = PaginatedSubscriptionTopicList
CreateSubscriptionTopicBody = SubscriptionTopicWriteRequest


class CreateSubscriptionTopicQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


CreateSubscriptionTopicResponse = SubscriptionTopicDetail


class RetrieveSubscriptionTopicPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class RetrieveSubscriptionTopicQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


RetrieveSubscriptionTopicResponse = SubscriptionTopicDetail
UpdateSubscriptionTopicBody = SubscriptionTopicWriteRequest


class UpdateSubscriptionTopicPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class UpdateSubscriptionTopicQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


UpdateSubscriptionTopicResponse = SubscriptionTopicDetail
PartialUpdateSubscriptionTopicBody = PatchedSubscriptionTopicWriteRequest


class PartialUpdateSubscriptionTopicPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


class PartialUpdateSubscriptionTopicQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


PartialUpdateSubscriptionTopicResponse = SubscriptionTopicDetail


class DestroySubscriptionTopicPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


DestroySubscriptionTopicResponse = None


class SubscribeToTopicPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


SubscribeToTopicResponse = UserSubscription


class UnsubscribeFromTopicPath(WireModel):
    id: Annotated[str, Field(pattern=r"^-?[0-9]+$")] | int


UnsubscribeFromTopicResponse = Detail


class GetMySubscriptionTopicsQuery(WireModel):
    languageCode: Literal["el", "en"] = "el"


class GetMySubscriptionTopicsResponse(WireModel):
    subscribed: Opt[list[SubscriptionTopic]] = MISSING
    available: Opt[list[SubscriptionTopic]] = MISSING


CreateWebSocketTicketResponse = WebSocketTicketResponse
GetWhatsNewSummaryResponse = WhatsNewSummary
BoxnowWebhookBody = BoxNowWebhookEnvelopeRequest
BoxnowWebhookResponse = None
