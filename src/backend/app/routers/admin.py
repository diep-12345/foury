from datetime import datetime,date
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import require_admin
from app.schemas.user import UserResponse, UserRoleUpdate, UserStatusUpdate
from app.schemas.admin_log import AdminLogListResponse
from app.services.admin_service import get_admin_logs
from app.schemas.admin_dashboard import AdminDashboardResponse
from app.services.admin_service import get_admin_dashboard
from app.services.admin_service import (
    get_users,
    change_user_role,
    change_user_status,
    delete_admin_user,
)
from app.schemas.membership import (
    MembershipTierCreate,
    MembershipTierUpdate,
    MembershipTierResponse,
)
from app.schemas.order import (
    OrderAdminStatusUpdate,
    OrderAdminStatusResponse,
    OrderListResponse,
    OrderDetailResponse,
)
from app.schemas.blog import (
    BlogResponse,
    BlogStatusUpdate,
    BlogCommentResponse,
    BlogCommentStatusUpdate,
)
from app.schemas.category import (
    CategoryCreate,
    CategoryUpdate,
    CategoryResponse,
)
from app.services.category_service import (
    create_admin_category,
    update_admin_category,
    delete_admin_category,
)
from app.services import blog_service
from app.services.membership_service import (
    review_membership_tiers,
    get_membership_tiers,
    create_membership_tier,
    update_membership_tier,
    delete_membership_tier,
)

from app.services.order_service import (
    admin_update_order_status,
    get_admin_orders,
    get_admin_order_detail,
)
router = APIRouter(
    prefix="/api/admin",
    tags=["Admin"]
)


@router.get("/categories", response_model=list[CategoryResponse])
def get_admin_categories(
    active: bool | None = Query(default=None),
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    from app.services.category_service import get_categories
    return get_categories(db, active)


@router.post("/categories", response_model=CategoryResponse, status_code=201)
def create_category_api(
    data: CategoryCreate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return create_admin_category(db, data)


@router.patch("/categories/{category_id}", response_model=CategoryResponse)
def update_category_api(
    category_id: int,
    data: CategoryUpdate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_admin_category(db, category_id, data)


@router.delete("/categories/{category_id}", status_code=204)
def delete_category_api(
    category_id: int,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    delete_admin_category(db, category_id)


@router.get("/users", response_model=list[UserResponse])
def get_user_list(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    rank: str | None = Query(default=None, max_length=50),
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db)
):
    return get_users(db, skip, limit, rank)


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


@router.patch("/users/{user_id}/status", response_model=UserResponse)
def update_user_status_api(
    user_id: int,
    data: UserStatusUpdate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return change_user_status(
        db=db,
        user_id=user_id,
        is_active=data.is_active,
        current_admin_id=current_admin.user_id,
    )


@router.delete("/users/{user_id}", status_code=204)
def delete_user_api(
    user_id: int,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    delete_admin_user(
        db=db,
        user_id=user_id,
        current_admin_id=current_admin.user_id,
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


@router.get("/orders", response_model=OrderListResponse)
def get_orders_api(
    status: str | None = Query(default=None),
    payment_status: str | None = Query(default=None),
    keyword: str | None = Query(default=None),
    date_from: datetime | None = Query(default=None, alias="from"),
    date_to: datetime | None = Query(default=None, alias="to"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_admin_orders(
        db=db,
        status=status,
        payment_status=payment_status,
        keyword=keyword,
        date_from=date_from,
        date_to=date_to,
        page=page,
        limit=limit,
    )


@router.get("/orders/{order_id}", response_model=OrderDetailResponse)
def get_order_detail_api(
    order_id: int,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_admin_order_detail(db=db, order_id=order_id)


@router.patch(
    "/blogs/{blog_id}/status",
    response_model=BlogResponse,
)
def update_blog_status_api(
    blog_id: int,
    data: BlogStatusUpdate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return blog_service.update_blog_status(
        db=db,
        blog_id=blog_id,
        new_status=data.status,
    )


@router.patch(
    "/blogs/comments/{comment_id}/status",
    response_model=BlogCommentResponse,
)
def update_blog_comment_status_api(
    comment_id: int,
    data: BlogCommentStatusUpdate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return blog_service.update_blog_comment_status(
        db=db,
        comment_id=comment_id,
        new_status=data.status,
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


@router.get("/membership/tiers", response_model=list[MembershipTierResponse])
def get_membership_tiers_api(
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_membership_tiers(db)


@router.post(
    "/membership/tiers",
    response_model=MembershipTierResponse,
    status_code=201,
)
def create_membership_tier_api(
    data: MembershipTierCreate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return create_membership_tier(db, data)


@router.patch(
    "/membership/tiers/{tier_id}",
    response_model=MembershipTierResponse,
)
def update_membership_tier_api(
    tier_id: int,
    data: MembershipTierUpdate,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_membership_tier(db, tier_id, data)


@router.delete(
    "/membership/tiers/{tier_id}",
    status_code=204,
)
def delete_membership_tier_api(
    tier_id: int,
    current_admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    delete_membership_tier(db, tier_id)