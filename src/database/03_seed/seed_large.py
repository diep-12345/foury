import sys
from pathlib import Path

import sys
from pathlib import Path

SEED_DIR = Path(__file__).resolve().parent     
DB_DIR = SEED_DIR.parent                         
for p in (str(SEED_DIR), str(DB_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from db_connect import get_connection
from generators.seed_users import gen_users
from generators.seed_products import gen_products
from generators.seed_vouchers import gen_vouchers
from generators.seed_carts_orders import gen_carts_orders
from generators.seed_blogs_chat import gen_blogs_chat
from generators.seed_reviews_returns import gen_reviews_returns
from generators.seed_interactions import gen_favorites_interactions

SEED_DIR = Path(__file__).resolve().parent
TRUNCATE_SQL_PATH = SEED_DIR / "truncate_all.sql"


def run_large_seed():
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # 1. Dọn sạch dữ liệu cũ và reset ID về 1
            if not TRUNCATE_SQL_PATH.exists():
                raise FileNotFoundError(f"Không tìm thấy tệp làm sạch dữ liệu: {TRUNCATE_SQL_PATH}")

            truncate_sql = TRUNCATE_SQL_PATH.read_text(encoding="utf-8").strip()
            if truncate_sql:
                cur.execute(truncate_sql)
                print("Đã xóa sạch dữ liệu cũ và reset sequence ID về 1.")

            # 2. Sinh dữ liệu quy mô lớn
            users_info  = gen_users(
                cur,
                num_users=10_000,
                addresses_per_user=2,
                days_back=730,
            )

            variants = gen_products(
                cur,
                target_products=1461,
                max_crawl_products=15000,
                max_pages=8,
                days_back=730,
            )
            
            voucher_ids = gen_vouchers(cur, num_vouchers=24)
            
            carts_orders_info = gen_carts_orders(cur, num_orders=50_000)
            
            blogs_and_chat_info = gen_blogs_chat(
                cur,
                user_ids=users_info["user_ids"],
                admin_ids=users_info["admin_ids"],
                num_blogs=2_000,
                num_chat_sessions=5_000,
            )
            
            reviews_and_returns_info = gen_reviews_returns(
                cur,
                delivered_items=carts_orders_info["delivered_items"],
                returnable_orders=carts_orders_info["returnable_orders"]
            )
            
            gen_favorites_interactions(
                cur,
                user_ids=users_info["user_ids"],
                num_views=120_000,
                num_favorites=25_000,
                days_back=730,
            )

        conn.commit()
        print(f"Hoàn tất.")
    except Exception as e:
        conn.rollback()
        print("Lỗi khi chạy, đã rollback:", e)
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    run_large_seed()