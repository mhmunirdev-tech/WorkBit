import logging

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

def error(code: str, message: str, status: int) -> JSONResponse:
    return JSONResponse(status_code=status, content={"success": False, "error": {"code": code, "message": message}})

async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    messages = {
        401: ("UNAUTHENTICATED", "Authentication is required."),
        403: ("FORBIDDEN", "You do not have permission to perform this action."),
        402: ("PAYMENT_REQUIRED", "An approved package is required for this action."),
        404: ("NOT_FOUND", "The requested resource was not found."),
        429: ("RATE_LIMITED", "Please wait before trying this action again."),
        503: ("SERVICE_UNAVAILABLE", "The service is temporarily unavailable."),
        410: ("ENDPOINT_RETIRED", "This endpoint is no longer available."),
    }
    upstream_catalog_paths = {
        "/api/v1/offers/providers/offerwall-me/catalog": "Offerwall.me could not provide valid offers.",
        "/api/v1/offers/providers/admitad/catalog": "Admitad could not provide valid partner stores.",
        "/api/v1/offers/providers/takeads/catalog": "Takeads could not provide valid partner stores.",
    }
    if exc.status_code == 502 and request.url.path in upstream_catalog_paths:
        default = upstream_catalog_paths[request.url.path]
        message = exc.detail if isinstance(exc.detail, str) else default
        return error("UPSTREAM_ERROR", message, exc.status_code)

    code, default = messages.get(exc.status_code, ("REQUEST_ERROR", "The request could not be completed."))
    message = str(exc.detail) if exc.status_code in {400, 402, 410, 429, 503} else default
    return error(code, message, exc.status_code)


async def validation_exception_handler(_: Request, __: RequestValidationError) -> JSONResponse:
    return error("VALIDATION_ERROR", "Invalid request.", 422)


async def unexpected_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logging.error(
        "unhandled API exception method=%s path=%s",
        request.method,
        request.url.path,
        exc_info=(type(exc), exc, exc.__traceback__),
    )
    return error("INTERNAL_SERVER_ERROR", "An unexpected error occurred.", 500)
