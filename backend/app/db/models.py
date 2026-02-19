from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import relationship
from pgvector.sqlalchemy import Vector

from .session import Base


class Tenant(Base):
    __tablename__ = "tenants"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    users = relationship("User", back_populates="tenant")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    timezone = Column(String(64), nullable=True, server_default="UTC")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    tenant = relationship("Tenant", back_populates="users")
    whatsapp_accounts = relationship("WhatsAppAccount", back_populates="user")
    knowledge_sources = relationship("KnowledgeSource", back_populates="user")
    drafts = relationship("Draft", back_populates="user")


class WhatsAppAccount(Base):
    __tablename__ = "whatsapp_accounts"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    provider = Column(String, default="meta", nullable=False)
    phone_number_id = Column(String, nullable=True)
    phone_number = Column(String, nullable=True)
    waba_id = Column(String(64), nullable=True)
    business_id = Column(String(64), nullable=True)
    access_token = Column(Text, nullable=True)
    connection_method = Column(String(16), nullable=True)  # 'oauth' | 'manual'
    status = Column(String, default="disconnected", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="whatsapp_accounts")
    conversations = relationship("Conversation", back_populates="account")


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    account_id = Column(Integer, ForeignKey("whatsapp_accounts.id"), nullable=False)
    customer_phone = Column(String, index=True, nullable=False)
    last_message_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    account = relationship("WhatsAppAccount", back_populates="conversations")
    messages = relationship("Message", back_populates="conversation")
    drafts = relationship("Draft", back_populates="conversation")


class Message(Base):
    __tablename__ = "whatsapp_messages"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False)
    direction = Column(String, nullable=False)  # inbound|outbound
    wa_message_id = Column(String, index=True, nullable=True)
    from_number = Column(String, nullable=True)
    to_number = Column(String, nullable=True)
    msg_type = Column(String, default="text", nullable=False)
    body_text = Column(Text, nullable=True)
    media_url = Column(String, nullable=True)
    received_at = Column(DateTime, default=datetime.utcnow, nullable=True)
    sent_at = Column(DateTime, nullable=True)
    raw_payload = Column(JSONB, nullable=True)

    conversation = relationship("Conversation", back_populates="messages")


class KnowledgeSource(Base):
    __tablename__ = "knowledge_sources"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String, nullable=False)
    type = Column(String, nullable=False)  # excel|pdf|text|url|docx|csv|txt
    category = Column(String, nullable=True)
    doc_type = Column(String(50), nullable=True)
    status = Column(String, default="pending", nullable=False)  # pending|processing|completed|failed
    file_path = Column(String, nullable=True)
    file_size = Column(Integer, nullable=True)
    mime_type = Column(String, nullable=True)
    processing_started_at = Column(DateTime, nullable=True)
    processing_completed_at = Column(DateTime, nullable=True)
    error_message = Column(Text, nullable=True)
    meta = Column(JSONB, nullable=True)
    source_embedding = Column(Vector(1536), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="knowledge_sources")
    chunks = relationship("KnowledgeChunk", back_populates="source", cascade="all, delete-orphan")


class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    source_id = Column(Integer, ForeignKey("knowledge_sources.id", ondelete="CASCADE"), nullable=False)
    chunk_index = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    embedding = Column(Vector(1536), nullable=True)
    chunk_metadata = Column(JSONB, nullable=True)
    token_count = Column(Integer, nullable=True)

    source = relationship("KnowledgeSource", back_populates="chunks")


class Draft(Base):
    __tablename__ = "drafts"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=True)
    context_message_id = Column(Integer, ForeignKey("whatsapp_messages.id"), nullable=True)
    body = Column(Text, nullable=False)
    status = Column(String, default="suggested", nullable=False)
    confidence_level = Column(String, nullable=True)
    source_ids = Column(JSONB, nullable=True)
    safety_meta = Column(JSONB, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="drafts")
    conversation = relationship("Conversation", back_populates="drafts")


class SendRequest(Base):
    __tablename__ = "send_requests"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    draft_id = Column(Integer, ForeignKey("drafts.id"), nullable=False)
    account_id = Column(Integer, ForeignKey("whatsapp_accounts.id"), nullable=False)
    to_number = Column(String, nullable=False)
    status = Column(String, default="queued", nullable=False)
    provider_message_id = Column(String, nullable=True)
    error_message = Column(Text, nullable=True)
    queued_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    sent_at = Column(DateTime, nullable=True)


class AutoSendSettings(Base):
    __tablename__ = "auto_send_settings"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, unique=True, index=True)
    enabled = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class AutoSendRule(Base):
    __tablename__ = "auto_send_rules"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    conditions = Column(JSONB, nullable=False)
    priority = Column(Integer, default=0, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    updated_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class DailySummary(Base):
    __tablename__ = "daily_summaries"
    __table_args__ = (
        UniqueConstraint(
            "tenant_id", "account_id", "summary_date",
            name="uq_daily_summaries_tenant_account_date",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    account_id = Column(Integer, ForeignKey("whatsapp_accounts.id"), nullable=True, index=True)
    summary_date = Column(String(10), nullable=False, index=True)  # "YYYY-MM-DD" in local tz
    timezone = Column(String(64), nullable=False, server_default="UTC")
    # KPI fields
    inbound_count = Column(Integer, nullable=False, default=0)
    outbound_count = Column(Integer, nullable=False, default=0)
    unresolved_count = Column(Integer, nullable=False, default=0)
    auto_sent_count = Column(Integer, nullable=False, default=0)
    manual_sent_count = Column(Integer, nullable=False, default=0)
    failed_send_count = Column(Integer, nullable=False, default=0)
    # Audit / reproducibility
    computed_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    window_start_utc = Column(DateTime, nullable=False)
    window_end_utc = Column(DateTime, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    tenant = relationship("Tenant")
    account = relationship("WhatsAppAccount")
    items = relationship(
        "DailySummaryItem",
        back_populates="summary",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class DailySummaryItem(Base):
    __tablename__ = "daily_summary_items"
    __table_args__ = (
        UniqueConstraint(
            "summary_id", "item_key",
            name="uq_daily_summary_items_summary_key",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    summary_id = Column(
        Integer,
        ForeignKey("daily_summaries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    highlight_type = Column(String(32), nullable=False)  # sla_at_risk|failed_send_cluster|repeated_contact
    item_key = Column(String(255), nullable=False)  # stable key for idempotent upsert
    description = Column(Text, nullable=False)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=True)
    account_id = Column(Integer, ForeignKey("whatsapp_accounts.id"), nullable=True)
    meta = Column(JSONB, nullable=True)
    is_reviewed = Column(Boolean, nullable=False, default=False, server_default="false")
    reviewed_at = Column(DateTime, nullable=True)
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    summary = relationship("DailySummary", back_populates="items")
    tenant = relationship("Tenant")
    reviewer = relationship("User", foreign_keys=[reviewed_by])
