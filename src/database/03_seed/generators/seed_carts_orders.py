""" Sinh dữ liệu cho: carts, cart_items, orders, order_items, order_status_history."""
import os
import sys
import random
from datetime import datetime, timedelta, timezone

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_DIR = os.path.abspath(os.path.join(CURRENT_DIR, "..", ".."))
if DATABASE_DIR not in sys.path:
    sys.path.insert(0, DATABASE_DIR)

from db_connect import get_connection
from utils import (
    batch_insert,
    batch_insert_returning,
    random_vn_address,
    random_vn_phone,
    weighted_choice,
    random_after,
)

# Phân phối trạng thái đơn hàng thực tế trên sàn TMĐT
ORDER_STATUS_DIST = [
    ("pending", 0.08),
    ("confirmed", 0.10),
    ("shipping", 0.14),
    ("delivered", 0.56),
    ("cancelled", 0.08),
    ("returned", 0.04),
]

PAYMENT_METHOD_DIST = [
    ("COD", 1.0),
]

ORDER_NOTES = [
    "Giao giờ hành chính giúp mình nhé.",
    "Gọi điện trước khi giao 15 phút.",
    "Nhờ shipper gửi bảo vệ tòa nhà nếu mình không nghe máy.",
    "Đóng gói cẩn thận giúp mình vì mua làm quà tặng.",
    "Giao ngoài giờ hành chính sau 18h.",
]

# Lộ trình chuyển trạng thái chuẩn để sinh bảng order_status_history (V2)
STATUS_FLOW_MAP = {
    "pending": ["pending"],
    "confirmed": ["pending", "confirmed"],
    "shipping": ["pending", "confirmed", "shipping"],
    "delivered": ["pending", "confirmed", "shipping", "delivered"],
    "cancelled": ["pending", "cancelled"],
    "returned": ["pending", "confirmed", "shipping", "delivered", "returned"],
}

# Sinh thời gian đặt hàng theo trạng thái hiện tại của đơn.
def order_timestamp_by_status(status: str) -> datetime:
    now = datetime.now(timezone.utc)
    if status == "pending":
        delta_seconds = random.randint(60, 48 * 3600)
    elif status == "confirmed":
        delta_seconds = random.randint(3600, 72 * 3600)
    elif status == "shipping":
        delta_seconds = random.randint(24 * 3600, 7 * 24 * 3600)
    elif status == "delivered":
        # 85% đơn trong vòng 1 năm (tính hạng), 15% đơn cũ hơn 1 năm (test reset/tụt hạng)
        if random.random() < 0.85:
            delta_seconds = random.randint(7 * 24 * 3600, 350 * 24 * 3600)
        else:
            delta_seconds = random.randint(375 * 24 * 3600, 700 * 24 * 3600)
    else:
        delta_seconds = random.randint(7 * 24 * 3600, 180 * 24 * 3600)
    return now - timedelta(seconds=delta_seconds)

# Xác định trạng thái thanh toán dựa trên trạng thái đơn hàng và phương thức thanh toán.
def resolve_payment_status(order_status: str, payment_method: str) -> str:
    if order_status == "delivered":
        return "paid"

    if order_status in ("pending", "confirmed", "shipping"):
        if payment_method == "COD":
            return "unpaid"
        if order_status == "pending":
            return "paid" if random.random() < 0.75 else "unpaid"
        return "paid"

    if order_status == "cancelled":
        if payment_method == "COD":
            return "unpaid"
        return "refunded" if random.random() < 0.65 else "unpaid"

    if order_status == "returned":
        return "refunded" if random.random() < 0.85 else "paid"

    return "unpaid"


def load_variants_from_db(cur) -> list[dict]:
    cur.execute("""
        SELECT
            pv.variant_id,
            pv.product_id,
            p.name AS product_name,
            pv.color,
            pv.size,
            COALESCE(p.sale_price, p.base_price) AS unit_price,
            pv.stock_quantity,
            (
                SELECT pi.image_url
                FROM product_images pi
                WHERE pi.product_id = pv.product_id
                ORDER BY (pi.color = pv.color) DESC, pi.is_primary DESC, pi.image_id ASC
                LIMIT 1
            ) AS image_url
        FROM product_variants pv
        JOIN products p ON p.product_id = pv.product_id
        WHERE p.status = 'active'
    """)
    variants = []
    for vid, pid, pname, color, size, price, stock, image_url in cur.fetchall():
        variants.append({
            "variant_id": vid,
            "product_id": pid,
            "product_name": pname,
            "variant_info": f"{color} - Size {size}",
            "unit_price": int(price),
            "stock": int(stock),
            "image_url": image_url,
        })
    return variants

# Danh sách voucher đang hoạt động kèm hạng tối thiểu yêu cầu.
def load_active_vouchers(cur) -> list[dict]:
    cur.execute("""
        SELECT
            v.voucher_id, v.discount_type, v.discount_value,
            v.min_order_amount, v.max_discount_amount,
            v.usage_limit, v.used_count, v.start_at, v.end_at,
            COALESCE(mt.tier_level, 1) AS min_tier_level
        FROM vouchers v
        LEFT JOIN membership_tiers mt ON mt.tier_id = v.min_tier_id
        WHERE v.is_active = TRUE
    """)
    vouchers = []
    for vid, dtype, dval, min_amt, max_disc, u_limit, u_count, start_at, end_at, min_lvl in cur.fetchall():
        vouchers.append({
            "voucher_id": vid,
            "discount_type": dtype,
            "discount_value": int(dval),
            "min_order_amount": int(min_amt),
            "max_discount_amount": int(max_disc) if max_disc is not None else None,
            "usage_limit": int(u_limit) if u_limit is not None else None,
            "used_count": int(u_count),
            "start_at": start_at,
            "end_at": end_at,
            "min_tier_level": int(min_lvl),
        })
    return vouchers


def load_membership_tiers(cur) -> list[dict]:
    cur.execute("""
        SELECT tier_id, tier_level, min_spent, min_orders
        FROM membership_tiers
        ORDER BY tier_level DESC
    """)
    return [
        {
            "tier_id": r[0],
            "tier_level": int(r[1]),
            "min_spent": int(r[2]),
            "min_orders": int(r[3]),
        }
        for r in cur.fetchall()
    ]


def resolve_tier_level(tiers_desc: list[dict], total_spent: int, completed_orders: int) -> int:
    for t in tiers_desc:
        if total_spent >= t["min_spent"] and completed_orders >= t["min_orders"]:
            return t["tier_level"]
    return 1


# Chọn 1 voucher hợp lệ theo hạng khách hàng & ràng buộc giá, tính số tiền giảm giá chính xác.
def pick_and_apply_voucher(
    vouchers: list[dict],
    subtotal: int,
    order_time: datetime,
    order_status: str,
    user_id: int,
    user_tier_level: int,
    used_user_vouchers: set[tuple[int, int]],
) -> tuple[int | None, int]:

    if not vouchers or random.random() > 0.35:
        return None, 0

    eligible = []
    for v in vouchers:
        if v["min_tier_level"] > user_tier_level:
            continue
        if (user_id, v["voucher_id"]) in used_user_vouchers:
            continue
        if subtotal < v["min_order_amount"]:
            continue
        if not (v["start_at"] <= order_time <= v["end_at"]):
            continue
        if v["usage_limit"] is not None and v["used_count"] >= v["usage_limit"]:
            continue
        eligible.append(v)

    if not eligible:
        return None, 0

    # Ưu tiên chọn voucher đúng hạng cao nhất hoặc ngẫu nhiên trong nhóm hợp lệ
    eligible.sort(key=lambda x: x["min_tier_level"], reverse=True)
    top_pool = eligible[:max(1, len(eligible) // 2)]
    chosen = random.choice(top_pool)

    if chosen["discount_type"] == "percent":
        discount = subtotal * chosen["discount_value"] // 100
        if chosen["max_discount_amount"] is not None:
            discount = min(discount, chosen["max_discount_amount"])
    else:
        discount = chosen["discount_value"]

    discount = min(discount, subtotal)
    if order_status != "cancelled":
        chosen["used_count"] += 1
        used_user_vouchers.add((user_id, chosen["voucher_id"]))

    return chosen["voucher_id"], discount

# Sinh chuỗi mốc thời gian cho lịch sử trạng thái đơn hàng
def build_status_steps(final_status: str, created_at: datetime) -> list[tuple[str | None, str, datetime]]:
    flow = STATUS_FLOW_MAP[final_status]
    steps = []
    curr_time = created_at
    prev_status = None

    for idx, st in enumerate(flow):
        if idx > 0:
            curr_time = random_after(curr_time, min_hours=1, max_hours=36)
        steps.append((prev_status, st, curr_time))
        prev_status = st

    return steps

def gen_carts_orders(
    cur,
    user_ids: list[int] | None = None,
    admin_ids: list[int] | None = None,
    variant_meta: list[dict] | None = None,
    num_orders: int = 25,
) -> dict:

    # Chuẩn bị danh sách user_ids (chỉ lấy user đang hoạt động) và admin_ids
    cur.execute("SELECT user_id, role, is_active, created_at FROM users")
    all_user_rows = cur.fetchall()
    user_created_map = {r[0]: r[3] for r in all_user_rows}

    if not user_ids:
        user_ids = [r[0] for r in all_user_rows if r[1] == "user" and r[2]]

    if not admin_ids:
        admin_ids = [r[0] for r in all_user_rows if r[1] == "admin"]

    if not user_ids:
        raise ValueError("Không có user hoạt động nào trong bảng users. Hãy chạy seed_users trước.")

    # Load địa chỉ nhận hàng và vouchers đang hoạt động
    cur.execute("""
        SELECT user_id, receiver_name, receiver_phone, province, ward, street_address, is_default
        FROM user_addresses
    """)
    addresses_by_user: dict[int, list[dict]] = {}
    for uid, r_name, r_phone, prov, ward, street, is_def in cur.fetchall():
        full_addr = f"{street}, {ward}, {prov}"
        addresses_by_user.setdefault(uid, []).append({
            "receiver_name": r_name,
            "receiver_phone": r_phone,
            "province": prov,
            "full_address": full_addr,
            "is_default": is_def,
        })

    active_vouchers = load_active_vouchers(cur)
    tiers_desc = load_membership_tiers(cur)

    # Chuẩn bị danh sách biến thể sản phẩm
    if not variant_meta:
        variant_meta = load_variants_from_db(cur)

    if not variant_meta:
        raise ValueError("Không có biến thể sản phẩm nào. Hãy chạy seed_products trước.")

    normalized_variants = []
    for v in variant_meta:
        v_info = v.get("variant_info") or f"{v.get('color', 'Mặc định')} - Size {v.get('size', 'F')}"
        normalized_variants.append({
            "variant_id": v["variant_id"],
            "product_id": v["product_id"],
            "product_name": v["product_name"],
            "variant_info": v_info,
            "unit_price": int(v["unit_price"]),
            "stock": int(v.get("stock", v.get("stock_quantity", 50))),
            "image_url": v.get("image_url"),
        })

    in_stock_variants = [v for v in normalized_variants if v["stock"] > 0] or normalized_variants

    # Giỏ hàng (carts & cart_items)
    cart_users = random.sample(user_ids, max(1, int(len(user_ids) * 0.8)))
    now_utc = datetime.now(timezone.utc)
    carts_rows = []
    for uid in cart_users:
        c_time = now_utc - timedelta(seconds=random.randint(60, 30 * 24 * 3600))
        u_created = user_created_map.get(uid)
        if u_created and c_time < u_created:
            c_time = random_after(u_created, min_hours=1, max_hours=48)
        carts_rows.append((uid, c_time))

    inserted_carts = batch_insert_returning(
        cur,
        "INSERT INTO carts (user_id, updated_at) VALUES %s RETURNING cart_id, user_id",
        carts_rows,
    )

    cart_item_rows = []
    for cart_id, _ in inserted_carts:
        if random.random() < 0.30:
            continue
        k_items = random.choices([1, 2, 3, 4], weights=[0.45, 0.30, 0.15, 0.10], k=1)[0]
        chosen_vars = random.sample(in_stock_variants, min(k_items, len(in_stock_variants)))
        for v in chosen_vars:
            max_qty = min(3, max(1, v["stock"]))
            qty = min(random.choices([1, 2, 3], weights=[0.75, 0.20, 0.05], k=1)[0], max_qty)
            cart_item_rows.append((cart_id, v["variant_id"], qty))

    if cart_item_rows:
        batch_insert(
            cur,
            "INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES %s",
            cart_item_rows,
            batch_size=2000,
        )

    # Đơn hàng (orders, order_items, order_status_history)
    # Phân bổ ngẫu nhiên hạng thành viên phù hợp cho từng khách hàng:
    # Đồng (40%), Bạc (28%), Vàng (20%), Kim cương (12%)
    tier_weight_map = {
        1: 0.4,   # Đồng
        2: 1.5,   # Bạc
        3: 3.2,   # Vàng
        4: 5.5,   # Kim cương
    }
    active_buyers = random.sample(user_ids, max(1, int(len(user_ids) * 0.90)))
    buyer_target_tiers = {
        uid: random.choices([1, 2, 3, 4], weights=[0.40, 0.28, 0.20, 0.12], k=1)[0]
        for uid in active_buyers
    }
    buyer_weights = [tier_weight_map[buyer_target_tiers[uid]] for uid in active_buyers]
    sampled_buyers = random.choices(active_buyers, weights=buyer_weights, k=num_orders)

    # Tạo bản nháp đơn hàng và sắp xếp theo thời gian để tích lũy hạng và áp dụng voucher chuẩn xác
    order_drafts = []
    for uid in sampled_buyers:
        user_addrs = addresses_by_user.get(uid)
        if user_addrs:
            default_addrs = [a for a in user_addrs if a["is_default"]]
            addr = default_addrs[0] if (default_addrs and random.random() < 0.8) else random.choice(user_addrs)
            s_name = addr["receiver_name"]
            s_phone = addr["receiver_phone"]
            s_address = addr["full_address"]
            province = addr["province"]
        else:
            province, ward, street = random_vn_address()
            s_name = f"Khách hàng #{uid}"
            s_phone = random_vn_phone(uid)
            s_address = f"{street}, {ward}, {province}"

        status = weighted_choice(ORDER_STATUS_DIST)
        payment_method = weighted_choice(PAYMENT_METHOD_DIST)
        payment_status = resolve_payment_status(status, payment_method)
        created_at = order_timestamp_by_status(status)
        u_created = user_created_map.get(uid)
        if u_created and created_at <= u_created:
            created_at = random_after(u_created, min_hours=1, max_hours=48)
            if (datetime.now(timezone.utc) - created_at).total_seconds() < 24 * 3600:
                status = random.choice(["pending", "confirmed"])
                payment_status = resolve_payment_status(status, payment_method)

        status_steps = build_status_steps(status, created_at)
        updated_at = status_steps[-1][2]

        order_drafts.append({
            "uid": uid,
            "s_name": s_name,
            "s_phone": s_phone,
            "s_address": s_address,
            "province": province,
            "status": status,
            "payment_method": payment_method,
            "payment_status": payment_status,
            "created_at": created_at,
            "updated_at": updated_at,
            "status_steps": status_steps,
        })

    order_drafts.sort(key=lambda d: d["created_at"])

    # Lưu danh sách (thời điểm, số tiền) của các đơn delivered theo từng user
    # để tính chính xác hạng trong cửa sổ 1 năm tại thời điểm đặt đơn tiếp theo
    user_delivered_history: dict[int, list[tuple[datetime, int]]] = {}
    used_user_vouchers: set[tuple[int, int]] = set()

    orders_rows = []
    pending_order_items: list[list[dict]] = []
    order_meta_list: list[dict] = []

    for draft in order_drafts:
        uid = draft["uid"]
        status = draft["status"]
        created_at = draft["created_at"]
        updated_at = draft["updated_at"]
        province = draft["province"]

        item_pool = in_stock_variants if status in ("pending", "confirmed", "shipping") else normalized_variants
        n_items = random.choices([1, 2, 3, 4, 5], weights=[0.28, 0.34, 0.22, 0.11, 0.05], k=1)[0]
        chosen_variants = random.sample(item_pool, min(n_items, len(item_pool)))

        subtotal = 0
        items_for_order = []
        for v in chosen_variants:
            qty = random.choices([1, 2, 3], weights=[0.80, 0.16, 0.04], k=1)[0]
            unit_price = v["unit_price"]
            subtotal += unit_price * qty
            items_for_order.append({
                "variant_id": v["variant_id"],
                "product_id": v["product_id"],
                "product_name": v["product_name"],
                "variant_info": v["variant_info"],
                "quantity": qty,
                "unit_price": unit_price,
                "image_url": v["image_url"],
            })

        # Tính tổng chi tiêu và số đơn delivered trong vòng 1 năm tính đến created_at
        one_year_ago = created_at - timedelta(days=365)
        recent_delivered = [
            (ts, amt)
            for ts, amt in user_delivered_history.get(uid, [])
            if ts >= one_year_ago
        ]
        user_delivered_history[uid] = recent_delivered
        cur_spent = sum(amt for _, amt in recent_delivered)
        cur_cnt = len(recent_delivered)

        cur_tier_level = resolve_tier_level(tiers_desc, cur_spent, cur_cnt)
        voucher_id, discount_amount = pick_and_apply_voucher(
            active_vouchers,
            subtotal,
            created_at,
            status,
            uid,
            cur_tier_level,
            used_user_vouchers,
        )
        total_amount = subtotal - discount_amount
        note = random.choice(ORDER_NOTES) if random.random() < 0.20 else None

        if status == "delivered":
            user_delivered_history.setdefault(uid, []).append((created_at, total_amount))

        orders_rows.append((
            uid,
            draft["s_name"],
            draft["s_phone"],
            draft["s_address"],
            voucher_id,
            discount_amount,
            total_amount,
            draft["payment_method"],
            draft["payment_status"],
            status,
            note,
            created_at,
            updated_at,
        ))
        pending_order_items.append(items_for_order)
        order_meta_list.append({
            "user_id": uid,
            "status": status,
            "created_at": created_at,
            "status_steps": draft["status_steps"],
        })

    sql_insert_orders = """
        INSERT INTO orders (
            user_id, shipping_name, shipping_phone, shipping_address,
            voucher_id, discount_amount, total_amount,
            payment_method, payment_status, status, note, created_at, updated_at
        )
        VALUES %s
        RETURNING order_id
    """
    inserted_order_ids = [r[0] for r in batch_insert_returning(cur, sql_insert_orders, orders_rows, batch_size=2000)]

    # Đồng bộ lại used_count của bảng vouchers theo đúng số đơn đã chèn
    if active_vouchers:
        cur.execute("""
            UPDATE vouchers v
            SET used_count = sub.cnt
            FROM (
                SELECT voucher_id, COUNT(*) AS cnt
                FROM orders
                WHERE voucher_id IS NOT NULL AND status <> 'cancelled'
                GROUP BY voucher_id
            ) sub
            WHERE v.voucher_id = sub.voucher_id
        """)

    # Đánh dấu các voucher đã dùng trong ví user_vouchers
    cur.execute("""
        INSERT INTO user_vouchers (user_id, voucher_id, status, assigned_at, used_at, order_id)
        SELECT DISTINCT ON (o.user_id, o.voucher_id)
            o.user_id,
            o.voucher_id,
            'used',
            o.created_at,
            o.created_at,
            o.order_id
        FROM orders o
        WHERE o.voucher_id IS NOT NULL
          AND o.status <> 'cancelled'
        ORDER BY o.user_id, o.voucher_id, o.created_at DESC
        ON CONFLICT (user_id, voucher_id) DO UPDATE
        SET
            status = 'used',
            used_at = EXCLUDED.used_at,
            order_id = EXCLUDED.order_id
    """)

    # Insert order_items và order_status_history
    oi_rows = []
    oi_tracking = []
    history_rows = []

    for order_id, meta, items in zip(inserted_order_ids, order_meta_list, pending_order_items):
        meta["order_id"] = order_id
        for item in items:
            oi_rows.append((
                order_id,
                item["variant_id"],
                item["product_name"],
                item["variant_info"],
                item["quantity"],
                item["unit_price"],
                item["image_url"],
            ))
            oi_tracking.append((
                order_id,
                meta["user_id"],
                item["product_id"],
                meta["status"],
                meta["created_at"],
            ))

        for old_st, new_st, step_time in meta["status_steps"]:
            if old_st is None:
                changed_by = meta["user_id"]
                step_note = "Khách hàng khởi tạo đơn hàng"
            elif new_st == "cancelled":
                changed_by = meta["user_id"] if random.random() < 0.7 else (random.choice(admin_ids) if admin_ids else None)
                step_note = "Hủy đơn hàng"
            elif new_st == "returned":
                changed_by = random.choice(admin_ids) if admin_ids else None
                step_note = "Xác nhận hoàn hàng"
            else:
                changed_by = random.choice(admin_ids) if admin_ids else None
                step_note = f"Cập nhật trạng thái sang {new_st}"

            history_rows.append((order_id, old_st, new_st, changed_by, step_note, step_time))

    sql_insert_oi = """
        INSERT INTO order_items (
            order_id, variant_id, product_name, variant_info, quantity, unit_price, image_url
        )
        VALUES %s
        RETURNING order_item_id
    """
    inserted_oi_ids = [r[0] for r in batch_insert_returning(cur, sql_insert_oi, oi_rows, batch_size=3000)]

    if inserted_order_ids:
        cur.execute(
            """
            WITH base AS (
                SELECT
                    oi.order_item_id,
                    oi.order_id,
                    o.discount_amount AS discount,
                    oi.unit_price * oi.quantity AS line_amount,
                    SUM(oi.unit_price * oi.quantity)
                        OVER (PARTITION BY oi.order_id) AS subtotal
                FROM order_items oi
                JOIN orders o ON o.order_id = oi.order_id
                WHERE oi.order_id = ANY(%s)
            ),
            shares AS (
                SELECT
                    base.*,
                    div(discount * line_amount, subtotal) AS base_share,
                    mod(discount * line_amount, subtotal) AS remainder
                FROM base
                WHERE subtotal > 0
            ),
            ranked AS (
                SELECT
                    shares.*,
                    row_number() OVER (
                        PARTITION BY order_id
                        ORDER BY remainder DESC, order_item_id
                    ) AS remainder_rank,
                    discount - SUM(base_share) OVER (
                        PARTITION BY order_id
                    ) AS remainder_units
                FROM shares
            )
            UPDATE order_items oi
            SET discount_amount = r.base_share
                + CASE WHEN r.remainder_rank <= r.remainder_units THEN 1 ELSE 0 END
            FROM ranked r
            WHERE r.order_item_id = oi.order_item_id
            """,
            (inserted_order_ids,),
        )

    if history_rows:
        batch_insert(
            cur,
            """
            INSERT INTO order_status_history (
                order_id, old_status, new_status, changed_by, note, created_at
            )
            VALUES %s
            """,
            history_rows,
            batch_size=3000,
        )

    delivered_items = []
    for oi_id, (order_id, uid, pid, st, o_created) in zip(inserted_oi_ids, oi_tracking):
        if st == "delivered":
            delivered_items.append({
                "order_item_id": oi_id,
                "order_id": order_id,
                "user_id": uid,
                "product_id": pid,
                "order_created_at": o_created,
            })

    returnable_orders = [
        {
            "order_id": m["order_id"],
            "user_id": m["user_id"],
            "status": m["status"],
            "created_at": m["created_at"],
        }
        for m in order_meta_list
        if m["status"] in ("delivered", "returned")
    ]

    print(
        f"Đã tạo {len(inserted_carts)} carts, "
        f"{len(cart_item_rows)} cart_items, {len(inserted_order_ids)} orders, "
        f"{len(inserted_oi_ids)} order_items, {len(history_rows)} order_status_history."
    )

    return {
        "order_ids": inserted_order_ids,
        "delivered_items": delivered_items,
        "returnable_orders": returnable_orders,
    }


if __name__ == "__main__":
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            gen_carts_orders(cur, num_orders=30)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()