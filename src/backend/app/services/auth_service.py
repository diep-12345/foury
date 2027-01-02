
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
from app.repositories import password_reset_repository as reset_repo
from app.core.email import send_password_reset_email
from app.repositories.user_repository import (
    get_user_by_email,
    get_user_by_phone,
    get_user_by_id,
    create_user
)
from app.repositories.token_repository import revoke_token
from app.models.membership_tier import MembershipTier
from app.repositories import voucher_repository as voucher_repo
from app.repositories.email_verification_repository import (
    create_verification_token,
    get_valid_verification_token,
    invalidate_user_verification_tokens
)

from app.core.email import send_verification_email


password_hash = PasswordHash.recommended()

SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = "HS256"
MAX_LOGIN_ATTEMPTS = 5
LOGIN_LOCK_MINUTES = 15
EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 60))
VERIFICATION_EXPIRE_MINUTES = 15


def hash_verification_token(token: str):
    return hashlib.sha256(token.encode()).hexdigest()


async def create_and_send_verification_email(db: Session, user):
    try:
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

        db.commit()

    except Exception:
        db.rollback()
        logger.exception("Lỗi tạo token xác thực email")
        raise HTTPException(
            500,
            "Không thể tạo link xác thực email."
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
    # 1. Kiểm tra email đã tồn tại
    existing_user = get_user_by_email(db, data.email)

    if existing_user:
        if existing_user.is_email_verified:
            raise HTTPException(400, "Email đã được sử dụng")

        await create_and_send_verification_email(db, existing_user)
        return existing_user

    # 2. Kiểm tra số điện thoại
    if get_user_by_phone(db, data.phone):
        raise HTTPException(400, "Số điện thoại đã được sử dụng")

    # 3. Tìm hạng Bronze mặc định
    bronze_tier = (
        db.query(MembershipTier)
        .filter(MembershipTier.code == "bronze")
        .first()
    )

    if not bronze_tier:
        raise HTTPException(
            500,
            "Chưa cấu hình hạng thành viên Bronze."
        )

    # 4. Tạo user và cấp voucher trong cùng transaction
    try:
        hashed_password = password_hash.hash(data.password)

        user = create_user(
            db=db,
            email=data.email,
            phone=data.phone,
            password_hash=hashed_password,
            full_name=data.full_name,
            tier_id=bronze_tier.tier_id
        )

        vouchers = voucher_repo.get_eligible_vouchers_for_tier(
            db,
            bronze_tier.tier_id
        )

        voucher_repo.assign_vouchers_to_user(
            db,
            user.user_id,
            vouchers
        )

        db.commit()
        db.refresh(user)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            400,
            "Email hoặc số điện thoại đã tồn tại"
        )

    except Exception:
        db.rollback()
        logger.exception("Lỗi tạo tài khoản và cấp voucher")
        raise HTTPException(
            500,
            "Không thể tạo tài khoản lúc này."
        )

    # 5. Gửi email xác thực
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

    if not user:
        raise HTTPException(
            401,
            "Email hoặc mật khẩu không chính xác"
        )

    now = datetime.now(timezone.utc)
    if user.login_locked_until:
        locked_until = user.login_locked_until
        if locked_until.tzinfo is None:
            locked_until = locked_until.replace(tzinfo=timezone.utc)

        if locked_until > now:
            raise HTTPException(
                status_code=423,
                detail="Tài khoản tạm khóa do nhập sai mật khẩu quá 5 lần.",
                headers={"Retry-After": str(
                    max(1, int((locked_until - now).total_seconds()))
                )}
            )

        user.failed_login_attempts = 0
        user.login_locked_until = None

    if not password_hash.verify(data.password, user.password_hash):
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1

        if user.failed_login_attempts >= MAX_LOGIN_ATTEMPTS:
            user.login_locked_until = now + timedelta(
                minutes=LOGIN_LOCK_MINUTES
            )
            db.commit()
            raise HTTPException(
                status_code=423,
                detail="Tài khoản tạm khóa do nhập sai mật khẩu quá 5 lần.",
            )

        db.commit()
        raise HTTPException(
            401,
            "Email hoặc mật khẩu không chính xác"
        )

    user.failed_login_attempts = 0
    user.login_locked_until = None
    db.commit()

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


# ==============================
# PASSWORD RESET
# ==============================

PASSWORD_RESET_EXPIRE_MINUTES = 15
PASSWORD_RESET_RATE_LIMIT = 3
PASSWORD_RESET_RATE_WINDOW_MINUTES = 15


def hash_email(email: str) -> str:
    normalized_email = email.strip().lower()
    return hashlib.sha256(
        normalized_email.encode()
    ).hexdigest()


async def forgot_password(db: Session, email: str):
    normalized_email = email.strip().lower()
    email_hash = hash_email(normalized_email)

    # Kiểm tra giới hạn số lần yêu cầu
    request_count = reset_repo.count_recent_reset_requests(
        db=db,
        email_hash=email_hash,
        minutes=PASSWORD_RESET_RATE_WINDOW_MINUTES
    )

    if request_count >= PASSWORD_RESET_RATE_LIMIT:
        raise HTTPException(
            status_code=429,
            detail="Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau."
        )

    user = get_user_by_email(db, normalized_email)

    # Mặc định không tạo token nếu email không tồn tại
    raw_token = None
    token_hash = None
    expires_at = None
    user_id = None

    if user:
        # Vô hiệu hóa các token khôi phục cũ
        reset_repo.invalidate_old_password_reset_tokens(
            db,
            email_hash
        )

        raw_token = secrets.token_urlsafe(32)
        token_hash = hash_verification_token(raw_token)

        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=PASSWORD_RESET_EXPIRE_MINUTES
        )

        user_id = user.user_id

    # Luôn ghi nhận yêu cầu, kể cả email không tồn tại
    reset_repo.create_password_reset_request(
        db=db,
        email_hash=email_hash,
        user_id=user_id,
        token_hash=token_hash,
        expires_at=expires_at
    )

    try:
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Lỗi lưu yêu cầu khôi phục mật khẩu")
        raise HTTPException(
            status_code=500,
            detail="Không thể xử lý yêu cầu lúc này."
        )

    # Chỉ gửi email khi tài khoản tồn tại
    if user and raw_token:
        frontend_url = os.getenv("FRONTEND_RESET_PASSWORD_URL")

        if frontend_url:
            reset_url = f"{frontend_url}?token={raw_token}"

            try:
                await send_password_reset_email(
                    recipient=user.email,
                    reset_url=reset_url
                )
            except Exception:
                logger.exception("Lỗi gửi email khôi phục mật khẩu")

                # Vô hiệu hóa token nếu gửi email thất bại
                try:
                    reset_repo.invalidate_old_password_reset_tokens(
                        db,
                        email_hash
                    )
                    db.commit()
                except Exception:
                    db.rollback()
                    logger.exception(
                        "Lỗi vô hiệu hóa token sau khi gửi email thất bại"
                    )

                raise HTTPException(
                    status_code=503,
                    detail=(
                        "Không thể gửi email khôi phục mật khẩu. "
                        "Vui lòng thử lại sau."
                    )
                )

        else:
            logger.error(
                "Chưa cấu hình FRONTEND_RESET_PASSWORD_URL"
            )

            try:
                reset_repo.invalidate_old_password_reset_tokens(
                    db,
                    email_hash
                )
                db.commit()
            except Exception:
                db.rollback()
                logger.exception("Lỗi vô hiệu hóa token")

            raise HTTPException(
                status_code=500,
                detail="Chưa cấu hình FRONTEND_RESET_PASSWORD_URL"
            )

    return {
        "message": (
            "Nếu email được đăng ký, hướng dẫn khôi phục mật khẩu "
            "sẽ được gửi."
        )
    }


def reset_password(db: Session, token: str, new_password: str):
    token_hash = hash_verification_token(token)

    try:
        # Tìm và khóa token để tránh sử dụng đồng thời
        reset_token = reset_repo.get_valid_password_reset_token(
            db,
            token_hash
        )

        if not reset_token:
            raise HTTPException(
                status_code=400,
                detail="Token không hợp lệ, đã hết hạn hoặc đã được sử dụng."
            )

        user = get_user_by_id(db, reset_token.user_id)

        if not user:
            raise HTTPException(
                status_code=400,
                detail="Token không hợp lệ hoặc tài khoản không tồn tại."
            )

        # Cập nhật mật khẩu
        user.password_hash = password_hash.hash(new_password)
        user.failed_login_attempts = 0
        user.login_locked_until = None

        # Vô hiệu hóa các access token cũ
        user.token_version += 1

        # Đánh dấu token khôi phục đã sử dụng
        reset_repo.mark_password_reset_token_as_used(reset_token)

        db.commit()

        return {
            "message": "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại."
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        logger.exception("Lỗi đặt lại mật khẩu")

        raise HTTPException(
            status_code=500,
            detail="Không thể đặt lại mật khẩu lúc này."
        )
