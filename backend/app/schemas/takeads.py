from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class TakeadsMerchant(BaseModel):
    model_config = ConfigDict(extra="ignore")

    merchant_id: int | None = Field(default=None, alias="merchantId", gt=0)
    name: str | None = Field(default=None, max_length=200)
    image_uri: str | None = Field(default=None, alias="imageUri")
    tracking_link: str | None = Field(default=None, alias="trackingLink")
    default_domain: str | None = Field(
        default=None, alias="defaultDomain", max_length=253
    )
    description: str | None = Field(default="", max_length=5000)
    currency_code: str | None = Field(default="", alias="currencyCode", max_length=16)
    country_codes: list[str] | None = Field(default_factory=list, alias="countryCodes")
    is_active: bool | None = Field(default=False, alias="isActive")
    deeplink_allowed: bool | None = Field(default=False, alias="deeplinkAllowed")


class TakeadsMerchantList(BaseModel):
    model_config = ConfigDict(extra="ignore")

    meta: dict[str, Any] | None = None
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
    link_url: str | None


class TakeadsMerchantsRead(BaseModel):
    merchants: list[TakeadsMerchantRead]
    total: int = Field(ge=0)
