
from sqlalchemy import select, func
from sqlalchemy.orm import Session, joinedload

from app.models.voucher import Voucher
from app.models.user_voucher import UserVoucher


# =========================
# VOUCHER
# =========================

def get_all_vouchers(db: Session):
    return list(
        db.scalars(
            select(Voucher)
            .order_by(Voucher.created_at.desc())
        ).all()
    )


def get_voucher_by_id(db: Session, voucher_id: int):
    return db.scalar(
        select(Voucher).where(
            Voucher.voucher_id == voucher_id
        )
    )


def get_voucher_by_id_for_update(
    db: Session,
    voucher_id: int
):
    return db.scalar(
        select(Voucher)
        .where(Voucher.voucher_id == voucher_id)
        .with_for_update()
    )


def get_voucher_by_code(db: Session, code: str):
    return db.scalar(
        select(Voucher).where(
            Voucher.code == code
        )
    )


def get_voucher_by_code_excluding_id(
    db: Session,
    code: str,
    voucher_id: int
):
    return db.scalar(
        select(Voucher).where(
            Voucher.code == code,
            Voucher.voucher_id != voucher_id
        )
    )


def has_user_vouchers(
    db: Session,
    voucher_id: int
):
    count = db.scalar(
        select(func.count(UserVoucher.user_voucher_id))
        .where(UserVoucher.voucher_id == voucher_id)
    ) or 0

    return count > 0


# =========================
# USER VOUCHER
# =========================

def get_user_vouchers(db: Session, user_id: int):
    return list(
        db.scalars(
            select(UserVoucher)
            .options(joinedload(UserVoucher.voucher))
            .where(UserVoucher.user_id == user_id)
            .order_by(UserVoucher.assigned_at.desc())
        ).unique().all()
    )


def get_user_voucher(
    db: Session,
    user_id: int,
    user_voucher_id: int,
    lock: bool = False
):
    statement = select(UserVoucher).where(
        UserVoucher.user_voucher_id == user_voucher_id,
        UserVoucher.user_id == user_id
    )

    if lock:
        statement = statement.with_for_update()

    return db.scalar(statement)


def count_user_voucher_uses(
    db: Session,
    user_id: int,
    voucher_id: int
):
    return db.scalar(
        select(func.count(UserVoucher.user_voucher_id))
        .where(
            UserVoucher.user_id == user_id,
            UserVoucher.voucher_id == voucher_id,
            UserVoucher.status == "used"
        )
    ) or 0


def get_used_user_voucher_by_order(
    db: Session,
    order_id: int,
    user_id: int,
    voucher_id: int,
    lock: bool = False
):
    statement = select(UserVoucher).where(
        UserVoucher.order_id == order_id,
        UserVoucher.user_id == user_id,
        UserVoucher.voucher_id == voucher_id,
        UserVoucher.status == "used"
    )

    if lock:
        statement = statement.with_for_update()

    return db.scalar(statement)
