import ipaddress
from uuid import uuid4
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import current_earning_user as current_user
from app.core.config import settings
from app.database.session import get_db
from app.integrations.offer_providers.offerwall_gg import (
    OfferwallGGConfigurationError,
    offerwall_gg_adapter,
)
from app.integrations.offer_providers.offerwall_me import (
    OfferwallMeConfigurationError,
    offerwall_me_adapter,
)
from app.integrations.offer_providers.moonetix import (
    MoonetixConfigurationError,
    moonetix_adapter,
)
from app.integrations.offer_providers.offerwall_ad import (
    OfferwallAdConfigurationError,
    offerwall_ad_adapter,
)
from app.integrations.offer_providers.bitcotasks import (
    BitcoTasksConfigurationError,
    bitcotasks_adapter,
)
from app.integrations.offer_providers.cpx_research import (
    CPXResearchConfigurationError,
    cpx_research_adapter,
)
from app.integrations.offer_providers.theoremreach import (
    TheoremReachConfigurationError,
    theoremreach_adapter,
)
from app.services.admitad_catalog import admitad_catalog_service
from app.models import Offer, RewardDecision, User, Wallet
from app.schemas.admitad import AdmitadCampaignsRead
from app.schemas.takeads import TakeadsMerchantsRead
from app.services.takeads_catalog import takeads_catalog_service
from app.schemas.offerwall_gg import OfferwallGGOffersRead
from app.schemas.offerwall_me import OfferwallMeOffersRead
from app.schemas.moonetix import MoonetixOffersRead
from app.schemas.conversions import MockPostbackRequest
from app.schemas.offers import OfferRead
from app.services.conversions import conversion_service
from app.services.offers import offer_service
from app.services.offerwall_gg_catalog import offerwall_gg_catalog_service
from app.services.offerwall_me_catalog import offerwall_me_catalog_service
from app.services.moonetix_catalog import moonetix_catalog_service
from app.services.theoremreach_surveys import theoremreach_survey_catalog_service
from app.services.timewall_surveys import timewall_survey_catalog_service
from app.schemas.theoremreach_surveys import TheoremReachSurveysRead
from app.schemas.timewall_surveys import TimeWallSurveysRead

router = APIRouter(prefix="/offers", tags=["offers"])


@router.get("/providers/public")
def public_offer_providers(response: Response) -> list[dict[str, str]]:
    providers: list[tuple[bool, dict[str, str]]] = [
        (settings.theoremreach_enabled, {
            "id": "theoremreach", "name": "TheoremReach", "category": "Surveys",
            "description": "Answer surveys matched to your profile.",
        }),
        (settings.timewall_enabled, {
            "id": "timewall", "name": "TimeWall", "category": "Surveys",
            "description": "Find survey opportunities from TimeWall.",
        }),
        (settings.moonetix_enabled, {
            "id": "moonetix", "name": "Moonetix", "category": "Games",
            "description": "Explore app, game, and other offer tasks.",
        }),
        (settings.offerwall_me_enabled, {
            "id": "offerwall-me", "name": "Offerwall.me", "category": "Others",
            "description": "Discover offers from Offerwall.me.",
        }),
        (settings.offerwall_gg_enabled, {
            "id": "offerwall-gg", "name": "Offerwall.GG", "category": "Games",
            "description": "Browse app and game offers from Offerwall.GG.",
        }),
        (settings.cpx_research_enabled, {
            "id": "cpx-research", "name": "CPX Research", "category": "Surveys",
            "description": "Explore surveys from CPX Research.",
        }),
        (settings.bitcotasks_enabled, {
            "id": "bitcotasks", "name": "BitcoTasks", "category": "Others",
            "description": "Find surveys, videos, and other activities.",
        }),
        (settings.offerwall_ad_postback_enabled, {
            "id": "offerwall-ad", "name": "Offerwall.AD", "category": "Others",
            "description": "Explore additional partner offers.",
        }),
        (settings.admitad_enabled, {
            "id": "admitad", "name": "Admitad", "category": "Others",
            "description": "Discover shopping and partner offers.",
        }),
        (settings.takeads_enabled, {
            "id": "takeads", "name": "Takeads", "category": "Others",
            "description": "Browse offers from participating merchants.",
        }),
    ]
    response.headers["Cache-Control"] = "no-store"
    return [provider for enabled, provider in providers if enabled]


def _offerwall_user_ip(request: Request) -> str | None:
    # Vercel overwrites X-Forwarded-For with the public client address.
    forwarded_for = request.headers.get("x-forwarded-for", "")
    candidate = forwarded_for.split(",", 1)[0].strip()
    if not candidate:
        return None
    try:
        address = ipaddress.ip_address(candidate)
    except ValueError:
        return None
    return str(address) if address.is_global else None


def _offerwall_user_country(request: Request, user: User) -> str:
    country = request.headers.get("x-vercel-ip-country", "").strip().upper()
    if len(country) == 2 and country.isalpha() and country != "XX":
        return country
    return user.country.strip().upper()


@router.get("/providers/admitad/catalog", response_model=AdmitadCampaignsRead)
async def admitad_catalog(
    request: Request,
    response: Response,
    user: User = Depends(current_user),
) -> AdmitadCampaignsRead:
    if not settings.admitad_enabled:
        raise HTTPException(404, "Admitad is not enabled.")
    result = await admitad_catalog_service.list_campaigns(
        _offerwall_user_country(request, user)
    )
    response.headers["Cache-Control"] = "no-store"
    return result


@router.get("/providers/admitad/campaigns/{campaign_id}/link")
async def admitad_campaign_link(
    request: Request,
    campaign_id: int,
    response: Response,
    user: User = Depends(current_user),
) -> dict[str, str]:
    if not settings.admitad_enabled:
        raise HTTPException(404, "Admitad is not enabled.")
    link_url = await admitad_catalog_service.campaign_link(
        campaign_id,
        _offerwall_user_country(request, user),
    )
    response.headers["Cache-Control"] = "no-store"
    return {"link_url": link_url}


@router.get("/providers/takeads/catalog", response_model=TakeadsMerchantsRead)
async def takeads_catalog(
    request: Request,
    response: Response,
    user: User = Depends(current_user),
) -> TakeadsMerchantsRead:
    if not settings.takeads_enabled:
        raise HTTPException(404, "Takeads is not enabled.")
    result = await takeads_catalog_service.list_merchants(
        _offerwall_user_country(request, user)
    )
    response.headers["Cache-Control"] = "no-store"
    return result


@router.get("/providers/takeads/merchants/{merchant_id}/link")
async def takeads_merchant_link(
    request: Request,
    merchant_id: int,
    response: Response,
    user: User = Depends(current_user),
) -> dict[str, str]:
    if not settings.takeads_enabled:
        raise HTTPException(404, "Takeads is not enabled.")
    link_url = await takeads_catalog_service.merchant_link(
        merchant_id,
        _offerwall_user_country(request, user),
    )
    response.headers["Cache-Control"] = "no-store"
    return {"link_url": link_url}


@router.get("/providers/bitcotasks/sdk-config")
def bitcotasks_sdk_config(
    user: User = Depends(current_user),
) -> JSONResponse:
    if not settings.bitcotasks_enabled:
        raise HTTPException(404, "BitcoTasks is not enabled.")
    try:
        sdk_config = bitcotasks_adapter.build_sdk_config(user.id)
    except BitcoTasksConfigurationError as error:
        raise HTTPException(503, str(error)) from error
    return JSONResponse(sdk_config, headers={"Cache-Control": "no-store"})


@router.get("/providers/offerwall-me/wall-url")
def offerwall_me_wall_url(
    user: User = Depends(current_user),
) -> JSONResponse:
    if not settings.offerwall_me_enabled:
        raise HTTPException(404, "Offerwall.me is not enabled.")
    try:
        wall_url = offerwall_me_adapter.build_wall_url(user.id)
    except OfferwallMeConfigurationError as error:
        raise HTTPException(503, str(error)) from error
    return JSONResponse({"wall_url": wall_url}, headers={"Cache-Control": "no-store"})


@router.get("/providers/offerwall-ad/wall-url")
def offerwall_ad_wall_url(
    user: User = Depends(current_user),
) -> JSONResponse:
    if not settings.offerwall_ad_postback_enabled:
        raise HTTPException(404, "Offerwall Ad is not enabled.")
    try:
        wall_url = offerwall_ad_adapter.build_wall_url(user.id)
    except OfferwallAdConfigurationError as error:
        raise HTTPException(503, str(error)) from error
    return JSONResponse({"wall_url": wall_url}, headers={"Cache-Control": "no-store"})


@router.get("/providers/moonetix/wall-url")
def moonetix_wall_url(
    user: User = Depends(current_user),
) -> JSONResponse:
    if not settings.moonetix_enabled:
        raise HTTPException(404, "Moonetix is not enabled.")
    try:
        wall_url = moonetix_adapter.build_wall_url(user.id)
    except MoonetixConfigurationError as error:
        raise HTTPException(503, str(error)) from error
    return JSONResponse({"wall_url": wall_url}, headers={"Cache-Control": "no-store"})


@router.get("/providers/cpx-research/wall-url")
def cpx_research_wall_url(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> JSONResponse:
    if not settings.cpx_research_enabled:
        raise HTTPException(404, "CPX Research is not enabled.")
    try:
        wall_url = cpx_research_adapter.build_wall_url(user.id)
    except CPXResearchConfigurationError as error:
        raise HTTPException(503, str(error)) from error
    return JSONResponse({"wall_url": wall_url}, headers={"Cache-Control": "no-store"})


@router.get("/providers/theoremreach/wall-url")
def theoremreach_wall_url(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> JSONResponse:
    if not settings.theoremreach_enabled:
        raise HTTPException(404, "TheoremReach is not enabled.")
    try:
        wall_url = theoremreach_adapter.build_wall_url(user.id)
    except TheoremReachConfigurationError as error:
        raise HTTPException(503, str(error)) from error
    return JSONResponse({"wall_url": wall_url}, headers={"Cache-Control": "no-store"})


@router.get(
    "/providers/theoremreach/surveys",
    response_model=TheoremReachSurveysRead,
)
async def theoremreach_surveys(
    request: Request,
    response: Response,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> TheoremReachSurveysRead:
    surveys = await theoremreach_survey_catalog_service.list_surveys(
        db,
        user,
        _offerwall_user_ip(request) or "",
        _offerwall_user_country(request, user),
    )
    response.headers["Cache-Control"] = "no-store"
    return surveys


@router.get(
    "/providers/timewall/surveys",
    response_model=TimeWallSurveysRead,
)
async def timewall_surveys(
    request: Request,
    response: Response,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> TimeWallSurveysRead:
    surveys = await timewall_survey_catalog_service.list_surveys(
        db=db,
        user=user,
        user_ip=_offerwall_user_ip(request) or "",
        user_agent=request.headers.get("user-agent", ""),
    )
    response.headers["Cache-Control"] = "no-store"
    return surveys


@router.get(
    "/providers/offerwall-me/catalog",
    response_model=OfferwallMeOffersRead,
)
async def offerwall_me_catalog(
    request: Request,
    response: Response,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> OfferwallMeOffersRead:
    user_ip = _offerwall_user_ip(request)
    if not user_ip and settings.environment == "development" and request.client:
        user_ip = request.client.host
    result = await offerwall_me_catalog_service.list_offers(
        db=db,
        user=user,
        user_ip=user_ip or "",
        user_country=_offerwall_user_country(request, user),
        user_agent=request.headers.get("user-agent", ""),
    )
    response.headers["Cache-Control"] = "no-store"
    return result


@router.get(
    "/providers/moonetix/catalog",
    response_model=MoonetixOffersRead,
)
async def moonetix_catalog(
    request: Request,
    response: Response,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> MoonetixOffersRead:
    result = await moonetix_catalog_service.list_offers(
        db=db,
        user=user,
        user_country=_offerwall_user_country(request, user),
        user_agent=request.headers.get("user-agent", ""),
    )
    response.headers["Cache-Control"] = "no-store"
    return result


@router.get(
    "/providers/offerwall-gg/catalog",
    response_model=OfferwallGGOffersRead,
    response_model_exclude_none=False,
)
async def offerwall_gg_catalog(
    request: Request,
    response: Response,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    search: str | None = Query(None, max_length=80),
    category: str | None = Query(None, min_length=1, max_length=40),
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> OfferwallGGOffersRead:
    result = await offerwall_gg_catalog_service.list_offers(
        db=db,
        user=user,
        user_ip=_offerwall_user_ip(request),
        user_country=_offerwall_user_country(request, user),
        user_agent=request.headers.get("user-agent", ""),
        page=page,
        limit=limit,
        search=search.strip() if search else None,
        category=category.strip().lower() if category else None,
    )
    response.headers["Cache-Control"] = "no-store"
    return result


@router.get("/providers/offerwall-gg/wall-url")
def offerwall_gg_wall_url(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> JSONResponse:
    try:
        wall_url = offerwall_gg_adapter.build_wall_url(user.id)
    except OfferwallGGConfigurationError as error:
        raise HTTPException(503, str(error)) from error
    return JSONResponse({"wall_url": wall_url}, headers={"Cache-Control": "no-store"})


@router.get("", response_model=list[OfferRead])
async def list_offers(
    country: str = Query("US", min_length=2, max_length=2),
    category: str | None = Query(None, min_length=1, max_length=32),
    device: str | None = Query(None, min_length=1, max_length=32),
    minimum_reward: Decimal | None = Query(None, gt=0),
    maximum_time: int | None = Query(None, ge=1, le=1440),
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[OfferRead]:
    return await offer_service.list(
        db, country.upper(), category, device, offset, limit, minimum_reward, maximum_time
    )


@router.get("/{offer_id}", response_model=OfferRead)
async def offer_detail(offer_id: str, country: str = Query("US", min_length=2, max_length=2), db: Session = Depends(get_db)) -> OfferRead:
    return await offer_service.detail(db, offer_id, country.upper())


@router.post("/{offer_id}/click", status_code=202)
async def offer_click(offer_id: str, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)) -> dict[str, str]:
    return await offer_service.track_click(db, user, offer_id, request.client.host if request.client else None, request.headers.get("user-agent"))


@router.post("/{offer_id}/simulate-completion")
async def simulate_offer_completion(
    offer_id: str,
    request: Request,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    if settings.environment != "development" or not settings.enable_mock_rewards:
        raise HTTPException(
            503,
            "Ad completion simulation is available only in development when ENABLE_MOCK_REWARDS=true.",
        )

    click = await offer_service.track_click(
        db,
        user,
        offer_id,
        request.client.host if request.client else None,
        request.headers.get("user-agent"),
        cooldown_scope="simulation",
    )
    wallet = db.scalar(select(Wallet).where(Wallet.user_id == user.id))
    if wallet is None:
        raise HTTPException(409, "Wallet is unavailable for this conversion.")
    offer = db.get(Offer, offer_id)
    if offer is None:
        raise HTTPException(404, "Offer not found or unavailable.")

    conversion = conversion_service.process_mock(
        db,
        MockPostbackRequest(
            transaction_id=f"test-ad-{uuid4().hex}",
            click_id=click["click_id"],
            offer_id=offer_id,
            payout=offer.user_reward,
            currency=wallet.currency,
            status="APPROVED",
        ),
    )
    decision = db.scalar(
        select(RewardDecision).where(RewardDecision.conversion_id == conversion.id)
    )
    if decision is None:
        raise HTTPException(503, "The simulated conversion did not create a reward decision.")

    db.refresh(wallet)
    if decision.status == "PENDING":
        message = (
            f"Test ad completed. {decision.user_reward} {decision.currency} was added to "
            "your pending balance. Admin approval moves it to your available balance."
        )
    elif decision.status == "MANUAL_REVIEW":
        message = "Test ad completed. The reward is waiting for manual review."
    elif decision.status == "APPROVED":
        message = (
            f"Test ad completed. {decision.user_reward} {decision.currency} was added to "
            f"your available balance; {decision.platform_share} {decision.currency} was "
            "retained as the platform share."
        )
    else:
        message = f"Test ad completed, but the reward was not approved ({decision.status.lower()})."

    return {
        "conversion_id": conversion.id,
        "reward_status": decision.status,
        "reward_amount": str(decision.user_reward),
        "platform_share_amount": str(decision.platform_share),
        "currency": decision.currency,
        "available_balance": str(wallet.available_balance),
        "pending_balance": str(wallet.pending_balance),
        "message": message,
    }


@router.post("/{offer_id}/redirect")
async def offer_redirect(offer_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)) -> None:
    await offer_service.redirect(db, user, offer_id)
