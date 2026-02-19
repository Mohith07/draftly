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

    async def download_media(
        self,
        media_id: str,
        access_token: str,
        phone_number_id: str,
        max_bytes: int = 20 * 1024 * 1024,  # 20 MB default ceiling for inbound media
    ) -> tuple:
        """
        Download a media file from WhatsApp.
        Returns (file_bytes, mime_type, download_url).

        Raises ValueError for oversized files or untrusted download URLs.
        """
        from urllib.parse import urlparse

        auth_headers = {"Authorization": f"Bearer {access_token}"}

        # Step 1: resolve media_id → download URL + mime_type + file_size
        meta_timeout = httpx.Timeout(connect=10.0, read=15.0, write=5.0, pool=5.0)
        async with httpx.AsyncClient(timeout=meta_timeout) as client:
            resp = await client.get(
                f"{GRAPH_API_BASE}/{self._api_version()}/{media_id}",
                params={"phone_number_id": phone_number_id},
                headers=auth_headers,
            )
            resp.raise_for_status()
            media_info = resp.json()

        download_url = media_info["url"]
        mime_type = media_info.get("mime_type", "application/octet-stream")

        # Pre-download size check using Meta's reported file_size (when available)
        reported_size = media_info.get("file_size")
        if reported_size and reported_size > max_bytes:
            raise ValueError(
                f"[WA] Refusing to download {media_id}: "
                f"file_size {reported_size} bytes exceeds limit of {max_bytes} bytes"
            )

        # Guard: only download from known Meta CDN domains to prevent SSRF
        parsed = urlparse(download_url)
        if not parsed.hostname or not (
            parsed.hostname.endswith(".facebook.com")
            or parsed.hostname.endswith(".whatsapp.net")
            or parsed.hostname.endswith(".cdninstagram.com")
            or parsed.hostname.endswith(".fbcdn.net")
        ):
            raise ValueError(
                f"[WA] Refusing to download from untrusted host: {parsed.hostname}"
            )

        # Step 2: download actual file bytes.
        # Use a generous read timeout (180s) with a fast connect timeout.
        # Content is captured inside the context manager to avoid accessing a
        # closed client's buffer.
        download_timeout = httpx.Timeout(connect=10.0, read=180.0, write=5.0, pool=5.0)
        async with httpx.AsyncClient(
            timeout=download_timeout, follow_redirects=False
        ) as client:
            resp = await client.get(download_url, headers=auth_headers)
            resp.raise_for_status()
            file_bytes = resp.content

        # Post-download size check (in case file_size was absent from metadata)
        if len(file_bytes) > max_bytes:
            raise ValueError(
                f"[WA] Downloaded file {media_id} is {len(file_bytes)} bytes, "
                f"exceeds limit of {max_bytes} bytes"
            )

        logger.info(
            f"[WA] Media downloaded: media_id={media_id} mime_type={mime_type} "
            f"size={len(file_bytes)} bytes"
        )
        return file_bytes, mime_type, download_url


whatsapp_service = WhatsAppService()
