from pydantic import BaseModel, ConfigDict, Field


class TakeadsMerchant(BaseModel):
    model_config = ConfigDict(extra="ignore")

    merchant_id: int | None = Field(default=None, alias="merchantId", gt=0)
    name: str = Field(min_length=1, max_length=200)
    image_uri: str | None = Field(default=None, alias="imageUri")
    default_domain: str = Field(alias="defaultDomain", min_length=1, max_length=253)
    description: str = Field(default="", max_length=5000)
    currency_code: str = Field(default="", alias="currencyCode", max_length=16)
    country_codes: list[str] | None = Field(default_factory=list, alias="countryCodes")
    is_active: bool = Field(default=False, alias="isActive")
    deeplink_allowed: bool = Field(default=False, alias="deeplinkAllowed")


class TakeadsMerchantMeta(BaseModel):
    model_config = ConfigDict(extra="ignore")

    next: int | None = None


class TakeadsMerchantList(BaseModel):
    model_config = ConfigDict(extra="ignore")

    meta: TakeadsMerchantMeta = Field(default_factory=TakeadsMerchantMeta)
    data: list[TakeadsMerchant] = Field(default_factory=list)


class TakeadsAffiliateLink(BaseModel):
    model_config = ConfigDict(extra="ignore")

    iri: str = Field(min_length=1)
    tracking_link: str = Field(alias="trackingLink", min_length=1)
    image_url: str | None = Field(default=None, alias="imageUrl")


class TakeadsAffiliateLinkList(BaseModel):
    model_config = ConfigDict(extra="ignore")

    data: list[TakeadsAffiliateLink] = Field(default_factory=list)


class TakeadsMerchantRead(BaseModel):
    id: int
    name: str
    description: str
    image_url: str | None
    currency: str


class TakeadsMerchantsRead(BaseModel):
    merchants: list[TakeadsMerchantRead]
    total: int = Field(ge=0)
