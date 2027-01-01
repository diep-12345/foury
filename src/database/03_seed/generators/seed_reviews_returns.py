"""Sinh dữ liệu cho: reviews, review_images, return_requests."""
import os
import sys
import random
from datetime import datetime, timedelta, timezone

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_DIR = os.path.abspath(os.path.join(CURRENT_DIR, "..", ".."))
if DATABASE_DIR not in sys.path:
    sys.path.insert(0, DATABASE_DIR)

from db_connect import get_connection
from utils import fake, batch_insert, batch_insert_returning, to_bank_account_name, random_after

# Mẫu bình luận thời trang theo từng mức sao
COMMENTS_BY_RATING = {
    5: [
        "Vải dày dặn, đường may chắc chắn, mặc lên chuẩn form y hình. Shop giao hàng nhanh, đóng gói cẩn thận.",
        "Chất liệu mềm mát, thấm hút mồ hôi tốt. Mình cao 1m62 nặng 50kg mặc size M vừa vặn luôn.",
        "Màu bên ngoài đẹp hơn cả ảnh mẫu, không bị xù lông hay phai màu sau khi giặt. Rất đáng tiền!",
        "Đã mua lần thứ 2 của shop rồi, lần nào cũng ưng ý. Form tôn dáng, che khuyết điểm tốt.",
        "Hàng đẹp xuất sắc trong tầm giá, tem mác đầy đủ, tư vấn nhiệt tình. Sẽ tiếp tục ủng hộ shop.",
        "Vải đứng form, không nhăn nhiều, mặc đi làm hay đi chơi đều hợp. Giao hàng siêu tốc.",
        "Mình mua tặng mẹ, mẹ mặc vừa vặn, chất vải mát, không bị nóng. Shop còn gửi kèm túi xách nhỏ xinh.",
    ],
    4: [
        "Áo đẹp, vải ổn so với giá tiền. Chỉ có điều giao hàng hơi lâu hơn dự kiến 1 ngày.",
        "Form đẹp, màu chuẩn nhưng vải hơi mỏng nhẹ một chút, mặc mùa hè thì rất mát.",
        "Mặc vừa vặn, đường may khá ổn, có vài sợi chỉ thừa cắt đi là đẹp ngay. Cho shop 4 sao.",
        "Sản phẩm giống mô tả, đóng gói gọn gàng. Mình thích ống rộng hơn xíu nữa thì hoàn hảo.",
        "Màu sắc tươi sáng, không bị phai sau vài lần giặt. Chất vải hơi nhăn nhưng là loại dễ ủi.",
    ],
    3: [
        "Chất vải bình thường, tạm ổn trong tầm giá. Bảng size hơi nhỏ so với thực tế nên mọi người cân nhắc tăng 1 size.",
        "Màu thực tế hơi trầm hơn trên ảnh một chút, mặc ở nhà hoặc đi dạo thì ổn.",
        "Hàng tạm được, hơi nhăn khi mới mở túi, giặt ủi lại thì phẳng phiu hơn.",
        "Form áo hơi rộng phần vai, nhưng tổng thể vẫn chấp nhận được. Giao hàng nhanh.",
    ],
    2: [
        "Vải hơi nóng và dễ nhăn, đường chỉ ở gấu chưa được tỉ mỉ lắm.",
        "Form không được chuẩn như hình mẫu mặc, hơi rộng phần vai.",
        "Màu sắc không đồng đều, có chỗ hơi nhạt hơn so với phần còn lại.",
        "Đường may không chắc chắn, có vài chỗ chỉ thừa và bung chỉ sau vài lần mặc.",
    ],
    1: [
        "Giao nhầm màu so với đơn mình đặt, nhắn tin shop phản hồi hơi chậm.",
        "Chất liệu mỏng hơn mong đợi nhiều, không giống ảnh quảng cáo.",
        "Đường may không chắc chắn, có vài chỗ chỉ thừa và bung chỉ sau vài lần mặc.",
        "Màu sắc không giống như trên ảnh, vải cũng không đạt chất lượng như mong đợi."
    ],
}

RETURN_SCENARIOS = [
    (
        "Giao sai kích cỡ (size)",
        "Mình đặt size M nhưng nhận được gói hàng bên trong là size XL, không mặc vừa nên muốn hoàn hàng.",
    ),
    (
        "Giao nhầm màu sắc / mẫu mã",
        "Đơn hàng mình chọn màu Đen nhưng shop gửi nhầm sang màu Trắng kem, sản phẩm còn nguyên tem mác.",
    ),
    (
        "Sản phẩm bị lỗi đường may / rách",
        "Khi mở hàng kiểm tra thấy phần nách áo bị bung chỉ và có vết rách nhỏ khoảng 2cm.",
    ),
    (
        "Chất liệu / kiểu dáng không đúng mô tả",
        "Chất vải thực tế khác hoàn toàn so với mô tả trên web, form bị lệch nên mình xin hoàn tiền.",
    ),
    (
        "Đổi ý không còn nhu cầu sử dụng",
        "Mình mua tặng nhưng người nhận không vừa phong cách, hàng chưa qua sử dụng, còn nguyên túi và tag.",
    ),
]

VN_BANKS = [
    "Vietcombank",
    "Techcombank",
    "MB Bank",
    "BIDV",
    "VietinBank",
    "ACB",
    "VPBank",
    "TPBank",
]

def load_delivered_items_from_db(cur) -> list[dict]:
    cur.execute("""
        SELECT
            oi.order_item_id,
            o.order_id,
            o.user_id,
            pv.product_id,
            o.created_at
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id
        JOIN product_variants pv ON pv.variant_id = oi.variant_id
        WHERE o.status = 'delivered'
          AND oi.variant_id IS NOT NULL
    """)
    return [
        {
            "order_item_id": r[0],
            "order_id": r[1],
            "user_id": r[2],
            "product_id": r[3],
            "order_created_at": r[4],
        }
        for r in cur.fetchall()
    ]


def load_returnable_orders_from_db(cur) -> list[dict]:
    cur.execute("""
        SELECT order_id, user_id, status, created_at
        FROM orders
        WHERE status IN ('delivered', 'returned')
    """)
    return [
        {
            "order_id": r[0],
            "user_id": r[1],
            "status": r[2],
            "created_at": r[3],
        }
        for r in cur.fetchall()
    ]


def gen_reviews_returns(
    cur,
    delivered_items: list[dict] | None = None,
    returnable_orders: list[dict] | None = None,
    review_rate: float = 0.35,
    extra_return_rate: float = 0.06,
) -> dict:
    if delivered_items is None:
        delivered_items = load_delivered_items_from_db(cur)
    if returnable_orders is None:
        returnable_orders = load_returnable_orders_from_db(cur)

    # Lấy họ tên user để điền bank_account_name khớp với chủ đơn hàng và danh sách admin duyệt đơn
    cur.execute("SELECT user_id, full_name, role FROM users")
    user_name_map = {}
    admin_ids = []
    for uid, name, role in cur.fetchall():
        user_name_map[uid] = name
        if role == "admin":
            admin_ids.append(uid)

    # Đánh giá sản phẩm 
    num_reviews = int(len(delivered_items) * review_rate)
    if len(delivered_items) > 0 and num_reviews == 0:
        num_reviews = min(5, len(delivered_items))

    sampled_items = random.sample(delivered_items, min(num_reviews, len(delivered_items)))

    reviews_rows = []
    review_img_flags = [] 

    for item in sampled_items:
        rating = random.choices([5, 4, 3, 2, 1], weights=[0.64, 0.21, 0.08, 0.04, 0.03], k=1)[0]
        # 10% khách chỉ chấm sao không viết bình luận
        comment = None if random.random() < 0.10 else random.choice(COMMENTS_BY_RATING[rating])
        status = "hidden" if (rating <= 2 and random.random() < 0.15) else "visible"
        created_at = random_after(item["order_created_at"], min_hours=24, max_hours=14 * 24)

        reviews_rows.append((
            item["user_id"],
            item["product_id"],
            item["order_item_id"],
            rating,
            comment,
            status,
            created_at,
        ))
        # 35% đánh giá có kèm ảnh chụp thực tế
        review_img_flags.append((random.random() < 0.35, item["product_id"]))

    inserted_review_ids = []
    if reviews_rows:
        sql_reviews = """
            INSERT INTO reviews (user_id, product_id, order_item_id, rating, comment, status, created_at)
            VALUES %s
            RETURNING review_id
        """
        inserted_review_ids = [r[0] for r in batch_insert_returning(cur, sql_reviews, reviews_rows)]

    review_images_rows = []
    for rev_id, (has_img, pid) in zip(inserted_review_ids, review_img_flags):
        if not has_img:
            continue
        n_imgs = random.choices([1, 2, 3], weights=[0.60, 0.30, 0.10], k=1)[0]
        for idx in range(1, n_imgs + 1):
            review_images_rows.append((
                rev_id,
                f"https://picsum.photos/seed/rev_{pid}_{rev_id}_{idx}/600/600",
            ))

    if review_images_rows:
        batch_insert(
            cur,
            "INSERT INTO review_images (review_id, image_url) VALUES %s",
            review_images_rows,
            batch_size=2000,
        )

    # Yêu cầu hoàn trả hàng
    returned_orders = [o for o in returnable_orders if o["status"] == "returned"]
    delivered_orders = [o for o in returnable_orders if o["status"] == "delivered"]

    extra_count = int(len(delivered_orders) * extra_return_rate)
    if len(delivered_orders) > 0 and len(returned_orders) + extra_count == 0:
        extra_count = min(2, len(delivered_orders))

    target_return_orders = returned_orders + random.sample(
        delivered_orders, min(extra_count, len(delivered_orders))
    )

    returns_rows = []
    return_meta = []
    for o in target_return_orders:
        oid = o["order_id"]
        uid = o["user_id"]
        reason, desc = random.choice(RETURN_SCENARIOS)
        bank_name = random.choice(VN_BANKS)
        acc_num = "".join(str(random.randint(0, 9)) for _ in range(random.choice([10, 12, 13])))
        raw_name = user_name_map.get(uid) or fake.name()
        acc_name = to_bank_account_name(raw_name)

        if o["status"] == "returned":
            req_status = "approved"
            refund_status = "refunded" if random.random() < 0.85 else "not_refunded"
        else:
            req_status = random.choices(["pending", "approved", "rejected"], weights=[0.45, 0.30, 0.25], k=1)[0]
            if req_status == "approved":
                refund_status = "refunded" if random.random() < 0.50 else "not_refunded"
            else:
                refund_status = "not_refunded"

        created_at = random_after(o["created_at"], min_hours=24, max_hours=7 * 24)
        updated_at = (
            created_at
            if req_status == "pending"
            else random_after(created_at, min_hours=2, max_hours=48)
        )

        decided_by = random.choice(admin_ids) if (req_status != "pending" and admin_ids) else None
        decided_at = updated_at if req_status != "pending" else None
        if req_status == "approved":
            decision_reason = "Đủ điều kiện hoàn hàng theo chính sách 7 ngày"
            if refund_status == "refunded":
                processing_status = "completed"
            else:
                processing_status = random.choice(["awaiting_pickup", "picked_up", "received", "inspecting"])
        elif req_status == "rejected":
            decision_reason = "Sản phẩm quá thời hạn đổi trả hoặc không đủ minh chứng"
            processing_status = "not_started"
        else:
            decision_reason = None
            processing_status = "not_started"

        returns_rows.append((
            oid,
            reason,
            desc,
            f"https://picsum.photos/seed/ret_{oid}/600/600",
            bank_name,
            acc_num,
            acc_name,
            req_status,
            refund_status,
            "pickup",
            processing_status,
            decision_reason,
            decided_by,
            decided_at,
            created_at,
            updated_at,
        ))
        return_meta.append({
            "order_id": oid,
            "req_status": req_status,
            "refund_status": refund_status,
            "processing_status": processing_status,
            "decided_by": decided_by,
            "created_at": created_at,
            "updated_at": updated_at,
            "bank_name": bank_name,
        })

    inserted_return_ids = []
    if returns_rows:
        inserted_return_ids = [
            r[0]
            for r in batch_insert_returning(
                cur,
                """
                INSERT INTO return_requests (
                    order_id, reason, description, evidence_image_url,
                    bank_name, bank_account_number, bank_account_name,
                    status, refund_status, return_method, processing_status,
                    decision_reason, decided_by, decided_at, created_at, updated_at
                )
                VALUES %s
                RETURNING return_id
                """,
                returns_rows,
                batch_size=2000,
            )
        ]

    # Sinh return_items, return_images, return_status_history và refunds (V3)
    return_items_rows = []
    return_images_rows = []
    return_history_rows = []
    refunds_rows = []

    if inserted_return_ids:
        target_oids = [m["order_id"] for m in return_meta]
        cur.execute(
            """
            SELECT order_id, order_item_id, quantity, unit_price, discount_amount
            FROM order_items
            WHERE order_id = ANY(%s)
            """,
            (target_oids,),
        )
        oi_by_order = {}
        for oid, oi_id, qty, uprice, discount in cur.fetchall():
            oi_by_order.setdefault(oid, []).append(
                (oi_id, qty, uprice, discount)
            )

        for ret_id, meta in zip(inserted_return_ids, return_meta):
            oid = meta["order_id"]
            items = oi_by_order.get(oid, [])
            refund_total = 0
            if items:
                chosen_items = random.sample(items, random.randint(1, len(items)))
                for oi_id, qty, uprice, discount in chosen_items:
                    ret_qty = random.randint(1, qty)
                    return_items_rows.append((ret_id, oi_id, ret_qty, uprice))
                    net_line_amount = int(uprice * qty - discount)
                    refund_total += net_line_amount * ret_qty // qty

            # Ảnh minh chứng (1-3 ảnh)
            for idx in range(1, random.randint(1, 3) + 1):
                return_images_rows.append((
                    ret_id,
                    f"https://picsum.photos/seed/ret_ev_{ret_id}_{idx}/800/800",
                    meta["created_at"],
                ))

            # Lịch sử thay đổi trạng thái
            if meta["req_status"] != "pending":
                return_history_rows.append((
                    ret_id,
                    "decision",
                    "pending",
                    meta["req_status"],
                    meta["decided_by"],
                    "Cập nhật kết quả duyệt yêu cầu hoàn hàng",
                    meta["updated_at"],
                ))
            if meta["req_status"] == "approved" and meta["processing_status"] != "not_started":
                return_history_rows.append((
                    ret_id,
                    "processing",
                    "not_started",
                    meta["processing_status"],
                    meta["decided_by"],
                    f"Cập nhật tiến độ xử lý: {meta['processing_status']}",
                    meta["updated_at"],
                ))

            # Lưu cả khoản hoàn 0 đồng để trạng thái refund luôn có bản ghi đối soát.
            if meta["refund_status"] == "refunded":
                refunds_rows.append((
                    ret_id,
                    refund_total,
                    "bank_transfer" if refund_total > 0 else "no_payment_due",
                    f"REF-{oid}-{ret_id}" if refund_total > 0 else None,
                    (
                        f"Hoàn tiền qua {meta['bank_name']}"
                        if refund_total > 0
                        else "Không phát sinh tiền hoàn sau khi áp dụng voucher"
                    ),
                    "refunded",
                    meta["decided_by"],
                    random_after(meta["updated_at"], min_hours=1, max_hours=24),
                ))

    if return_items_rows:
        batch_insert(
            cur,
            "INSERT INTO return_items (return_id, order_item_id, quantity, unit_price) VALUES %s",
            return_items_rows,
            batch_size=2000,
        )
    if return_images_rows:
        batch_insert(
            cur,
            "INSERT INTO return_images (return_id, image_url, uploaded_at) VALUES %s",
            return_images_rows,
            batch_size=2000,
        )
    if return_history_rows:
        batch_insert(
            cur,
            """
            INSERT INTO return_status_history (
                return_id, status_type, old_status, new_status, changed_by, note, created_at
            ) VALUES %s
            """,
            return_history_rows,
            batch_size=2000,
        )
    if refunds_rows:
        batch_insert(
            cur,
            """
            INSERT INTO refunds (
                return_id, amount, method, reference, note, refund_status, processed_by, refunded_at
            ) VALUES %s
            """,
            refunds_rows,
            batch_size=2000,
        )

    print(
        f"Đã tạo {len(inserted_review_ids)} reviews, "
        f"{len(review_images_rows)} review_images, {len(inserted_return_ids)} return_requests, "
        f"{len(return_items_rows)} return_items, {len(return_images_rows)} return_images, "
        f"{len(return_history_rows)} return_status_history, {len(refunds_rows)} refunds."
    )

    return {
        "review_ids": inserted_review_ids,
        "return_count": len(inserted_return_ids),
    }


if __name__ == "__main__":
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            gen_reviews_returns(cur)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()