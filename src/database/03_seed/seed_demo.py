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

SEED_DIR = Path(__file__).resolve().parent
TRUNCATE_SQL_PATH = SEED_DIR / "truncate_all.sql"



def run_demo_seed():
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

            # 2. Sinh dữ liệu quy mô nhỏ 
            users_info = gen_users(
                cur,
                num_users=20,
                num_admins=2,
                addresses_per_user=2,
                num_admin_logs=15,
                days_back=30,
            )

            variants = gen_products(
                cur,
                target_products=30,
                max_crawl_products=30,
                max_pages=2,
                days_back=30,
)

        conn.commit()
        print("Hoàn tất.")
    except Exception as e:
        conn.rollback()
        print("Lỗi khi chạy, đã rollback:", e)
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    run_demo_seed()