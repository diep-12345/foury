from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.cart import Cart
from app.repositories import cart_repository
from app.services import interaction_service
from app.schemas.cart import CartItemResponse, CartResponse


def _get_unit_price(product):
    """
    Nếu sản phẩm có giá khuyến mãi thì lấy sale_price.
    Nếu không thì lấy base_price.
    """
    if product.sale_price is not None:
        return product.sale_price

    return product.base_price


def _build_cart_response(
    cart: Cart,
    items
):
    response_items = []
    subtotal = Decimal("0")
    total_items = 0

    for item in items:
        variant = item.variant
        product = variant.product

        unit_price = _get_unit_price(product)
        line_total = unit_price * item.quantity

        response_items.append(
            CartItemResponse(
                cart_item_id=item.cart_item_id,
                variant_id=variant.variant_id,
                product_id=product.product_id,
                product_name=product.name,
                size=variant.size,
                color=variant.color,
                sku=variant.sku,
                quantity=item.quantity,
                stock_quantity=variant.stock_quantity,
                unit_price=unit_price,
                line_total=line_total
            )
        )

        subtotal += line_total
        total_items += item.quantity

    return CartResponse(
        cart_id=cart.cart_id,
        items=response_items,
        subtotal=subtotal,
        total_items=total_items
    )


def get_my_cart(db: Session, user_id: int):
    cart = cart_repository.get_or_create_cart(db, user_id)

    items = cart_repository.get_cart_items(
        db,
        cart.cart_id
    )

    return _build_cart_response(cart, items)


def add_item_to_cart(
    db: Session,
    user_id: int,
    variant_id: int,
    quantity: int
):
    cart = cart_repository.get_or_create_cart(db, user_id)

    variant = cart_repository.get_variant_by_id(
        db,
        variant_id
    )

    if not variant:
        raise HTTPException(
            status_code=404,
            detail="Biến thể sản phẩm không tồn tại"
        )

    product = variant.product

    if product.status != "active":
        raise HTTPException(
            status_code=409,
            detail="Sản phẩm hiện không được bán"
        )

    if variant.stock_quantity <= 0:
        raise HTTPException(
            status_code=409,
            detail="Sản phẩm đã hết hàng"
        )

    existing_item = cart_repository.get_cart_item_by_variant(
        db,
        cart.cart_id,
        variant_id
    )

    new_quantity = quantity

    if existing_item:
        new_quantity += existing_item.quantity

    if new_quantity > variant.stock_quantity:
        raise HTTPException(
            status_code=409,
            detail=f"Chỉ còn {variant.stock_quantity} sản phẩm trong kho"
        )

    if existing_item:
        cart_repository.update_cart_item(
            db,
            cart,
            existing_item,
            new_quantity
        )
    else:
        cart_repository.add_cart_item(
            db,
            cart,
            variant_id,
            quantity
        )

    # Ghi nhận hành vi cho hệ thống đề xuất
    interaction_service.log_safe(
        db,
        user_id,
        product.product_id,
        "add_to_cart"
    )

    return get_my_cart(db, user_id)


def update_cart_item_quantity(
    db: Session,
    user_id: int,
    item_id: int,
    quantity: int
):
    cart = cart_repository.get_cart_by_user(db, user_id)

    if not cart:
        raise HTTPException(
            status_code=404,
            detail="Giỏ hàng không tồn tại"
        )

    item = cart_repository.get_cart_item(
        db,
        cart.cart_id,
        item_id
    )

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Sản phẩm không có trong giỏ hàng"
        )

    variant = item.variant

    if quantity > variant.stock_quantity:
        raise HTTPException(
            status_code=409,
            detail=f"Chỉ còn {variant.stock_quantity} sản phẩm trong kho"
        )

    cart_repository.update_cart_item(
        db,
        cart,
        item,
        quantity
    )

    return get_my_cart(db, user_id)


def remove_cart_item(
    db: Session,
    user_id: int,
    item_id: int
):
    cart = cart_repository.get_cart_by_user(db, user_id)

    if not cart:
        raise HTTPException(
            status_code=404,
            detail="Giỏ hàng không tồn tại"
        )

    item = cart_repository.get_cart_item(
        db,
        cart.cart_id,
        item_id
    )

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Sản phẩm không có trong giỏ hàng"
        )

    removed_product_id = item.variant.product_id

    cart_repository.delete_cart_item(
        db,
        cart,
        item
    )

    # Ghi nhận hành vi cho hệ thống đề xuất
    interaction_service.log_safe(
        db,
        user_id,
        removed_product_id,
        "remove_from_cart"
    )


def clear_my_cart(db: Session, user_id: int):
    cart = cart_repository.get_cart_by_user(db, user_id)

    if cart:
        cart_repository.clear_cart_items(db, cart)