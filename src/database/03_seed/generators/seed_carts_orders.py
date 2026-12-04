import os
import sys
import random
from datetime import datetime, timedelta, timezone

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_DIR = os.path.abspath(os.path.join(CURRENT_DIR, "..", ".."))
if DATABASE_DIR not in sys.path:
    sys.path.insert(0, DATABASE_DIR)

from db_connect import get_connection
from utils import batch_insert, batch_insert_returning, random_vn_address, random_vn_phone, _weighted_choice

# Phân phối trạng thái đơn hàng thực tế trên sàn TMĐT thời trang
ORDER_STATUS_DIST = [
    ("pending", 0.08),
    ("confirmed", 0.10),
    ("shipping", 0.14),
    ("delivered", 0.56),
    ("cancelled", 0.08),
    ("returned", 0.04),
]

PAYMENT_METHOD_DIST = [
    ("COD", 0.55),
    ("MOMO", 0.18),
    ("VNPAY", 0.15),
    ("BANK_TRANSFER", 0.08),
    ("CREDIT_CARD", 0.04),
]



def _order_timestamp_by_status(status: str) -> datetime:
    """Sinh thời gian đặt hàng hợp lý theo trạng thái hiện tại của đơn."""
    now = datetime.now(timezone.utc)
    if status == "pending":
        delta_seconds = random.randint(60, 48 * 3600)  # Trong vòng 2 ngày qua
    elif status == "confirmed":
        delta_seconds = random.randint(3600, 72 * 3600)  # 1 giờ - 3 ngày qua
    elif status == "shipping":
        delta_seconds = random.randint(24 * 3600, 7 * 24 * 3600)  # 1 - 7 ngày qua
    else:
        # delivered, cancelled, returned: trải đều 3 - 180 ngày trước
        delta_seconds = random.randint(3 * 24 * 3600, 180 * 24 * 3600)
    return now - timedelta(seconds=delta_seconds)


def _resolve_payment_status(order_status: str, payment_method: str) -> str:
    """Đảm bảo tính nhất quán nghiệp vụ giữa trạng thái đơn và trạng thái thanh toán."""
    if order_status == "delivered":
        return "paid"

    if order_status in ("pending", "confirmed", "shipping"):
        if payment_method == "COD":
            return "unpaid"
        # Đơn online: pending có tỉ lệ nhỏ chưa thanh toán, đã xác nhận/đang giao thì 100% đã thanh toán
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


def _calc_shipping_fee(subtotal: int, province: str) -> int:
    """Freeship đơn >= 300k; nội thành HN/HCM phí ship rẻ hơn ngoại tỉnh."""
    if subtotal >= 300_000:
        return 0
    is_major_city = any(k in province.lower() for k in ("hà nội", "hồ chí minh"))
    if is_major_city:
        return random.choice([15_000, 20_000, 22_000])
    return random.choice([28_000, 30_000, 35_000])


def _load_variants_from_db(cur) -> list[dict]:
    """Fallback: load danh sách variant + thông tin sản phẩm trong 1 query duy nhất."""
    cur.execute("""
        SELECT
            pv.variant_id,
            pv.product_id,
            p.name AS product_name,
            pv.color,
            pv.size,
            COALESCE(p.sale_price, p.base_price) AS unit_price,
            pv.stock_quantity
        FROM product_variants pv
        JOIN products p ON p.product_id = pv.product_id
        WHERE p.status = 'active'
    """)
    variants = []
    for vid, pid, pname, color, size, price, stock in cur.fetchall():
        variants.append({
            "variant_id": vid,
            "product_id": pid,
            "product_name": pname,
            "variant_info": f"{color} - Size {size}",
            "unit_price": int(price),
            "stock": int(stock),
        })
    return variants


def get_carts_orders(
    cur,
    user_ids: list[int] | None = None,
    variant_meta: list[dict] | None = None,
    num_orders: int = 25,
) -> dict:
    """
    Sinh dữ liệu cho: carts, cart_items, orders, order_items.
    Trả về metadata các đơn hàng (đặc biệt là các item thuộc đơn 'delivered' / 'returned')
    để bước 4 (seed_reviews_returns.py) tái sử dụng trực tiếp.
    """
    # 1. Chuẩn bị danh sách user_ids
    if not user_ids:
        cur.execute("SELECT user_id FROM users WHERE role = 'user'")
        user_ids = [r[0] for r in cur.fetchall()]

    if not user_ids:
        raise ValueError("Không có user nào trong bảng users. Hãy chạy seed_users trước.")

    # 2. Load địa chỉ nhận hàng của tất cả user (1 query duy nhất)
    cur.execute("""
        SELECT user_id, receiver_name, receiver_phone, province, district, ward, street_address, is_default
        FROM user_addresses
    """)
    addresses_by_user: dict[int, list[dict]] = {}
    for uid, r_name, r_phone, prov, dist, ward, street, is_def in cur.fetchall():
        full_addr = f"{street}, {ward}, {dist}, {prov}"
        addresses_by_user.setdefault(uid, []).append({
            "receiver_name": r_name,
            "receiver_phone": r_phone,
            "province": prov,
            "full_address": full_addr,
            "is_default": is_def,
        })

    # 3. Chuẩn bị danh sách biến thể sản phẩm
    if not variant_meta:
        variant_meta = _load_variants_from_db(cur)

    if not variant_meta:
        raise ValueError("Không có biến thể sản phẩm nào. Hãy chạy seed_products trước.")

    # Chuẩn hóa key phòng trường hợp dict truyền vào hơi khác tên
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
        })

    in_stock_variants = [v for v in normalized_variants if v["stock"] > 0] or normalized_variants

    # =========================================================================
    # PHẦN A: GIỎ HÀNG (carts & cart_items)
    # =========================================================================
    # Khoảng 80% người dùng đã từng khởi tạo giỏ hàng
    cart_users = random.sample(user_ids, max(1, int(len(user_ids) * 0.8)))
    now_utc = datetime.now(timezone.utc)
    carts_rows = [
        (uid, now_utc - timedelta(seconds=random.randint(60, 30 * 24 * 3600)))
        for uid in cart_users
    ]

    inserted_carts = batch_insert_returning(
    cur,
    "INSERT INTO carts (user_id, updated_at) VALUES %s RETURNING cart_id, user_id",
    carts_rows,
)

    cart_item_rows = []
    for cart_id, _ in inserted_carts:
        # 30% giỏ trống (đã checkout hoặc chưa thêm), 70% có 1-4 sản phẩm khác nhau
        if random.random() < 0.30:
            continue
        k_items = random.choices([1, 2, 3, 4], weights=[0.45, 0.30, 0.15, 0.10], k=1)[0]
        chosen_vars = random.sample(in_stock_variants, min(k_items, len(in_stock_variants)))
        for v in chosen_vars:
            max_qty = min(3, max(1, v["stock"]))
            qty = random.choices([1, 2, 3], weights=[0.75, 0.20, 0.05], k=1)[0]
            qty = min(qty, max_qty)
            cart_item_rows.append((cart_id, v["variant_id"], qty))

    if cart_item_rows:
        batch_insert(
            cur,
            "INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES %s",
            cart_item_rows,
            batch_size=2000,
        )

    # =========================================================================
    # PHẦN B: ĐƠN HÀNG & CHI TIẾT ĐƠN HÀNG (orders & order_items)
    # =========================================================================
    # Phân phối hành vi mua hàng (Pareto: một số user mua nhiều đơn, có user mua 1 đơn)
    active_buyers = random.sample(user_ids, max(1, int(len(user_ids) * 0.85)))
    buyer_weights = [1.0 / ((i + 1) ** 0.6) for i in range(len(active_buyers))]
    sampled_buyers = random.choices(active_buyers, weights=buyer_weights, k=num_orders)

    orders_rows = []
    # Lưu tạm cấu trúc item của từng đơn để map với order_id trả về
    pending_order_items: list[list[dict]] = []
    order_meta_list: list[dict] = []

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
            province, district, ward, street = random_vn_address()
            s_name = f"Khách hàng #{uid}"
            s_phone = random_vn_phone(uid)
            s_address = f"{street}, {ward}, {district}, {province}"

        status = _weighted_choice(ORDER_STATUS_DIST)
        payment_method = _weighted_choice(PAYMENT_METHOD_DIST)
        payment_status = _resolve_payment_status(status, payment_method)
        created_at = _order_timestamp_by_status(status)

        # Số dòng sản phẩm trong 1 đơn (trung bình ~2.3-2.5 items/đơn -> 42k đơn ~ 105k order_items)
        n_items = random.choices([1, 2, 3, 4, 5], weights=[0.28, 0.34, 0.22, 0.11, 0.05], k=1)[0]
        chosen_variants = random.sample(normalized_variants, min(n_items, len(normalized_variants)))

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
            })

        shipping_fee = _calc_shipping_fee(subtotal, province)
        total_amount = subtotal + shipping_fee

        orders_rows.append((
            uid,
            s_name,
            s_phone,
            s_address,
            total_amount,
            shipping_fee,
            payment_method,
            payment_status,
            status,
            created_at,
        ))
        pending_order_items.append(items_for_order)
        order_meta_list.append({
            "user_id": uid,
            "status": status,
            "created_at": created_at,
        })

    # Insert orders theo batch 2000 dòng và lấy lại order_id
    sql_insert_orders = """
        INSERT INTO orders (
            user_id, shipping_name, shipping_phone, shipping_address,
            total_amount, shipping_fee, payment_method, payment_status, status, created_at
        )
        VALUES %s
        RETURNING order_id
    """
    
    inserted_order_ids = [r[0] for r in batch_insert_returning(cur, sql_insert_orders, orders_rows, batch_size=2000)]
    
    # Chuẩn bị dữ liệu order_items
    oi_rows = []
    oi_tracking = []  # Lưu thông tin phụ để trả về cho bước seed_reviews_returns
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
            ))
            oi_tracking.append((
                order_id,
                meta["user_id"],
                item["product_id"],
                meta["status"],
                meta["created_at"],
            ))

    sql_insert_oi = """
        INSERT INTO order_items (
            order_id, variant_id, product_name, variant_info, quantity, unit_price
        )
        VALUES %s
        RETURNING order_item_id
    """
    inserted_oi_ids = [r[0] for r in batch_insert_returning(cur, sql_insert_oi, oi_rows, batch_size=3000)]
    
    # Lọc sẵn danh sách item đủ điều kiện đánh giá (delivered) và đơn hoàn trả (delivered/returned)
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
        f"{len(inserted_oi_ids)} order_items."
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
            get_carts_orders(cur, num_orders=30)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()