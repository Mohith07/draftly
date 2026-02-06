from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import jwt
import requests
from fastapi import HTTPException, status

from app.core import config

GITHUB_API_BASE = "https://api.github.com"


def _require_github_configuration() -> None:
    if not config.GITHUB_APP_ID or not config.GITHUB_APP_PRIVATE_KEY_PATH.exists():
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GitHub App configuration missing",
        )


def create_github_app_jwt() -> str:
    """Create a JWT for authenticating as the GitHub App."""
    _require_github_configuration()
    private_key = config.GITHUB_APP_PRIVATE_KEY_PATH.read_bytes()
    now = datetime.now(timezone.utc)
    payload = {
        "iat": int((now - timedelta(seconds=60)).timestamp()),
        "exp": int((now + timedelta(minutes=10)).timestamp()),
        "iss": config.GITHUB_APP_ID,
    }
    return jwt.encode(payload, private_key, algorithm="RS256")


def _request_github(
    method: str,
    url: str,
    *,
    headers: Optional[Dict[str, str]] = None,
    json: Optional[Dict[str, Any]] = None,
) -> requests.Response:
    final_headers = {"Accept": "application/vnd.github+json"}
    if headers:
        final_headers.update(headers)
    response = requests.request(method, url, headers=final_headers, json=json, timeout=10)
    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="GitHub API error",
        )
    return response


def get_installation_access_token(installation_id: int) -> str:
    """Exchange an installation_id for a short-lived installation access token."""
    app_jwt = create_github_app_jwt()
    url = f"{GITHUB_API_BASE}/app/installations/{installation_id}/access_tokens"
    response = _request_github(
        "POST",
        url,
        headers={"Authorization": f"Bearer {app_jwt}"},
    )
    data = response.json()
    token = data.get("token")
    if not token:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="GitHub API error",
        )
    return token


def list_repositories_for_installation(installation_token: str) -> List[Dict[str, Any]]:
    """Return repositories accessible to the installation."""
    url = f"{GITHUB_API_BASE}/installation/repositories"
    response = _request_github(
        "GET",
        url,
        headers={"Authorization": f"Bearer {installation_token}"},
    )
    repos = []
    for repo in response.json().get("repositories", []):
        repos.append(
            {
                "id": repo["id"],
                "name": repo["name"],
                "fullName": repo["full_name"],
            }
        )
    return repos


def get_installation_details(installation_id: int) -> Dict[str, Any]:
    """Fetch metadata about an installation."""
    app_jwt = create_github_app_jwt()
    url = f"{GITHUB_API_BASE}/app/installations/{installation_id}"
    response = _request_github(
        "GET",
        url,
        headers={"Authorization": f"Bearer {app_jwt}"},
    )
    return response.json()
