from datetime import datetime

from sqlalchemy import select, func
from sqlalchemy.orm import Session, joinedload

from app.models.admin_log import AdminLog
from app.utils.search import (
    normalize_search_text,
    normalized_text_column,
    ilike_contains,
)


def get_admin_logs(
    db: Session,
    page: int = 1,
    limit: int = 20,
    actor_id: int | None = None,
    action: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None
):
    statement = select(AdminLog).options(joinedload(AdminLog.admin))
    count_statement = select(func.count(AdminLog.log_id))

    if actor_id is not None:
        statement = statement.where(AdminLog.admin_id == actor_id)
        count_statement = count_statement.where(
            AdminLog.admin_id == actor_id
        )

    if action:
        normalized_action = normalize_search_text(action)
        if normalized_action:
            action_filter = ilike_contains(
                AdminLog.action,
                normalized_action,
            )
            statement = statement.where(action_filter)
            count_statement = count_statement.where(action_filter)

    if date_from is not None:
        statement = statement.where(
            AdminLog.created_at >= date_from
        )
        count_statement = count_statement.where(
            AdminLog.created_at >= date_from
        )

    if date_to is not None:
        statement = statement.where(
            AdminLog.created_at <= date_to
        )
        count_statement = count_statement.where(
            AdminLog.created_at <= date_to
        )

    total = db.scalar(count_statement) or 0

    items = db.scalars(
        statement
        .order_by(
            AdminLog.created_at.desc(),
            AdminLog.log_id.desc()
        )
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    return items, total