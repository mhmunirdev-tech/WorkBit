from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException
from app.api.auth import router as auth_router
from app.api.analytics import router as analytics_router
from app.api.notifications import router as notifications_router
from app.api.banners import router as banners_router
from app.api.dashboard import router as dashboard_router
from app.api.deposits import router as deposits_router
from app.api.fraud import appeals_router, router as fraud_router
from app.api.offers import router as offers_router
from app.api.packages import router as packages_router
from app.api.postbacks import router as postbacks_router
from app.api.profile import router as profile_router
from app.api.ranks import router as ranks_router
from app.api.wallet import router as wallet_router
from app.api.withdrawals import router as withdrawals_router
from app.api.users import router as users_router
from app.api.support import router as support_router
from app.api.marketplace import router as marketplace_router
from app.api.tutorials import router as tutorials_router
from app.api.site_content import router as site_content_router
from app.core.config import settings
from app.core.errors import http_exception_handler, unexpected_exception_handler, validation_exception_handler
from app.core.logging import configure_logging

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

configure_logging()
fastapi_app = FastAPI(title="WorkBit API", version="0.1.0", docs_url="/docs", openapi_url="/api/v1/openapi.json")
fastapi_app.add_middleware(SecurityHeadersMiddleware)
frontend_origins = [settings.frontend_origin]
if settings.environment == "development" and settings.frontend_origin == "http://localhost:3000":
    frontend_origins.append("http://localhost:3001")

fastapi_app.add_exception_handler(StarletteHTTPException, http_exception_handler)
fastapi_app.add_exception_handler(Exception, unexpected_exception_handler)
from fastapi.exceptions import RequestValidationError
fastapi_app.add_exception_handler(RequestValidationError, validation_exception_handler)
fastapi_app.include_router(auth_router, prefix="/api/v1")
fastapi_app.include_router(analytics_router, prefix="/api/v1")
fastapi_app.include_router(notifications_router, prefix="/api/v1")
fastapi_app.include_router(banners_router, prefix="/api/v1")
fastapi_app.include_router(dashboard_router, prefix="/api/v1")
fastapi_app.include_router(deposits_router, prefix="/api/v1")
fastapi_app.include_router(fraud_router, prefix="/api/v1")
fastapi_app.include_router(appeals_router, prefix="/api/v1")
fastapi_app.include_router(offers_router, prefix="/api/v1")
fastapi_app.include_router(packages_router, prefix="/api/v1")
fastapi_app.include_router(postbacks_router, prefix="/api/v1")
fastapi_app.include_router(profile_router, prefix="/api/v1")
fastapi_app.include_router(ranks_router, prefix="/api/v1")
fastapi_app.include_router(wallet_router, prefix="/api/v1")
fastapi_app.include_router(withdrawals_router, prefix="/api/v1")
fastapi_app.include_router(users_router, prefix="/api/v1")
fastapi_app.include_router(support_router, prefix="/api/v1")
fastapi_app.include_router(marketplace_router, prefix="/api/v1")
fastapi_app.include_router(tutorials_router, prefix="/api/v1")
fastapi_app.include_router(site_content_router, prefix="/api/v1")
@fastapi_app.get("/health", tags=["system"])
def health() -> dict[str, str]: return {"status": "ok"}

app = CORSMiddleware(
    app=fastapi_app,
    allow_origins=frontend_origins,
    allow_credentials=True,
    allow_methods=["DELETE", "GET", "POST", "PATCH", "PUT"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)
