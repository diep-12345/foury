
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.return_request import ReturnRequest
from app.models.return_item import ReturnItem
from app.models.return_image import ReturnImage
from app.models.return_status_history import ReturnStatusHistory
from app.models.refund import Refund

from app.schemas.returns import (
    ReturnCreate,
    ReturnDecisionRequest,
    ReturnProcessingStatusRequest,
    RefundCreateRequest,
)

from app.repositories import return_repository as repo


# =====================================================
# COMMON
# =====================================================

def _commit(db: Session):
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise


def _not_found():
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Không tìm thấy yêu cầu hoàn hàng",
    )


def _validate_return_image_urls(image_urls: list[str]):
    if len(image_urls) > 5:
        raise HTTPException(
            status_code=422,
            detail="Mỗi yêu cầu hoàn hàng chỉ được gửi tối đa 5 ảnh",
        )

    if any(
        not url.startswith("/uploads/returns/")
        for url in image_urls
    ):
        raise HTTPException(
            status_code=422,
            detail="URL ảnh hoàn hàng không hợp lệ",
        )


def _add_history(
    db: Session,
    return_id: int,
    status_type: str,
    old_status: str | None,
    new_status: str,
    changed_by: int | None,
    note: str | None = None,
):
    history = ReturnStatusHistory(
        return_id=return_id,
        status_type=status_type,
        old_status=old_status,
        new_status=new_status,
        changed_by=changed_by,
        note=note,
    )

    repo.create_return_history(db, history)


# =====================================================
# 1. CREATE RETURN REQUEST
# =====================================================

def create_return_request(
    db: Session,
    user,
    order_id: int,
    data: ReturnCreate,
):
    order_item_ids = [
        item.order_item_id for item in data.items
    ]

    # Không cho phép chọn trùng sản phẩm
    if len(order_item_ids) != len(set(order_item_ids)):
        raise HTTPException(
            status_code=422,
            detail="Không được chọn trùng sản phẩm trong yêu cầu hoàn hàng",
        )

    # Kiểm tra URL ảnh
    _validate_return_image_urls(data.image_urls)

    try:
        # Khóa đơn hàng để hạn chế request đồng thời
        order = repo.get_order_by_id_for_update(
            db,
            order_id,
        )

        if not order or order.user_id != user.user_id:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy đơn hàng",
            )

        if order.status != "delivered":
            raise HTTPException(
                status_code=409,
                detail="Chỉ được yêu cầu hoàn hàng với đơn đã giao thành công",
            )

        delivered_at = repo.get_delivered_at(
            db,
            order_id,
        )

        if delivered_at is None:
            raise HTTPException(
                status_code=409,
                detail="Không xác định được thời điểm giao hàng thành công",
            )

        now = datetime.now(timezone.utc)

        if delivered_at.tzinfo is None:
            delivered_at = delivered_at.replace(
                tzinfo=timezone.utc
            )

        deadline = delivered_at + timedelta(days=3)

        if now > deadline:
            raise HTTPException(
                status_code=409,
                detail="Đã quá thời hạn 3 ngày kể từ khi giao hàng thành công",
            )

        # Solea chỉ hỗ trợ pickup
        if data.return_method != "pickup":
            raise HTTPException(
                status_code=422,
                detail="Solea chỉ hỗ trợ phương thức pickup",
            )

        # Kiểm tra sản phẩm và số lượng hoàn
        selected_items = []

        for item in data.items:
            order_item = repo.get_order_item_by_order(
                db,
                order_id,
                item.order_item_id,
            )

            if not order_item:
                raise HTTPException(
                    status_code=422,
                    detail=(
                        f"Sản phẩm {item.order_item_id} "
                        "không thuộc đơn hàng"
                    ),
                )

            previous_quantity = repo.get_active_returned_quantity(
                db,
                item.order_item_id,
            )

            if previous_quantity + item.quantity > order_item.quantity:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        f"Số lượng yêu cầu hoàn của sản phẩm "
                        f"{item.order_item_id} vượt số lượng được phép"
                    ),
                )

            selected_items.append((item, order_item))

        # Tạo yêu cầu hoàn hàng
        bank = data.bank_account

        return_request = ReturnRequest(
            order_id=order_id,
            reason=data.reason,
            description=data.description,
            return_method="pickup",
            status="pending",
            processing_status="not_started",
            refund_status="not_refunded",
            bank_name=bank.bank_name if bank else None,
            bank_account_number=(
                bank.bank_account_number if bank else None
            ),
            bank_account_name=(
                bank.bank_account_name if bank else None
            ),
        )

        repo.create_return_request(
            db,
            return_request,
        )

        # Tạo các sản phẩm trong yêu cầu hoàn
        for item, order_item in selected_items:
            repo.create_return_item(
                db,
                ReturnItem(
                    return_id=return_request.return_id,
                    order_item_id=order_item.order_item_id,
                    quantity=item.quantity,
                    unit_price=order_item.unit_price,
                ),
            )

        # Lưu URL ảnh vào database
        for image_url in data.image_urls:
            repo.create_return_image(
                db,
                ReturnImage(
                    return_id=return_request.return_id,
                    image_url=image_url,
                ),
            )

        # Ghi nhận lịch sử
        _add_history(
            db=db,
            return_id=return_request.return_id,
            status_type="decision",
            old_status=None,
            new_status="pending",
            changed_by=user.user_id,
            note="Khách hàng gửi yêu cầu hoàn hàng",
        )

        _commit(db)

        return {
            "return_id": return_request.return_id,
            "status": return_request.status,
        }

    except Exception:
        db.rollback()
        raise


# =====================================================
# 2. LIST MY RETURN REQUESTS
# =====================================================

def get_my_returns(
    db: Session,
    user,
    status_filter: str | None = None,
    page: int = 1,
    limit: int = 10,
):
    if page < 1 or limit < 1 or limit > 100:
        raise HTTPException(
            status_code=422,
            detail="Tham số phân trang không hợp lệ",
        )

    items, total = repo.get_user_returns(
        db=db,
        user_id=user.user_id,
        status=status_filter,
        page=page,
        limit=limit,
    )

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
    }


# =====================================================
# 3. RETURN DETAIL
# =====================================================

def get_return_detail(
    db: Session,
    user,
    return_id: int,
):
    return_request = repo.get_return_by_id_and_user(
        db,
        return_id,
        user.user_id,
    )

    if not return_request:
        _not_found()

    detail = repo.get_return_detail(
        db,
        return_id,
    )

    return {
        "return_request": detail,
        "items": [
            {
                "return_item_id": item.return_item_id,
                "order_item_id": item.order_item_id,
                "product_name": (
                    item.order_item.product_name
                    if item.order_item else None
                ),
                "variant_info": (
                    item.order_item.variant_info
                    if item.order_item else None
                ),
                "quantity": item.quantity,
                "unit_price": item.unit_price,
            }
            for item in detail.items
        ],
        "images": detail.images,
        "status_history": detail.status_history,
    }


# =====================================================
# 4. ADMIN - APPROVE / REJECT
# =====================================================

def decide_return_request(
    db: Session,
    admin,
    return_id: int,
    data: ReturnDecisionRequest,
):
    try:
        return_request = repo.get_return_by_id_for_update(
            db,
            return_id,
        )

        if not return_request:
            _not_found()

        if return_request.status != "pending":
            raise HTTPException(
                status_code=409,
                detail="Yêu cầu hoàn hàng đã được xử lý trước đó",
            )

        if data.decision == "rejected" and not (
            data.reason and data.reason.strip()
        ):
            raise HTTPException(
                status_code=422,
                detail="Bắt buộc nhập lý do từ chối",
            )

        old_status = return_request.status

        return_request.status = data.decision
        return_request.decision_reason = data.reason
        return_request.decided_by = admin.user_id
        return_request.decided_at = datetime.now(timezone.utc)

        if data.decision == "approved":
            return_request.processing_status = "awaiting_pickup"

        _add_history(
            db=db,
            return_id=return_id,
            status_type="decision",
            old_status=old_status,
            new_status=data.decision,
            changed_by=admin.user_id,
            note=data.reason,
        )

        _commit(db)

        return {
            "return_id": return_id,
            "status": return_request.status,
        }

    except Exception:
        db.rollback()
        raise


# =====================================================
# 5. ADMIN - UPDATE PROCESSING STATUS
# =====================================================

def update_return_processing_status(
    db: Session,
    admin,
    return_id: int,
    data: ReturnProcessingStatusRequest,
):
    transitions = {
        "awaiting_pickup": {"picked_up"},
        "picked_up": {"received"},
        "received": {"inspecting"},
        "inspecting": {"completed"},
    }

    try:
        return_request = repo.get_return_by_id_for_update(
            db,
            return_id,
        )

        if not return_request:
            _not_found()

        if return_request.status != "approved":
            raise HTTPException(
                status_code=409,
                detail="Chỉ yêu cầu đã được duyệt mới được xử lý",
            )

        old_status = return_request.processing_status
        new_status = data.status

        if new_status not in transitions.get(old_status, set()):
            raise HTTPException(
                status_code=409,
                detail="Không thể chuyển sang trạng thái xử lý này",
            )

        return_request.processing_status = new_status

        _add_history(
            db=db,
            return_id=return_id,
            status_type="processing",
            old_status=old_status,
            new_status=new_status,
            changed_by=admin.user_id,
            note=data.note,
        )

        _commit(db)

        return {
            "return_id": return_id,
            "status": return_request.processing_status,
        }

    except Exception:
        db.rollback()
        raise


# =====================================================
# 6. ADMIN - RECORD REFUND
# =====================================================

def record_refund(
    db: Session,
    admin,
    return_id: int,
    data: RefundCreateRequest,
):
    try:
        return_request = repo.get_return_by_id_for_update(
            db,
            return_id,
        )

        if not return_request:
            _not_found()

        if return_request.status != "approved":
            raise HTTPException(
                status_code=409,
                detail="Chỉ yêu cầu hoàn hàng đã được duyệt mới được hoàn tiền",
            )

        if return_request.processing_status != "completed":
            raise HTTPException(
                status_code=409,
                detail="Phải hoàn tất xử lý hàng trả trước khi ghi nhận hoàn tiền",
            )

        if return_request.refund_status == "refunded":
            raise HTTPException(
                status_code=409,
                detail="Yêu cầu này đã được hoàn tiền",
            )

        existing_refund = repo.get_refund_by_return_id(
            db,
            return_id,
        )

        if existing_refund:
            raise HTTPException(
                status_code=409,
                detail="Giao dịch hoàn tiền đã tồn tại",
            )

        return_items = repo.get_return_items(
            db,
            return_id,
        )

        expected_amount = sum(
            (
                item.unit_price * item.quantity
                for item in return_items
            ),
            Decimal("0"),
        )

        if data.amount != expected_amount:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": (
                        "Số tiền hoàn không khớp giá trị "
                        "sản phẩm được duyệt"
                    ),
                    "expected_amount": str(expected_amount),
                },
            )

        refund = Refund(
            return_id=return_id,
            amount=data.amount,
            method=data.method,
            reference=data.reference,
            note=data.note,
            refund_status="refunded",
            processed_by=admin.user_id,
            refunded_at=datetime.now(timezone.utc),
        )

        repo.create_refund(
            db,
            refund,
        )

        return_request.refund_status = "refunded"

        _commit(db)

        return {
            "refund_id": refund.refund_id,
            "return_id": refund.return_id,
            "amount": refund.amount,
            "method": refund.method,
            "reference": refund.reference,
            "note": refund.note,
            "refund_status": refund.refund_status,
            "processed_by": refund.processed_by,
            "refunded_at": refund.refunded_at,
        }

    except Exception:
        db.rollback()
        raise
