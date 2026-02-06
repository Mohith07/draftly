from __future__ import annotations

import logging
from typing import Any, Dict, Optional

from fastapi import APIRouter, Header, Request

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/github/webhook")
async def github_webhook(
    request: Request,
    x_github_event: str = Header(..., convert_underscores=False),
    x_hub_signature_256: Optional[str] = Header(None, convert_underscores=False),
) -> Dict[str, Any]:
    payload = await request.json()
    action = payload.get("action")
    if x_github_event == "installation":
        logger.info("GitHub installation event action=%s", action)
    elif x_github_event == "installation_repositories":
        logger.info("GitHub installation_repositories event action=%s", action)
    else:
        logger.info("GitHub event %s received", x_github_event)
    return {"ok": True}
