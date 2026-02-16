from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from . import models, schemas
from app.core.security import get_password_hash


def get_user(db: Session, user_id: int, tenant_id: Optional[int] = None):
    query = db.query(models.User).filter(models.User.id == user_id)
    if tenant_id is not None:
        query = query.filter(models.User.tenant_id == tenant_id)
    user = query.first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()


def get_users(
    db: Session, tenant_id: Optional[int] = None, skip: int = 0, limit: int = 100
) -> List[schemas.UserOut]:
    query = db.query(models.User)
    if tenant_id is not None:
        query = query.filter(models.User.tenant_id == tenant_id)
    return query.offset(skip).limit(limit).all()


def create_tenant(db: Session, name: str) -> models.Tenant:
    tenant = models.Tenant(name=name)
    db.add(tenant)
    db.commit()
    db.refresh(tenant)
    return tenant


def create_user(db: Session, user: schemas.UserCreate, tenant_id: Optional[int] = None):
    if tenant_id is None:
        tenant = create_tenant(db, name=user.email.split("@")[0] or "Default")
        tenant_id = tenant.id
    hashed_password = get_password_hash(user.password)
    db_user = models.User(
        email=user.email,
        is_active=user.is_active,
        hashed_password=hashed_password,
        tenant_id=tenant_id,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


def delete_user(db: Session, user_id: int, tenant_id: Optional[int] = None):
    user = get_user(db, user_id, tenant_id=tenant_id)
    if not user:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="User not found")
    db.delete(user)
    db.commit()
    return user


def edit_user(
    db: Session, user_id: int, user: schemas.UserEdit, tenant_id: Optional[int] = None
):
    db_user = get_user(db, user_id, tenant_id=tenant_id)
    if not db_user:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="User not found")
    update_data = user.model_dump(exclude_unset=True)

    if "password" in update_data:
        password_value = update_data.pop("password")
        if password_value:
            update_data["hashed_password"] = get_password_hash(password_value)

    for key, value in update_data.items():
        setattr(db_user, key, value)

    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user
