from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class UserBase(BaseModel):
    email: str
    is_active: bool = True
    is_superuser: bool = False
    first_name: Optional[str] = None
    last_name: Optional[str] = None


class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)


class UserCreate(UserBase):
    password: str

    model_config = ConfigDict(from_attributes=True)


class UserEdit(UserBase):
    password: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class User(UserBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: Optional[str] = None
    permissions: str = "user"


class GitHubInstallationBase(BaseModel):
    installation_id: int
    account_login: str
    account_type: str


class GitHubInstallationCreate(GitHubInstallationBase):
    user_id: int


class GitHubInstallation(GitHubInstallationBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
