
from decimal import Decimal
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.user import User
from app.models.voucher import Voucher
from app.models.user_voucher import UserVoucher
from app.models.membership_tier import MembershipTier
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


def calculate_voucher_discount(
    voucher: Voucher,
    subtotal: Decimal
):
    if voucher.discount_type == "percent":
        discount = (
            subtotal * Decimal(voucher.discount_value)
            / Decimal("100")
        )
    else:
        discount = Decimal(voucher.discount_value)

    # Giới hạn mức giảm tối đa
    if voucher.max_discount_amount is not None:
        discount = min(
            discount,
            Decimal(voucher.max_discount_amount)
        )

    # Không giảm vượt quá giá trị sản phẩm
    discount = min(discount, subtotal)

    return discount


def validate_user_voucher(
    db: Session,
    user_id: int,
    user_voucher_id: int,
    subtotal: Decimal,
    lock: bool = False
):
    # 1. Kiểm tra voucher đã được cấp cho người dùng
    query = db.query(UserVoucher).filter(
        UserVoucher.user_voucher_id == user_voucher_id,
        UserVoucher.user_id == user_id
    )

    if lock:
        query = query.with_for_update()

    user_voucher = query.first()

    if not user_voucher:
        raise HTTPException(
            status_code=404,
            detail="Voucher không tồn tại hoặc không thuộc tài khoản của bạn"
        )

    if user_voucher.status != "available":
        raise HTTPException(
            status_code=409,
            detail="Voucher này không còn khả dụng"
        )

    # 2. Lấy và khóa voucher gốc
    voucher_query = db.query(Voucher).filter(
        Voucher.voucher_id == user_voucher.voucher_id
    )

    if lock:
        voucher_query = voucher_query.with_for_update()

    voucher = voucher_query.first()

    if not voucher:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy thông tin voucher"
        )

    # 3. Kiểm tra trạng thái voucher
    if not voucher.is_active:
        raise HTTPException(
            status_code=409,
            detail="Voucher hiện không hoạt động"
        )

    now = datetime.now(timezone.utc)

    if now < voucher.start_at or now > voucher.end_at:
        raise HTTPException(
            status_code=409,
            detail="Voucher chưa có hiệu lực hoặc đã hết hạn"
        )

    # 4. Kiểm tra tổng lượt sử dụng
    if (
        voucher.usage_limit is not None
        and voucher.used_count >= voucher.usage_limit
    ):
        raise HTTPException(
            status_code=409,
            detail="Voucher đã hết lượt sử dụng"
        )

    # 5. Kiểm tra giá trị đơn hàng tối thiểu
    if subtotal < Decimal(voucher.min_order_amount):
        raise HTTPException(
            status_code=422,
            detail=(
                f"Đơn hàng phải đạt tối thiểu "
                f"{voucher.min_order_amount} để sử dụng voucher"
            )
        )

    # 6. Kiểm tra hạng thành viên
    if voucher.min_tier_id is not None:
        user = (
            db.query(User)
            .filter(User.user_id == user_id)
            .first()
        )

        if not user or user.tier_id is None:
            raise HTTPException(
                status_code=403,
                detail="Bạn chưa có hạng thành viên phù hợp để sử dụng voucher"
            )

        required_tier = db.query(MembershipTier).filter(
            MembershipTier.tier_id == voucher.min_tier_id
        ).first()

        current_tier = db.query(MembershipTier).filter(
            MembershipTier.tier_id == user.tier_id
        ).first()

        if not required_tier or not current_tier:
            raise HTTPException(
                status_code=409,
                detail="Không thể xác định hạng thành viên của voucher"
            )

        if current_tier.tier_level < required_tier.tier_level:
            raise HTTPException(
                status_code=403,
                detail=(
                    f"Voucher yêu cầu hạng "
                    f"{required_tier.name} trở lên"
                )
            )

    # 7. Tính số tiền giảm
    discount_amount = calculate_voucher_discount(
        voucher=voucher,
        subtotal=subtotal
    )

    return {
        "user_voucher": user_voucher,
        "voucher": voucher,
        "discount_amount": discount_amount
    }


def get_checkout_data(
    db: Session,
    user_id: int,
    address_id: int,
    delivery_phone: str,
    items,
    user_voucher_id: int | None = None,
    lock_stock: bool = False
):
    address = repo.get_user_address(
        db,
        address_id,
        user_id
    )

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

    # Foury hiện không thu phí vận chuyển trên website
    shipping_fee = Decimal("0")

    # Mặc định không áp dụng voucher
    user_voucher = None
    voucher = None
    discount_amount = Decimal("0")

    # Nếu khách chọn voucher thì kiểm tra điều kiện
    if user_voucher_id is not None:
        voucher_result = validate_user_voucher(
            db=db,
            user_id=user_id,
            user_voucher_id=user_voucher_id,
            subtotal=subtotal,
            lock=lock_stock
        )

        user_voucher = voucher_result["user_voucher"]
        voucher = voucher_result["voucher"]
        discount_amount = voucher_result["discount_amount"]

    total = subtotal - discount_amount + shipping_fee

    return {
        "address": address,
        "delivery_phone": delivery_phone,
        "items": result_items,
        "subtotal": subtotal,
        "shipping_fee": shipping_fee,
        "discount_amount": discount_amount,
        "total": total,
        "user_voucher": user_voucher,
        "voucher": voucher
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
        items=data.items,
        user_voucher_id=getattr(data, "user_voucher_id", None)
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
        "discount_amount": result["discount_amount"],
        "total": result["total"],
        "voucher_id": (
            result["voucher"].voucher_id
            if result["voucher"] else None
        ),
        "user_voucher_id": (
            result["user_voucher"].user_voucher_id
            if result["user_voucher"] else None
        ),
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
            detail="Hiện tại Solea chỉ hỗ trợ thanh toán COD"
        )

    try:
        result = get_checkout_data(
            db=db,
            user_id=user.user_id,
            address_id=data.address_id,
            delivery_phone=data.delivery_phone,
            items=data.items,
            user_voucher_id=getattr(data, "user_voucher_id", None),
            lock_stock=True
        )

        address = result["address"]

        shipping_address = ", ".join([
            address.street_address,
            address.ward,
            address.province
        ])

        order = Order(
            user_id=user.user_id,
            shipping_name=address.receiver_name,
            shipping_phone=data.delivery_phone,
            shipping_address=shipping_address,
            total_amount=result["total"],
            shipping_fee=result["shipping_fee"],
            voucher_id=(
                result["voucher"].voucher_id
                if result["voucher"] else None
            ),
            discount_amount=result["discount_amount"],
            payment_method="COD",
            payment_status="unpaid",
            status="pending",
            note=data.note
        )

        repo.create_order(db, order)
        db.flush()

        # Trừ tồn kho và tạo chi tiết đơn hàng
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

        # Đánh dấu voucher đã sử dụng
        if result["user_voucher"]:
            user_voucher = result["user_voucher"]
            voucher = result["voucher"]

            user_voucher.status = "used"
            user_voucher.used_at = datetime.now(timezone.utc)
            user_voucher.order_id = order.order_id

            voucher.used_count += 1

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
            "subtotal": result["subtotal"],
            "discount_amount": order.discount_amount,
            "total": order.total_amount,
            "payment_status": order.payment_status
        }

    except Exception:
        db.rollback()
        raise


def restore_order_voucher(
    db: Session,
    order: Order
):
    """
    Hoàn lại voucher khi đơn hàng bị hủy.
    """

    if order.voucher_id is None:
        return

    user_voucher = (
        db.query(UserVoucher)
        .filter(
            UserVoucher.order_id == order.order_id,
            UserVoucher.user_id == order.user_id,
            UserVoucher.voucher_id == order.voucher_id,
            UserVoucher.status == "used"
        )
        .with_for_update()
        .first()
    )

    if not user_voucher:
        return

    voucher = (
        db.query(Voucher)
        .filter(Voucher.voucher_id == order.voucher_id)
        .with_for_update()
        .first()
    )

    user_voucher.status = "available"
    user_voucher.used_at = None
    user_voucher.order_id = None

    if voucher and voucher.used_count > 0:
        voucher.used_count -= 1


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

        # Hoàn lại voucher nếu đơn có sử dụng
        restore_order_voucher(db, order)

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

        # Nếu Admin hủy đơn thì hoàn tồn kho và voucher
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

            restore_order_voucher(db, order)

        order.status = new_status

        repo.create_status_history(
            db=db,
            order_id=order.order_id,
            old_status=old_status,
            new_status=new_status,
            changed_by=admin_id,
            note=note
        )

        db.flush()

        if new_status in {"delivered", "returned"}:
            update_membership_after_delivery(
                db=db,
                order=order
            )

        db.commit()
        db.refresh(order)

        return {
            "order_id": order.order_id,
            "status": order.status
        }

    except Exception:
        db.rollback()
        raise
