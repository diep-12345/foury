import sys
from pathlib import Path

GENERATORS_DIR = Path(__file__).resolve().parent
DB_DIR = Path(__file__).resolve().parents[2]
for p in (str(GENERATORS_DIR), str(DB_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from db_connect import get_connection
from seed_product.seed import gen_products

__all__ = ["gen_products"]


if __name__ == "__main__":
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            gen_products(cur, target_products=20, max_crawl_products=20, max_pages=1, days_back=30)
        conn.commit()
    finally:
        conn.close()