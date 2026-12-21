from datetime import datetime,date
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import require_admin
from app.schemas.user import UserResponse, UserRoleUpdate
from app.schemas.admin_log import AdminLogListResponse
from app.services.admin_service import get_admin_logs
from app.schemas.admin_dashboard import AdminDashboardResponse
from app.services.admin_service import get_admin_dashboard
from app.services.admin_service import (
    get_users,
    change_user_role
)
from app.schemas.order import (
    OrderAdminStatusUpdate,
    OrderAdminStatusResponse
)
from app.services.membership_service import review_membership_tiers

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

@router.get("/logs", response_model=AdminLogListResponse)
def get_admin_logs_api(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    actor_id: int | None = Query(default=None, gt=0),
    action: str | None = Query(default=None, max_length=100),
    date_from: datetime | None = Query(default=None, alias="from"),
    date_to: datetime | None = Query(default=None, alias="to"),
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return get_admin_logs(
        db=db,
        page=page,
        limit=limit,
        actor_id=actor_id,
        action=action,
        date_from=date_from,
        date_to=date_to
    )

@router.get(
    "/dashboard",
    response_model=AdminDashboardResponse
)
def get_admin_dashboard_api(
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return get_admin_dashboard(
        db=db,
        date_from=date_from,
        date_to=date_to
    )

@router.post("/membership/review")
def review_membership_tiers_api(
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return review_membership_tiers(db)