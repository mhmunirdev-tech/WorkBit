from __future__ import annotations

import asyncio
import logging
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from typing import Any

import httpx
from fastapi import HTTPException
from pydantic import ValidationError

from app.integrations.offer_providers.takeads import (
    TAKEADS_API_BASE,
    TakeadsConfigurationError,
    takeads_public_key,
)
from app.schemas.takeads import (
    TakeadsAffiliateLinkList,
    TakeadsMerchant,
    TakeadsMerchantList,
    TakeadsMerchantsRead,
    TakeadsMerchantRead,
)

logger = logging.getLogger(__name__)
COUNTRY_PATTERN = re.compile(r"^[A-Z]{2}$")
MERCHANT_LIMIT = 100
SUB_ID = "workbit-offers"
UPSTREAM_DEADLINE_SECONDS = 12.0


class TakeadsCatalogService:
    async def list_merchants(self, country: str) -> TakeadsMerchantsRead:
        public_key = self._credentials()
        country = self._country(country)

        try:
            async with asyncio.timeout(UPSTREAM_DEADLINE_SECONDS):
                async with httpx.AsyncClient(
                    timeout=12.0, follow_redirects=False
                ) as client:
                    response = await client.get(
                        f"{TAKEADS_API_BASE}/merchant",
                        params={
                            "limit": MERCHANT_LIMIT,
                            "isActive": "true",
                            "deeplinkAllowed": "true",
                        },
                        headers=self._headers(public_key),
                    )
                    response.raise_for_status()
                    payload = self._merchant_list(response.json())
        except (TimeoutError, httpx.TimeoutException) as error:
            raise HTTPException(503, "Takeads stores are taking too long to load.") from error
        except httpx.HTTPStatusError as error:
            self._log_upstream_status("merchant catalogue", error)
            raise HTTPException(
                503,
                "Takeads could not return partner stores. Check the platform key and API access.",
            ) from error
        except httpx.RequestError as error:
            raise HTTPException(503, "Takeads stores are temporarily unavailable.") from error
        except (TypeError, ValueError, ValidationError) as error:
            raise HTTPException(502, "Takeads returned an invalid merchant catalogue.") from error

        merchants = [
            self._merchant_read(merchant)
            for merchant in payload.data
            if self._is_eligible(merchant, country)
        ]
        return TakeadsMerchantsRead(merchants=merchants, total=len(merchants))

    async def merchant_link(self, merchant_id: int, country: str) -> str:
        public_key = self._credentials()
        country = self._country(country)
        if merchant_id <= 0:
            raise HTTPException(404, "Takeads store is unavailable.")

        try:
            async with asyncio.timeout(UPSTREAM_DEADLINE_SECONDS):
                async with httpx.AsyncClient(
                    timeout=12.0, follow_redirects=False
                ) as client:
                    merchant_response = await client.get(
                        f"{TAKEADS_API_BASE}/merchant",
                        params={
                            "limit": MERCHANT_LIMIT,
                            "isActive": "true",
                            "deeplinkAllowed": "true",
                        },
                        headers=self._headers(public_key),
                    )
                    merchant_response.raise_for_status()
                    merchant_payload = self._merchant_list(merchant_response.json())
                    merchant = next(
                        (
                            item
                            for item in merchant_payload.data
                            if item.merchant_id == merchant_id
                            and self._is_eligible(item, country)
                        ),
                        None,
                    )
                    if merchant is None:
                        raise HTTPException(404, "Takeads store is unavailable.")

                    merchant_url = self._merchant_url(merchant.default_domain)
                    if merchant_url is None:
                        raise HTTPException(502, "Takeads returned an invalid store domain.")

                    link_response = await client.put(
                        f"{TAKEADS_API_BASE}/resolve",
                        json={
                            "iris": [merchant_url],
                            "subId": SUB_ID,
                            "withImages": True,
                        },
                        headers=self._headers(public_key),
                    )
                    link_response.raise_for_status()
                    links = TakeadsAffiliateLinkList.model_validate(
                        link_response.json()
                    )
        except HTTPException:
            raise
        except (TimeoutError, httpx.TimeoutException) as error:
            raise HTTPException(503, "Takeads is taking too long to create a partner link.") from error
        except httpx.HTTPStatusError as error:
            self._log_upstream_status("affiliate link request", error)
            raise HTTPException(
                503,
                "Takeads could not create a partner link. Check the platform approval and API access.",
            ) from error
        except httpx.RequestError as error:
            raise HTTPException(503, "Takeads partner links are temporarily unavailable.") from error
        except (TypeError, ValueError, ValidationError) as error:
            raise HTTPException(502, "Takeads returned an invalid partner link.") from error

        for item in links.data:
            if item.iri == merchant_url and self._valid_tracking_link(item.tracking_link):
                return item.tracking_link
        if links.data:
            raise HTTPException(502, "Takeads returned an unsafe partner link.")
        raise HTTPException(404, "No Takeads partner link is available for this store.")

    def _credentials(self) -> str:
        try:
            return takeads_public_key()
        except TakeadsConfigurationError as error:
            raise HTTPException(503, str(error)) from error

    @staticmethod
    def _merchant_list(value: Any) -> TakeadsMerchantList:
        if not isinstance(value, dict) or not isinstance(value.get("data"), list):
            raise ValueError("Takeads merchant response must contain a data list.")
        payload = TakeadsMerchantList.model_validate(
            {"meta": value.get("meta"), "data": []}
        )
        merchants: list[TakeadsMerchant] = []
        invalid_indexes: list[int] = []
        for index, item in enumerate(value["data"]):
            try:
                merchants.append(TakeadsMerchant.model_validate(item))
            except ValidationError:
                invalid_indexes.append(index)
        if invalid_indexes:
            logger.warning(
                "Takeads skipped %s invalid merchant record(s) at indexes %s.",
                len(invalid_indexes),
                invalid_indexes[:20],
            )
        if value["data"] and not merchants:
            raise ValueError("Takeads returned no valid merchant records.")
        return payload.model_copy(update={"data": merchants})

    @staticmethod
    def _headers(public_key: str) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {public_key}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        }

    @staticmethod
    def _country(value: str) -> str:
        country = value.strip().upper()
        if not COUNTRY_PATTERN.fullmatch(country) or country == "XX":
            raise HTTPException(503, "A valid country is required for Takeads partner stores.")
        return country

    @staticmethod
    def _is_eligible(merchant: TakeadsMerchant, country: str) -> bool:
        if (
            merchant.merchant_id is None
            or not merchant.name
            or not merchant.name.strip()
            or not merchant.is_active
            or not merchant.deeplink_allowed
            or TakeadsCatalogService._merchant_url(merchant.default_domain) is None
        ):
            return False
        countries = {
            item.strip().upper()
            for item in merchant.country_codes or []
            if item and item.strip()
        }
        return not countries or "ALL" in countries or country in countries

    @staticmethod
    def _merchant_read(merchant: TakeadsMerchant) -> TakeadsMerchantRead:
        if merchant.merchant_id is None or not merchant.name:
            raise HTTPException(502, "Takeads returned a merchant without required details.")
        return TakeadsMerchantRead(
            id=merchant.merchant_id,
            name=merchant.name[:200],
            description=(merchant.description or "")[:1000],
            image_url=TakeadsCatalogService._https_url(merchant.image_uri),
            currency=(merchant.currency_code or "")[:16],
            link_url=TakeadsCatalogService._tracking_link(merchant.tracking_link),
        )

    @staticmethod
    def _merchant_url(domain: str | None) -> str | None:
        value = (domain or "").strip()
        if not value:
            return None
        candidate = value if "://" in value else f"https://{value}"
        try:
            parsed = urlsplit(candidate)
            if (
                parsed.scheme != "https"
                or not parsed.hostname
                or parsed.username is not None
                or parsed.password is not None
                or parsed.port not in (None, 443)
                or parsed.path not in ("", "/")
                or parsed.query
                or parsed.fragment
            ):
                return None
            return f"https://{parsed.hostname}/"
        except ValueError:
            return None

    @staticmethod
    def _https_url(value: str | None) -> str | None:
        if not value:
            return None
        try:
            parsed = urlsplit(value)
            return (
                value
                if parsed.scheme == "https"
                and bool(parsed.hostname)
                and parsed.username is None
                and parsed.password is None
                and parsed.port in (None, 443)
                else None
            )
        except ValueError:
            return None

    @staticmethod
    def _valid_tracking_link(value: str) -> bool:
        try:
            parsed = urlsplit(value)
            return (
                parsed.scheme == "https"
                and parsed.hostname == "tatrck.com"
                and parsed.port in (None, 443)
                and parsed.username is None
                and parsed.password is None
                and bool(parsed.path)
            )
        except ValueError:
            return False

    @staticmethod
    def _tracking_link(value: str | None) -> str | None:
        if not value or not TakeadsCatalogService._valid_tracking_link(value):
            return None
        parsed = urlsplit(value)
        query = [
            (key, item)
            for key, item in parse_qsl(parsed.query, keep_blank_values=True)
            if key != "s"
        ]
        query.append(("s", SUB_ID))
        return urlunsplit(
            (parsed.scheme, parsed.netloc, parsed.path, urlencode(query), parsed.fragment)
        )

    @staticmethod
    def _log_upstream_status(operation: str, error: httpx.HTTPStatusError) -> None:
        logger.warning(
            "Takeads %s failed with HTTP status %s.",
            operation,
            error.response.status_code,
        )


takeads_catalog_service = TakeadsCatalogService()
