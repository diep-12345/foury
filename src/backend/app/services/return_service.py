
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.return_request import ReturnRequest
from app.models.return_item import ReturnItem
from app.models.return_image import ReturnImage
from app.models.return_status_history import ReturnStatusHistory
from app.models.refund import Refund
from app.models.product_variant import ProductVariant

from app.schemas.returns import (
    ReturnCreate,
    ReturnDecisionRequest,
    ReturnProcessingStatusRequest,
    RefundCreateRequest,
)

from app.repositories import return_repository as repo
from app.repositories import order_repository as order_repo
from app.utils.image_upload import is_valid_image_url
from app.utils.money import refund_share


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
        not is_valid_image_url(url, "returns")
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


def _complete_return(db: Session, admin, return_request):
    """
    Khi hàng trả đã kiểm tra xong (completed):
    1. Nhập lại tồn kho.
    2. Nếu toàn bộ sản phẩm của đơn đã được trả xong -> đơn chuyển sang returned.
    """
    order = repo.get_order_by_id_for_update(
        db,
        return_request.order_id,
    )

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy đơn hàng",
        )

    return_items = repo.get_return_items(
        db,
        return_request.return_id,
    )

    # Khóa theo thứ tự variant_id để tránh deadlock
    for item in sorted(
        return_items,
        key=lambda i: (i.order_item.variant_id or 0) if i.order_item else 0,
    ):
        order_item = item.order_item

        if order_item is None or order_item.variant_id is None:
            continue

        variant = db.get(
            ProductVariant,
            order_item.variant_id,
            with_for_update=True,
        )

        if variant:
            variant.stock_quantity += item.quantity

    # Autoflush đang tắt, cần flush để truy vấn bên dưới thấy trạng thái completed
    db.flush()

    returned_quantities = repo.get_completed_returned_quantities(
        db,
        order.order_id,
    )

    fully_returned = all(
        returned_quantities.get(order_item.order_item_id, 0)
        >= order_item.quantity
        for order_item in repo.get_order_items(db, order.order_id)
    )

    if fully_returned and order.status == "delivered":
        old_order_status = order.status
        order.status = "returned"

        order_repo.create_status_history(
            db=db,
            order_id=order.order_id,
            old_status=old_order_status,
            new_status="returned",
            changed_by=admin.user_id,
            note=(
                f"Hoàn hàng toàn bộ đơn "
                f"(yêu cầu hoàn hàng #{return_request.return_id})"
            ),
        )


def _expected_refund_amount(db: Session, return_items) -> Decimal:
    """Hoàn theo phần tiền thực trả của số lượng hàng được trả."""
    total = 0

    for item in return_items:
        order_item = item.order_item
        if order_item is None:
            raise HTTPException(
                status_code=409,
                detail="Không tìm thấy dòng sản phẩm gốc của yêu cầu hoàn",
            )

        quantity_already_refunded = repo.get_refunded_quantity(
            db,
            order_item.order_item_id,
        )

        try:
            item_discount = getattr(order_item, "discount_amount", 0) or 0
            net_line_amount = int(
                order_item.unit_price * order_item.quantity
                - order_item.discount_amount
            )
            total += refund_share(
                net=net_line_amount,
                quantity=order_item.quantity,
                before=quantity_already_refunded,
                returning=item.quantity,
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=409,
                detail="Số lượng hoàn hoặc số tiền phân bổ không hợp lệ",
            ) from exc

    return Decimal(total)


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

        # Foury chỉ hỗ trợ pickup
        if data.return_method != "pickup":
            raise HTTPException(
                status_code=422,
                detail="Foury chỉ hỗ trợ phương thức pickup",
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

def _build_admin_return_item(db: Session, r: ReturnRequest) -> dict:
    order = getattr(r, "order", None)
    user = getattr(order, "user", None) if order else None
    refund = getattr(r, "refund", None)

    if refund is not None:
        refund_amount = refund.amount
    elif r.status == "rejected":
        refund_amount = Decimal(0)
    else:
        try:
            refund_amount = _expected_refund_amount(db, r.items or [])
        except Exception:
            refund_amount = Decimal(
                sum(
                    (item.unit_price or Decimal(0)) * (item.quantity or 0)
                    for item in (r.items or [])
                )
            )

    return {
        "return_id": r.return_id,
        "order_id": r.order_id,
        "reason": r.reason,
        "description": r.description,
        "return_method": r.return_method or "pickup",
        "status": r.status,
        "processing_status": r.processing_status,
        "refund_status": r.refund_status,
        "created_at": r.created_at,
        "customer_name": (
            (order.shipping_name if order and order.shipping_name else None)
            or (getattr(user, "full_name", None) if user else None)
            or "—"
        ),
        "customer_phone": (
            (order.shipping_phone if order and order.shipping_phone else None)
            or (getattr(user, "phone", None) if user else None)
        ),
        "item_count": sum(i.quantity for i in (r.items or [])),
        "refund_amount": refund_amount,
    }

def get_admin_returns(
    db: Session,
    status_filter: str | None = None,
    refund_status: str | None = None,
    keyword: str | None = None,
    date_from=None,
    date_to=None,
    page: int = 1,
    limit: int = 20,
):
    items, total = repo.get_all_returns(
        db=db,
        status=status_filter,
        refund_status=refund_status,
        keyword=keyword,
        date_from=date_from,
        date_to=date_to,
        page=page,
        limit=limit,
    )

    return {
        "items": [_build_admin_return_item(db, r) for r in items],
        "total": total,
        "page": page,
        "limit": limit,
    }


# =====================================================
# 3. RETURN DETAIL
# =====================================================

def get_admin_return_detail(db: Session, return_id: int):
    detail = repo.get_return_detail(db, return_id)

    if not detail:
        _not_found()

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

        if new_status == "completed":
            _complete_return(db, admin, return_request)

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

        order = repo.get_order_by_id_for_update(
            db,
            return_request.order_id,
        )

        if not order:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy đơn hàng",
            )

        expected_amount = _expected_refund_amount(
            db,
            return_items,
        )

        already_refunded = repo.get_order_refunded_amount(
            db,
            order.order_id,
        )
        if already_refunded > order.total_amount:
            raise HTTPException(
                status_code=409,
                detail="Dữ liệu hoàn tiền hiện tại đã vượt số tiền khách thanh toán",
            )

        order_items = repo.get_order_items(db, order.order_id)
        returned_quantities = {
            item.order_item_id: repo.get_refunded_quantity(
                db,
                item.order_item_id,
            )
            for item in order_items
        }
        for item in return_items:
            returned_quantities[item.order_item_id] = (
                returned_quantities.get(item.order_item_id, 0)
                + item.quantity
            )

        is_final_refund = bool(order_items) and all(
            returned_quantities.get(order_item.order_item_id, 0)
            >= order_item.quantity
            for order_item in order_items
        )

        if is_final_refund:
            # Chốt phần dư do làm tròn hoặc giao dịch cũ để tổng hoàn khớp tiền đã trả.
            expected_amount = order.total_amount - already_refunded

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

        total_refunded = already_refunded + expected_amount

        if total_refunded > order.total_amount:
            raise HTTPException(
                status_code=409,
                detail="Tổng tiền hoàn vượt quá số tiền khách đã thanh toán",
            )

        if expected_amount > 0 and not data.method:
            raise HTTPException(
                status_code=422,
                detail="Bắt buộc chọn phương thức hoàn tiền",
            )

        refund = Refund(
            return_id=return_id,
            amount=expected_amount,
            method=data.method or "no_payment_due",
            reference=data.reference if expected_amount > 0 else None,
            note=(
                data.note
                if expected_amount > 0
                else data.note or "Không phát sinh tiền hoàn sau khi áp dụng voucher"
            ),
            refund_status="refunded",
            processed_by=admin.user_id,
            refunded_at=datetime.now(timezone.utc),
        )

        repo.create_refund(
            db,
            refund,
        )

        return_request.refund_status = "refunded"

        if total_refunded >= order.total_amount:
            order.payment_status = "refunded"
        elif total_refunded > 0:
            order.payment_status = "partially_refunded"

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