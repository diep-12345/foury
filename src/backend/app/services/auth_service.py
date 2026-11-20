
import os
import secrets
import hashlib

import logging

logger = logging.getLogger(__name__)

from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash
from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.repositories.user_repository import (
    get_user_by_email,
    get_user_by_phone,
    get_user_by_id,
    create_user
)
from app.repositories.token_repository import revoke_token

from app.repositories.email_verification_repository import (
    create_verification_token,
    get_valid_verification_token,
    invalidate_user_verification_tokens
)

from app.core.email import send_verification_email


password_hash = PasswordHash.recommended()

SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = "HS256"
EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 60))
VERIFICATION_EXPIRE_MINUTES = 15


def hash_verification_token(token: str):
    return hashlib.sha256(token.encode()).hexdigest()


async def create_and_send_verification_email(db: Session, user):
    # Vô hiệu hóa các link xác thực cũ
    invalidate_user_verification_tokens(db, user.user_id)

    # Tạo token mới
    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_verification_token(raw_token)

    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=VERIFICATION_EXPIRE_MINUTES
    )

    create_verification_token(
        db=db,
        user_id=user.user_id,
        token_hash=token_hash,
        expires_at=expires_at
    )

    frontend_url = os.getenv("FRONTEND_VERIFY_URL")

    if not frontend_url:
        raise HTTPException(500, "Chưa cấu hình FRONTEND_VERIFY_URL")

    verification_url = f"{frontend_url}?token={raw_token}"

    try:
        await send_verification_email(
            recipient=user.email,
            verification_url=verification_url
        )
    except Exception:
        logger.exception("Lỗi gửi email xác thực")
        raise HTTPException(
            503,
            "Không thể gửi email xác thực. Vui lòng thử gửi lại sau."
        )



async def register_user(db: Session, data):
    # Kiểm tra email đã tồn tại
    existing_user = get_user_by_email(db, data.email)

    if existing_user:
        # Tài khoản đã xác thực thì không cho đăng ký lại
        if existing_user.is_email_verified:
            raise HTTPException(
                400,
                "Email đã được sử dụng"
            )

        # Tài khoản chưa xác thực: gửi lại email, không tạo tài khoản mới
        await create_and_send_verification_email(db, existing_user)
        return existing_user

    # Kiểm tra số điện thoại
    if get_user_by_phone(db, data.phone):
        raise HTTPException(
            400,
            "Số điện thoại đã được sử dụng"
        )

    hashed_password = password_hash.hash(data.password)

    try:
        user = create_user(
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

    # Nếu gửi email lỗi, tài khoản vẫn ở trạng thái chưa xác thực.
    # Người dùng có thể đăng ký lại bằng email đó để gửi lại link.
    await create_and_send_verification_email(db, user)

    return user

def verify_email(db: Session, token: str):
    token_hash = hash_verification_token(token)

    verification = get_valid_verification_token(
        db,
        token_hash
    )

    if not verification:
        raise HTTPException(
            400,
            "Link xác thực không hợp lệ, đã hết hạn hoặc đã được sử dụng"
        )

    user = get_user_by_id(db, verification.user_id)

    if not user:
        raise HTTPException(404, "Không tìm thấy tài khoản")

    user.is_email_verified = True
    verification.used_at = datetime.now(timezone.utc)

    db.commit()

    return {"message": "Xác thực email thành công!"}


async def resend_verification_email(db: Session, email: str):
    user = get_user_by_email(db, email)

    # Không tiết lộ email có tồn tại hay không
    if not user or user.is_email_verified:
        return {
            "message": "Nếu tài khoản cần xác thực, email hướng dẫn sẽ được gửi."
        }

    await create_and_send_verification_email(db, user)

    return {"message": "Đã gửi lại email xác thực."}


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

    if not user.is_email_verified:
        raise HTTPException(
            403,
            "Vui lòng xác thực email trước khi đăng nhập"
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