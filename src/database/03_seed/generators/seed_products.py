import argparse
import sys
from pathlib import Path

GENERATORS_DIR = Path(__file__).resolve().parent
DB_DIR = Path(__file__).resolve().parents[2]
for p in (str(GENERATORS_DIR), str(DB_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from db_connect import get_connection
from seed_product.seed import (
    DEFAULT_DAYS_BACK,
    DEFAULT_MAX_CRAWL_PRODUCTS,
    DEFAULT_MAX_PAGES,
    DEFAULT_SEED,
    DEFAULT_TARGET_PRODUCTS,
    gen_products,
)

__all__ = [
    "gen_products",
    "DEFAULT_TARGET_PRODUCTS",
    "DEFAULT_MAX_CRAWL_PRODUCTS",
    "DEFAULT_MAX_PAGES",
    "DEFAULT_DAYS_BACK",
    "DEFAULT_SEED",
]


def main():
    parser = argparse.ArgumentParser(description="Entry point chuẩn để seed dữ liệu sản phẩm.")
    parser.add_argument("--target", type=int, default=DEFAULT_TARGET_PRODUCTS)
    parser.add_argument("--max-crawl", type=int, default=DEFAULT_MAX_CRAWL_PRODUCTS)
    parser.add_argument("--max-pages", type=int, default=DEFAULT_MAX_PAGES)
    parser.add_argument("--days-back", type=int, default=DEFAULT_DAYS_BACK)
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    parser.add_argument("--refresh", action="store_true", help="Crawl lại từ Tiki và ghi đè snapshot.")
    parser.add_argument("--no-cache", action="store_true", help="Không đọc/ghi file snapshot JSON.")
    parser.add_argument("--reset", action="store_true", help="TRUNCATE bảng sản phẩm & RESTART IDENTITY trước khi seed.")
    args = parser.parse_args()

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            gen_products(
                cur,
                target_products=args.target,
                max_crawl_products=args.max_crawl,
                max_pages=args.max_pages,
                days_back=args.days_back,
                use_cache=not args.no_cache,
                refresh=args.refresh,
                seed=args.seed,
                reset_sequences=args.reset,
            )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
