from __future__ import annotations

from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core import config
from app.core.auth import get_current_active_user
from app.db import models
from app.db.session import get_db
from app.services import github as github_service

github_router = APIRouter(prefix="/api/github", tags=["github"])


class InstallationPayload(BaseModel):
    installationId: int
    setupAction: Optional[str] = None


@github_router.get("/install-url")
def get_install_url(current_user: models.User = Depends(get_current_active_user)) -> Dict[str, str]:
    if not config.GITHUB_APP_SLUG:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GitHub App configuration missing",
        )
    url = f"https://github.com/apps/{config.GITHUB_APP_SLUG}/installations/new"
    return {"url": url}


@github_router.post("/installation")
def upsert_installation(
    payload: InstallationPayload,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
) -> Dict[str, Any]:
    installation_id = payload.installationId
    installation = github_service.get_installation_details(installation_id)
    account = installation.get("account") or {}
    account_login = account.get("login")
    account_type = account.get("type")
    if not account_login or not account_type:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Invalid GitHub installation data",
        )

    record = (
        db.query(models.GitHubInstallation)
        .filter(models.GitHubInstallation.installation_id == installation_id)
        .first()
    )
    if record:
        record.user_id = current_user.id
        record.account_login = account_login
        record.account_type = account_type
    else:
        record = models.GitHubInstallation(
            user_id=current_user.id,
            installation_id=installation_id,
            account_login=account_login,
            account_type=account_type,
        )
        db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "status": "ok",
        "installationId": record.installation_id,
        "accountLogin": record.account_login,
        "accountType": record.account_type,
    }


@github_router.get("/connected")
def get_connected_installation(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
) -> Dict[str, Any]:
    record = (
        db.query(models.GitHubInstallation)
        .filter(models.GitHubInstallation.user_id == current_user.id)
        .first()
    )
    if not record:
        return {"connected": False}

    token = github_service.get_installation_access_token(record.installation_id)
    repositories = github_service.list_repositories_for_installation(token)

    return {
        "connected": True,
        "installationId": record.installation_id,
        "accountLogin": record.account_login,
        "accountType": record.account_type,
        "repositories": repositories,
    }
