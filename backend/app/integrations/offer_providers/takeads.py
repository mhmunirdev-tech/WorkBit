from app.core.config import settings

TAKEADS_API_ORIGIN = "https://api.takeads.com"
TAKEADS_API_BASE = f"{TAKEADS_API_ORIGIN}/v1/product/monetize-api/v2"
TAKEADS_SLUG = "takeads"


class TakeadsConfigurationError(RuntimeError):
    pass


def takeads_public_key() -> str:
    if not settings.takeads_enabled:
        raise TakeadsConfigurationError("Takeads integration is disabled.")

    public_key = (settings.takeads_public_key or "").strip()
    if not public_key:
        raise TakeadsConfigurationError("Takeads platform public key is not configured.")
    return public_key
