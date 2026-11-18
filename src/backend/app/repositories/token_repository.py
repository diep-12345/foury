
from sqlalchemy.orm import Session

from app.models.revoked_token import RevokedToken


def revoke_token(
    db: Session,
    token: str,
    expires_at,
    user_id: int | None = None
):
    # Không thêm token nếu token đã tồn tại
    existing_token = db.query(RevokedToken).filter(
        RevokedToken.token == token
    ).first()

    if existing_token:
        return

    revoked_token = RevokedToken(
        token=token,
        expires_at=expires_at,
        user_id=user_id
    )

    db.add(revoked_token)
    db.commit()


def is_token_revoked(db: Session, token: str):
    return db.query(RevokedToken.id).filter(
        RevokedToken.token == token
    ).first() is not None
