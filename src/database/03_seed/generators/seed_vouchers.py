"""Sinh dữ liệu mẫu cho bảng 'vouchers' theo hạng thành viên (Đồng -> Bạc -> Vàng -> Kim cương)."""
import os
import sys
import random
import string
from datetime import datetime, timedelta, timezone

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_DIR = os.path.abspath(os.path.join(CURRENT_DIR, "..", ".."))
if DATABASE_DIR not in sys.path:
    sys.path.insert(0, DATABASE_DIR)

from db_connect import get_connection
from utils import batch_insert_returning

# Các mẫu chiến dịch khuyến mãi theo hạng thành viên (đảm bảo ràng buộc giá:
# - percent: 1 <= discount_value <= 100
# - fixed: min_order_amount >= discount_value)
VOUCHER_CAMPAIGNS = [
    # (tier_code, prefix, title, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit)
    # Hạng Đồng (ai cũng nhận được)
    ("bronze", "WELCOME", "Chào bạn mới - Giảm 10%", "Ưu đãi thành viên Đồng cho đơn từ 200.000đ", "percent", 10, 200_000, 40_000, None),
    ("bronze", "FREESHIP25K", "Hỗ trợ vận chuyển 25K", "Giảm 25.000đ cho đơn từ 150.000đ", "fixed", 25_000, 150_000, None, None),
    ("bronze", "DONG30K", "Ưu đãi hạng Đồng 30K", "Giảm thẳng 30.000đ cho đơn từ 250.000đ", "fixed", 30_000, 250_000, None, 5000),

    # Hạng Bạc (Bạc trở lên có thêm)
    ("silver", "BAC12", "Ưu đãi hạng Bạc - Giảm 12%", "Giảm 12% tối đa 80.000đ cho đơn từ 300.000đ", "percent", 12, 300_000, 80_000, 3000),
    ("silver", "BAC50K", "Voucher hạng Bạc 50K", "Giảm thẳng 50.000đ cho đơn từ 400.000đ", "fixed", 50_000, 400_000, None, 2500),
    ("silver", "WEEKEND12", "Cuối tuần hạng Bạc 12%", "Giảm 12% tối đa 70.000đ cho đơn từ 350.000đ", "percent", 12, 350_000, 70_000, 2000),

    # Hạng Vàng (Vàng trở lên có thêm)
    ("gold", "VANG15", "Đặc quyền hạng Vàng 15%", "Giảm 15% tối đa 150.000đ cho đơn từ 500.000đ", "percent", 15, 500_000, 150_000, 1500),
    ("gold", "VANG80K", "Voucher hạng Vàng 80K", "Giảm thẳng 80.000đ cho đơn từ 600.000đ", "fixed", 80_000, 600_000, None, 1200),
    ("gold", "VANG100K", "Săn sale hạng Vàng 100K", "Giảm thẳng 100.000đ cho đơn từ 800.000đ", "fixed", 100_000, 800_000, None, 1000),

    # Hạng Kim cương (Kim cương có đầy đủ nhất)
    ("diamond", "KIMCUONG20", "Đặc quyền Kim cương 20%", "Giảm 20% tối đa 250.000đ cho đơn từ 800.000đ", "percent", 20, 800_000, 250_000, 800),
    ("diamond", "KIMCUONG150K", "Siêu voucher Kim cương 150K", "Giảm thẳng 150.000đ cho đơn từ 1.000.000đ", "fixed", 150_000, 1_000_000, None, 500),
    ("diamond", "KIMCUONG200K", "VIP Kim cương 200K", "Giảm thẳng 200.000đ cho đơn từ 1.500.000đ", "fixed", 200_000, 1_500_000, None, 300),
]


def _generate_code(index: int, prefix: str) -> str:
    tag = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"{prefix}{index:02d}-{tag}"


def _load_tier_map(cur) -> dict[str, int]:
    cur.execute("SELECT code, tier_id FROM membership_tiers")
    tier_map = {code: tid for code, tid in cur.fetchall()}
    if not tier_map:
        cur.execute("""
            INSERT INTO membership_tiers (code, name, tier_level, min_spent, min_orders, description)
            VALUES
                ('bronze',  'Đồng',      1, 0,        0,  'Hạng mặc định khi đăng ký tài khoản'),
                ('silver',  'Bạc',       2, 2000000,  2,  'Tích lũy từ 2.000.000đ và tối thiểu 2 đơn giao thành công'),
                ('gold',    'Vàng',      3, 5000000,  5,  'Tích lũy từ 5.000.000đ và tối thiểu 5 đơn giao thành công'),
                ('diamond', 'Kim cương', 4, 10000000, 10, 'Tích lũy từ 10.000.000đ và tối thiểu 10 đơn giao thành công')
            ON CONFLICT (code) DO NOTHING
        """)
        cur.execute("SELECT code, tier_id FROM membership_tiers")
        tier_map = {code: tid for code, tid in cur.fetchall()}
    return tier_map


def gen_vouchers(cur, num_vouchers: int = 12) -> list[int]:
    now_utc = datetime.now(timezone.utc)
    tier_map = _load_tier_map(cur)
    vouchers_rows = []
    used_codes = set()

    for i in range(1, num_vouchers + 1):
        tier_code, prefix, title, desc, d_type, d_val, min_order, max_disc, usage_limit = VOUCHER_CAMPAIGNS[
            (i - 1) % len(VOUCHER_CAMPAIGNS)
        ]
        min_tier_id = tier_map.get(tier_code, tier_map.get("bronze"))

        code = _generate_code(i, prefix)
        while code in used_codes:
            code = _generate_code(i, prefix)
        used_codes.add(code)

        # 5/6 voucher đang mở và phủ dài hạn, 1/6 voucher hết hạn hoặc tạm khóa
        if i <= max(1, int(num_vouchers * 0.83)):
            start_at = now_utc - timedelta(days=random.randint(185, 220))
            end_at = now_utc + timedelta(days=random.randint(30, 90))
            is_active = True
        else:
            start_at = now_utc - timedelta(days=random.randint(90, 150))
            end_at = now_utc - timedelta(days=random.randint(1, 30))
            is_active = random.choice([True, False])

        created_at = start_at - timedelta(days=random.randint(1, 7))

        vouchers_rows.append((
            code,
            title,
            desc,
            min_tier_id,
            d_type,
            d_val,
            min_order,
            max_disc,
            usage_limit,
            1,  # per_user_limit
            0,  # used_count
            start_at,
            end_at,
            is_active,
            created_at,
        ))

    inserted_ids = []
    if vouchers_rows:
        sql = """
            INSERT INTO vouchers (
                code, title, description, min_tier_id,
                discount_type, discount_value,
                min_order_amount, max_discount_amount,
                usage_limit, per_user_limit, used_count,
                start_at, end_at, is_active, created_at
            )
            VALUES %s
            RETURNING voucher_id
        """
        inserted_ids = [r[0] for r in batch_insert_returning(cur, sql, vouchers_rows)]

    # Cấp voucher hạng Đồng (và các hạng tương ứng hiện tại) vào ví user_vouchers cho các user đã có
    cur.execute("""
        INSERT INTO user_vouchers (user_id, voucher_id, status, assigned_at)
        SELECT
            u.user_id,
            v.voucher_id,
            'available',
            CURRENT_TIMESTAMP
        FROM users u
        JOIN membership_tiers u_mt ON u_mt.tier_id = u.tier_id
        JOIN vouchers v ON v.is_active = TRUE AND v.end_at > CURRENT_TIMESTAMP
        LEFT JOIN membership_tiers v_mt ON v_mt.tier_id = v.min_tier_id
        WHERE u.role = 'user'
          AND COALESCE(v_mt.tier_level, 1) <= u_mt.tier_level
        ON CONFLICT (user_id, voucher_id) DO NOTHING
    """)

    print(f"Đã nạp {len(inserted_ids)} vouchers theo hạng thành viên.")
    return inserted_ids


if __name__ == "__main__":
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            gen_vouchers(cur)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
