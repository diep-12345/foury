import asyncio
import random
import re
from html import unescape

import pandas as pd
from slugify import slugify
from psycopg2.extras import execute_values

from src.database.db.db_connect import get_connection
from src.database.seed.utils import batch_insert
from .tiki_client import TikiClient
from .category_mapper import TIKI_CATEGORY_IDS


MAX_PAGES_PER_CATEGORY = 4        # 4 page
MAX_PRODUCTS_TOTAL     = 200      # Tổng sản phẩm tối đa sau khi gộp
FALLBACK_IMG           = "https://picsum.photos/seed/{seed}/600/800"
DEFAULT_STOCK          = [10, 20, 50, 100]

# Lấy trực tiếp danh sách tên danh mục từ category_mapper.py để đảm bảo khớp 100%
CATEGORY_VI = list(TIKI_CATEGORY_IDS.keys())


# Sử lý dữ liệu

# Loại bỏ toàn bộ thẻ HTML và ký tự đặc biệt trong mô tả sản phẩm 
def strip_html(text: str) -> str:
    if not text:
        return ""
    clean = re.sub(r"<[^>]+>", " ", text)
    clean = unescape(clean)
    return re.sub(r"\s+", " ", clean).strip()
# Ép kiểu giá tiền 
def safe_price(value) -> int | None:
    try:
        if value is None or pd.isna(value):
            return None
        v = int(float(value))
        return v if v >= 0 else None
    except (TypeError, ValueError):
        return None

# Chuẩn hóa trạng thái tồn kho từ Tiki về 2 trạng thái
def product_status(inventory_status: str | None) -> str:
    s = (inventory_status or "").lower()
    if s in ("out_of_stock", "outofstock"):
        return "out_of_stock"
    return "active"

# Lấy danh sách ID sản phẩm theo danh mục
async def crawl_ids_for_category(client: TikiClient, category_id: int, url_key: str) -> list[int]:
    ids = []
    for page in range(1, MAX_PAGES_PER_CATEGORY + 1):
        data = await client.get_json(
            "https://tiki.vn/api/personalish/v1/blocks/listings",
            params={
                "limit": 40,          
                "include": "advertisement",
                "aggregations": 2,
                "category": category_id,
                "urlKey": url_key,
                "page": page,
            },
        )
        if not data:
            break
        items = data.get("data") or []
        if not items:
            break
        for item in items:
            pid = item.get("id")
            if pid:
                ids.append(int(pid))
        await client._sleep()
    return ids

# Thu thập ID sản phẩm theo danh mục
async def collect_product_ids(client: TikiClient) -> dict[int, str]:
    id_to_cat = {}
    for local_cat, tiki_ids in TIKI_CATEGORY_IDS.items():
        for tid, url_key in tiki_ids:
            print(f"  Đang lấy ID cho {local_cat} (Tiki category {tid} - {url_key})...")
            ids = await crawl_ids_for_category(client, tid, url_key)
            print(f"    => {len(ids)} ID")
            for pid in ids:
                id_to_cat[pid] = local_cat

    all_pids = list(id_to_cat.keys())
    random.seed(42)
    random.shuffle(all_pids)
    selected_pids = all_pids[:MAX_PRODUCTS_TOTAL]

    return {pid: id_to_cat[pid] for pid in selected_pids}


# Gọi API chi tiết sản phẩm để lấy đầy đủ thông tin
async def fetch_product_detail(client: TikiClient, product_id: int) -> dict | None:
    data = await client.get_json(
        f"https://tiki.vn/api/v2/products/{product_id}",
        params={"platform": "web"},
    )
    await client._sleep()
    return data

# Bóc tách biến thể và hình ảnh từ dữ liệu chi tiết sản phẩm
def parse_variants_and_images(product: dict) -> tuple[list[tuple], list[tuple]]:
    # 1. Xác định key nào là Màu, key nào là Size
    color_key, size_key = "option1", "option2"
    conf_opts = product.get("configurable_options") or []
    for co in conf_opts:
        code = co.get("code")  # "option1" hoặc "option2"
        name = (co.get("name") or "").lower()
        if "màu" in name or "color" in name:
            color_key = code
        elif "size" in name or "kích" in name or "cỡ" in name:
            size_key = code
    if color_key == size_key:
        size_key = "option2" if color_key == "option1" else "option1"

    # Duyệt từng biến thể
    options = product.get("configurable_products") or []
    if isinstance(options, dict):
        options = options.get("configurable_product_options") or []

    variants = []
    seen_variants = set()
    color_images = []          # list (url, is_primary, color)
    seen_color_urls = set()    # tránh trùng lặp ảnh giữa các size cùng 1 màu

    for opt in options:
        raw_color = str(opt.get(color_key) or "").strip()
        raw_size  = str(opt.get(size_key) or "").strip()

        color = (raw_color or "Mặc định")[:50]
        size  = (raw_size or "FREE")[:10]

        if (size, color) not in seen_variants:
            seen_variants.add((size, color))
            sku = (opt.get("sku") or "").strip()[:50]
            if not sku:
                sku = f"SP{product['id']}-{slugify(size)}-{slugify(color)}"[:50]

            inv = (opt.get("inventory_status") or "").lower()
            stock = 0 if inv == "out_of_stock" else random.choice(DEFAULT_STOCK)
            variants.append((size, color, sku, stock))

        # Lấy ảnh riêng theo màu (nếu biến thể có màu cụ thể)
        if color != "Mặc định":
            opt_imgs = opt.get("images") or []
            if not opt_imgs and opt.get("thumbnail_url"):
                opt_imgs = [{"large_url": opt.get("thumbnail_url")}]

            for img in opt_imgs:
                url = (img.get("large_url") or img.get("base_url")) if isinstance(img, dict) else None
                if url and (color, url) not in seen_color_urls:
                    seen_color_urls.add((color, url))
                    color_images.append((url, False, color))

    # Fallback nếu sản phẩm không có biến thể nào
    if not variants:
        sku = (product.get("sku") or f"SP{product['id']}-FREE")[:50]
        variants.append(("FREE", "Mặc định", sku, random.choice(DEFAULT_STOCK)))

    # Lấy bộ ảnh gallery chung của sản phẩm (color = None, ảnh đầu là is_primary = True)
    general_imgs = product.get("images") or []
    general_urls = [
        (img.get("base_url") or img.get("large_url"))
        for img in general_imgs
        if isinstance(img, dict) and (img.get("base_url") or img.get("large_url"))
    ]
    if not general_urls:
        general_urls = [FALLBACK_IMG.format(seed=product["id"])]

    final_images = [(general_urls[0], True, None)]
    for u in general_urls[1:]:
        final_images.append((u, False, None))

    # Nối thêm danh sách ảnh đã gắn nhãn màu vào sau
    final_images.extend(color_images)

    return variants, final_images

# Ghi hàng loạt toàn bộ dữ liệu đã chuẩn hóa vào 4 bảng 
def insert_all(conn, products_data: list[dict]):
    cur = conn.cursor()

    # Categories
    cat_data = [(name, slugify(name), True) for name in CATEGORY_VI]
    batch_insert(
        cur,
        "INSERT INTO categories (name, slug, is_active) VALUES %s "
        "ON CONFLICT (slug) DO NOTHING",
        cat_data,
    )
    conn.commit()
    cur.execute("SELECT category_id, name FROM categories")
    cat_id_map = {name: cid for cid, name in cur.fetchall()}

    # Products
    prod_rows = []
    meta = []
    for p in products_data:
        local_cat = p["local_category"]
        if local_cat not in cat_id_map:
            continue
        prod_rows.append((
            cat_id_map[local_cat],
            p["name"][:255],
            p["description"],
            p["base_price"],
            p.get("sale_price"),
            p["status"],
        ))
        meta.append(p)

    if not prod_rows:
        print("Không có sản phẩm hợp lệ để insert.")
        return

    inserted = execute_values(
        cur,
        """INSERT INTO products
             (category_id, name, description, base_price, sale_price, status)
           VALUES %s RETURNING product_id""",
        prod_rows,
        fetch=True,
    )
    conn.commit()
    new_pids = [r[0] for r in inserted]

    # Variants + Images (có gắn color cho ảnh biến thể)
    variant_rows = []
    image_rows = []
    for real_pid, p in zip(new_pids, meta):
        for size, color, sku, stock in p["variants"]:
            variant_rows.append((real_pid, size, color, sku, stock))
        for url, is_primary, color in p["images"]:
            image_rows.append((real_pid, url, is_primary, color))

    if variant_rows:
        batch_insert(
            cur,
            """INSERT INTO product_variants
                 (product_id, size, color, sku, stock_quantity)
               VALUES %s""",
            variant_rows,
        )
    if image_rows:
        batch_insert(
            cur,
            """INSERT INTO product_images
                 (product_id, image_url, is_primary, color)
               VALUES %s""",
            image_rows,
        )
    conn.commit()
    print(f"Đã insert {len(new_pids)} products, "
          f"{len(variant_rows)} variants, {len(image_rows)} images.")


async def async_seed():
    client = TikiClient(proxy=None)

    print("Thu thập product ID từ 4 category...")
    product_ids = await collect_product_ids(client)
    print(f"Tổng ID sẽ crawl chi tiết: {len(product_ids)}")

    print("Crawl chi tiết từng sản phẩm...")
    products_data = []
    for i, (pid, local_cat) in enumerate(product_ids.items(), 1):
        data = await fetch_product_detail(client, pid)
        if not data:
            continue

        base_price = safe_price(data.get("original_price")) or safe_price(data.get("price"))
        if not base_price:
            continue
        sale_price = safe_price(data.get("price"))
        if sale_price is not None and sale_price >= base_price:
            sale_price = None

        variants, images = parse_variants_and_images(data)

        products_data.append({
            "name": data.get("name") or "Sản phẩm",
            "description": strip_html(data.get("description") or ""),
            "base_price": base_price,
            "sale_price": sale_price,
            "status": product_status(data.get("inventory_status")),
            "local_category": local_cat,
            "variants": variants,
            "images": images,
        })

        if i % 20 == 0:
            print(f"  Đã crawl {i}/{len(product_ids)}")

    await client.close()

    if not products_data:
        print("Không crawl được sản phẩm nào.")
        return

    print(f"Insert {len(products_data)} sản phẩm vào DB...")
    conn = get_connection()
    try:
        insert_all(conn, products_data)
    finally:
        conn.close()


def seed():
    asyncio.run(async_seed())


if __name__ == "__main__":
    seed()