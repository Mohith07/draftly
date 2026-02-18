"""WhatsApp Cloud API client for sending messages via Meta Graph API."""

import logging

import httpx

from app.core import config

logger = logging.getLogger(__name__)

GRAPH_API_BASE = "https://graph.facebook.com"


class WhatsAppService:

    def _api_version(self) -> str:
        return config.META_GRAPH_API_VERSION or "v19.0"

    async def send_text_message(
        self,
        *,
        phone_number_id: str,
        access_token: str,
        to: str,
        text: str,
    ) -> dict:
        """Send a text message via Meta WhatsApp Cloud API.

        Returns the raw Graph API response dict.
        Raises httpx.HTTPStatusError on API errors.
        """
        url = f"{GRAPH_API_BASE}/{self._api_version()}/{phone_number_id}/messages"
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to,
            "type": "text",
            "text": {"preview_url": False, "body": text},
        }
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(url, json=payload, headers=headers)
            if not resp.is_success:
                try:
                    error_body = resp.json()
                except Exception:
                    error_body = resp.text
                logger.error(
                    f"[WA] API error {resp.status_code} for phone_number_id={phone_number_id}: {error_body}"
                )
            resp.raise_for_status()
            return resp.json()


whatsapp_service = WhatsAppService()
