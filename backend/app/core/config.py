import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

PROJECT_NAME = "OrgVectorAI"

SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL")

API_V1_STR = "/api/v1"

GITHUB_APP_ID = os.getenv("GITHUB_APP_ID")
GITHUB_APP_SLUG = os.getenv("GITHUB_APP_SLUG")
GITHUB_APP_PRIVATE_KEY_PATH = Path(
    os.getenv("GITHUB_APP_PRIVATE_KEY_PATH", "config/github-app-private-key.pem")
)
