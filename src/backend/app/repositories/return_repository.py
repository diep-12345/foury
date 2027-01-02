from decimal import Decimal

from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session, selectinload

from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.order_status_history import OrderStatusHistory
from app.models.return_request import ReturnRequest
from app.models.return_item import ReturnItem
from app.models.return_image import ReturnImage
from app.models.return_status_history import ReturnStatusHistory
from app.models.refund import Refund


# =====================================================
# 1. ORDER
# =====================================================

def get_order_by_id(db: Session, order_id: int):
    return db.scalar(
        select(Order).where(Order.order_id == order_id)
    )


def get_order_by_id_for_update(db: Session, order_id: int):
    return db.scalar(
        select(Order)
        .where(Order.order_id == order_id)
        .with_for_update()
    )


def get_order_item(db: Session, order_item_id: int):
    return db.scalar(
        select(OrderItem).where(
            OrderItem.order_item_id == order_item_id
        )
    )


def get_order_item_by_order(
    db: Session,
    order_id: int,
    order_item_id: int
):
    return db.scalar(
        select(OrderItem).where(
            OrderItem.order_id == order_id,
            OrderItem.order_item_id == order_item_id
        )
    )


def get_delivered_at(db: Session, order_id: int):
    """
    Lấy thời điểm đơn hàng chuyển sang delivered lần đầu.
    """
    return db.scalar(
        select(func.min(OrderStatusHistory.created_at)).where(
            OrderStatusHistory.order_id == order_id,
            OrderStatusHistory.new_status == "delivered"
        )
    )


def get_order_items(db: Session, order_id: int):
    return list(
        db.scalars(
            select(OrderItem).where(OrderItem.order_id == order_id)
        ).all()
    )


# =====================================================
# 2. CHECK PREVIOUS RETURN QUANTITY
# =====================================================

def get_active_returned_quantity(
    db: Session,
    order_item_id: int
) -> int:
    """
    Tổng số lượng đã nằm trong yêu cầu pending hoặc approved.
    Yêu cầu rejected không được tính.
    """
    result = db.scalar(
        select(func.coalesce(func.sum(ReturnItem.quantity), 0))
        .join(
            ReturnRequest,
            ReturnRequest.return_id == ReturnItem.return_id
        )
        .where(
            ReturnItem.order_item_id == order_item_id,
            ReturnRequest.status.in_(["pending", "approved"])
        )
    )

    return int(result or 0)


def get_refunded_quantity(db: Session, order_item_id: int) -> int:
    """Số lượng của một dòng hàng thuộc các yêu cầu đã hoàn tiền."""
    result = db.scalar(
        select(func.coalesce(func.sum(ReturnItem.quantity), 0))
        .join(Refund, Refund.return_id == ReturnItem.return_id)
        .where(ReturnItem.order_item_id == order_item_id)
    )

    return int(result or 0)


def get_order_refunded_amount(db: Session, order_id: int) -> Decimal:
    result = db.scalar(
        select(func.coalesce(func.sum(Refund.amount), 0))
        .join(
            ReturnRequest,
            ReturnRequest.return_id == Refund.return_id,
        )
        .where(ReturnRequest.order_id == order_id)
    )

    return Decimal(result or 0)


def get_completed_returned_quantities(
    db: Session,
    order_id: int
) -> dict[int, int]:
    """
    Số lượng đã trả xong (đã duyệt và hoàn tất xử lý) theo từng order_item_id.
    """
    rows = db.execute(
        select(
            ReturnItem.order_item_id,
            func.coalesce(func.sum(ReturnItem.quantity), 0)
        )
        .join(
            ReturnRequest,
            ReturnRequest.return_id == ReturnItem.return_id
        )
        .where(
            ReturnRequest.order_id == order_id,
            ReturnRequest.status == "approved",
            ReturnRequest.processing_status == "completed"
        )
        .group_by(ReturnItem.order_item_id)
    ).all()

    return {order_item_id: int(qty) for order_item_id, qty in rows}


# =====================================================
# 3. RETURN REQUEST
# =====================================================

def get_return_by_id(db: Session, return_id: int):
    return db.scalar(
        select(ReturnRequest).where(
            ReturnRequest.return_id == return_id
        )
    )


def get_return_by_id_for_update(
    db: Session,
    return_id: int
):
    return db.scalar(
        select(ReturnRequest)
        .where(ReturnRequest.return_id == return_id)
        .with_for_update()
    )


def get_return_by_id_and_user(
    db: Session,
    return_id: int,
    user_id: int
):
    return db.scalar(
        select(ReturnRequest)
        .join(Order, Order.order_id == ReturnRequest.order_id)
        .where(
            ReturnRequest.return_id == return_id,
            Order.user_id == user_id
        )
    )


def create_return_request(
    db: Session,
    return_request: ReturnRequest
):
    db.add(return_request)
    db.flush()
    return return_request


# =====================================================
# 4. RETURN ITEMS
# =====================================================

def create_return_item(
    db: Session,
    return_item: ReturnItem
):
    db.add(return_item)
    db.flush()
    return return_item


def get_return_items(db: Session, return_id: int):
    return db.scalars(
        select(ReturnItem)
        .options(selectinload(ReturnItem.order_item))
        .where(ReturnItem.return_id == return_id)
    ).all()


# =====================================================
# 5. RETURN IMAGES
# =====================================================

def create_return_image(
    db: Session,
    image: ReturnImage
):
    db.add(image)
    db.flush()
    return image


def get_return_images(db: Session, return_id: int):
    return db.scalars(
        select(ReturnImage)
        .where(ReturnImage.return_id == return_id)
        .order_by(ReturnImage.uploaded_at.asc())
    ).all()


# =====================================================
# 6. RETURN STATUS HISTORY
# =====================================================

def create_return_history(
    db: Session,
    history: ReturnStatusHistory
):
    db.add(history)
    db.flush()
    return history


def get_return_history(db: Session, return_id: int):
    return db.scalars(
        select(ReturnStatusHistory)
        .where(ReturnStatusHistory.return_id == return_id)
        .order_by(ReturnStatusHistory.created_at.asc())
    ).all()


# =====================================================
# 7. RETURN LIST
# =====================================================

def get_user_returns(
    db: Session,
    user_id: int,
    status: str | None = None,
    page: int = 1,
    limit: int = 10
):
    query = (
        select(ReturnRequest)
        .join(Order, Order.order_id == ReturnRequest.order_id)
        .where(Order.user_id == user_id)
    )

    count_query = (
        select(func.count(ReturnRequest.return_id))
        .join(Order, Order.order_id == ReturnRequest.order_id)
        .where(Order.user_id == user_id)
    )

    if status:
        query = query.where(ReturnRequest.status == status)
        count_query = count_query.where(
            ReturnRequest.status == status
        )

    total = db.scalar(count_query) or 0

    items = db.scalars(
        query
        .order_by(ReturnRequest.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    return items, total


def get_all_returns(
    db: Session,
    status: str | None = None,
    refund_status: str | None = None,
    keyword: str | None = None,
    date_from=None,
    date_to=None,
    page: int = 1,
    limit: int = 20,
):
    query = select(ReturnRequest)
    count_query = select(func.count(ReturnRequest.return_id))

    if status:
        query = query.where(ReturnRequest.status == status)
        count_query = count_query.where(ReturnRequest.status == status)

    if refund_status:
        query = query.where(ReturnRequest.refund_status == refund_status)
        count_query = count_query.where(
            ReturnRequest.refund_status == refund_status
        )

    if keyword:
        normalized_keyword = f"%{keyword.strip()}%"
        keyword_filter = or_(
            ReturnRequest.reason.ilike(normalized_keyword),
            ReturnRequest.description.ilike(normalized_keyword),
            ReturnRequest.bank_account_name.ilike(normalized_keyword),
            ReturnRequest.bank_account_number.ilike(normalized_keyword),
        )
        query = query.where(keyword_filter)
        count_query = count_query.where(keyword_filter)

    if date_from:
        query = query.where(ReturnRequest.created_at >= date_from)
        count_query = count_query.where(
            ReturnRequest.created_at >= date_from
        )

    if date_to:
        query = query.where(ReturnRequest.created_at <= date_to)
        count_query = count_query.where(ReturnRequest.created_at <= date_to)

    total = db.scalar(count_query) or 0
    items = db.scalars(
        query
        .options(
            selectinload(ReturnRequest.order).selectinload(Order.user),
            selectinload(ReturnRequest.items).selectinload(ReturnItem.order_item),
            selectinload(ReturnRequest.refund),
        )
        .order_by(ReturnRequest.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    return items, total


# =====================================================
# 8. RETURN DETAIL
# =====================================================

def get_return_detail(db: Session, return_id: int):
    return db.scalar(
        select(ReturnRequest)
        .options(
            selectinload(ReturnRequest.items)
            .selectinload(ReturnItem.order_item),
            selectinload(ReturnRequest.images),
            selectinload(ReturnRequest.status_history),
            selectinload(ReturnRequest.refund),
        )
        .where(ReturnRequest.return_id == return_id)
    )


# =====================================================
# 9. REFUND
# =====================================================

def get_refund_by_return_id(
    db: Session,
    return_id: int
):
    return db.scalar(
        select(Refund).where(Refund.return_id == return_id)
    )


def create_refund(db: Session, refund: Refund):
    db.add(refund)
    db.flush()
    return refund