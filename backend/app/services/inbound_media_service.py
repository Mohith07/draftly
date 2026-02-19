"""Service for processing inbound media messages from WhatsApp."""

import base64
import logging
from typing import Optional

import xlrd
from openai import OpenAI

from app.core import config
from app.services.document_service import document_service

logger = logging.getLogger(__name__)

# Max file size to process (bytes). Falls back to config, default 20 MB for inbound media.
MAX_INBOUND_MEDIA_BYTES = (config.MAX_FILE_SIZE_MB or 20) * 1024 * 1024

SUPPORTED_IMAGE_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
SUPPORTED_DOC_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
}


class InboundMediaService:

    def __init__(self):
        # Lazy-init OpenAI client so we don't fail at import time if key is missing.
        self._openai_client: Optional[OpenAI] = None

    @property
    def openai_client(self) -> OpenAI:
        if self._openai_client is None:
            if not config.OPENAI_API_KEY:
                raise RuntimeError(
                    "OPENAI_API_KEY is not configured — image extraction unavailable"
                )
            self._openai_client = OpenAI(api_key=config.OPENAI_API_KEY)
        return self._openai_client

    def is_supported(self, msg_type: str, mime_type: str) -> bool:
        if msg_type == "image":
            return mime_type in SUPPORTED_IMAGE_MIME_TYPES
        if msg_type == "document":
            return mime_type in SUPPORTED_DOC_MIME_TYPES
        return False

    def check_file_size(self, file_bytes: bytes, label: str) -> None:
        """Raise ValueError if file exceeds the inbound media size limit."""
        if len(file_bytes) > MAX_INBOUND_MEDIA_BYTES:
            mb = len(file_bytes) / (1024 * 1024)
            limit_mb = MAX_INBOUND_MEDIA_BYTES / (1024 * 1024)
            raise ValueError(
                f"{label} file too large: {mb:.1f} MB exceeds limit of {limit_mb:.0f} MB"
            )

    def extract_text_from_image(
        self, image_bytes: bytes, mime_type: str, caption: Optional[str] = None
    ) -> str:
        """Use GPT-4o vision to extract text / describe an inbound image.

        Args:
            image_bytes: Raw image bytes.
            mime_type: Image MIME type (e.g. image/jpeg).
            caption: Optional caption the customer included with the image.
        """
        self.check_file_size(image_bytes, "Image")

        b64 = base64.b64encode(image_bytes).decode("utf-8")

        base_instruction = (
            "This image was sent by a customer via WhatsApp to a support team. "
            "Extract all visible text from the image exactly as written. "
            "If there is little or no text, describe what is shown in 1-2 sentences "
            "focusing on details relevant to customer support "
            "(e.g. product names, error messages, order numbers, prices, damage). "
            "Be concise."
        )
        if caption:
            base_instruction = (
                f'The customer included this caption: "{caption}"\n\n' + base_instruction
            )

        response = self.openai_client.chat.completions.create(
            model="gpt-4o",
            messages=[{
                "role": "user",
                "content": [
                    {"type": "text", "text": base_instruction},
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:{mime_type};base64,{b64}",
                            "detail": "low",
                        },
                    },
                ],
            }],
            max_tokens=500,
        )
        return response.choices[0].message.content.strip()

    def extract_text_from_xls(self, file_bytes: bytes) -> str:
        """Extract text from legacy .xls files using xlrd, preserving column structure."""
        self.check_file_size(file_bytes, "XLS")
        MAX_ROWS_PER_SHEET = 10_000  # guard against formula-bomb / decompression attacks
        workbook = xlrd.open_workbook(file_contents=file_bytes)
        text_parts = []
        for sheet_name in workbook.sheet_names():
            sheet = workbook.sheet_by_name(sheet_name)
            text_parts.append(f"Sheet: {sheet_name}")
            row_limit = min(sheet.nrows, MAX_ROWS_PER_SHEET)
            for row_idx in range(row_limit):
                # Preserve column positions — use empty string for blank cells
                # (matching the behaviour of extract_text_from_xlsx in document_service.py)
                row_text = "\t".join(
                    str(cell).strip() if str(cell).strip() else ""
                    for cell in sheet.row_values(row_idx)
                )
                if row_text.strip():
                    text_parts.append(row_text)
            if sheet.nrows > MAX_ROWS_PER_SHEET:
                text_parts.append(
                    f"[truncated: {sheet.nrows - MAX_ROWS_PER_SHEET} rows omitted]"
                )
        return "\n".join(text_parts)

    def extract_text_from_document(self, file_bytes: bytes, mime_type: str) -> str:
        """Extract raw text from PDF or spreadsheet bytes."""
        self.check_file_size(file_bytes, "Document")
        if mime_type == "application/pdf":
            return document_service.extract_text_from_pdf(file_bytes)
        elif mime_type == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
            return document_service.extract_text_from_xlsx(file_bytes)
        elif mime_type == "application/vnd.ms-excel":
            return self.extract_text_from_xls(file_bytes)
        raise ValueError(f"Unsupported document mime_type: {mime_type}")


inbound_media_service = InboundMediaService()
