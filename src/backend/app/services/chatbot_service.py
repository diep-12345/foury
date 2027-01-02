
import json
import os
import time
from collections import defaultdict, deque
from threading import Lock

import jwt
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.repositories import chatbot_repository as repo
from app.services.llm_service import llm_service


CHAT_SESSION_SECRET = (
    os.getenv("CHAT_SESSION_SECRET")
    or os.getenv("SECRET_KEY")
)

CHAT_SESSION_ALGORITHM = "HS256"
CHAT_SESSION_EXPIRE_DAYS = 7

SYSTEM_PROMPT = """
Bạn là trợ lý tư vấn thời trang của Solea.

Nhiệm vụ:
- Tư vấn sản phẩm thời trang dựa trên dữ liệu sản phẩm được cung cấp.
- Trả lời bằng tiếng Việt, thân thiện, dễ hiểu.
- Không tự bịa tên, giá, mã hoặc thông tin sản phẩm.
- Nếu không tìm thấy sản phẩm phù hợp, hãy nói rõ.
- Không khẳng định sản phẩm còn hàng nếu dữ liệu không thể hiện điều đó.
- Không tự đưa ra thông tin không có trong dữ liệu.
"""


# Giới hạn tạm thời: 10 tin nhắn trong 60 giây cho mỗi phiên.
# Bộ đếm này lưu trong RAM, phù hợp khi chạy một backend đơn lẻ.
_rate_limit_data = defaultdict(deque)
_rate_limit_lock = Lock()

RATE_LIMIT_REQUESTS = 10
RATE_LIMIT_WINDOW = 60


def create_guest_session_token(session_id: int) -> str:
    if not CHAT_SESSION_SECRET:
        raise HTTPException(
            status_code=500,
            detail="Chưa cấu hình CHAT_SESSION_SECRET hoặc SECRET_KEY"
        )

    now = int(time.time())

    payload = {
        "session_id": session_id,
        "type": "chat_guest",
        "iat": now,
        "exp": now + CHAT_SESSION_EXPIRE_DAYS * 24 * 60 * 60
    }

    return jwt.encode(
        payload,
        CHAT_SESSION_SECRET,
        algorithm=CHAT_SESSION_ALGORITHM
    )


def verify_guest_session_token(token: str, session_id: int):
    if not CHAT_SESSION_SECRET:
        raise HTTPException(
            status_code=500,
            detail="Chưa cấu hình CHAT_SESSION_SECRET hoặc SECRET_KEY"
        )

    try:
        payload = jwt.decode(
            token,
            CHAT_SESSION_SECRET,
            algorithms=[CHAT_SESSION_ALGORITHM]
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=401,
            detail="Session token không hợp lệ hoặc đã hết hạn"
        )

    if payload.get("type") != "chat_guest":
        raise HTTPException(
            status_code=401,
            detail="Loại session token không hợp lệ"
        )

    if payload.get("session_id") != session_id:
        raise HTTPException(
            status_code=403,
            detail="Session token không thuộc phiên chat này"
        )


def check_rate_limit(session_id: int):
    now = time.time()

    with _rate_limit_lock:
        requests = _rate_limit_data[session_id]

        while requests and now - requests[0] > RATE_LIMIT_WINDOW:
            requests.popleft()

        if len(requests) >= RATE_LIMIT_REQUESTS:
            raise HTTPException(
                status_code=429,
                detail="Bạn gửi tin nhắn quá nhanh. Vui lòng thử lại sau."
            )

        requests.append(now)


def check_session_permission(
    db: Session,
    session_id: int,
    current_user,
    session_token: str | None
):
    session = repo.get_session_by_id(db, session_id)

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy phiên chat"
        )

    # Phiên chat của người đã đăng nhập
    if session.user_id is not None:
        if current_user is None:
            raise HTTPException(
                status_code=401,
                detail="Bạn cần đăng nhập để truy cập phiên chat này"
            )

        if session.user_id != current_user.user_id:
            raise HTTPException(
                status_code=403,
                detail="Bạn không có quyền truy cập phiên chat này"
            )

    # Phiên chat của khách vãng lai
    else:
        if not session_token:
            raise HTTPException(
                status_code=401,
                detail="Thiếu session token"
            )

        verify_guest_session_token(session_token, session_id)

    return session


def create_chat_session(
    db: Session,
    current_user,
    title: str | None = None
):
    user_id = current_user.user_id if current_user else None

    session = repo.create_session(
        db=db,
        user_id=user_id,
        title=title or "New chat"
    )

    session_token = None

    if current_user is None:
        session_token = create_guest_session_token(
            session.session_id
        )

    return {
        "session_id": session.session_id,
        "created_at": session.started_at,
        "session_token": session_token
    }

def get_chat_history(
    db: Session,
    session_id: int,
    current_user,
    session_token: str | None,
    page: int,
    limit: int
):
    check_session_permission(
        db, session_id, current_user, session_token
    )

    items, total = repo.get_chat_history(
        db, session_id, page, limit
    )

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit
    }


def send_chat_message(
    db: Session,
    session_id: int,
    message: str,
    current_user,
    session_token: str | None
):
    check_session_permission(
        db, session_id, current_user, session_token
    )

    check_rate_limit(session_id)

    # Lưu tin nhắn của khách trước
    repo.create_message(
        db=db,
        session_id=session_id,
        role="user",
        content=message
    )

    # Tìm sản phẩm thật trong database
    products = repo.search_active_products(
        db=db,
        keyword=message,
        limit=5
    )

    product_context = []

    for product in products:
        available_sizes = sorted(
            {
                variant.size
                for variant in product.variants
                if variant.stock_quantity > 0
            },
            key=_size_sort_key,
        )

        product_context.append({
            "product_id": product.product_id,
            "name": product.name,
            "description": product.description,
            "price": float(
                product.sale_price
                if product.sale_price is not None
                else product.base_price
            ),
            "available_sizes": available_sizes
        })

    # Lấy 10 tin nhắn gần nhất làm ngữ cảnh
    recent_messages = repo.get_recent_messages(
        db=db,
        session_id=session_id,
        limit=10
    )

    llm_messages = []

    for item in recent_messages:
        role = "assistant" if item.role == "bot" else "user"

        llm_messages.append({
            "role": role,
            "content": item.content
        })

    # Bổ sung dữ liệu sản phẩm vào câu hỏi hiện tại
    product_data = json.dumps(
        product_context,
        ensure_ascii=False
    )

    if llm_messages and llm_messages[-1]["role"] == "user":
        llm_messages[-1]["content"] += (
            f"\n\nDữ liệu sản phẩm hiện có của Solea:\n"
            f"{product_data}\n\n"
            "Chỉ tư vấn dựa trên dữ liệu trên."
        )

    try:
        reply = llm_service.generate(
            llm_messages,
            system_prompt=SYSTEM_PROMPT
        )
    except Exception:
        import logging
        logging.exception("CHATBOT LLM ERROR")
        raise HTTPException(
            status_code=503,
            detail="Dịch vụ AI hiện không khả dụng. Vui lòng thử lại sau."
        )

    if not isinstance(reply, str) or not reply.strip():
        raise HTTPException(
            status_code=503,
            detail="AI chưa tạo được câu trả lời. Vui lòng thử lại."
        )

    bot_message = repo.create_message(
        db=db,
        session_id=session_id,
        role="bot",
        content=reply.strip()
    )

    return {
        "message_id": bot_message.message_id,
        "reply": reply.strip(),
        "products": [
            {
                "product_id": product.product_id,
                "name": product.name,
                "price": float(
                    product.sale_price
                    if product.sale_price is not None
                    else product.base_price
                ),
                "image_url": next(
                    (
                        image.image_url
                        for image in product.images
                        if image.is_primary
                    ),
                    product.images[0].image_url
                    if product.images else None
                )
            }
            for product in products
        ]
    }


import re

_LETTER_SIZE_ORDER = {
    "xxxs": 0, "3xs": 0, "xxs": 1, "2xs": 1, "xs": 2,
    "small": 3, "s": 3, "s/m": 4, "s-m": 4,
    "m": 5, "m+": 5.5, "m/l": 6, "m-l": 6,
    "large": 7, "l": 7, "l+": 7.5, "l-ll": 8, "l/xl": 8, "l-xl": 8,
    "x": 9, "xl": 9, "xl/2xl": 10,
    "xx": 11, "xxl": 11, "2xl": 11,
    "xxxl": 12, "3xl": 12, "xxxxl": 13, "4xl": 13,
    "xxxxxl": 14, "5xl": 14, "6xl": 15,
}
_FREE_SIZE_RE = re.compile(r"^(free\s*size|freesize|free|one\s*size|f|fesize)", re.IGNORECASE)
_LEADING_SIZE_NUM_RE = re.compile(r"^(?:size\s*)?(\d+)(?:\b|\s|$|[^0-9])", re.IGNORECASE)
_EMBEDDED_LETTER_SIZE_RE = re.compile(
    r"(?:^|[\s:\-_/(\.,])(xxxs|3xs|xxs|2xs|xs|s/m|s-m|m/l|m-l|l/xl|l-ll|l-xl|xxxxxl|5xl|6xl|xxxxl|4xl|xxxl|3xl|xxl|2xl|xl|small|large|s|m\+|m|l\+|l)(?:$|[\s:\-_/)\.,<])",
    re.IGNORECASE,
)


def _size_sort_key(size: str) -> tuple:
    low = (size or "").strip().lower()
    if _FREE_SIZE_RE.match(low):
        return (3, 0, low)
    cleaned = re.sub(r"^size\s+", "", low).strip()
    if cleaned in _LETTER_SIZE_ORDER:
        return (0, _LETTER_SIZE_ORDER[cleaned], low)
    num_match = _LEADING_SIZE_NUM_RE.match(low)
    if num_match:
        return (1, int(num_match.group(1)), low)
    letter_match = _EMBEDDED_LETTER_SIZE_RE.search(low)
    if letter_match and letter_match.group(1).lower() in _LETTER_SIZE_ORDER:
        return (0, _LETTER_SIZE_ORDER[letter_match.group(1).lower()], low)
    return (2, 0, low)


def recommend_size(
    db: Session,
    product_id: int,
    height: float,
    weight: float,
    body_shape: str | None,
    preferred_fit: str | None
):
    product = repo.get_active_product_by_id(db, product_id)

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm đang kinh doanh"
        )

    available_sizes = sorted(
        {
            variant.size
            for variant in product.variants
            if variant.stock_quantity > 0
        },
        key=_size_sort_key,
    )

    if not available_sizes:
        raise HTTPException(
            status_code=400,
            detail="Sản phẩm hiện không có kích cỡ còn hàng"
        )

    prompt = f"""
Hãy tư vấn kích cỡ cho sản phẩm thời trang sau.

Tên sản phẩm: {product.name}
Chiều cao: {height} cm
Cân nặng: {weight} kg
Dáng người: {body_shape or "Chưa cung cấp"}
Kiểu mặc mong muốn: {preferred_fit or "Chưa cung cấp"}

Các kích cỡ thực sự còn hàng:
{available_sizes}

Chỉ được chọn một kích cỡ nằm trong danh sách trên.
Nếu dữ liệu không đủ để tư vấn chính xác, hãy nói rõ đây chỉ là gợi ý tham khảo.

Trả về JSON đúng định dạng:
{{
    "recommended_size": "M",
    "explanation": "Giải thích ngắn gọn",
    "confidence": 0.4
}}

confidence là số từ 0 đến 1.
Không thêm nội dung bên ngoài JSON.
"""

    try:
        result = llm_service.generate(
            [{"role": "user", "content": prompt}],
            system_prompt=(
                "Bạn là trợ lý tư vấn kích cỡ quần áo. "
                "Không được chọn kích cỡ ngoài danh sách được cung cấp. "
                "Không khẳng định độ chính xác khi thiếu bảng size."
            )
        )

        # Hỗ trợ trường hợp AI bọc JSON trong markdown
        result = result.strip()

        if result.startswith("```"):
            result = result.split("\n", 1)[1]
            result = result.rsplit("```", 1)[0].strip()

        recommendation = json.loads(result)

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Chưa thể đưa ra gợi ý kích cỡ. Vui lòng thử lại."
        )

    recommended_size = recommendation.get("recommended_size")

    if recommended_size not in available_sizes:
        raise HTTPException(
            status_code=503,
            detail="AI trả về kích cỡ không hợp lệ. Vui lòng thử lại."
        )

    try:
        confidence = float(recommendation.get("confidence", 0))
    except (TypeError, ValueError):
        confidence = 0

    confidence = max(0, min(1, confidence))

    return {
        "recommended_size": recommended_size,
        "explanation": str(
            recommendation.get("explanation", "Đây là gợi ý tham khảo.")
        ),
        "confidence": confidence
    }