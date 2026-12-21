"""Sinh dữ liệu mẫu cho 2 bảng: 'product_favorites' và 'user_product_interactions'."""
import os
import sys
import random
from datetime import datetime, timedelta, timezone

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_DIR = os.path.abspath(os.path.join(CURRENT_DIR, "..", ".."))
if DATABASE_DIR not in sys.path:
    sys.path.insert(0, DATABASE_DIR)

from db_connect import get_connection
from utils import batch_insert, random_after


def gen_favorites_interactions(
    cur,
    user_ids: list[int] | None = None,
    num_views: int = 300,
    num_favorites: int = 80,
    unfavorite_rate: float = 0.25,
    remove_cart_rate: float = 0.20,
    days_back: int = 365,
) -> dict:
    # 1. Lấy danh sách user hoạt động
    if not user_ids:
        cur.execute("SELECT user_id, created_at FROM users WHERE role = 'user' AND is_active = TRUE")
        user_rows = cur.fetchall()
        user_ids = [r[0] for r in user_rows]
        user_created_map = {r[0]: r[1] for r in user_rows}
    else:
        cur.execute(
            "SELECT user_id, created_at FROM users WHERE user_id = ANY(%s)",
            (user_ids,),
        )
        user_created_map = {r[0]: r[1] for r in cur.fetchall()}

    if not user_ids:
        raise ValueError("Không có user nào để sinh dữ liệu tương tác.")

    # 2. Lấy danh sách sản phẩm active
    cur.execute("SELECT product_id, created_at FROM products WHERE status = 'active'")
    prod_rows = cur.fetchall()
    if not prod_rows:
        raise ValueError("Không có sản phẩm active nào trong bảng products.")
    product_ids = [r[0] for r in prod_rows]
    prod_created_map = {r[0]: r[1] for r in prod_rows}

    now_utc = datetime.now(timezone.utc)

    def _safe_time(uid: int, pid: int, base_time: datetime | None = None) -> datetime:
        # Đảm bảo thời điểm tương tác >= created_at của user và product.
        if base_time is None:
            ts = now_utc - timedelta(seconds=random.randint(60, days_back * 24 * 3600))
        else:
            ts = base_time
        u_ct = user_created_map.get(uid)
        p_ct = prod_created_map.get(pid)
        lower_bound = max(
            [t for t in (u_ct, p_ct) if t is not None],
            default=None,
        )
        if lower_bound and ts <= lower_bound:
            ts = random_after(lower_bound, min_hours=1, max_hours=48)
        return min(ts, now_utc)

    interaction_rows: list[tuple[int, int, str, int | None, datetime]] = []
    favorite_rows: list[tuple[int, int, datetime]] = []
    active_fav_pairs: set[tuple[int, int]] = set()

    # 3. Sinh lượt xem sản phẩm (view)
    for _ in range(num_views):
        uid = random.choice(user_ids)
        pid = random.choice(product_ids)
        oid = None  
        interaction_rows.append((uid, pid, "view", oid, _safe_time(uid, pid)))

    # 4. Sinh yêu thích (favorite) và một phần bỏ yêu thích (unfavorite)
    # Các cặp bị unfavorite không nằm trong product_favorites nhưng vẫn giữ lịch sử ở user_product_interactions
    max_possible_fav = min(num_favorites, len(user_ids) * len(product_ids))
    attempts = 0
    tried_pairs: set[tuple[int, int]] = set()
    while len(tried_pairs) < max_possible_fav and attempts < max_possible_fav * 5:
        attempts += 1
        uid = random.choice(user_ids)
        pid = random.choice(product_ids)
        oid = None
        if (uid, pid) in tried_pairs:
            continue
        tried_pairs.add((uid, pid))

        fav_time = _safe_time(uid, pid)
        # Thường người dùng xem sản phẩm trước khi bấm thích
        view_time = fav_time - timedelta(seconds=random.randint(30, 1800))
        interaction_rows.append((uid, pid, "view", oid, _safe_time(uid, pid, view_time)))
        interaction_rows.append((uid, pid, "favorite", oid, fav_time))

        if random.random() < unfavorite_rate:
            unfav_time = min(
                fav_time + timedelta(seconds=random.randint(3600, 30 * 24 * 3600)),
                now_utc,
            )
            interaction_rows.append((uid, pid, "unfavorite", oid, unfav_time))
        else:
            active_fav_pairs.add((uid, pid))
            favorite_rows.append((uid, pid, fav_time))

    # 5. Đồng bộ hành vi add_to_cart (và giả lập một ít remove_from_cart) từ bảng carts, cart_items
    cur.execute("""
        SELECT c.user_id, pv.product_id, c.updated_at
        FROM cart_items ci
        JOIN carts c ON c.cart_id = ci.cart_id
        JOIN product_variants pv ON pv.variant_id = ci.variant_id
    """)
    for uid, pid, cart_updated_at in cur.fetchall():
        ts = _safe_time(uid, pid, cart_updated_at)
        oid = None
        interaction_rows.append((uid, pid, "add_to_cart", oid, ts))
        if random.random() < remove_cart_rate:
            rm_ts = min(ts + timedelta(seconds=random.randint(300, 7200)), now_utc)
            interaction_rows.append((uid, pid, "remove_from_cart", oid, rm_ts))


    # 6. Đồng bộ hành vi purchase từ bảng orders, order_items (đơn delivered)
    cur.execute("""
        SELECT o.user_id, pv.product_id, o.order_id, o.updated_at
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id
        JOIN product_variants pv ON pv.variant_id = oi.variant_id
        WHERE o.status = 'delivered' AND oi.variant_id IS NOT NULL
    """)
    for uid, pid, order_id, order_updated_at in cur.fetchall():
        ts = _safe_time(uid, pid, order_updated_at)
        interaction_rows.append((uid, pid, "purchase", order_id, ts))

    # 7. Insert vào database
    if favorite_rows:
        batch_insert(
            cur,
            """
            INSERT INTO product_favorites (user_id, product_id, created_at)
            VALUES %s
            ON CONFLICT (user_id, product_id) DO NOTHING
            """,
            favorite_rows,
            batch_size=2000,
        )

    if interaction_rows:
        batch_insert(
            cur,
            """
            INSERT INTO user_product_interactions (user_id, product_id, interaction_type, order_id, created_at)
            VALUES %s
            """,
            interaction_rows,
            batch_size=3000,
        )

    print(
        f"Đã tạo {len(favorite_rows)} product_favorites "
        f"và {len(interaction_rows)} user_product_interactions."
    )
    return {
        "favorites_count": len(favorite_rows),
        "interactions_count": len(interaction_rows),
    }


if __name__ == "__main__":
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            gen_favorites_interactions(cur)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()