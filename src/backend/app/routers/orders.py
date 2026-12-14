
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_current_user

from app.schemas.order import (
    CheckoutRequest,
    CheckoutResponse,
    OrderCreate,
    OrderCreatedResponse,
    OrderListResponse,
    OrderDetailResponse,
    OrderCancelRequest,
    OrderCancelResponse,
    OrderStatusHistoryListResponse
)

from app.services import order_service


router = APIRouter(
    prefix="/orders",
    tags=["Orders"]
)


# POST /orders/checkout
@router.post(
    "/checkout",
    response_model=CheckoutResponse
)
def checkout(
    data: CheckoutRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return order_service.checkout(
        db=db,
        user_id=current_user.user_id,
        data=data
    )


# POST /orders
@router.post(
    "",
    response_model=OrderCreatedResponse,
    status_code=201
)
def create_order(
    data: OrderCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return order_service.create_order(
        db=db,
        user=current_user,
        data=data
    )


# GET /orders/my
@router.get(
    "/my",
    response_model=OrderListResponse
)
def get_my_orders(
    status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return order_service.get_my_orders(
        db=db,
        user_id=current_user.user_id,
        status=status,
        page=page,
        limit=limit
    )


# GET /orders/{order_id}
@router.get(
    "/{order_id}",
    response_model=OrderDetailResponse
)
def get_order_detail(
    order_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return order_service.get_order_detail(
        db=db,
        order_id=order_id,
        user=current_user
    )


# POST /orders/{order_id}/cancel
@router.post(
    "/{order_id}/cancel",
    response_model=OrderCancelResponse
)
def cancel_order(
    order_id: int,
    data: OrderCancelRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return order_service.cancel_order(
        db=db,
        order_id=order_id,
        user=current_user,
        reason=data.reason
    )


# GET /orders/{order_id}/status-history
@router.get(
    "/{order_id}/status-history",
    response_model=OrderStatusHistoryListResponse
)
def get_order_history(
    order_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return order_service.get_order_history(
        db=db,
        order_id=order_id,
        user=current_user
    )