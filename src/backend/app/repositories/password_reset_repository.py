
from datetime import datetime, timedelta, timezone

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.password_reset_token import PasswordResetToken


# 1. Đếm số lần yêu cầu trong khoảng thời gian
def count_recent_reset_requests(
    db: Session,
    email_hash: str,
    minutes: int = 15
) -> int:
    since = datetime.now(timezone.utc) - timedelta(minutes=minutes)

    return (
        db.query(func.count(PasswordResetToken.id))
        .filter(
            PasswordResetToken.email_hash == email_hash,
            PasswordResetToken.created_at >= since
        )
        .scalar()
        or 0
    )


# 2. Tạo yêu cầu khôi phục mật khẩu
def create_password_reset_request(
    db: Session,
    email_hash: str,
    user_id: int | None = None,
    token_hash: str | None = None,
    expires_at: datetime | None = None
):
    reset_request = PasswordResetToken(
        email_hash=email_hash,
        user_id=user_id,
        token_hash=token_hash,
        expires_at=expires_at
    )

    db.add(reset_request)
    return reset_request


# 3. Tìm token hợp lệ và khóa bản ghi
def get_valid_password_reset_token(
    db: Session,
    token_hash: str
):
    now = datetime.now(timezone.utc)

    return (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.token_hash == token_hash,
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.expires_at > now,
            PasswordResetToken.user_id.isnot(None)
        )
        .with_for_update()
        .first()
    )


# 4. Đánh dấu token đã sử dụng
def mark_password_reset_token_as_used(
    reset_token: PasswordResetToken
):
    reset_token.used_at = datetime.now(timezone.utc)


# 5. Vô hiệu hóa các token cũ của email
def invalidate_old_password_reset_tokens(
    db: Session,
    email_hash: str
):
    db.query(PasswordResetToken).filter(
        PasswordResetToken.email_hash == email_hash,
        PasswordResetToken.token_hash.isnot(None),
        PasswordResetToken.used_at.is_(None)
    ).update(
        {"used_at": datetime.now(timezone.utc)},
        synchronize_session=False
    )
