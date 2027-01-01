
from sqlalchemy import func ,or_
from sqlalchemy.orm import Session, joinedload

from app.models.user import User
from app.models.membership_tier import MembershipTier
from app.services.membership_service import RANK_ALIASES


def get_user_by_email(db: Session, email: str):
    return db.query(User).filter(User.email == email).first()


def get_user_by_phone(db: Session, phone: str):
    return db.query(User).filter(User.phone == phone).first()


def create_user(
    db: Session,
    email: str,
    phone: str,
    password_hash: str,
    full_name: str,
    tier_id: int
):
    new_user = User(
        email=email,
        phone=phone,
        password_hash=password_hash,
        full_name=full_name,
        tier_id=tier_id,
        is_email_verified=False
    )

    db.add(new_user)
    db.flush()

    return new_user


def get_user_by_id(db: Session, user_id: int):
    return db.query(User).filter(User.user_id == user_id).first()


def update_user_profile(db: Session, user_id: int, data: dict):
    user = get_user_by_id(db, user_id)

    if user is None:
        return None

    user.full_name = data["full_name"]
    user.phone = data["phone"]
    user.avatar_url = data.get("avatar_url")

    db.commit()
    db.refresh(user)

    return user


def update_user_password(
    db: Session,
    user_id: int,
    new_password_hash: str
):
    user = get_user_by_id(db, user_id)

    if user is None:
        return False

    user.password_hash = new_password_hash
    user.token_version += 1

    db.commit()
    return True


def get_password_hash_by_user_id(db: Session, user_id: int):
    user = get_user_by_id(db, user_id)

    return user.password_hash if user else None

def _apply_user_filters(
    query,
    role: str | None = None,
    rank: str | None = None,
    status: str | None = None,
    keyword: str | None = None,
):
    if role and role != "all":
        query = query.filter(User.role == role)

    if rank and rank != "all":
        rank_clean = rank.strip().lower()
        query = query.outerjoin(
            MembershipTier, User.tier_id == MembershipTier.tier_id
        ).filter(func.lower(MembershipTier.code) == rank_clean)

    if status == "active":
        query = query.filter(User.is_active.is_(True))
    elif status == "blocked":
        query = query.filter(User.is_active.is_(False))

    if keyword and keyword.strip():
        kw = f"%{keyword.strip()}%"
        query = query.filter(
            or_(
                User.full_name.ilike(kw),
                User.email.ilike(kw),
                User.phone.ilike(kw),
            )
        )

    return query

def count_users(
    db: Session,
    role: str | None = None,
    rank: str | None = None,
    status: str | None = None,
    keyword: str | None = None,
) -> int:
    query = db.query(func.count(User.user_id))
    query = _apply_user_filters(
        query=query,
        role=role,
        rank=rank,
        status=status,
        keyword=keyword,
    )
    return int(query.scalar() or 0)

def get_all_users(
    db: Session,
    skip: int = 0,
    limit: int = 20,
    rank: str | None = None,
):
    query = (
        db.query(User)
        .options(joinedload(User.membership_tier))
    )

    if rank:
        normalized_rank = rank.strip().lower()
        query = query.outerjoin(
            MembershipTier,
            MembershipTier.tier_id == User.tier_id,
        ).filter(
            or_(
                MembershipTier.code.ilike(normalized_rank),
                MembershipTier.name.ilike(normalized_rank),
            )
        )

    return (
        query
        .order_by(User.user_id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

def _build_users_query(
    db: Session,
    rank: str | None = None,
    role: str | None = None,
    status: str | None = None,
    keyword: str | None = None,
):
    query = db.query(User).options(joinedload(User.membership_tier))

    if role and role.strip().lower() != "all":
        query = query.filter(User.role == role.strip().lower())

    if rank and rank.strip().lower() != "all":
        normalized_rank = rank.strip().lower()
        query = query.outerjoin(
            MembershipTier,
            MembershipTier.tier_id == User.tier_id,
        ).filter(
            or_(
                MembershipTier.code.ilike(normalized_rank),
                MembershipTier.name.ilike(normalized_rank),
            )
        )

    if status == "active":
        query = query.filter(User.is_active.is_(True))
    elif status == "blocked":
        query = query.filter(User.is_active.is_(False))

    if keyword and keyword.strip():
        kw = f"%{keyword.strip()}%"
        query = query.filter(
            or_(
                User.full_name.ilike(kw),
                User.email.ilike(kw),
                User.phone.ilike(kw),
            )
        )

    return query


def count_users(
    db: Session,
    rank: str | None = None,
    role: str | None = None,
    status: str | None = None,
    keyword: str | None = None,
) -> int:
    query = _build_users_query(
        db=db,
        rank=rank,
        role=role,
        status=status,
        keyword=keyword,
    )
    return int(
        query.with_entities(func.count(func.distinct(User.user_id))).scalar() or 0
    )


def get_users_paged(
    db: Session,
    skip: int = 0,
    limit: int = 20,
    rank: str | None = None,
    role: str | None = None,
    status: str | None = None,
    keyword: str | None = None,
    sort: str | None = None,
):
    query = _build_users_query(
        db=db,
        rank=rank,
        role=role,
        status=status,
        keyword=keyword,
    )

    if sort == "name_asc":
        query = query.order_by(User.full_name.asc(), User.user_id.desc())
    elif sort == "oldest":
        query = query.order_by(User.user_id.asc())
    else:
        query = query.order_by(User.user_id.desc())

    items = (
        query
        .offset(max(0, skip))
        .limit(max(1, limit))
        .all()
    )
    return items


def update_user_role(db: Session, user_id: int, role: str):
    user = get_user_by_id(db, user_id)

    if user is None:
        return None

    user.role = role

    db.commit()
    db.refresh(user)

    return user


def update_user_status(db: Session, user_id: int, is_active: bool):
    user = get_user_by_id(db, user_id)

    if user is None:
        return None

    user.is_active = is_active
    db.commit()
    db.refresh(user)
    return user


def delete_user(db: Session, user_id: int):
    user = get_user_by_id(db, user_id)

    if user is None:
        return False

    db.delete(user)
    db.commit()
    return True


def count_admins(db: Session):
    return db.query(User).filter(User.role == "admin").count()

