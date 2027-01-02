"""Hybrid Recommendation: Personal + Content-based + Popularity.

Mỗi sản phẩm ứng viên nhận 3 điểm trong khoảng 0..1, rồi trộn theo tỷ trọng.
Nếu một thành phần không có dữ liệu (ví dụ khách mới chưa có hành vi) thì
bỏ thành phần đó và chia lại tỷ trọng cho các thành phần còn lại.
"""

import math
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, func, case, and_, exists
from sqlalchemy.orm import Session, selectinload

from app.models.product import Product
from app.models.product_variant import ProductVariant
from app.models.review import Review
from app.repositories import favorite_repository, interaction_repository


# ---------------------------------------------------------------
# CẤU HÌNH (chỉnh ở đây khi muốn tinh chỉnh thuật toán)
# ---------------------------------------------------------------

# Tỷ trọng khởi đầu
HYBRID_WEIGHTS = {
    "personal": 0.50,
    "content": 0.30,
    "popularity": 0.20,
}

# Điểm của từng loại hành vi. Hành vi "hủy" trừ ngược lại hành vi trước đó.
EVENT_WEIGHTS = {
    "view": 1.0,
    "favorite": 3.0,
    "unfavorite": -4.0,
    "add_to_cart": 4.0,
    "remove_from_cart": -3.0,
    "purchase": 5.0,
    "purchase_intent": 4.5,
    "search": 1.5,
    "category": 2.0,
}

# Nhiều lượt xem cùng một sản phẩm không được vượt quá mức này
VIEW_CAP_PER_PRODUCT = 5.0
LATEST_EVENT_BOOST = 2.0

# Hành vi cũ giảm dần: sau 30 ngày chỉ còn một nửa giá trị
HALF_LIFE_DAYS = 30
HISTORY_DAYS = 180

# Độ phổ biến tính trong cửa sổ này (yêu thích dùng số hiện tại)
POPULARITY_WINDOW_DAYS = 90

POPULARITY_WEIGHTS = {
    "views": 0.30,
    "favorites": 0.25,
    "purchases": 0.30,
    "rating": 0.15,
}

# Trọng số bên trong điểm content-based
CONTENT_WEIGHTS = {
    "category": 0.40,
    "color": 0.25,
    "size": 0.10,
    "price": 0.25,
}

# Đánh giá: kéo điểm sản phẩm ít review về mức trung bình
RATING_PRIOR_MEAN = 3.5
RATING_PRIOR_COUNT = 5

# Không đề xuất lại sản phẩm đã mua. Sản phẩm yêu thích vẫn được giữ
# trong danh sách để hành vi yêu thích có thể thay đổi thứ hạng của chính nó.
EXCLUDE_PURCHASED = True
EXCLUDE_FAVORITED = False
EXCLUDE_RECENT_VIEWED = True
RECENT_VIEW_HOURS = 24

# MMR: ưu tiên độ phù hợp, nhưng phạt sản phẩm quá giống kết quả đã chọn.
MMR_LAMBDA = 0.75


REASONS = {
    "personal": "Bạn đã quan tâm sản phẩm này gần đây",
    "content": "Phù hợp danh mục, màu sắc và mức giá bạn hay chọn",
    "popularity": "Đang được nhiều người quan tâm",
}


# ---------------------------------------------------------------
# Tiện ích
# ---------------------------------------------------------------

def _now() -> datetime:
    return datetime.now(timezone.utc)


def _decay(created_at: datetime, now: datetime) -> float:
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)

    age_days = max(0.0, (now - created_at).total_seconds() / 86400)
    return 0.5 ** (age_days / HALF_LIFE_DAYS)


def _log_norm(value: float, max_value: float) -> float:
    if max_value <= 0:
        return 0.0
    return math.log1p(value) / math.log1p(max_value)


def _unit_price_expr():
    """Giống get_unit_price của order_service: chỉ dùng sale khi 0 < sale < base."""
    return case(
        (
            and_(
                Product.sale_price.is_not(None),
                Product.sale_price > 0,
                Product.sale_price < Product.base_price,
            ),
            Product.sale_price,
        ),
        else_=Product.base_price,
    )


# ---------------------------------------------------------------
# 1) PERSONAL: điểm hành vi của người dùng trên chính sản phẩm đó
# ---------------------------------------------------------------

def _compute_user_affinity(events, now: datetime) -> dict[int, float]:
    """Điểm quan tâm ròng cho từng sản phẩm (>= 0), có suy giảm theo thời gian."""
    latest_created_at = max(
        (created_at for _, _, created_at in events),
        default=None,
    )
    per_type: dict[int, dict[str, float]] = defaultdict(
        lambda: defaultdict(float)
    )

    for product_id, event_type, created_at in events:
        weight = EVENT_WEIGHTS.get(event_type)

        if weight is None:
            continue

        score = weight * _decay(created_at, now)

        if (
            latest_created_at is not None
            and created_at == latest_created_at
        ):
            score *= LATEST_EVENT_BOOST

        per_type[product_id][event_type] += score

    affinity: dict[int, float] = {}

    for product_id, by_type in per_type.items():
        total = 0.0

        for event_type, value in by_type.items():
            if event_type == "view":
                value = min(value, VIEW_CAP_PER_PRODUCT)
            total += value

        if total > 0:
            affinity[product_id] = total

    return affinity


# ---------------------------------------------------------------
# 2) CONTENT-BASED: so đặc điểm sản phẩm với hồ sơ sở thích
# ---------------------------------------------------------------

def _load_features(
    db: Session,
    product_ids: set[int] | None,
    candidates_only: bool,
):
    """Đặc trưng sản phẩm: danh mục, giá, màu, size.

    candidates_only=True: chỉ sản phẩm đang bán và còn hàng, và chỉ tính
    màu/size còn hàng. False: dùng cho hồ sơ người dùng (mọi biến thể).
    """
    price = _unit_price_expr()

    product_query = select(
        Product.product_id, Product.category_id, price.label("price")
    )

    variant_query = select(
        ProductVariant.product_id,
        ProductVariant.color,
        ProductVariant.size,
    )

    if candidates_only:
        in_stock = exists().where(
            ProductVariant.product_id == Product.product_id,
            ProductVariant.stock_quantity > 0,
        )
        product_query = product_query.where(
            Product.status == "active", in_stock
        )
        variant_query = variant_query.where(
            ProductVariant.stock_quantity > 0
        )

    if product_ids is not None:
        if not product_ids:
            return {}
        product_query = product_query.where(
            Product.product_id.in_(product_ids)
        )
        variant_query = variant_query.where(
            ProductVariant.product_id.in_(product_ids)
        )

    features: dict[int, dict] = {}

    for pid, cid, p in db.execute(product_query).all():
        features[pid] = {
            "category_id": cid,
            "price": float(p),
            "colors": set(),
            "sizes": set(),
        }

    for pid, color, size in db.execute(variant_query).all():
        item = features.get(pid)

        if item is None:
            continue

        if color:
            item["colors"].add(color.strip().lower())
        if size:
            item["sizes"].add(size.strip().upper())

    return features


def _build_profile(affinity: dict[int, float], features: dict[int, dict]):
    category = defaultdict(float)
    color = defaultdict(float)
    size = defaultdict(float)
    log_prices: list[tuple[float, float]] = []

    for pid, weight in affinity.items():
        item = features.get(pid)

        if item is None:
            continue

        category[item["category_id"]] += weight

        # Chia đều trọng số cho các màu/size của sản phẩm để sản phẩm
        # nhiều biến thể không lấn át sản phẩm ít biến thể
        for value in item["colors"]:
            color[value] += weight / len(item["colors"])
        for value in item["sizes"]:
            size[value] += weight / len(item["sizes"])

        if item["price"] > 0:
            log_prices.append((math.log(item["price"]), weight))

    if not category:
        return None

    def normalize(d):
        peak = max(d.values()) if d else 0
        return {k: v / peak for k, v in d.items()} if peak > 0 else {}

    total_w = sum(w for _, w in log_prices)
    mu = sigma = None

    if total_w > 0:
        mu = sum(v * w for v, w in log_prices) / total_w
        variance = sum(w * (v - mu) ** 2 for v, w in log_prices) / total_w
        # sigma tối thiểu ~ ±28% giá để không quá khắt khe
        sigma = max(0.25, math.sqrt(variance))

    return {
        "category": normalize(category),
        "color": normalize(color),
        "size": normalize(size),
        "price_mu": mu,
        "price_sigma": sigma,
    }


def _content_score(item: dict, profile: dict) -> float:
    cat = profile["category"].get(item["category_id"], 0.0)

    color = max(
        (profile["color"].get(c, 0.0) for c in item["colors"]),
        default=0.0,
    )

    size = max(
        (profile["size"].get(s, 0.0) for s in item["sizes"]),
        default=0.0,
    )

    price = 0.0
    if profile["price_mu"] is not None and item["price"] > 0:
        z = (math.log(item["price"]) - profile["price_mu"]) / profile[
            "price_sigma"
        ]
        price = math.exp(-0.5 * z * z)

    return (
        CONTENT_WEIGHTS["category"] * cat
        + CONTENT_WEIGHTS["color"] * color
        + CONTENT_WEIGHTS["size"] * size
        + CONTENT_WEIGHTS["price"] * price
    )


def _jaccard(left: set, right: set) -> float:
    union = left | right
    return len(left & right) / len(union) if union else 0.0


def _feature_similarity(left: dict, right: dict) -> float:
    category = 1.0 if (
        left["category_id"] == right["category_id"]
    ) else 0.0
    color = _jaccard(left["colors"], right["colors"])
    size = _jaccard(left["sizes"], right["sizes"])

    price = 0.0
    if left["price"] > 0 and right["price"] > 0:
        price = math.exp(
            -abs(
                math.log(left["price"])
                - math.log(right["price"])
            )
        )

    return (
        0.35 * category
        + 0.25 * color
        + 0.15 * size
        + 0.25 * price
    )


def _mmr_rank(
    ranked: list[tuple],
    candidates: dict[int, dict],
) -> list[tuple]:
    remaining = list(ranked)
    selected: list[tuple] = []
    # Độ giống lớn nhất với các sản phẩm đã chọn, cập nhật dần
    # để không phải tính lại toàn bộ ở mỗi vòng
    redundancy: dict[int, float] = {row[1]: 0.0 for row in remaining}

    while remaining:
        if not selected:
            chosen = max(remaining, key=lambda row: row[0])
        else:
            chosen = max(
                remaining,
                key=lambda row: (
                    MMR_LAMBDA * row[0]
                    - (1 - MMR_LAMBDA) * redundancy[row[1]]
                ),
            )

        selected.append(chosen)
        remaining.remove(chosen)

        for row in remaining:
            redundancy[row[1]] = max(
                redundancy[row[1]],
                _feature_similarity(
                    candidates[row[1]],
                    candidates[chosen[1]],
                ),
            )

    return selected


# ---------------------------------------------------------------
# 3) POPULARITY: độ phổ biến toàn hệ thống
# ---------------------------------------------------------------

def _popularity_scores(db: Session, candidate_ids: list[int]) -> dict[int, float]:
    since = _now() - timedelta(days=POPULARITY_WINDOW_DAYS)

    views = interaction_repository.count_distinct_users_by_product(
        db, "view", since
    )
    purchases = interaction_repository.count_distinct_orders_by_product(
        db, since
    )
    favorites = favorite_repository.count_favorites_by_product(db)

    rating_rows = db.execute(
        select(
            Review.product_id,
            func.avg(Review.rating),
            func.count(Review.review_id),
        )
        .where(Review.status == "visible")
        .group_by(Review.product_id)
    ).all()
    ratings = {pid: (float(avg), cnt) for pid, avg, cnt in rating_rows}

    max_views = max((views.get(p, 0) for p in candidate_ids), default=0)
    max_fav = max((favorites.get(p, 0) for p in candidate_ids), default=0)
    max_buy = max((purchases.get(p, 0) for p in candidate_ids), default=0)

    scores: dict[int, float] = {}

    for pid in candidate_ids:
        avg, count = ratings.get(pid, (0.0, 0))
        bayes = (
            count * avg + RATING_PRIOR_COUNT * RATING_PRIOR_MEAN
        ) / (count + RATING_PRIOR_COUNT)

        scores[pid] = (
            POPULARITY_WEIGHTS["views"]
            * _log_norm(views.get(pid, 0), max_views)
            + POPULARITY_WEIGHTS["favorites"]
            * _log_norm(favorites.get(pid, 0), max_fav)
            + POPULARITY_WEIGHTS["purchases"]
            * _log_norm(purchases.get(pid, 0), max_buy)
            + POPULARITY_WEIGHTS["rating"] * (bayes / 5.0)
        )

    return scores


# ---------------------------------------------------------------
# HÀM CHÍNH
# ---------------------------------------------------------------

def get_personal_recommendations(
    db: Session, user_id: int, page: int, limit: int
):
    now = _now()

    # --- Hành vi của người dùng ---
    events = interaction_repository.get_user_events(
        db, user_id, since=now - timedelta(days=HISTORY_DAYS)
    )
    affinity = _compute_user_affinity(events, now)

    # --- Ứng viên ---
    candidates = _load_features(db, None, candidates_only=True)

    excluded: set[int] = set()
    if EXCLUDE_PURCHASED:
        excluded |= interaction_repository.get_purchased_product_ids(
            db, user_id
        )
    if EXCLUDE_FAVORITED:
        excluded |= favorite_repository.get_favorite_product_ids(
            db, user_id
        )
    if EXCLUDE_RECENT_VIEWED:
        excluded |= interaction_repository.get_recent_viewed_product_ids(
            db,
            user_id,
            now - timedelta(hours=RECENT_VIEW_HOURS),
        )

    candidate_ids = [pid for pid in candidates if pid not in excluded]

    if not candidate_ids:
        return {
            "items": [], "total": 0, "page": page, "limit": limit,
            "cold_start": not affinity,
        }

    # --- Personal ---
    personal_raw = {pid: affinity.get(pid, 0.0) for pid in candidate_ids}
    personal_max = max(personal_raw.values())
    personal = {
        pid: (v / personal_max if personal_max > 0 else 0.0)
        for pid, v in personal_raw.items()
    }

    # --- Content-based ---
    profile = None
    if affinity:
        profile_features = _load_features(
            db, set(affinity.keys()), candidates_only=False
        )
        profile = _build_profile(affinity, profile_features)

    content = {
        pid: (_content_score(candidates[pid], profile) if profile else 0.0)
        for pid in candidate_ids
    }

    # --- Popularity ---
    popularity = _popularity_scores(db, candidate_ids)

    # --- Trộn: chỉ giữ thành phần thực sự có dữ liệu ---
    active = {"popularity": HYBRID_WEIGHTS["popularity"]}
    if personal_max > 0:
        active["personal"] = HYBRID_WEIGHTS["personal"]
    if profile:
        active["content"] = HYBRID_WEIGHTS["content"]

    weight_sum = sum(active.values())

    components = {
        "personal": personal,
        "content": content,
        "popularity": popularity,
    }

    ranked = []

    for pid in candidate_ids:
        parts = {name: components[name][pid] for name in components}

        final = sum(
            active[name] * parts[name] for name in active
        ) / weight_sum

        # Thành phần đóng góp nhiều nhất -> lý do hiển thị
        top = max(active, key=lambda n: active[n] * parts[n])

        ranked.append((final, pid, parts, top))

    ranked.sort(key=lambda r: (-r[0], r[1]))
    mmr_pool_size = max(limit * 3, 36)
    ranked = (
        _mmr_rank(ranked[:mmr_pool_size], candidates)
        + ranked[mmr_pool_size:]
    )

    total = len(ranked)
    start = (page - 1) * limit
    page_rows = ranked[start:start + limit]

    if not page_rows:
        return {
            "items": [], "total": total, "page": page, "limit": limit,
            "cold_start": not affinity,
        }

    page_ids = [r[1] for r in page_rows]

    products = db.scalars(
        select(Product)
        .where(Product.product_id.in_(page_ids))
        .options(
            selectinload(Product.variants),
            selectinload(Product.images),
        )
    ).all()
    product_map = {p.product_id: p for p in products}

    items = []

    for final, pid, parts, top in page_rows:
        product = product_map.get(pid)

        if product is None:
            continue

        items.append({
            "product": product,
            "score": round(final, 4),
            "reason": REASONS[top],
            "scores": {
                "personal": round(parts["personal"], 4),
                "content": round(parts["content"], 4),
                "popularity": round(parts["popularity"], 4),
            },
        })

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "cold_start": not affinity,
    }