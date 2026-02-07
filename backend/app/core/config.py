import os

from dotenv import load_dotenv

load_dotenv()

PROJECT_NAME = "Draftly"
API_V1_STR = "/api/v1"

SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL")
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

# WhatsApp Business (stub for now)
WHATSAPP_VERIFY_TOKEN = os.getenv("WHATSAPP_VERIFY_TOKEN", "")
WHATSAPP_ACCESS_TOKEN = os.getenv("WHATSAPP_ACCESS_TOKEN", "")
WHATSAPP_PHONE_NUMBER_ID = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "")

# LLM provider (Together AI)
TOGETHER_API_KEY = os.getenv("TOGETHER_API_KEY", "")

# Object storage (S3)
S3_BUCKET = os.getenv("S3_BUCKET", "")
S3_REGION = os.getenv("S3_REGION", "")
S3_ACCESS_KEY = os.getenv("S3_ACCESS_KEY", "")
S3_SECRET_KEY = os.getenv("S3_SECRET_KEY", "")
S3_ENDPOINT = os.getenv("S3_ENDPOINT", "")

# Webhooks
WEBHOOK_SECRET = os.getenv("WEBHOOK_SECRET", "")
