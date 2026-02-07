from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict


class ErrorResponse(BaseModel):
    error: str
    message: str
    details: Optional[Any] = None


class UserBase(BaseModel):
    email: str
    is_active: bool = True


class UserCreate(UserBase):
    password: str


class UserEdit(UserBase):
    password: Optional[str] = None


class UserOut(UserBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class WhatsAppAccountBase(BaseModel):
    provider: str = "meta"
    phone_number_id: Optional[str] = None
    phone_number: Optional[str] = None
    status: str = "disconnected"


class WhatsAppAccountCreate(WhatsAppAccountBase):
    user_id: int


class WhatsAppAccountOut(WhatsAppAccountBase):
    id: int
    user_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationBase(BaseModel):
    customer_phone: str


class ConversationCreate(ConversationBase):
    account_id: int


class ConversationOut(ConversationBase):
    id: int
    account_id: int
    last_message_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MessageBase(BaseModel):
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
    conversation_id: int
    received_at: Optional[datetime] = None
    sent_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class KnowledgeSourceBase(BaseModel):
    name: str
    type: str
    category: Optional[str] = None
    status: str = "pending"
    meta: Optional[dict] = None


class KnowledgeSourceCreate(KnowledgeSourceBase):
    user_id: int


class KnowledgeSourceOut(KnowledgeSourceBase):
    id: int
    user_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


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
    body: str
    status: str = "suggested"
    confidence_level: Optional[str] = None
    source_ids: Optional[List[int]] = None
    safety_meta: Optional[DraftSafetyMetadata] = None


class DraftCreate(DraftBase):
    user_id: int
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
    user_id: int
    conversation_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class SendRequestBase(BaseModel):
    draft_id: int
    account_id: int
    to_number: str


class SendRequestCreate(SendRequestBase):
    pass


class SendRequestOut(SendRequestBase):
    id: int
    status: str
    provider_message_id: Optional[str] = None
    error_message: Optional[str] = None
    queued_at: datetime
    sent_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
