
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.chat_session import ChatSession
from app.models.chat_message import ChatMessage
from app.models.product import Product
from app.utils.search import (
    normalize_search_text,
    normalized_text_column,
)


def create_session(
    db: Session,
    user_id: int | None,
    title: str | None
) -> ChatSession:
    session = ChatSession(
        user_id=user_id,
        title=title
    )

    db.add(session)
    db.commit()
    db.refresh(session)

    return session


def get_session_by_id(db: Session, session_id: int):
    return db.query(ChatSession).filter(
        ChatSession.session_id == session_id
    ).first()


def create_message(
    db: Session,
    session_id: int,
    role: str,
    content: str
) -> ChatMessage:
    message = ChatMessage(
        session_id=session_id,
        role=role,
        content=content
    )

    db.add(message)
    db.commit()
    db.refresh(message)

    return message


def get_chat_history(
    db: Session,
    session_id: int,
    page: int,
    limit: int
):
    total = db.query(func.count(ChatMessage.message_id)).filter(
        ChatMessage.session_id == session_id
    ).scalar() or 0

    items = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.message_id.asc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    return items, total


def get_recent_messages(
    db: Session,
    session_id: int,
    limit: int = 10
):
    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.message_id.desc())
        .limit(limit)
        .all()
    )

    return list(reversed(messages))


def search_active_products(
    db: Session,
    keyword: str | None = None,
    limit: int = 5
):
    query = (
        db.query(Product)
        .options(
            joinedload(Product.images),
            joinedload(Product.variants)
        )
        .filter(Product.status == "active")
    )

    if keyword:
        normalized_keyword = normalize_search_text(keyword)
        if normalized_keyword:
            query = query.filter(
                normalized_text_column(Product.name).ilike(
                    f"%{normalized_keyword}%"
                )
            )

    return (
        query
        .order_by(Product.created_at.desc())
        .limit(limit)
        .all()
    )


def get_active_product_by_id(db: Session, product_id: int):
    return (
        db.query(Product)
        .options(
            joinedload(Product.images),
            joinedload(Product.variants)
        )
        .filter(
            Product.product_id == product_id,
            Product.status == "active"
        )
        .first()
    )
