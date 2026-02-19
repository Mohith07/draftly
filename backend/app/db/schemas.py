import re
from datetime import datetime
from typing import Any, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

E164_PATTERN = re.compile(r"^\+[1-9]\d{1,14}$")


class ErrorResponse(BaseModel):
    error: str
    message: str
    details: Optional[Any] = None


class TokenData(BaseModel):
    email: str
    permissions: Optional[str] = None


class UserBase(BaseModel):
    email: str
    is_active: bool = True


class UserCreate(UserBase):
    password: str


class UserEdit(UserBase):
    password: Optional[str] = None


class UserOut(UserBase):
    id: int
    tenant_id: int
    timezone: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserTimezoneUpdate(BaseModel):
    timezone: str

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, v: str) -> str:
        import re
        _IANA_PATTERN = re.compile(r'^[A-Za-z_]+(/[A-Za-z_+\-0-9]+)*$')
        if not _IANA_PATTERN.match(v):
            raise ValueError(f"Invalid timezone format: {v!r}")
        try:
            from zoneinfo import ZoneInfo
            ZoneInfo(v)
        except Exception:
            raise ValueError(f"Unknown IANA timezone: {v!r}")
        return v


class WhatsAppAccountBase(BaseModel):
    tenant_id: Optional[int] = None
    provider: str = "meta"
    phone_number_id: Optional[str] = None
    phone_number: Optional[str] = None
    status: str = "disconnected"


class WhatsAppAccountCreate(WhatsAppAccountBase):
    user_id: Optional[int] = None


class WhatsAppAccountUpdate(BaseModel):
    phone_number_id: Optional[str] = None
    phone_number: Optional[str] = None
    waba_id: Optional[str] = None
    business_id: Optional[str] = None
    status: Optional[str] = None
    connection_method: Optional[str] = None


class WhatsAppAccountOut(WhatsAppAccountBase):
    id: int
    tenant_id: int
    user_id: int
    waba_id: Optional[str] = None
    business_id: Optional[str] = None
    connection_method: Optional[str] = None
    # access_token intentionally omitted — write-only
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MetaOAuthRequest(BaseModel):
    code: str
    account_id: Optional[int] = None
    redirect_uri: Optional[str] = None


class ConversationBase(BaseModel):
    tenant_id: Optional[int] = None
    customer_phone: str


class ConversationCreate(ConversationBase):
    account_id: int


class ConversationOut(ConversationBase):
    id: int
    tenant_id: int
    account_id: int
    last_message_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MessageBase(BaseModel):
    tenant_id: Optional[int] = None
    direction: str
    msg_type: str = "text"
    body_text: Optional[str] = None
    from_number: Optional[str] = None
    to_number: Optional[str] = None
    wa_message_id: Optional[str] = None


class MessageCreate(MessageBase):
    conversation_id: int


class MessageOut(MessageBase):
    id: int
    tenant_id: int
    conversation_id: int
    received_at: Optional[datetime] = None
    sent_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class KnowledgeSourceBase(BaseModel):
    tenant_id: Optional[int] = None
    name: str
    type: str
    category: Optional[str] = None
    doc_type: Optional[str] = None
    status: str = "pending"
    file_path: Optional[str] = None
    file_size: Optional[int] = None
    mime_type: Optional[str] = None
    processing_started_at: Optional[datetime] = None
    processing_completed_at: Optional[datetime] = None
    error_message: Optional[str] = None
    meta: Optional[dict] = None


class KnowledgeSourceCreate(KnowledgeSourceBase):
    user_id: Optional[int] = None


class KnowledgeSourceOut(KnowledgeSourceBase):
    id: int
    tenant_id: int
    user_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DocumentUploadResponse(BaseModel):
    id: int
    name: str
    status: str
    message: str


class DocumentStatusResponse(BaseModel):
    id: int
    name: str
    status: str
    file_size: Optional[int] = None
    mime_type: Optional[str] = None
    processing_started_at: Optional[datetime] = None
    processing_completed_at: Optional[datetime] = None
    error_message: Optional[str] = None
    chunks_count: Optional[int] = None


class SearchResult(BaseModel):
    source_id: int
    source_name: str
    chunk_content: str
    similarity: float
    metadata: Optional[dict] = None


class DocumentSearchRequest(BaseModel):
    query: str
    top_k: int = 5
    similarity_threshold: float = 0.7


class DocumentSearchResponse(BaseModel):
    query: str
    results: List[SearchResult]
    total_results: int


class DraftCitation(BaseModel):
    source_id: Optional[int] = None
    snippet: Optional[str] = None
    url: Optional[str] = None
    label: Optional[str] = None


class DraftSafetyCheck(BaseModel):
    name: str
    status: str
    notes: Optional[str] = None


class DraftSafetyMetadata(BaseModel):
    confidence: Optional[str] = None
    citations: Optional[List[DraftCitation]] = None
    checks: Optional[List[DraftSafetyCheck]] = None
    risk_flags: Optional[List[str]] = None


class DraftBase(BaseModel):
    tenant_id: Optional[int] = None
    body: str
    status: str = "suggested"
    confidence_level: Optional[str] = None
    source_ids: Optional[List[int]] = None
    safety_meta: Optional[DraftSafetyMetadata] = None


class DraftCreate(DraftBase):
    user_id: Optional[int] = None
    conversation_id: Optional[int] = None
    context_message_id: Optional[int] = None


class DraftUpdate(BaseModel):
    body: Optional[str] = None
    status: Optional[str] = None
    confidence_level: Optional[str] = None
    source_ids: Optional[List[int]] = None
    safety_meta: Optional[DraftSafetyMetadata] = None


class DraftOut(DraftBase):
    id: int
    tenant_id: int
    user_id: int
    conversation_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class SendRequestBase(BaseModel):
    tenant_id: Optional[int] = None
    draft_id: int
    account_id: int
    to_number: str


class SendRequestCreate(SendRequestBase):
    pass


class SendRequestOut(SendRequestBase):
    id: int
    tenant_id: int
    status: str
    provider_message_id: Optional[str] = None
    error_message: Optional[str] = None
    queued_at: datetime
    sent_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# --- Auto-Send Rule Engine ---


class AutoSendSettingsOut(BaseModel):
    tenant_id: int
    enabled: bool
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class AutoSendSettingsUpdate(BaseModel):
    enabled: bool


class RuleCondition(BaseModel):
    type: Literal["confidence_gte", "phone_number_match", "keyword_match"]
    value: str

    @field_validator("value")
    @classmethod
    def validate_value(cls, v: str, info) -> str:
        if not v or not v.strip():
            raise ValueError("Condition value must not be empty")
        condition_type = info.data.get("type")
        if condition_type == "confidence_gte" and v not in ("low", "medium", "high"):
            raise ValueError("confidence_gte value must be 'low', 'medium', or 'high'")
        if condition_type == "phone_number_match" and not E164_PATTERN.match(v.strip()):
            raise ValueError("Phone number must be valid E.164 format (e.g., +15551234567)")
        if condition_type == "keyword_match" and len(v.strip()) > 500:
            raise ValueError("Keyword must be 500 characters or fewer")
        return v.strip()


class AutoSendRuleCreate(BaseModel):
    name: str
    is_active: bool = True
    conditions: List[RuleCondition]
    priority: int = Field(default=0, ge=0, le=999)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Rule name must not be empty")
        if len(v.strip()) > 255:
            raise ValueError("Rule name must be 255 characters or fewer")
        return v.strip()

    @field_validator("conditions")
    @classmethod
    def validate_conditions(cls, v: List) -> List:
        if len(v) == 0:
            raise ValueError("At least one condition is required")
        if len(v) > 10:
            raise ValueError("A rule can have at most 10 conditions")
        return v


class AutoSendRuleUpdate(BaseModel):
    name: Optional[str] = None
    is_active: Optional[bool] = None
    conditions: Optional[List[RuleCondition]] = None
    priority: Optional[int] = Field(default=None, ge=0, le=999)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            if not v.strip():
                raise ValueError("Rule name must not be empty")
            if len(v.strip()) > 255:
                raise ValueError("Rule name must be 255 characters or fewer")
            return v.strip()
        return v

    @field_validator("conditions")
    @classmethod
    def validate_conditions(cls, v: Optional[List]) -> Optional[List]:
        if v is not None:
            if len(v) == 0:
                raise ValueError("At least one condition is required")
            if len(v) > 10:
                raise ValueError("A rule can have at most 10 conditions")
        return v


class AutoSendRuleOut(BaseModel):
    id: int
    tenant_id: int
    name: str
    is_active: bool
    conditions: List[RuleCondition]
    priority: int
    created_by: Optional[int] = None
    updated_by: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Daily Operations Summary ---

class SummaryKPI(BaseModel):
    inbound_count: int
    outbound_count: int
    unresolved_count: int
    auto_sent_count: int
    manual_sent_count: int
    failed_send_count: int


class SummaryItemOut(BaseModel):
    id: int
    highlight_type: str
    conversation_id: Optional[int] = None
    account_id: Optional[int] = None
    description: str
    meta: Optional[dict] = None
    is_reviewed: bool
    reviewed_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class DailySummaryOut(BaseModel):
    id: int
    tenant_id: int
    account_id: Optional[int] = None
    summary_date: str
    timezone: str
    kpi: SummaryKPI
    highlights: List[SummaryItemOut]
    computed_at: datetime
    window_start_utc: datetime
    window_end_utc: datetime

    model_config = ConfigDict(from_attributes=True)

    @classmethod
    def from_orm_with_items(cls, summary) -> "DailySummaryOut":
        return cls(
            id=summary.id,
            tenant_id=summary.tenant_id,
            account_id=summary.account_id,
            summary_date=summary.summary_date,
            timezone=summary.timezone,
            kpi=SummaryKPI(
                inbound_count=summary.inbound_count,
                outbound_count=summary.outbound_count,
                unresolved_count=summary.unresolved_count,
                auto_sent_count=summary.auto_sent_count,
                manual_sent_count=summary.manual_sent_count,
                failed_send_count=summary.failed_send_count,
            ),
            highlights=[SummaryItemOut.model_validate(item) for item in summary.items],
            computed_at=summary.computed_at,
            window_start_utc=summary.window_start_utc,
            window_end_utc=summary.window_end_utc,
        )


class SummaryItemPatch(BaseModel):
    is_reviewed: bool
