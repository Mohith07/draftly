import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import models, schemas
from app.db.schemas import WhatsAppAccountUpdate
from app.db.session import get_db
from app.core.auth import get_current_active_user
from app.services.meta_oauth_service import meta_oauth_service, MetaAPIError

logger = logging.getLogger(__name__)

accounts_router = r = APIRouter()


@r.get("/accounts", response_model=list[schemas.WhatsAppAccountOut])
async def list_accounts(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return (
        db.query(models.WhatsAppAccount)
        .filter(
            models.WhatsAppAccount.user_id == current_user.id,
            models.WhatsAppAccount.tenant_id == current_user.tenant_id,
        )
        .all()
    )


@r.post("/accounts", response_model=schemas.WhatsAppAccountOut)
async def create_account(
    account: schemas.WhatsAppAccountCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    payload = account.model_dump(exclude={"user_id", "tenant_id"})
    db_account = models.WhatsAppAccount(
        **payload,
        user_id=current_user.id,
        tenant_id=current_user.tenant_id,
    )
    db.add(db_account)
    db.commit()
    db.refresh(db_account)
    return db_account


@r.patch("/accounts/{account_id}", response_model=schemas.WhatsAppAccountOut)
async def update_account(
    account_id: int,
    account: WhatsAppAccountUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    db_account = (
        db.query(models.WhatsAppAccount)
        .filter(
            models.WhatsAppAccount.id == account_id,
            models.WhatsAppAccount.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not db_account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    for field, value in account.model_dump(exclude_unset=True).items():
        setattr(db_account, field, value)
    db.commit()
    db.refresh(db_account)
    return db_account


@r.post("/accounts/meta-oauth", response_model=schemas.WhatsAppAccountOut)
async def meta_oauth_connect(
    payload: schemas.MetaOAuthRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Exchange a Meta Embedded Signup OAuth code for credentials and connect the account.

    Upsert behaviour: if the tenant already has a WhatsApp account it is updated in-place
    (1 account per tenant by default). Pass `account_id` to target a specific account.
    The `access_token` is stored server-side only and never returned in responses.
    """
    try:
        token = await meta_oauth_service.exchange_code_for_token(payload.code, payload.redirect_uri)
        waba_id, business_id = await meta_oauth_service.get_waba_and_business(token)
        phone_number_id, display_number = await meta_oauth_service.get_phone_number(token, waba_id)
    except MetaAPIError as e:
        logger.warning(f"[ACCOUNTS] Meta OAuth failed: {e} (meta_code={e.meta_code})")
        if e.meta_code in (100, 190):
            # 100 = invalid/expired code, 190 = invalid/expired token
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"error": "oauth_failed", "message": str(e)},
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={"error": "meta_api_error", "message": str(e)},
        )
    except Exception as e:
        logger.error(f"[ACCOUNTS] Meta OAuth unexpected error: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"error": "internal_error", "message": "OAuth configuration error"},
        )

    if payload.account_id:
        # Explicit account_id: update that specific account
        db_account = (
            db.query(models.WhatsAppAccount)
            .filter(
                models.WhatsAppAccount.id == payload.account_id,
                models.WhatsAppAccount.tenant_id == current_user.tenant_id,
            )
            .first()
        )
        if not db_account:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    else:
        # No account_id: upsert — reuse the tenant's existing account if one exists
        db_account = (
            db.query(models.WhatsAppAccount)
            .filter(models.WhatsAppAccount.tenant_id == current_user.tenant_id)
            .order_by(models.WhatsAppAccount.id.asc())
            .first()
        )
        if db_account is None:
            db_account = models.WhatsAppAccount(
                user_id=current_user.id,
                tenant_id=current_user.tenant_id,
                provider="meta",
            )
            db.add(db_account)
            db.flush()

    db_account.waba_id = waba_id
    db_account.business_id = business_id
    db_account.access_token = token
    db_account.phone_number_id = phone_number_id
    db_account.phone_number = display_number
    db_account.status = "connected"
    db_account.connection_method = "oauth"

    db.commit()
    db.refresh(db_account)

    logger.info(
        f"[ACCOUNTS] Meta OAuth connected: account_id={db_account.id} "
        f"waba_id={waba_id} phone_number_id={phone_number_id} tenant={current_user.tenant_id}"
    )
    return db_account


@r.get("/accounts/{account_id}", response_model=schemas.WhatsAppAccountOut)
async def get_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    account = (
        db.query(models.WhatsAppAccount)
        .filter(
            models.WhatsAppAccount.id == account_id,
            models.WhatsAppAccount.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    return account


@r.post("/accounts/{account_id}/disconnect", response_model=schemas.WhatsAppAccountOut)
async def disconnect_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Clear credentials and mark account as disconnected."""
    account = (
        db.query(models.WhatsAppAccount)
        .filter(
            models.WhatsAppAccount.id == account_id,
            models.WhatsAppAccount.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

    account.access_token = None
    account.status = "disconnected"
    db.commit()
    db.refresh(account)
    logger.info(
        f"[ACCOUNTS] Account disconnected: account_id={account_id} tenant={current_user.tenant_id}"
    )
    return account


@r.delete("/accounts/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Permanently delete a WhatsApp account and its credentials."""
    account = (
        db.query(models.WhatsAppAccount)
        .filter(
            models.WhatsAppAccount.id == account_id,
            models.WhatsAppAccount.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    db.delete(account)
    db.commit()
    logger.info(
        f"[ACCOUNTS] Account deleted: account_id={account_id} tenant={current_user.tenant_id}"
    )
