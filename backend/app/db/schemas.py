from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict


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
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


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
