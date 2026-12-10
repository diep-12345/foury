from datetime import date, datetime
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.repositories import admin_log_repository
from app.repositories import admin_dashboard_repository
from app.repositories.user_repository import (
    get_all_users,
    get_user_by_id,
    update_user_role,
    count_admins
)


def get_users(db: Session, skip: int = 0, limit: int = 20):
    return get_all_users(db, skip, limit)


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

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit
    }

def get_admin_dashboard(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=422,
            detail="Ngày bắt đầu không được lớn hơn ngày kết thúc"
        )

    return admin_dashboard_repository.get_admin_dashboard(
        db=db,
        date_from=date_from,
        date_to=date_to
    )