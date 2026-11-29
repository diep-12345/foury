
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.email_verification import EmailVerificationToken


def create_verification_token(
    db: Session,
    user_id: int,
    token_hash: str,
    expires_at: datetime
):
    verification = EmailVerificationToken(
        user_id=user_id,
        token_hash=token_hash,
        expires_at=expires_at
    )

    db.add(verification)
    db.commit()
    db.refresh(verification)

    return verification


def get_valid_verification_token(
    db: Session,
    token_hash: str
):
    now = datetime.now(timezone.utc)

    return (
        db.query(EmailVerificationToken)
        .filter(
            EmailVerificationToken.token_hash == token_hash,
            EmailVerificationToken.used_at.is_(None),
            EmailVerificationToken.expires_at > now
        )
        .first()
    )


def mark_token_as_used(
    db: Session,
    verification: EmailVerificationToken
):
    verification.used_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(verification)

    return verification


def invalidate_user_verification_tokens(
    db: Session,
    user_id: int
):
    db.query(EmailVerificationToken).filter(
        EmailVerificationToken.user_id == user_id,
        EmailVerificationToken.used_at.is_(None)
    ).update(
        {"used_at": datetime.now(timezone.utc)},
        synchronize_session=False
    )

    db.commit()
