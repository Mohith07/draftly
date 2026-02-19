from fastapi import APIRouter, Request, Depends, Response
import typing as t

from app.db.session import get_db
from app.db.crud import (
    get_users,
    get_user,
    create_user,
    delete_user,
    edit_user,
)
from app.db.schemas import UserCreate, UserEdit, UserOut, UserTimezoneUpdate
from app.core.auth import get_current_active_user

users_router = r = APIRouter()


@r.get(
    "/users",
    response_model=t.List[UserOut],
    response_model_exclude_none=True,
)
async def users_list(
    response: Response,
    db=Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    users = get_users(db, tenant_id=current_user.tenant_id)
    response.headers["Content-Range"] = f"0-{max(len(users)-1,0)}/{len(users)}"
    return users


@r.get("/users/me", response_model=UserOut, response_model_exclude_none=True)
async def user_me(current_user=Depends(get_current_active_user)):
    return current_user


@r.patch("/users/me", response_model=UserOut, response_model_exclude_none=True)
async def update_my_timezone(
    body: UserTimezoneUpdate,
    db=Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Update the authenticated user's timezone preference."""
    current_user.timezone = body.timezone
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return current_user


@r.get(
    "/users/{user_id}",
    response_model=UserOut,
    response_model_exclude_none=True,
)
async def user_details(
    request: Request,
    user_id: int,
    db=Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    user = get_user(db, user_id, tenant_id=current_user.tenant_id)
    return user


@r.post("/users", response_model=UserOut, response_model_exclude_none=True)
async def user_create(
    request: Request,
    user: UserCreate,
    db=Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return create_user(db, user, tenant_id=current_user.tenant_id)


@r.put(
    "/users/{user_id}", response_model=UserOut, response_model_exclude_none=True
)
async def user_edit(
    request: Request,
    user_id: int,
    user: UserEdit,
    db=Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return edit_user(db, user_id, user, tenant_id=current_user.tenant_id)


@r.delete(
    "/users/{user_id}", response_model=UserOut, response_model_exclude_none=True
)
async def user_delete(
    request: Request,
    user_id: int,
    db=Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return delete_user(db, user_id, tenant_id=current_user.tenant_id)
