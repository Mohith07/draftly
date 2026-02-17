"""Meta Embedded Signup OAuth service.

Handles server-side token exchange and credential retrieval from Meta Graph API.
The client_secret never leaves the backend.
"""

import logging
from typing import Optional, Tuple

import httpx

from app.core import config

logger = logging.getLogger(__name__)

GRAPH_BASE = "https://graph.facebook.com"


class MetaAPIError(Exception):
    """Raised when Meta Graph API returns an error response."""

    def __init__(self, message: str, meta_code: int = 0):
        super().__init__(message)
        self.meta_code = meta_code


class MetaOAuthService:
    """Handles Meta Embedded Signup OAuth flow."""

    def _base_url(self) -> str:
        return f"{GRAPH_BASE}/{config.META_GRAPH_API_VERSION}"

    def _check_config(self) -> None:
        if not config.META_APP_ID or not config.META_APP_SECRET:
            raise Exception(
                "META_APP_ID and META_APP_SECRET must be set for Embedded Signup"
            )

    async def exchange_code_for_token(self, code: str, redirect_uri: Optional[str] = None) -> str:
        """Exchange a short-lived OAuth code for a User Access Token.

        FB.login() with response_type='code' uses facebook.com/connect/login_success.html
        as its internal redirect. This must be listed in Valid OAuth Redirect URIs.
        """
        self._check_config()

        url = f"{self._base_url()}/oauth/access_token"
        params = {
            "client_id": config.META_APP_ID,
            "client_secret": config.META_APP_SECRET,
            "code": code,
        }
        if redirect_uri:
            params["redirect_uri"] = redirect_uri

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)

        data = resp.json()
        logger.debug(f"[META] Token exchange status={resp.status_code}")

        if resp.status_code != 200 or "access_token" not in data:
            err = data.get("error", {})
            raise MetaAPIError(
                err.get("message", "Token exchange failed"),
                meta_code=err.get("code", 0),
            )

        return data["access_token"]

    async def get_waba_and_business(self, token: str) -> Tuple[str, str]:
        """Return (waba_id, business_id) using debug_token granular_scopes.

        Embedded Signup grants the token access to specific WABAs. The
        debug_token endpoint exposes these via granular_scopes without
        needing the business_management permission.
        """
        app_token = f"{config.META_APP_ID}|{config.META_APP_SECRET}"

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{GRAPH_BASE}/debug_token",
                params={"input_token": token, "access_token": app_token},
            )

        data = resp.json()
        logger.debug(f"[META] debug_token status={resp.status_code}")

        if resp.status_code != 200 or "data" not in data:
            err = data.get("error", {})
            logger.warning(f"[META] debug_token failed: {data!r}")
            raise MetaAPIError(
                err.get("message", "Failed to inspect token"),
                meta_code=err.get("code", 0),
            )

        token_data = data["data"]
        granular_scopes = token_data.get("granular_scopes", [])

        waba_id = None
        for entry in granular_scopes:
            if entry.get("scope") == "whatsapp_business_management":
                targets = entry.get("target_ids", [])
                if targets:
                    waba_id = targets[0]
                    break

        if not waba_id:
            logger.warning(f"[META] debug_token data: {token_data}")
            raise MetaAPIError(
                "No WhatsApp Business Account found in token. "
                "Make sure you selected a WABA during the signup flow."
            )

        # Fetch business_id from the WABA
        async with httpx.AsyncClient(timeout=10.0) as client:
            waba_resp = await client.get(
                f"{GRAPH_BASE}/{config.META_GRAPH_API_VERSION}/{waba_id}",
                params={"fields": "id,owner_business_id", "access_token": token},
            )

        waba_data = waba_resp.json()
        business_id = waba_data.get("owner_business_id", waba_id)

        logger.info(f"[META] Resolved waba_id={waba_id} business_id={business_id}")
        return waba_id, business_id

    async def get_phone_number(
        self, token: str, waba_id: str
    ) -> Tuple[str, str]:
        """Return (phone_number_id, display_number) for the first phone on the WABA."""
        url = f"{self._base_url()}/{waba_id}/phone_numbers"

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                url,
                params={"fields": "id,display_phone_number,verified_name", "access_token": token},
            )

        data = resp.json()
        logger.debug(f"[META] phone_numbers status={resp.status_code}")

        if resp.status_code != 200 or "data" not in data:
            err = data.get("error", {})
            raise MetaAPIError(
                err.get("message", "Failed to fetch phone numbers"),
                meta_code=err.get("code", 0),
            )

        phones = data["data"]
        if not phones:
            raise MetaAPIError("No phone numbers registered on this WABA")

        phone = phones[0]
        phone_number_id = phone["id"]
        display_number = phone.get("display_phone_number", "")

        logger.info(f"[META] Resolved phone_number_id={phone_number_id} display={display_number}")
        return phone_number_id, display_number


# Singleton instance
meta_oauth_service = MetaOAuthService()
