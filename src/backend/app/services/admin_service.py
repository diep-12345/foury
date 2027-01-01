from datetime import date, datetime
from fastapi import HTTPException
from sqlalchemy import case, func
from sqlalchemy.orm import Session
from app.repositories import admin_log_repository
from app.repositories import admin_dashboard_repository
from app.repositories.user_repository import (
    count_users,
    get_all_users,
    get_users_paged,
    get_user_by_id,
    update_user_role,
    count_admins,
    update_user_status,
    delete_user,
)
from app.models.order import Order
from app.models.user import User

def get_users(
    db: Session,
    skip: int = 0,
    limit: int = 20,
    rank: str | None = None,
    role: str | None = None,
    status: str | None = None,
    keyword: str | None = None,
    sort: str | None = None,
):
    safe_skip = max(0, skip)
    safe_limit = max(1, limit)

    users = get_users_paged(
        db=db,
        skip=safe_skip,
        limit=safe_limit,
        rank=rank,
        role=role,
        status=status,
        keyword=keyword,
        sort=sort,
    )
    total = count_users(
        db=db,
        rank=rank,
        role=role,
        status=status,
        keyword=keyword,
    )

    user_ids = [user.user_id for user in users]
    stats_by_user: dict[int, tuple[float, int, int]] = {}
    if user_ids:
        rows = (
            db.query(
                Order.user_id,
                func.coalesce(
                    func.sum(
                        case((Order.status == "delivered", Order.total_amount), else_=0)
                    ),
                    0,
                ).label("total_spent"),
                func.coalesce(
                    func.sum(case((Order.status == "delivered", 1), else_=0)),
                    0,
                ).label("completed_orders_count"),
                func.count(Order.order_id).label("order_count"),
            )
            .filter(Order.user_id.in_(user_ids))
            .group_by(Order.user_id)
            .all()
        )
        for uid, spent, done_cnt, all_cnt in rows:
            stats_by_user[uid] = (
                float(spent or 0),
                int(done_cnt or 0),
                int(all_cnt or 0),
            )

    summary_row = db.query(
        func.count(User.user_id).label("total_users"),
        func.coalesce(
            func.sum(case((User.role == "user", 1), else_=0)), 0
        ).label("customer_count"),
        func.coalesce(
            func.sum(case((User.role == "admin", 1), else_=0)), 0
        ).label("admin_count"),
        func.coalesce(
            func.sum(case((User.is_active.is_(False), 1), else_=0)), 0
        ).label("blocked_count"),
    ).one()

    items = []
    for user in users:
        spent, done_cnt, all_cnt = stats_by_user.get(user.user_id, (0.0, 0, 0))
        items.append({
            "user_id": user.user_id,
            "email": user.email,
            "phone": user.phone,
            "full_name": user.full_name,
            "role": user.role,
            "avatar_url": user.avatar_url,
            "is_active": user.is_active,
            "tier_id": user.tier_id,
            "tier_code": (
                user.membership_tier.code
                if user.membership_tier else None
            ),
            "tier_name": (
                user.membership_tier.name
                if user.membership_tier else None
            ),
            "tier_level": (
                user.membership_tier.tier_level
                if user.membership_tier else None
            ),
            "total_spent": spent,
            "completed_orders_count": done_cnt,
            "order_count": all_cnt,
        })

    return {
        "items": items,
        "total": int(total),
        "skip": safe_skip,
        "limit": safe_limit,
        "summary": {
            "total_users": int(summary_row.total_users or 0),
            "customer_count": int(summary_row.customer_count or 0),
            "admin_count": int(summary_row.admin_count or 0),
            "blocked_count": int(summary_row.blocked_count or 0),
        },
    }


def change_user_role(
    db: Session,
    user_id: int,
    role: str,
    current_admin_id: int
):
    # Kiểm tra tài khoản cần thay đổi có tồn tại không
    target_user = get_user_by_id(db, user_id)

    if target_user is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy người dùng"
        )

    # Không cho Admin tự thay đổi quyền của mình
    if user_id == current_admin_id:
        raise HTTPException(
            status_code=400,
            detail="Bạn không thể tự thay đổi quyền của mình"
        )

    # Không cho hạ quyền Admin cuối cùng
    if target_user.role == "admin" and role == "user":
        if count_admins(db) <= 1:
            raise HTTPException(
                status_code=400,
                detail="Không thể hạ quyền Admin cuối cùng"
            )

    return update_user_role(db, user_id, role)


def change_user_status(
    db: Session,
    user_id: int,
    is_active: bool,
    current_admin_id: int,
):
    if user_id == current_admin_id:
        raise HTTPException(
            status_code=400,
            detail="Bạn không thể tự khóa tài khoản của mình"
        )

    target_user = get_user_by_id(db, user_id)
    if target_user is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    return update_user_status(db, user_id, is_active)


def delete_admin_user(db: Session, user_id: int, current_admin_id: int):
    if user_id == current_admin_id:
        raise HTTPException(
            status_code=400,
            detail="Bạn không thể tự xóa tài khoản của mình"
        )

    target_user = get_user_by_id(db, user_id)
    if target_user is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    order_count = db.query(Order).filter(Order.user_id == user_id).count()
    if order_count:
        raise HTTPException(
            status_code=409,
            detail="Không thể xóa tài khoản đang có đơn hàng",
        )

    delete_user(db, user_id)

def get_admin_logs(
    db: Session,
    page: int = 1,
    limit: int = 20,
    actor_id: int | None = None,
    action: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=422,
            detail="Thời gian bắt đầu không được lớn hơn thời gian kết thúc"
        )

    items, total = admin_log_repository.get_admin_logs(
        db=db,
        page=page,
        limit=limit,
        actor_id=actor_id,
        action=action,
        date_from=date_from,
        date_to=date_to
    )

    response_items = [
        {
            "log_id": item.log_id,
            "admin_id": item.admin_id,
            "actor_name": item.admin.full_name if item.admin else None,
            "action": item.action,
            "target_table": item.target_table,
            "target_id": item.target_id,
            "old_data": item.old_data,
            "new_data": item.new_data,
            "created_at": item.created_at,
        }
        for item in items
    ]

    return {
        "items": response_items,
        "total": total,
        "page": page,
        "limit": limit
    }

def get_admin_dashboard(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    group_by: str = "month",
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=422,
            detail="Ngày bắt đầu không được lớn hơn ngày kết thúc"
        )

    valid_group_by = group_by if group_by in ("day", "month", "year") else "month"
    return admin_dashboard_repository.get_admin_dashboard(
        db=db,
        date_from=date_from,
        date_to=date_to,
        group_by=valid_group_by,
    )
