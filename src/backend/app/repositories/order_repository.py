
from sqlalchemy import select, func, update, or_, cast, String
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.order_status_history import OrderStatusHistory
from app.models.product_variant import ProductVariant
from app.models.product import Product
from app.models.user_address import UserAddress


def get_user_address(db: Session, address_id: int, user_id: int):
    return db.scalar(
        select(UserAddress).where(
            UserAddress.address_id == address_id,
            UserAddress.user_id == user_id
        )
    )


def get_variants(
    db: Session,
    variant_ids: list[int],
    lock: bool = False
):
    statement = (
        select(ProductVariant)
        .options(
            joinedload(ProductVariant.product)
            .selectinload(Product.images)
        )
        .where(ProductVariant.variant_id.in_(variant_ids))
        .order_by(ProductVariant.variant_id)
    )

    if lock:
        statement = statement.with_for_update(of=ProductVariant)

    return list(db.scalars(statement).unique().all())


def create_order(db: Session, order: Order):
    db.add(order)
    db.flush()
    return order


def create_order_item(db: Session, item: OrderItem):
    db.add(item)


def reserve_variant_stock(
    db: Session,
    variant_id: int,
    quantity: int
) -> int | None:
    statement = (
        update(ProductVariant)
        .where(
            ProductVariant.variant_id == variant_id,
            ProductVariant.stock_quantity >= quantity
        )
        .values(
            stock_quantity=ProductVariant.stock_quantity - quantity
        )
        .returning(ProductVariant.stock_quantity)
    )

    return db.scalar(statement)


def create_status_history(
    db: Session,
    order_id: int,
    old_status: str | None,
    new_status: str,
    changed_by: int | None,
    note: str | None = None
):
    history = OrderStatusHistory(
        order_id=order_id,
        old_status=old_status,
        new_status=new_status,
        changed_by=changed_by,
        note=note
    )
    db.add(history)
    return history


def get_order_by_id(
    db: Session,
    order_id: int,
    lock: bool = False
):
    statement = (
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.status_history),
            joinedload(Order.voucher)
        )
        .where(Order.order_id == order_id)
    )

    if lock:
        statement = statement.with_for_update(of=Order)

    return db.scalars(statement).unique().first()


def get_orders_by_user(
    db: Session,
    user_id: int,
    status: str | None,
    page: int,
    limit: int
):
    statement = (
        select(Order)
        .options(
            selectinload(Order.items),
            joinedload(Order.voucher)
        )
        .where(Order.user_id == user_id)
    )

    count_statement = select(func.count(Order.order_id)).where(
        Order.user_id == user_id
    )

    if status:
        statement = statement.where(Order.status == status)
        count_statement = count_statement.where(
            Order.status == status
        )

    total = db.scalar(count_statement) or 0

    orders = db.scalars(
        statement
        .order_by(
            Order.created_at.desc(),
            Order.order_id.desc()
        )
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    return orders, total


def get_all_orders(
    db: Session,
    status: str | None,
    payment_status: str | None,
    keyword: str | None,
    date_from,
    date_to,
    page: int,
    limit: int,
):
    statement = (
        select(Order)
        .options(
            selectinload(Order.items),
            joinedload(Order.voucher)
        )
    )
    count_statement = select(func.count(Order.order_id))

    if status:
        statement = statement.where(Order.status == status)
        count_statement = count_statement.where(Order.status == status)

    if payment_status:
        statement = statement.where(Order.payment_status == payment_status)
        count_statement = count_statement.where(
            Order.payment_status == payment_status
        )

    if keyword:
        normalized_keyword = f"%{keyword.strip()}%"
        keyword_filter = or_(
            Order.shipping_name.ilike(normalized_keyword),
            Order.shipping_phone.ilike(normalized_keyword),
            Order.shipping_address.ilike(normalized_keyword),
            cast(Order.order_id, String).ilike(normalized_keyword)
        )
        statement = statement.where(keyword_filter)
        count_statement = count_statement.where(keyword_filter)

    if date_from:
        statement = statement.where(Order.created_at >= date_from)
        count_statement = count_statement.where(Order.created_at >= date_from)

    if date_to:
        statement = statement.where(Order.created_at <= date_to)
        count_statement = count_statement.where(Order.created_at <= date_to)

    total = db.scalar(count_statement) or 0
    orders = db.scalars(
        statement
        .order_by(Order.created_at.desc(), Order.order_id.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    return orders, total


def get_order_status_history(db: Session, order_id: int):
    return list(
        db.scalars(
            select(OrderStatusHistory)
            .where(OrderStatusHistory.order_id == order_id)
            .order_by(
                OrderStatusHistory.created_at.asc(),
                OrderStatusHistory.history_id.asc()
            )
        ).all()
    )