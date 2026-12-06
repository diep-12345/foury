from fastapi import APIRouter, Depends, status, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_current_user
from app.schemas.cart import (
    CartItemCreate,
    CartItemUpdate,
    CartResponse
)
from app.services import cart_service


router = APIRouter(
    prefix="/api/cart",
    tags=["Cart"]
)


@router.get(
    "",
    response_model=CartResponse,
    summary="Lấy giỏ hàng của người dùng"
)
def get_cart(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return cart_service.get_my_cart(
        db,
        current_user.user_id
    )


@router.post(
    "/items",
    response_model=CartResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Thêm sản phẩm vào giỏ hàng"
)
def add_cart_item(
    data: CartItemCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return cart_service.add_item_to_cart(
        db,
        current_user.user_id,
        data.variant_id,
        data.quantity
    )


@router.patch(
    "/items/{item_id}",
    response_model=CartResponse,
    summary="Cập nhật số lượng sản phẩm"
)
def update_cart_item(
    item_id: int,
    data: CartItemUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return cart_service.update_cart_item_quantity(
        db,
        current_user.user_id,
        item_id,
        data.quantity
    )


@router.delete(
    "/items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Xóa sản phẩm khỏi giỏ hàng"
)
def delete_cart_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    cart_service.remove_cart_item(
        db,
        current_user.user_id,
        item_id
    )

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete(
    "/clear",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Xóa toàn bộ giỏ hàng"
)
def clear_cart(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    cart_service.clear_my_cart(
        db,
        current_user.user_id
    )

    return Response(status_code=status.HTTP_204_NO_CONTENT)