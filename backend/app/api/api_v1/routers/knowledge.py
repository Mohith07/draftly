import logging

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.auth import get_current_active_user
from app.core.celery_app import celery_app
from app.db import models, schemas
from app.db.session import get_db
from app.services.document_service import document_service
from app.services.rag_service import rag_service

knowledge_router = r = APIRouter()
logger = logging.getLogger(__name__)


@r.post("/knowledge/documents/upload", response_model=schemas.DocumentUploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    category: str = Form(None),
    doc_type: str = Form(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Upload a document and trigger async processing."""
    # Read file content
    file_content = await file.read()
    file_size = len(file_content)

    # Validate file
    is_valid, error_message = document_service.validate_file(file_size, file.content_type)
    if not is_valid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error_message)

    try:
        # Upload file to storage
        file_path = await document_service.upload_file(
            file_content=file_content,
            file_name=file.filename,
            tenant_id=current_user.tenant_id,
            user_id=current_user.id,
        )

        # Determine document type from mime type
        doc_type_map = {
            "application/pdf": "pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
            "text/csv": "csv",
            "text/plain": "txt",
        }
        file_type = doc_type_map.get(file.content_type, "unknown")

        # Create knowledge source record
        source = models.KnowledgeSource(
            tenant_id=current_user.tenant_id,
            user_id=current_user.id,
            name=file.filename,
            type=file_type,
            category=category,
            doc_type=doc_type,
            status="pending",
            file_path=file_path,
            file_size=file_size,
            mime_type=file.content_type,
        )
        db.add(source)
        db.commit()
        db.refresh(source)

        # Trigger async processing
        celery_app.send_task("app.tasks.process_document_task", args=[source.id])

        return schemas.DocumentUploadResponse(
            id=source.id,
            name=source.name,
            status=source.status,
            message="Document uploaded successfully and is being processed",
        )

    except Exception as e:
        logger.exception(
            "Document upload failed for tenant_id=%s user_id=%s filename=%s mime_type=%s",
            current_user.tenant_id,
            current_user.id,
            file.filename,
            file.content_type,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to upload document: {str(e)}",
        ) from e


@r.get("/knowledge/documents/{document_id}/status", response_model=schemas.DocumentStatusResponse)
async def get_document_status(
    document_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Get processing status of a document."""
    source = (
        db.query(models.KnowledgeSource)
        .filter(
            models.KnowledgeSource.id == document_id,
            models.KnowledgeSource.tenant_id == current_user.tenant_id,
            models.KnowledgeSource.user_id == current_user.id,
        )
        .first()
    )

    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    # Get chunks count
    chunks_count = (
        db.query(func.count(models.KnowledgeChunk.id))
        .filter(models.KnowledgeChunk.source_id == source.id)
        .scalar()
    )

    return schemas.DocumentStatusResponse(
        id=source.id,
        name=source.name,
        status=source.status,
        file_size=source.file_size,
        mime_type=source.mime_type,
        processing_started_at=source.processing_started_at,
        processing_completed_at=source.processing_completed_at,
        error_message=source.error_message,
        chunks_count=chunks_count,
    )


@r.post("/knowledge/documents/search", response_model=schemas.DocumentSearchResponse)
async def search_documents(
    search_request: schemas.DocumentSearchRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Perform semantic search across knowledge base."""
    try:
        results = await rag_service.semantic_search(
            db=db,
            query=search_request.query,
            tenant_id=current_user.tenant_id,
            user_id=current_user.id,
            top_k=search_request.top_k,
            similarity_threshold=search_request.similarity_threshold,
        )

        search_results = [
            schemas.SearchResult(
                source_id=r["source_id"],
                source_name=r["source_name"],
                chunk_content=r["content"],
                similarity=r["similarity"],
                metadata=r["metadata"],
            )
            for r in results
        ]

        return schemas.DocumentSearchResponse(
            query=search_request.query,
            results=search_results,
            total_results=len(search_results),
        )

    except Exception as e:
        logger.exception(
            "Document search failed for tenant_id=%s user_id=%s query=%s",
            current_user.tenant_id,
            current_user.id,
            search_request.query,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Search failed: {str(e)}",
        ) from e


@r.post("/knowledge", response_model=schemas.KnowledgeSourceOut)
async def create_source(
    source: schemas.KnowledgeSourceCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Create a knowledge source (legacy endpoint)."""
    payload = source.model_dump(exclude={"user_id", "tenant_id"})
    db_source = models.KnowledgeSource(
        **payload,
        user_id=current_user.id,
        tenant_id=current_user.tenant_id,
    )
    db.add(db_source)
    db.commit()
    db.refresh(db_source)
    return db_source


@r.get("/knowledge", response_model=list[schemas.KnowledgeSourceOut])
async def list_sources(
    response: Response,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """List all knowledge sources (documents)."""
    sources = (
        db.query(models.KnowledgeSource)
        .filter(
            models.KnowledgeSource.user_id == current_user.id,
            models.KnowledgeSource.tenant_id == current_user.tenant_id,
        )
        .order_by(models.KnowledgeSource.created_at.desc())
        .all()
    )
    response.headers["Content-Range"] = f"0-{max(len(sources)-1,0)}/{len(sources)}"
    return sources


@r.get("/knowledge/{source_id}", response_model=schemas.KnowledgeSourceOut)
async def get_source(
    source_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Get a specific knowledge source."""
    source = (
        db.query(models.KnowledgeSource)
        .filter(
            models.KnowledgeSource.id == source_id,
            models.KnowledgeSource.tenant_id == current_user.tenant_id,
            models.KnowledgeSource.user_id == current_user.id,
        )
        .first()
    )

    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge source not found")

    return source


@r.delete("/knowledge/{source_id}")
async def delete_source(
    source_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Delete a knowledge source and its chunks."""
    source = (
        db.query(models.KnowledgeSource)
        .filter(
            models.KnowledgeSource.id == source_id,
            models.KnowledgeSource.tenant_id == current_user.tenant_id,
            models.KnowledgeSource.user_id == current_user.id,
        )
        .first()
    )

    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge source not found")

    # Delete file from storage
    if source.file_path:
        try:
            await document_service.delete_file(source.file_path)
        except Exception as e:
            # Log error but continue with database deletion
            pass

    # Delete from database (cascades to chunks)
    db.delete(source)
    db.commit()

    return {"status": "ok", "message": "Document deleted successfully"}
