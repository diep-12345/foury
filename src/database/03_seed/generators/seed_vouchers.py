"""Sinh dữ liệu mẫu cho bảng 'vouchers' ."""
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

# Các mẫu chiến dịch khuyến mãi 
VOUCHER_CAMPAIGNS = [
    # (prefix, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit)
    ("WELCOME", "percent", 15, 200_000, 50_000, None),       # Giảm 15% tối đa 50k, không giới hạn lượt
    ("FASHION10", "percent", 10, 300_000, 80_000, 5000),     # Giảm 10% tối đa 80k cho đơn từ 300k
    ("VIP20", "percent", 20, 800_000, 200_000, 1000),        # Giảm 20% tối đa 200k cho đơn từ 800k
    ("GIAM30K", "fixed", 30_000, 250_000, None, 3000),       # Giảm thẳng 30k cho đơn từ 250k
    ("GIAM50K", "fixed", 50_000, 450_000, None, 2000),       # Giảm thẳng 50k cho đơn từ 450k
    ("GIAM100K", "fixed", 100_000, 900_000, None, 500),      # Giảm thẳng 100k cho đơn từ 900k
    ("WEEKEND12", "percent", 12, 350_000, 60_000, 1500),     # Giảm 12% cuối tuần
    ("FREESHIPMAX", "fixed", 25_000, 150_000, None, None),   # Hỗ trợ 25k cho đơn nhỏ
]


def _generate_code(index: int, prefix: str) -> str:
    tag = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"{prefix}{index:02d}-{tag}"


def gen_vouchers(cur, num_vouchers: int = 12) -> list[int]:
    now_utc = datetime.now(timezone.utc)
    vouchers_rows = []
    used_codes = set()

    for i in range(1, num_vouchers + 1):
        prefix, d_type, d_val, min_order, max_disc, usage_limit = VOUCHER_CAMPAIGNS[
            (i - 1) % len(VOUCHER_CAMPAIGNS)
        ]
        code = _generate_code(i, prefix)
        while code in used_codes:
            code = _generate_code(i, prefix)
        used_codes.add(code)

        # 3/4 voucher đang mở và phủ dài hạn, 1/4 voucher hết hạn hoặc tạm khóa
        if i <= max(1, int(num_vouchers * 0.75)):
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
            d_type,
            d_val,
            min_order,
            max_disc,
            usage_limit,
            0,          
            start_at,
            end_at,
            is_active,
            created_at,
        ))

    inserted_ids = []
    if vouchers_rows:
        sql = """
            INSERT INTO vouchers (
                code, discount_type, discount_value,
                min_order_amount, max_discount_amount,
                usage_limit, used_count,
                start_at, end_at, is_active, created_at
            )
            VALUES %s
            RETURNING voucher_id
        """
        inserted_ids = [r[0] for r in batch_insert_returning(cur, sql, vouchers_rows)]

    print(f"Đã nạp {len(inserted_ids)} vouchers.")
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