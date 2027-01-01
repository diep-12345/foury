from decimal import Decimal, ROUND_DOWN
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
from app.services import voucher_service
from app.services import interaction_service
from app.utils.money import allocate_discount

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


def get_variant_image(variant):
    """Chọn ảnh đại diện cho biến thể: đúng màu > ảnh chính > ảnh đầu tiên."""
    images = list(variant.product.images or [])

    if not images:
        return None

    variant_color = (variant.color or "").strip().lower()

    for image in images:
        if image.color and image.color.strip().lower() == variant_color:
            return image.image_url

    for image in images:
        if image.is_primary:
            return image.image_url

    return images[0].image_url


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
            "image_url": get_variant_image(variant),
            "quantity": quantity,
            "unit_price": unit_price,
            "subtotal": item_subtotal
        })

        subtotal += item_subtotal

    # Mặc định không áp dụng voucher
    user_voucher = None
    voucher = None
    discount_amount = Decimal("0")

    # Nếu khách chọn voucher thì kiểm tra điều kiện
    if user_voucher_id is not None:
        voucher_result = voucher_service.validate_user_voucher(
            db=db,
            user_id=user_id,
            user_voucher_id=user_voucher_id,
            subtotal=subtotal,
            lock=lock_stock
        )

        user_voucher = voucher_result["user_voucher"]
        voucher = voucher_result["voucher"]
        discount_amount = voucher_result["discount_amount"].quantize(
            Decimal("1"),
            rounding=ROUND_DOWN,
        )

    total = subtotal - discount_amount

    return {
        "address": address,
        "delivery_phone": delivery_phone,
        "items": result_items,
        "subtotal": subtotal,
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
                "image_url": item["image_url"],
                "quantity": item["quantity"],
                "unit_price": item["unit_price"],
                "subtotal": item["subtotal"]
            }
            for item in result["items"]
        ],
        "subtotal": result["subtotal"],
        "discount_amount": result["discount_amount"],
        "total": result["total"],
        "voucher_code": (
        result["voucher"].code if result["voucher"] else None
        ),
        "voucher_title": (
            result["voucher"].title if result["voucher"] else None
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
            detail="Hiện tại Foury chỉ hỗ trợ thanh toán COD"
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
        line_discounts = allocate_discount(
            [int(item["subtotal"]) for item in result["items"]],
            int(result["discount_amount"]),
        )

        for item, line_discount in zip(result["items"], line_discounts):
            variant = item["variant"]

            stock_after = repo.reserve_variant_stock(
                db,
                variant.variant_id,
                item["quantity"]
            )

            if stock_after is None:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        f"Sản phẩm '{item['product_name']}' "
                        "không đủ tồn kho"
                    )
                )

            variant.stock_quantity = stock_after

            order_item = OrderItem(
                order_id=order.order_id,
                variant_id=variant.variant_id,
                product_name=item["product_name"],
                variant_info=item["variant_info"],
                image_url=item["image_url"],
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                discount_amount=Decimal(line_discount),
            )

            repo.create_order_item(db, order_item)

        purchased_product_ids = {
            item["variant"].product_id
            for item in result["items"]
        }

        for purchased_product_id in sorted(purchased_product_ids):
            interaction_service.log_in_transaction(
                db,
                user.user_id,
                purchased_product_id,
                "purchase_intent",
                order_id=order.order_id
            )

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
            "voucher_code": (
                result["voucher"].code if result["voucher"] else None
            ),
            "voucher_title": (
                result["voucher"].title if result["voucher"] else None
            ),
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

        # 1. Hoàn lại tồn kho
        for item in sorted(
            order.items,
            key=lambda i: i.variant_id or 0
        ):
            if item.variant_id is None:
                continue

            variant = db.get(
                ProductVariant,
                item.variant_id,
                with_for_update=True
            )

            if variant:
                variant.stock_quantity += item.quantity

        # 2. Khôi phục voucher nếu đơn có sử dụng
        voucher_service.restore_user_voucher_for_order(
            db=db,
            order=order
        )

        # 3. Cập nhật trạng thái đơn hàng
        order.status = "cancelled"

        # 4. Lưu lịch sử trạng thái
        repo.create_status_history(
            db=db,
            order_id=order.order_id,
            old_status=old_status,
            new_status="cancelled",
            changed_by=user.user_id,
            note=reason
        )

        # 5. Lưu toàn bộ thay đổi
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


def get_admin_orders(
    db: Session,
    status: str | None,
    payment_status: str | None,
    keyword: str | None,
    date_from,
    date_to,
    page: int,
    limit: int,
):
    orders, total = repo.get_all_orders(
        db=db,
        status=status,
        payment_status=payment_status,
        keyword=keyword,
        date_from=date_from,
        date_to=date_to,
        page=page,
        limit=limit,
    )

    return {
        "items": orders,
        "total": total,
        "page": page,
        "limit": limit,
    }


def get_admin_order_detail(db: Session, order_id: int):
    order = repo.get_order_by_id(db, order_id)

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy đơn hàng"
        )

    return order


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
        "delivered": set(),  # "returned" chỉ đi qua quy trình hoàn hàng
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

        if new_status == "returned":
            raise HTTPException(
                status_code=409,
                detail=(
                    "Đơn hàng chỉ chuyển sang 'returned' "
                    "thông qua quy trình hoàn hàng"
                )
            )

        if new_status not in allowed_transitions.get(old_status, set()):
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Không thể chuyển đơn hàng từ "
                    f"'{old_status}' sang '{new_status}'"
                )
            )

        # 1. Nếu Admin hủy đơn thì hoàn tồn kho và voucher
        if new_status == "cancelled":
            from app.models.product_variant import ProductVariant

            # Hoàn lại tồn kho
            for item in sorted(
                order.items,
                key=lambda i: i.variant_id or 0
            ):
                if item.variant_id is None:
                    continue

                variant = db.get(
                    ProductVariant,
                    item.variant_id,
                    with_for_update=True
                )

                if variant:
                    variant.stock_quantity += item.quantity

            # Khôi phục voucher
            voucher_service.restore_user_voucher_for_order(
                db=db,
                order=order
            )

        # 2. Cập nhật trạng thái đơn hàng
        order.status = new_status

        # Giao thành công = đã thu tiền COD
        if new_status == "delivered":
            order.payment_status = "paid"

            # Ghi nhận "mua hàng thành công" cho hệ thống đề xuất
            # (mỗi sản phẩm một dòng, cùng transaction với đổi trạng thái)
            purchased_product_ids = {
                item.variant.product_id
                for item in order.items
                if item.variant is not None
            }

            for purchased_product_id in sorted(purchased_product_ids):
                interaction_service.log_in_transaction(
                    db,
                    order.user_id,
                    purchased_product_id,
                    "purchase",
                    order_id=order.order_id
                )

        # 3. Lưu lịch sử trạng thái
        repo.create_status_history(
            db=db,
            order_id=order.order_id,
            old_status=old_status,
            new_status=new_status,
            changed_by=admin_id,
            note=note
        )

        # 4. Lưu thay đổi
        db.commit()
        db.refresh(order)

        return {
            "order_id": order.order_id,
            "status": order.status
        }

    except Exception:
        db.rollback()
        raise