import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_development_settings_allow_the_local_session_secret():
    settings = Settings(
        _env_file=None,
        environment="development",
        database_url="sqlite://",
        session_secret="development-only-change-me",
    )

    assert settings.session_secret == "development-only-change-me"


@pytest.mark.parametrize(
    "session_secret",
    ["development-only-change-me", "short-secret"],
)
def test_production_settings_reject_weak_session_secret(session_secret):
    with pytest.raises(ValidationError, match="SESSION_SECRET"):
        Settings(
            _env_file=None,
            environment="production",
            database_url="sqlite://",
            session_secret=session_secret,
        )


def test_production_settings_accept_a_long_session_secret():
    settings = Settings(
        _env_file=None,
        environment="production",
        database_url="sqlite://",
        session_secret="randomized-production-session-secret-value",
    )

    assert settings.session_secret == "randomized-production-session-secret-value"
