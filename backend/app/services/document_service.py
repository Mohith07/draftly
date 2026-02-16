"""Document service for file upload, text extraction, and chunking."""

import csv
import io
import os
import re
import tempfile
from datetime import datetime
from typing import List, Optional, Tuple

import boto3
from botocore.exceptions import ClientError
from pypdf import PdfReader
from docx import Document
from openpyxl import load_workbook

from app.core import config


class DocumentService:
    """Service for document upload and text extraction."""

    def __init__(self):
        self.s3_client = None
        s3_region = (config.S3_REGION or "").strip()
        if config.S3_BUCKET and config.S3_ACCESS_KEY and config.S3_SECRET_KEY and s3_region:
            try:
                self.s3_client = boto3.client(
                    "s3",
                    region_name=s3_region,
                    aws_access_key_id=config.S3_ACCESS_KEY,
                    aws_secret_access_key=config.S3_SECRET_KEY,
                    endpoint_url=config.S3_ENDPOINT if config.S3_ENDPOINT else None,
                )
            except Exception:
                self.s3_client = None

    def validate_file(self, file_size: int, mime_type: str) -> Tuple[bool, Optional[str]]:
        """Validate file size and type."""
        max_size = config.MAX_FILE_SIZE_MB * 1024 * 1024

        if file_size > max_size:
            return False, f"File size exceeds maximum allowed size of {config.MAX_FILE_SIZE_MB} MB"

        allowed_types = [
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "text/csv",
            "text/plain",
        ]

        if mime_type not in allowed_types:
            return False, f"File type {mime_type} is not supported"

        return True, None

    async def upload_file(
        self, file_content: bytes, file_name: str, tenant_id: int, user_id: int
    ) -> str:
        """Upload file to S3 or local storage and return file path."""
        timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
        s3_key = f"documents/{tenant_id}/{user_id}/{timestamp}_{file_name}"

        if self.s3_client:
            try:
                self.s3_client.put_object(
                    Bucket=config.S3_BUCKET,
                    Key=s3_key,
                    Body=file_content,
                )
                return s3_key
            except ClientError as e:
                raise Exception(f"Failed to upload file to S3: {str(e)}")
        else:
            # Fallback to local storage
            local_dir = f"/tmp/draftly/documents/{tenant_id}/{user_id}"
            os.makedirs(local_dir, exist_ok=True)
            local_path = os.path.join(local_dir, f"{timestamp}_{file_name}")
            with open(local_path, "wb") as f:
                f.write(file_content)
            return local_path

    async def download_file(self, file_path: str) -> bytes:
        """Download file from S3 or local storage."""
        if self.s3_client and not file_path.startswith("/"):
            try:
                response = self.s3_client.get_object(Bucket=config.S3_BUCKET, Key=file_path)
                return response["Body"].read()
            except ClientError as e:
                raise Exception(f"Failed to download file from S3: {str(e)}")
        else:
            # Local storage
            with open(file_path, "rb") as f:
                return f.read()

    async def delete_file(self, file_path: str) -> None:
        """Delete file from S3 or local storage."""
        if self.s3_client and not file_path.startswith("/"):
            try:
                self.s3_client.delete_object(Bucket=config.S3_BUCKET, Key=file_path)
            except ClientError as e:
                raise Exception(f"Failed to delete file from S3: {str(e)}")
        else:
            # Local storage
            if os.path.exists(file_path):
                os.remove(file_path)

    def extract_text_from_pdf(self, file_content: bytes) -> str:
        """Extract text from PDF file."""
        try:
            pdf_reader = PdfReader(io.BytesIO(file_content))
            text_parts = []
            for page in pdf_reader.pages:
                text = page.extract_text()
                if text:
                    text_parts.append(text)
            return "\n\n".join(text_parts)
        except Exception as e:
            raise Exception(f"Failed to extract text from PDF: {str(e)}")

    def extract_text_from_docx(self, file_content: bytes) -> str:
        """Extract text from DOCX file."""
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
                tmp.write(file_content)
                tmp.flush()
                doc = Document(tmp.name)
                text_parts = [paragraph.text for paragraph in doc.paragraphs if paragraph.text.strip()]
                os.unlink(tmp.name)
                return "\n\n".join(text_parts)
        except Exception as e:
            raise Exception(f"Failed to extract text from DOCX: {str(e)}")

    def extract_text_from_xlsx(self, file_content: bytes) -> str:
        """Extract text from XLSX file."""
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=".xlsx") as tmp:
                tmp.write(file_content)
                tmp.flush()
                workbook = load_workbook(tmp.name, data_only=True)
                text_parts = []

                for sheet_name in workbook.sheetnames:
                    sheet = workbook[sheet_name]
                    text_parts.append(f"Sheet: {sheet_name}")

                    for row in sheet.iter_rows(values_only=True):
                        row_text = "\t".join([str(cell) if cell is not None else "" for cell in row])
                        if row_text.strip():
                            text_parts.append(row_text)

                os.unlink(tmp.name)
                return "\n".join(text_parts)
        except Exception as e:
            raise Exception(f"Failed to extract text from XLSX: {str(e)}")

    def extract_text_from_csv(self, file_content: bytes) -> str:
        """Extract text from CSV file."""
        try:
            text = file_content.decode("utf-8")
            return text
        except UnicodeDecodeError:
            # Try latin-1 encoding as fallback
            text = file_content.decode("latin-1")
            return text
        except Exception as e:
            raise Exception(f"Failed to extract text from CSV: {str(e)}")

    def extract_text_from_txt(self, file_content: bytes) -> str:
        """Extract text from TXT file."""
        try:
            return file_content.decode("utf-8")
        except UnicodeDecodeError:
            return file_content.decode("latin-1")
        except Exception as e:
            raise Exception(f"Failed to extract text from TXT: {str(e)}")

    async def extract_text(self, file_content: bytes, mime_type: str) -> str:
        """Extract text from file based on mime type."""
        if mime_type == "application/pdf":
            return self.extract_text_from_pdf(file_content)
        elif mime_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
            return self.extract_text_from_docx(file_content)
        elif mime_type == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
            return self.extract_text_from_xlsx(file_content)
        elif mime_type == "text/csv":
            return self.extract_text_from_csv(file_content)
        elif mime_type == "text/plain":
            return self.extract_text_from_txt(file_content)
        else:
            raise Exception(f"Unsupported mime type: {mime_type}")

    def chunk_text(self, text: str, doc_type: str = "generic") -> List[dict]:
        """Dispatch to the appropriate chunker based on doc_type."""
        if doc_type == "faq":
            return self._chunk_faq(text)
        elif doc_type == "pricing":
            return self._chunk_pricing(text)
        elif doc_type == "policy":
            return self._chunk_policy(text)
        elif doc_type == "product_catalog":
            return self._chunk_product_catalog(text)
        elif doc_type == "troubleshooting":
            return self._chunk_troubleshooting(text)
        else:
            return self._chunk_generic(text)

    @staticmethod
    def _find_nearest_heading(text: str, position: int) -> Optional[str]:
        """Scan backward from position to find the most recent heading line."""
        # Get all text before the position
        preceding = text[:position]
        lines = preceding.splitlines()

        # Walk backward through lines to find a heading
        for line in reversed(lines):
            stripped = line.strip()
            if not stripped:
                continue
            # Markdown heading: starts with #
            if stripped.startswith("#"):
                return stripped.lstrip("#").strip()
            # ALL CAPS line (at least 3 chars, mostly alphabetic)
            if (
                len(stripped) >= 3
                and stripped == stripped.upper()
                and sum(c.isalpha() for c in stripped) >= len(stripped) * 0.5
            ):
                return stripped
            # Stop searching after hitting a non-heading content line
            # (only look at the most recent heading-like lines)
            break

        return None

    def _chunk_generic(
        self, text: str, chunk_size: int = 1000, overlap: int = 200
    ) -> List[dict]:
        """Chunk text into overlapping segments, prepending section headings for context."""
        chunks = []
        text = text.strip()

        if not text:
            return chunks

        start = 0
        chunk_index = 0

        while start < len(text):
            end = start + chunk_size
            chunk_text = text[start:end]

            # Try to break at sentence boundaries
            if end < len(text):
                last_period = chunk_text.rfind(".")
                last_newline = chunk_text.rfind("\n")
                break_point = max(last_period, last_newline)

                if break_point > chunk_size * 0.5:  # Only break if we're past halfway
                    end = start + break_point + 1
                    chunk_text = text[start:end]

            # Prepend nearest section heading for embedding context
            heading = self._find_nearest_heading(text, start)
            content = chunk_text.strip()
            if heading and not content.startswith(heading):
                content = f"[Section: {heading}]\n{content}"

            chunks.append(
                {
                    "chunk_index": chunk_index,
                    "content": content,
                    "start_char": start,
                    "end_char": end,
                }
            )

            start = end - overlap if end < len(text) else len(text)
            chunk_index += 1

        return chunks

    # Maximum characters per chunk before falling back to generic sub-chunking.
    # ~500 tokens ≈ 2000 chars — keeps embeddings focused on a single concept.
    _MAX_CHUNK_CHARS = 2000

    def _chunk_faq(self, text: str) -> List[dict]:
        """Chunk FAQ text by Q&A pairs."""
        chunks = []
        chunk_index = 0
        blocks = text.split("\n\n")

        pos = 0
        for block in blocks:
            block_start = text.find(block, pos)
            if block_start == -1:
                block_start = pos
            block_end = block_start + len(block)
            pos = block_end

            lines = block.splitlines()
            if not lines:
                continue

            # Find the question line (ends with '?')
            question_lines = []
            answer_lines = []
            found_question = False
            for line in lines:
                stripped = line.strip()
                if not found_question and stripped.endswith("?"):
                    question_lines.append(stripped)
                    found_question = True
                elif found_question:
                    answer_lines.append(stripped)
                else:
                    # Lines before a question are treated as part of the question
                    question_lines.append(stripped)

            if found_question:
                question = " ".join(q for q in question_lines if q)
                answer = "\n".join(a for a in answer_lines if a)
                content = f"Q: {question}\nA: {answer}".strip()
            else:
                # No question mark found — standalone block
                content = block.strip()

            if not content:
                continue

            # Guard: sub-chunk oversized FAQ answers so embeddings stay focused
            if len(content) > self._MAX_CHUNK_CHARS:
                for sub in self._chunk_generic(content):
                    chunks.append(
                        {
                            "chunk_index": chunk_index,
                            "content": sub["content"],
                            "start_char": block_start + sub["start_char"],
                            "end_char": block_start + sub["end_char"],
                        }
                    )
                    chunk_index += 1
            else:
                chunks.append(
                    {
                        "chunk_index": chunk_index,
                        "content": content,
                        "start_char": block_start,
                        "end_char": block_end,
                    }
                )
                chunk_index += 1

        return chunks

    def _chunk_pricing(self, text: str) -> List[dict]:
        """Chunk pricing CSV one row per chunk with structured metadata."""
        chunks = []
        chunk_index = 0
        lines = text.splitlines()

        if not lines:
            return chunks

        # Detect header row
        header_cols: List[str] = []
        start_idx = 0
        first = lines[0].lower()
        if not any(ch.isdigit() for ch in first) or any(
            word in first for word in ("price", "item", "name", "plan", "feature", "description")
        ):
            try:
                reader = csv.reader([lines[0]])
                header_cols = [col.strip().lower() for col in next(reader)]
            except Exception:
                header_cols = []
            start_idx = 1

        pos = 0
        if start_idx > 0:
            pos = len(lines[0]) + 1

        for line in lines[start_idx:]:
            line_start = text.find(line, pos)
            if line_start == -1:
                line_start = pos
            line_end = line_start + len(line)
            pos = line_end + 1

            stripped = line.strip()
            if not stripped:
                continue

            # Parse CSV row into structured metadata
            chunk_meta: dict = {}
            if "," in stripped:
                try:
                    reader = csv.reader([stripped])
                    row_vals = [col.strip() for col in next(reader)]

                    if header_cols:
                        # Map header names to values
                        for i, col_name in enumerate(header_cols):
                            val = row_vals[i] if i < len(row_vals) else ""
                            if not val:
                                continue
                            # Normalise common column names
                            if col_name in ("item", "plan", "name", "product"):
                                chunk_meta["item"] = val
                            elif col_name in ("price", "cost", "rate", "amount"):
                                chunk_meta["price"] = val
                            elif col_name in ("description", "details", "features", "info"):
                                chunk_meta["description"] = val
                            else:
                                chunk_meta[col_name] = val
                    else:
                        # No header: first col = item, second = price, rest = description
                        if len(row_vals) >= 1:
                            chunk_meta["item"] = row_vals[0]
                        if len(row_vals) >= 2:
                            chunk_meta["price"] = row_vals[1]
                        if len(row_vals) >= 3:
                            chunk_meta["description"] = " | ".join(row_vals[2:])

                    # Human-readable content for embeddings/display
                    parts = []
                    if chunk_meta.get("item"):
                        parts.append(chunk_meta["item"])
                    if chunk_meta.get("price"):
                        parts.append(chunk_meta["price"])
                    if chunk_meta.get("description"):
                        parts.append(chunk_meta["description"])
                    content = " — ".join(parts) if parts else stripped
                except Exception:
                    content = stripped
            else:
                content = stripped
                # Try to split by common delimiters for non-CSV lines
                for sep in (" - ", " : ", "\t"):
                    if sep in stripped:
                        parts = [p.strip() for p in stripped.split(sep, 1)]
                        if len(parts) == 2:
                            chunk_meta["item"] = parts[0]
                            chunk_meta["price"] = parts[1]
                        break

            chunks.append(
                {
                    "chunk_index": chunk_index,
                    "content": content,
                    "start_char": line_start,
                    "end_char": line_end,
                    "chunk_metadata": chunk_meta,
                }
            )
            chunk_index += 1

        return chunks

    def _chunk_policy(self, text: str) -> List[dict]:
        """Chunk policy text by section headings."""
        lines = text.splitlines()

        def _is_heading(idx: int) -> bool:
            line = lines[idx].strip()
            if not line:
                return False
            # Starts with '#'
            if line.startswith("#"):
                return True
            # ALL CAPS (at least a few chars)
            if len(line) > 2 and line == line.upper() and any(c.isalpha() for c in line):
                return True
            # Next line is '---' or '==='
            if idx + 1 < len(lines):
                next_line = lines[idx + 1].strip()
                if re.match(r"^[-=]{3,}$", next_line):
                    return True
            return False

        # Find heading positions
        heading_indices = [i for i in range(len(lines)) if _is_heading(i)]

        if not heading_indices:
            return self._chunk_generic(text)

        chunks = []
        chunk_index = 0

        # Compute cumulative char positions per line
        line_starts = []
        pos = 0
        for line in lines:
            line_starts.append(pos)
            pos += len(line) + 1  # +1 for newline

        def _lines_to_char_range(start_line: int, end_line: int):
            s = line_starts[start_line]
            e = line_starts[end_line - 1] + len(lines[end_line - 1]) if end_line > start_line else s
            return s, e

        for i, heading_idx in enumerate(heading_indices):
            next_heading_idx = heading_indices[i + 1] if i + 1 < len(heading_indices) else len(lines)
            section_lines = lines[heading_idx:next_heading_idx]
            content = "\n".join(section_lines).strip()
            if not content:
                continue
            start_char, end_char = _lines_to_char_range(heading_idx, next_heading_idx)

            # Guard: sub-chunk oversized sections so embeddings stay focused
            if len(content) > self._MAX_CHUNK_CHARS:
                for sub in self._chunk_generic(content):
                    chunks.append(
                        {
                            "chunk_index": chunk_index,
                            "content": sub["content"],
                            "start_char": start_char + sub["start_char"],
                            "end_char": start_char + sub["end_char"],
                        }
                    )
                    chunk_index += 1
            else:
                chunks.append(
                    {
                        "chunk_index": chunk_index,
                        "content": content,
                        "start_char": start_char,
                        "end_char": end_char,
                    }
                )
                chunk_index += 1

        return chunks

    def _chunk_product_catalog(self, text: str) -> List[dict]:
        """Chunk product catalog text one product per double-newline block with structured metadata."""
        blocks = text.split("\n\n")

        non_empty = [b.strip() for b in blocks if b.strip()]
        if len(non_empty) < 2:
            return self._chunk_generic(text)

        chunks = []
        chunk_index = 0
        pos = 0

        for block in blocks:
            block_start = text.find(block, pos)
            if block_start == -1:
                block_start = pos
            block_end = block_start + len(block)
            pos = block_end + 2

            content = block.strip()
            if not content:
                continue

            # Extract structured metadata from the block
            chunk_meta: dict = {}
            lines = content.splitlines()
            if lines:
                # First line is typically the product name
                chunk_meta["item"] = lines[0].strip().lstrip("#").strip()
                # Look for price pattern in any line
                for line in lines[1:]:
                    stripped = line.strip()
                    # Price: lines containing currency symbols or "price"
                    if any(sym in stripped for sym in ("₹", "$", "€", "£", "Rs", "INR")) or \
                       re.search(r"(?i)(price|cost|rate|amount)\s*[:=]", stripped):
                        chunk_meta["price"] = stripped
                    # Description: everything else concatenated
                    else:
                        existing = chunk_meta.get("description", "")
                        chunk_meta["description"] = (existing + " " + stripped).strip() if existing else stripped

            if len(content) > 2000:
                sub_chunks = self._chunk_generic(content)
                for sub in sub_chunks:
                    chunks.append(
                        {
                            "chunk_index": chunk_index,
                            "content": sub["content"],
                            "start_char": block_start + sub["start_char"],
                            "end_char": block_start + sub["end_char"],
                            "chunk_metadata": chunk_meta,
                        }
                    )
                    chunk_index += 1
            else:
                chunks.append(
                    {
                        "chunk_index": chunk_index,
                        "content": content,
                        "start_char": block_start,
                        "end_char": block_end,
                        "chunk_metadata": chunk_meta,
                    }
                )
                chunk_index += 1

        return chunks

    def _chunk_troubleshooting(self, text: str) -> List[dict]:
        """Chunk troubleshooting text by problem/symptom headings."""
        lines = text.splitlines()

        def _is_symptom_heading(line: str) -> bool:
            stripped = line.strip()
            if not stripped:
                return False
            # Numbered: "1.", "Step 1", "Problem:"
            if re.match(r"^\d+\.", stripped):
                return True
            if re.match(r"^(step\s+\d+|problem:)", stripped, re.IGNORECASE):
                return True
            # ALL CAPS
            if len(stripped) > 2 and stripped == stripped.upper() and any(c.isalpha() for c in stripped):
                return True
            # ## heading
            if stripped.startswith("##"):
                return True
            return False

        heading_indices = [i for i in range(len(lines)) if _is_symptom_heading(lines[i])]

        if not heading_indices:
            return self._chunk_generic(text)

        chunks = []
        chunk_index = 0

        # Compute cumulative char positions per line
        line_starts = []
        pos = 0
        for line in lines:
            line_starts.append(pos)
            pos += len(line) + 1

        for i, heading_idx in enumerate(heading_indices):
            next_heading_idx = heading_indices[i + 1] if i + 1 < len(heading_indices) else len(lines)
            section_lines = lines[heading_idx:next_heading_idx]
            content = "\n".join(section_lines).strip()
            if not content:
                continue
            start_char = line_starts[heading_idx]
            end_line = next_heading_idx - 1
            end_char = line_starts[end_line] + len(lines[end_line])

            # Guard: sub-chunk oversized sections so embeddings stay focused
            if len(content) > self._MAX_CHUNK_CHARS:
                for sub in self._chunk_generic(content):
                    chunks.append(
                        {
                            "chunk_index": chunk_index,
                            "content": sub["content"],
                            "start_char": start_char + sub["start_char"],
                            "end_char": start_char + sub["end_char"],
                        }
                    )
                    chunk_index += 1
            else:
                chunks.append(
                    {
                        "chunk_index": chunk_index,
                        "content": content,
                        "start_char": start_char,
                        "end_char": end_char,
                    }
                )
                chunk_index += 1

        return chunks


# Singleton instance
document_service = DocumentService()
