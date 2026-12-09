
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import require_admin
from app.schemas.user import UserResponse, UserRoleUpdate

from app.services.admin_service import (
    get_users,
    change_user_role
)
from app.schemas.order import (
    OrderAdminStatusUpdate,
    OrderAdminStatusResponse
)

from app.services.order_service import admin_update_order_status
router = APIRouter(
    prefix="/api/admin",
    tags=["Admin"]
)


@router.get("/users", response_model=list[UserResponse])
def get_user_list(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return get_users(db, skip, limit)


@router.patch("/users/{user_id}/role", response_model=UserResponse)
def update_user_role_api(
    user_id: int,
    data: UserRoleUpdate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return change_user_role(
        db,
        user_id,
        data.role,
        current_admin.user_id
    )

@router.patch(
    "/orders/{order_id}/status",
    response_model=OrderAdminStatusResponse
)
def update_order_status_api(
    order_id: int,
    data: OrderAdminStatusUpdate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return admin_update_order_status(
        db=db,
        order_id=order_id,
        new_status=data.status,
        admin_id=current_admin.user_id,
        note=data.note
    )