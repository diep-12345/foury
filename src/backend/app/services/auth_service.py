
import os
from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash
from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.repositories.user_repository import (
    get_user_by_email,
    get_user_by_phone,
    create_user
)
from app.repositories.token_repository import revoke_token


password_hash = PasswordHash.recommended()

SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = "HS256"
EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 60))


def register_user(db: Session, data):
    if get_user_by_email(db, data.email):
        raise HTTPException(400, "Email đã được sử dụng")

    if get_user_by_phone(db, data.phone):
        raise HTTPException(400, "Số điện thoại đã được sử dụng")

    hashed_password = password_hash.hash(data.password)

    try:
        return create_user(
            db=db,
            email=data.email,
            phone=data.phone,
            password_hash=hashed_password,
            full_name=data.full_name
        )
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            400,
            "Email hoặc số điện thoại đã tồn tại"
        )


def login_user(db: Session, data):
    user = get_user_by_email(db, data.email)

    if not user or not password_hash.verify(
        data.password,
        user.password_hash
    ):
        raise HTTPException(
            401,
            "Email hoặc mật khẩu không chính xác"
        )

    if not SECRET_KEY:
        raise HTTPException(500, "Chưa cấu hình SECRET_KEY")

    expire = datetime.now(timezone.utc) + timedelta(
        minutes=EXPIRE_MINUTES
    )

    token = jwt.encode(
        {
            "sub": str(user.user_id),
            "role": user.role,
            "token_version": user.token_version,
            "exp": expire
        },
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user.role
    }


def logout_user(db: Session, token: str, current_user):
    if not SECRET_KEY:
        raise HTTPException(500, "Chưa cấu hình SECRET_KEY")

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub", "token_version"]}
        )

        expires_at = datetime.fromtimestamp(
            payload["exp"],
            tz=timezone.utc
        )

    except jwt.InvalidTokenError:
        raise HTTPException(
            401,
            "Token không hợp lệ hoặc đã hết hạn"
        )

    revoke_token(
        db=db,
        token=token,
        expires_at=expires_at,
        user_id=current_user.user_id
    )

    return {"message": "Đăng xuất thành công"}
