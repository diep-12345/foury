
import os
from decimal import Decimal, InvalidOperation
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.user import User
from app.models.order_status_history import OrderStatusHistory
from app.repositories import order_repository as repo


VALID_ORDER_STATUSES = {
    "pending",
    "confirmed",
    "shipping",
    "delivered",
    "cancelled",
    "returned"
}


def get_shipping_fee() -> Decimal:
    raw_fee = os.getenv("SHIPPING_FEE", "0")

    try:
        fee = Decimal(raw_fee)
    except InvalidOperation:
        raise HTTPException(
            status_code=500,
            detail="SHIPPING_FEE không hợp lệ"
        )

    if not fee.is_finite() or fee < 0:
        raise HTTPException(
            status_code=500,
            detail="SHIPPING_FEE phải là số không âm"
        )

    return fee


def get_unit_price(product):
    base_price = Decimal(product.base_price)

    if product.sale_price is not None:
        sale_price = Decimal(product.sale_price)

        if Decimal("0") < sale_price < base_price:
            return sale_price

    return base_price


def normalize_items(items):
    quantities = {}

    for item in items:
        quantities[item.variant_id] = (
            quantities.get(item.variant_id, 0) + item.quantity
        )

    for quantity in quantities.values():
        if quantity > 100:
            raise HTTPException(
                status_code=422,
                detail="Tổng số lượng của một biến thể không được vượt quá 100"
            )

    return quantities


def get_checkout_data(
    db: Session,
    user_id: int,
    address_id: int,
    delivery_phone: str,
    items,
    lock_stock: bool = False
):
    address = repo.get_user_address(db, address_id, user_id)

    if not address:
        raise HTTPException(
            status_code=422,
            detail="Địa chỉ giao hàng không tồn tại hoặc không thuộc tài khoản của bạn"
        )

    quantities = normalize_items(items)

    variants = repo.get_variants(
        db,
        list(quantities.keys()),
        lock=lock_stock
    )

    variant_map = {
        variant.variant_id: variant
        for variant in variants
    }

    if len(variant_map) != len(quantities):
        raise HTTPException(
            status_code=404,
            detail="Một hoặc nhiều biến thể sản phẩm không tồn tại"
        )

    result_items = []
    subtotal = Decimal("0")

    for variant_id, quantity in quantities.items():
        variant = variant_map[variant_id]
        product = variant.product

        if product.status != "active":
            raise HTTPException(
                status_code=409,
                detail=f"Sản phẩm '{product.name}' hiện không được bán"
            )

        if variant.stock_quantity < quantity:
            raise HTTPException(
                status_code=409,
                detail=f"Sản phẩm '{product.name}' không đủ tồn kho"
            )

        unit_price = get_unit_price(product)
        item_subtotal = unit_price * quantity

        result_items.append({
            "variant": variant,
            "product_name": product.name,
            "variant_info": f"{variant.size} - {variant.color}",
            "quantity": quantity,
            "unit_price": unit_price,
            "subtotal": item_subtotal
        })

        subtotal += item_subtotal

    shipping_fee = get_shipping_fee()

    return {
        "address": address,
        "delivery_phone": delivery_phone,
        "items": result_items,
        "subtotal": subtotal,
        "shipping_fee": shipping_fee,
        "total": subtotal + shipping_fee
    }


def checkout(
    db: Session,
    user_id: int,
    data
):
    result = get_checkout_data(
        db=db,
        user_id=user_id,
        address_id=data.address_id,
        delivery_phone=data.delivery_phone,
        items=data.items
    )

    return {
        "items": [
            {
                "variant_id": item["variant"].variant_id,
                "product_name": item["product_name"],
                "variant_info": item["variant_info"],
                "quantity": item["quantity"],
                "unit_price": item["unit_price"],
                "subtotal": item["subtotal"]
            }
            for item in result["items"]
        ],
        "subtotal": result["subtotal"],
        "shipping_fee": result["shipping_fee"],
        "total": result["total"],
        "payment_method": "COD"
    }


def create_order(
    db: Session,
    user,
    data
):
    if data.payment_method != "COD":
        raise HTTPException(
            status_code=422,
            detail="Hiện tại Foury chỉ hỗ trợ thanh toán COD"
        )

    try:
        result = get_checkout_data(
            db=db,
            user_id=user.user_id,
            address_id=data.address_id,
            delivery_phone=data.delivery_phone,
            items=data.items,
            lock_stock=True
        )

        address = result["address"]

        shipping_address = ", ".join([
            address.street_address,
            address.ward,
            address.district,
            address.province
        ])

        order = Order(
            user_id=user.user_id,
            shipping_name=address.receiver_name,
            shipping_phone=data.delivery_phone,
            shipping_address=shipping_address,
            total_amount=result["total"],
            shipping_fee=result["shipping_fee"],
            payment_method="COD",
            payment_status="unpaid",
            status="pending",
            note=data.note
        )

        repo.create_order(db, order)

        for item in result["items"]:
            variant = item["variant"]

            variant.stock_quantity -= item["quantity"]

            order_item = OrderItem(
                order_id=order.order_id,
                variant_id=variant.variant_id,
                product_name=item["product_name"],
                variant_info=item["variant_info"],
                quantity=item["quantity"],
                unit_price=item["unit_price"]
            )

            repo.create_order_item(db, order_item)

        repo.create_status_history(
            db=db,
            order_id=order.order_id,
            old_status=None,
            new_status="pending",
            changed_by=user.user_id,
            note="Khách hàng tạo đơn hàng"
        )

        db.commit()
        db.refresh(order)

        return {
            "order_id": order.order_id,
            "status": order.status,
            "total": order.total_amount,
            "payment_status": order.payment_status
        }

    except Exception:
        db.rollback()
        raise


def get_my_orders(
    db: Session,
    user_id: int,
    status: str | None,
    page: int,
    limit: int
):
    if status and status not in VALID_ORDER_STATUSES:
        raise HTTPException(
            status_code=422,
            detail="Trạng thái đơn hàng không hợp lệ"
        )

    orders, total = repo.get_orders_by_user(
        db=db,
        user_id=user_id,
        status=status,
        page=page,
        limit=limit
    )

    return {
        "items": orders,
        "total": total,
        "page": page,
        "limit": limit
    }


def get_order_detail(
    db: Session,
    order_id: int,
    user
):
    order = repo.get_order_by_id(db, order_id)

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy đơn hàng"
        )

    if order.user_id != user.user_id and user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Bạn không có quyền xem đơn hàng này"
        )

    return order


def cancel_order(
    db: Session,
    order_id: int,
    user,
    reason: str
):
    try:
        order = repo.get_order_by_id(db, order_id, lock=True)

        if not order:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy đơn hàng"
            )

        if order.user_id != user.user_id:
            raise HTTPException(
                status_code=403,
                detail="Bạn không có quyền hủy đơn hàng này"
            )

        if order.status != "pending":
            raise HTTPException(
                status_code=409,
                detail="Chỉ có thể hủy đơn hàng đang chờ xác nhận"
            )

        old_status = order.status

        from app.models.product_variant import ProductVariant

        for item in order.items:
            if item.variant_id is None:
                continue

            variant = db.get(
                ProductVariant,
                item.variant_id,
                with_for_update=True
            )

            if variant:
                variant.stock_quantity += item.quantity

        order.status = "cancelled"

        repo.create_status_history(
            db=db,
            order_id=order.order_id,
            old_status=old_status,
            new_status="cancelled",
            changed_by=user.user_id,
            note=reason
        )

        db.commit()

        return {
            "order_id": order.order_id,
            "status": order.status
        }

    except Exception:
        db.rollback()
        raise


def get_order_history(
    db: Session,
    order_id: int,
    user
):
    order = repo.get_order_by_id(db, order_id)

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy đơn hàng"
        )

    if order.user_id != user.user_id and user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Bạn không có quyền xem lịch sử đơn hàng này"
        )

    return {
        "items": repo.get_order_status_history(db, order_id)
    }


def update_membership_after_delivery(
    db: Session,
    order: Order
):
    """
    Cập nhật số liệu thành viên trong năm dương lịch hiện tại.

    Không nâng hạng, hạ hạng hoặc cấp voucher tại đây.
    Việc xét hạng được thực hiện vào ngày 01/01 hằng năm.
    """

    now = datetime.now(timezone.utc)

    # Sử dụng múi giờ Việt Nam (UTC+7)
    vietnam_tz = timezone(timedelta(hours=7))
    current_year = now.astimezone(vietnam_tz).year

    year_start = datetime(
        current_year,
        1,
        1,
        tzinfo=vietnam_tz
    )

    year_end = datetime(
        current_year + 1,
        1,
        1,
        tzinfo=vietnam_tz
    )

    user = (
        db.query(User)
        .filter(User.user_id == order.user_id)
        .with_for_update()
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy người dùng"
        )

    # Lấy các đơn giao thành công trong năm hiện tại
    delivered_orders = (
        db.query(
            OrderStatusHistory.order_id.label("order_id")
        )
        .join(
            Order,
            Order.order_id == OrderStatusHistory.order_id
        )
        .filter(
            Order.user_id == order.user_id,
            Order.status == "delivered",
            OrderStatusHistory.new_status == "delivered",
            OrderStatusHistory.created_at >= year_start,
            OrderStatusHistory.created_at < year_end
        )
        .distinct()
        .subquery()
    )

    # Tính tổng chi tiêu và số đơn giao thành công
    # Không tính phí vận chuyển
    spent, completed_orders = (
        db.query(
            func.coalesce(
                func.sum(
                    Order.total_amount
                    - func.coalesce(Order.shipping_fee, 0)
                ),
                0
            ),
            func.count(Order.order_id)
        )
        .join(
            delivered_orders,
            delivered_orders.c.order_id == Order.order_id
        )
        .filter(
            Order.user_id == order.user_id
        )
        .one()
    )

    # Lấy thời điểm giao hàng gần nhất trong năm
    last_delivered_at = (
        db.query(
            func.max(OrderStatusHistory.created_at)
        )
        .join(
            Order,
            Order.order_id == OrderStatusHistory.order_id
        )
        .filter(
            Order.user_id == order.user_id,
            Order.status == "delivered",
            OrderStatusHistory.new_status == "delivered",
            OrderStatusHistory.created_at >= year_start,
            OrderStatusHistory.created_at < year_end
        )
        .scalar()
    )

    user.total_spent = spent
    user.completed_orders_count = completed_orders
    user.last_delivered_order_at = last_delivered_at


def admin_update_order_status(
    db: Session,
    order_id: int,
    new_status: str,
    admin_id: int,
    note: str | None = None
):
    allowed_transitions = {
        "pending": {"confirmed", "cancelled"},
        "confirmed": {"shipping", "cancelled"},
        "shipping": {"delivered"},
        "delivered": {"returned"},
        "cancelled": set(),
        "returned": set()
    }

    try:
        # 1. Lấy và khóa đơn hàng
        order = repo.get_order_by_id(
            db,
            order_id,
            lock=True
        )

        if not order:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy đơn hàng"
            )

        old_status = order.status

        # 2. Kiểm tra trạng thái mới
        if new_status not in VALID_ORDER_STATUSES:
            raise HTTPException(
                status_code=422,
                detail="Trạng thái đơn hàng không hợp lệ"
            )

        if new_status == old_status:
            raise HTTPException(
                status_code=409,
                detail="Đơn hàng đang ở trạng thái này"
            )

        if new_status not in allowed_transitions.get(old_status, set()):
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Không thể chuyển đơn hàng từ "
                    f"'{old_status}' sang '{new_status}'"
                )
            )

        # 3. Nếu Admin hủy đơn, hoàn lại tồn kho
        if new_status == "cancelled":
            from app.models.product_variant import ProductVariant

            for item in order.items:
                if item.variant_id is None:
                    continue

                variant = db.get(
                    ProductVariant,
                    item.variant_id,
                    with_for_update=True
                )

                if variant:
                    variant.stock_quantity += item.quantity

        # 4. Cập nhật trạng thái đơn
        order.status = new_status

        # 5. Ghi lịch sử trạng thái
        repo.create_status_history(
            db=db,
            order_id=order.order_id,
            old_status=old_status,
            new_status=new_status,
            changed_by=admin_id,
            note=note
        )

        db.flush()

        # 6. Đơn giao thành công hoặc bị trả lại:
        # Cập nhật lại số liệu thành viên trong năm hiện tại.
        # Không nâng/hạ hạng tại thời điểm này.
        if new_status in {"delivered", "returned"}:
            update_membership_after_delivery(
                db=db,
                order=order
            )

        # 7. Commit toàn bộ transaction
        db.commit()
        db.refresh(order)

        return {
            "order_id": order.order_id,
            "status": order.status
        }

    except Exception:
        db.rollback()
        raise
