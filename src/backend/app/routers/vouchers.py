
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.database import get_db
from app.core.security import require_admin
from app.schemas.voucher import (
    VoucherCreate,
    VoucherUpdate,
    VoucherResponse
)
from app.services import voucher_service

router = APIRouter(
    prefix="/api/admin/vouchers",
    tags=["Admin - Vouchers"]
)


@router.post("", response_model=VoucherResponse, status_code=201)
def create_voucher_api(
    data: VoucherCreate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return voucher_service.create_voucher(db, data)


@router.get("", response_model=list[VoucherResponse])
def get_vouchers_api(
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return voucher_service.get_all_vouchers(db)


@router.get("/{voucher_id}", response_model=VoucherResponse)
def get_voucher_detail_api(
    voucher_id: int,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    voucher = voucher_service.get_voucher_by_id(db, voucher_id)

    if not voucher:
        from fastapi import HTTPException
        raise HTTPException(404, "Không tìm thấy voucher.")

    return voucher


@router.put("/{voucher_id}", response_model=VoucherResponse)
def update_voucher_api(
    voucher_id: int,
    data: VoucherUpdate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return voucher_service.update_voucher(
        db,
        voucher_id,
        data
    )


@router.delete("/{voucher_id}")
def delete_voucher_api(
    voucher_id: int,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return voucher_service.delete_voucher(db, voucher_id)

class AssignVoucherRequest(BaseModel):
    user_ids: list[int] | None = None
    all_eligible_users: bool = False


@router.get("/{voucher_id}/users")
def get_voucher_users_api(
    voucher_id: int,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return voucher_service.get_voucher_users(db, voucher_id)


@router.post("/{voucher_id}/assign")
def assign_voucher_users_api(
    voucher_id: int,
    payload: AssignVoucherRequest,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return voucher_service.assign_voucher_to_users(
        db=db,
        voucher_id=voucher_id,
        user_ids=payload.user_ids,
        all_eligible_users=payload.all_eligible_users,
    )