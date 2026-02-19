import os

from dotenv import load_dotenv

load_dotenv()

PROJECT_NAME = "Draftly"
API_V1_STR = "/api/v1"

SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL")
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

# WhatsApp Business
WHATSAPP_VERIFY_TOKEN = os.getenv("WHATSAPP_VERIFY_TOKEN", "")
WHATSAPP_ACCESS_TOKEN = os.getenv("WHATSAPP_ACCESS_TOKEN", "")  # legacy fallback
WHATSAPP_PHONE_NUMBER_ID = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "")  # legacy fallback

# Meta App (for Embedded Signup OAuth)
META_APP_ID = os.getenv("META_APP_ID", "")
META_APP_SECRET = os.getenv("META_APP_SECRET", "")
META_GRAPH_API_VERSION = os.getenv("META_GRAPH_API_VERSION", "v19.0")

# LLM provider (Together AI)
TOGETHER_API_KEY = os.getenv("TOGETHER_API_KEY", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")

# Object storage (S3)
S3_BUCKET = os.getenv("S3_BUCKET", "")
S3_REGION = os.getenv("S3_REGION", "")
S3_ACCESS_KEY = os.getenv("S3_ACCESS_KEY", "")
S3_SECRET_KEY = os.getenv("S3_SECRET_KEY", "")
S3_ENDPOINT = os.getenv("S3_ENDPOINT", "")

# File upload
MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", "50"))

# Webhooks
WEBHOOK_SECRET = os.getenv("WEBHOOK_SECRET", "")

# --- Conversation History Selector ---
HISTORY_CONTEXT_ENABLED = os.getenv("HISTORY_CONTEXT_ENABLED", "true").lower() == "true"
# Clamped to [1, 100] to prevent runaway DB fetches from misconfigured env vars
HISTORY_MAX_CANDIDATES = max(1, min(int(os.getenv("HISTORY_MAX_CANDIDATES", "12")), 100))
HISTORY_MAX_TOKENS = max(50, min(int(os.getenv("HISTORY_MAX_TOKENS", "500")), 4000))
HISTORY_LOOKBACK_HOURS = max(1, min(int(os.getenv("HISTORY_LOOKBACK_HOURS", "24")), 168))
HISTORY_SAME_DAY_ENABLED = os.getenv("HISTORY_SAME_DAY_ENABLED", "true").lower() == "true"
# Default false — enable only in staging during rollout validation; disable after stabilisation
HISTORY_SHADOW_LOG_ENABLED = os.getenv("HISTORY_SHADOW_LOG_ENABLED", "false").lower() == "true"
