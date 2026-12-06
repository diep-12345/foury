from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.cart import Cart
from app.models.cart_item import CartItem
from app.models.product_variant import ProductVariant


def get_cart_by_user(db: Session, user_id: int):
    return db.query(Cart).filter(
        Cart.user_id == user_id
    ).first()


def get_or_create_cart(db: Session, user_id: int):
    cart = get_cart_by_user(db, user_id)

    if cart:
        return cart

    cart = Cart(user_id=user_id)

    db.add(cart)
    db.commit()
    db.refresh(cart)

    return cart


def get_variant_by_id(db: Session, variant_id: int):
    return db.query(ProductVariant).options(
        joinedload(ProductVariant.product)
    ).filter(
        ProductVariant.variant_id == variant_id
    ).first()


def get_cart_items(db: Session, cart_id: int):
    return db.query(CartItem).options(
        joinedload(CartItem.variant).joinedload(
            ProductVariant.product
        )
    ).filter(
        CartItem.cart_id == cart_id
    ).all()


def get_cart_item(db: Session, cart_id: int, item_id: int):
    return db.query(CartItem).options(
        joinedload(CartItem.variant).joinedload(
            ProductVariant.product
        )
    ).filter(
        CartItem.cart_id == cart_id,
        CartItem.cart_item_id == item_id
    ).first()


def get_cart_item_by_variant(
    db: Session,
    cart_id: int,
    variant_id: int
):
    return db.query(CartItem).filter(
        CartItem.cart_id == cart_id,
        CartItem.variant_id == variant_id
    ).first()


def add_cart_item(
    db: Session,
    cart: Cart,
    variant_id: int,
    quantity: int
):
    item = CartItem(
        cart_id=cart.cart_id,
        variant_id=variant_id,
        quantity=quantity
    )

    db.add(item)
    cart.updated_at = func.now()

    db.commit()
    db.refresh(item)

    return item


def update_cart_item(
    db: Session,
    cart: Cart,
    item: CartItem,
    quantity: int
):
    item.quantity = quantity
    cart.updated_at = func.now()

    db.commit()
    db.refresh(item)

    return item


def delete_cart_item(
    db: Session,
    cart: Cart,
    item: CartItem
):
    db.delete(item)
    cart.updated_at = func.now()

    db.commit()


def clear_cart_items(db: Session, cart: Cart):
    db.query(CartItem).filter(
        CartItem.cart_id == cart.cart_id
    ).delete(synchronize_session=False)

    cart.updated_at = func.now()

    db.commit()