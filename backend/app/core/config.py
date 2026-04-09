import os
from typing import Optional

from dotenv import load_dotenv

load_dotenv()


class ConfigError(RuntimeError):
    """Raised when a required runtime setting is missing or unsafe."""


def _get_optional(name: str, default: str = "") -> str:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip()


def _get_required(name: str, *, dev_default: Optional[str] = None) -> str:
    value = _get_optional(name)
    if value:
        return value
    if dev_default is not None and (IS_DEVELOPMENT or IS_TEST):
        return dev_default
    raise ConfigError(f"Missing required environment variable: {name}")


def _get_bool(name: str, default: bool) -> bool:
    return _get_optional(name, str(default)).lower() == "true"


def _get_int(name: str, default: int, *, minimum: Optional[int] = None, maximum: Optional[int] = None) -> int:
    value = int(_get_optional(name, str(default)))
    if minimum is not None:
        value = max(minimum, value)
    if maximum is not None:
        value = min(maximum, value)
    return value


def _get_csv(name: str) -> list[str]:
    raw = _get_optional(name)
    return [item.strip() for item in raw.split(",") if item.strip()]


PROJECT_NAME = "Draftly"
API_V1_STR = "/api/v1"

APP_ENV = (_get_optional("APP_ENV", _get_optional("ENVIRONMENT", "development")) or "development").lower()
IS_DEVELOPMENT = APP_ENV == "development"
IS_TEST = APP_ENV == "test"
IS_STAGING = APP_ENV == "staging"
IS_PRODUCTION = APP_ENV == "production"

LOCAL_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

SQLALCHEMY_DATABASE_URI = _get_required("DATABASE_URL")
REDIS_URL = _get_required("REDIS_URL", dev_default="redis://localhost:6379/0")

SECRET_KEY = _get_required("SECRET_KEY")
if (IS_STAGING or IS_PRODUCTION) and SECRET_KEY == "dev-secret-change-me":
    raise ConfigError("SECRET_KEY must be changed before running in staging or production")

CORS_ORIGINS = _get_csv("CORS_ORIGINS")
if not CORS_ORIGINS:
    if IS_DEVELOPMENT or IS_TEST:
        CORS_ORIGINS = LOCAL_CORS_ORIGINS.copy()
    else:
        raise ConfigError("CORS_ORIGINS must be configured outside development/test")

ACCESS_TOKEN_EXPIRE_MINUTES = _get_int("ACCESS_TOKEN_EXPIRE_MINUTES", 30, minimum=5, maximum=1440)
REFRESH_TOKEN_EXPIRE_DAYS = _get_int("REFRESH_TOKEN_EXPIRE_DAYS", 14, minimum=1, maximum=90)
COOKIE_SECURE = _get_bool("COOKIE_SECURE", IS_STAGING or IS_PRODUCTION)

DB_POOL_SIZE = _get_int("DB_POOL_SIZE", 5, minimum=1, maximum=50)
DB_MAX_OVERFLOW = _get_int("DB_MAX_OVERFLOW", 10, minimum=0, maximum=100)
DB_POOL_TIMEOUT = _get_int("DB_POOL_TIMEOUT", 30, minimum=5, maximum=300)
DB_POOL_RECYCLE = _get_int("DB_POOL_RECYCLE", 1800, minimum=60, maximum=86400)

# WhatsApp Business
WHATSAPP_VERIFY_TOKEN = _get_optional("WHATSAPP_VERIFY_TOKEN")
WHATSAPP_ACCESS_TOKEN = _get_optional("WHATSAPP_ACCESS_TOKEN")  # legacy fallback
WHATSAPP_PHONE_NUMBER_ID = _get_optional("WHATSAPP_PHONE_NUMBER_ID")  # legacy fallback

# Meta App (for Embedded Signup OAuth)
META_APP_ID = _get_optional("META_APP_ID")
META_APP_SECRET = _get_optional("META_APP_SECRET")
META_GRAPH_API_VERSION = _get_optional("META_GRAPH_API_VERSION", "v19.0")

# LLM provider
TOGETHER_API_KEY = _get_optional("TOGETHER_API_KEY")
OPENAI_API_KEY = _get_optional("OPENAI_API_KEY")

FILE_STORAGE_BACKEND = _get_optional(
    "FILE_STORAGE_BACKEND",
    "local" if (IS_DEVELOPMENT or IS_TEST) else "s3",
).lower()
if FILE_STORAGE_BACKEND not in {"local", "s3"}:
    raise ConfigError("FILE_STORAGE_BACKEND must be either 'local' or 's3'")

# Object storage (S3)
S3_BUCKET = _get_optional("S3_BUCKET")
S3_REGION = _get_optional("S3_REGION")
S3_ACCESS_KEY = _get_optional("S3_ACCESS_KEY")
S3_SECRET_KEY = _get_optional("S3_SECRET_KEY")
S3_ENDPOINT = _get_optional("S3_ENDPOINT")

if FILE_STORAGE_BACKEND == "s3":
    missing_s3 = [
        key
        for key, value in {
            "S3_BUCKET": S3_BUCKET,
            "S3_REGION": S3_REGION,
            "S3_ACCESS_KEY": S3_ACCESS_KEY,
            "S3_SECRET_KEY": S3_SECRET_KEY,
        }.items()
        if not value
    ]
    if missing_s3:
        raise ConfigError(
            "S3 storage is enabled but the following variables are missing: "
            + ", ".join(missing_s3)
        )

# File upload
MAX_FILE_SIZE_MB = _get_int("MAX_FILE_SIZE_MB", 50, minimum=1, maximum=500)

REQUIRE_WEBHOOK_SIGNATURE = IS_STAGING or IS_PRODUCTION
WEBHOOK_SECRET = _get_optional("WEBHOOK_SECRET")
if REQUIRE_WEBHOOK_SIGNATURE and not WEBHOOK_SECRET:
    raise ConfigError("WEBHOOK_SECRET must be configured in staging and production")

# --- Conversation History Selector ---
HISTORY_CONTEXT_ENABLED = _get_bool("HISTORY_CONTEXT_ENABLED", True)
HISTORY_MAX_CANDIDATES = _get_int("HISTORY_MAX_CANDIDATES", 12, minimum=1, maximum=100)
HISTORY_MAX_TOKENS = _get_int("HISTORY_MAX_TOKENS", 500, minimum=50, maximum=4000)
HISTORY_LOOKBACK_HOURS = _get_int("HISTORY_LOOKBACK_HOURS", 24, minimum=1, maximum=168)
HISTORY_SAME_DAY_ENABLED = _get_bool("HISTORY_SAME_DAY_ENABLED", True)
HISTORY_SHADOW_LOG_ENABLED = _get_bool("HISTORY_SHADOW_LOG_ENABLED", False)
