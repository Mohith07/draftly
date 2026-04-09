#!/usr/bin/env python3

import os

from app.db.crud import create_user
from app.db.crud import get_user_by_email
from app.db.schemas import UserCreate
from app.db.session import SessionLocal


def init() -> None:
    email = os.getenv("INITIAL_ADMIN_EMAIL", "").strip()
    password = os.getenv("INITIAL_ADMIN_PASSWORD", "").strip()
    if not email or not password:
        raise RuntimeError(
            "Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD before bootstrapping a user"
        )

    db = SessionLocal()
    try:
        existing_user = get_user_by_email(db, email)
        if existing_user:
            print(f"Bootstrap user already exists: {email}")
            return

        create_user(
            db,
            UserCreate(
                email=email,
                password=password,
                is_active=True,
            ),
        )
        print(f"Bootstrap user created: {email}")
    finally:
        db.close()


if __name__ == "__main__":
    init()
