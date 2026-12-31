import asyncio
import datetime
import json
import random
import re
import sys
from html import unescape
from pathlib import Path

import pandas as pd
from slugify import slugify
from psycopg2.extras import execute_values

DB_DIR = Path(__file__).resolve().parents[3]
if str(DB_DIR) not in sys.path:
    sys.path.insert(0, str(DB_DIR))

from utils import batch_insert, random_datetime
from .tiki_client import TikiClient
from .category_mapper import TIKI_CATEGORY_IDS

FALLBACK_IMG = "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?auto=format&fit=crop&w=600&h=800&q=80"
DEFAULT_STOCK = [10, 20, 50, 100]
DEFAULT_TARGET_PRODUCTS = 30
DEFAULT_MAX_CRAWL_PRODUCTS = 30
DEFAULT_MAX_PAGES = 2
DEFAULT_DAYS_BACK = 730
DEFAULT_SEED = 42
SNAPSHOT_PATH = Path(__file__).resolve().parent / "products_snapshot.json"
# Lấy danh sách từ category_mapper.py
CATEGORY_VI = list(TIKI_CATEGORY_IDS.keys())
SIZE_VALUE_RE = re.compile(
    r"^(free\s*size|freesize|free|one\s*size|[2-5]?x?[sml]|[2-5]?xl|xxs|xs|\d{2,3})$",
    re.IGNORECASE,
)

LETTER_SIZE_ORDER = {
    "xxxs": 0,
    "3xs": 0,
    "xxs": 1,
    "2xs": 1,
    "xs": 2,
    "small": 3,
    "s": 3,
    "s/m": 4,
    "s-m": 4,
    "m": 5,
    "m+": 5.5,
    "m/l": 6,
    "m-l": 6,
    "large": 7,
    "l": 7,
    "l+": 7.5,
    "l-ll": 8,
    "l/xl": 8,
    "l-xl": 8,
    "x": 9,
    "xl": 9,
    "xl/2xl": 10,
    "xx": 11,
    "xxl": 11,
    "2xl": 11,
    "xxxl": 12,
    "3xl": 12,
    "xxxxl": 13,
    "4xl": 13,
    "xxxxxl": 14,
    "5xl": 14,
    "6xl": 15,
}
FREE_SIZE_RE = re.compile(r"^(free\s*size|freesize|free|one\s*size|f|fesize)", re.IGNORECASE)
LEADING_SIZE_NUM_RE = re.compile(r"^(?:size\s*)?(\d+)(?:\b|\s|$|[^0-9])", re.IGNORECASE)
EMBEDDED_LETTER_SIZE_RE = re.compile(
    r"(?:^|[\s:\-_/(\.,])(xxxs|3xs|xxs|2xs|xs|s/m|s-m|m/l|m-l|l/xl|l-ll|l-xl|xxxxxl|5xl|6xl|xxxxl|4xl|xxxl|3xl|xxl|2xl|xl|small|large|s|m\+|m|l\+|l)(?:$|[\s:\-_/)\.,<])",
    re.IGNORECASE,
)


def size_sort_key(size: str) -> tuple:
    raw = (size or "").strip()
    low = raw.lower()

    if FREE_SIZE_RE.match(low):
        return (3, 0, low)

    cleaned = re.sub(r"^size\s+", "", low).strip()
    if cleaned in LETTER_SIZE_ORDER:
        return (0, LETTER_SIZE_ORDER[cleaned], low)

    num_match = LEADING_SIZE_NUM_RE.match(low)
    if num_match:
        return (1, int(num_match.group(1)), low)

    letter_match = EMBEDDED_LETTER_SIZE_RE.search(low)
    if letter_match:
        token = letter_match.group(1).lower()
        if token in LETTER_SIZE_ORDER:
            return (0, LETTER_SIZE_ORDER[token], low)

    return (2, 0, low)

# Đổi size thành 'FREE' cho màu chỉ có 1 size và 1 màu, sắp xếp size từ bé đến lớn trong mỗi màu.
def normalize_and_sort_variants(variants: list[tuple]) -> list[tuple]:
    """Đổi size thành 'FREE' nếu chỉ có 1 màu và màu đó chỉ có 1 size; sắp xếp size từ bé đến lớn trong mỗi màu."""
    if not variants:
        return []

    by_color: dict[str, list[tuple]] = {}
    for size, color, raw_sku, stock in variants:
        by_color.setdefault(color, []).append((size, color, raw_sku, stock))

    is_single_color = len(by_color) == 1

    result: list[tuple] = []
    seen: set[tuple[str, str]] = set()
    for color, items in by_color.items():
        distinct_sizes = {item[0] for item in items}
        if is_single_color and len(distinct_sizes) == 1:
            size, col, raw_sku, stock = items[0]
            if ("FREE", col) not in seen:
                seen.add(("FREE", col))
                result.append(("FREE", col, raw_sku, stock))
        else:
            sorted_items = sorted(items, key=lambda x: size_sort_key(x[0]))
            for size, col, raw_sku, stock in sorted_items:
                if (size, col) not in seen:
                    seen.add((size, col))
                    result.append((size, col, raw_sku, stock))
    return result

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

# 2 trạng thái tồn kho từ Tiki
def product_status(inventory_status: str | None) -> str:
    s = (inventory_status or "").lower()
    if s in ("out_of_stock", "outofstock"):
        return "out_of_stock"
    return "active"

# Lấy danh sách ID sản phẩm theo danh mục
async def crawl_ids_for_category(
    client: TikiClient, category_id: int, url_key: str, max_pages: int
) -> list[int]:
    ids = []
    category_referer = f"https://tiki.vn/{url_key}/c{category_id}"
    for page in range(1, max_pages + 1):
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
            referer=category_referer,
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
async def collect_product_ids(
    client: TikiClient, max_crawl_products: int, max_pages: int
) -> dict[int, str]:
    id_to_cat = {}
    for local_cat, tiki_ids in TIKI_CATEGORY_IDS.items():
        for tid, url_key in tiki_ids:
            print(f"  Đang lấy ID cho {local_cat} (Tiki {tid} - {url_key})...")
            ids = await crawl_ids_for_category(client, tid, url_key, max_pages)
            for pid in ids:
                id_to_cat[pid] = local_cat

    all_pids = list(id_to_cat.keys())
    random.seed(42)
    random.shuffle(all_pids)
    selected_pids = all_pids[:max_crawl_products]
    return {pid: id_to_cat[pid] for pid in selected_pids}

# Gọi API chi tiết sản phẩm để lấy đầy đủ thông tin
async def fetch_product_detail(client: TikiClient, product_id: int) -> dict | None:
    data = await client.get_json(
        f"https://tiki.vn/api/v2/products/{product_id}",
        params={"platform": "web"},
    )
    await client._sleep()
    return data

# Xác định option nào là Màu, option nào là Size. Thuộc tính không có -> None.
def _detect_option_keys(product: dict, options: list[dict]) -> tuple[str | None, str | None]:
    color_key, size_key = None, None

    for co in product.get("configurable_options") or []:
        code = co.get("code")
        name = (co.get("name") or "").lower()
        if not code:
            continue
        if "màu" in name or "color" in name:
            color_key = code
        elif "size" in name or "kích" in name or "cỡ" in name:
            size_key = code

    # Nếu một trong hai đã xác định được thì key còn lại không dùng chung code
    if color_key or size_key:
        return color_key, size_key

    # Không có thông tin tên thuộc tính -> đoán theo giá trị thực tế
    def values_of(key):
        return [str(o.get(key) or "").strip() for o in options if o.get(key)]

    def looks_like_size(vals):
        return bool(vals) and all(SIZE_VALUE_RE.match(v) for v in vals)

    v1, v2 = values_of("option1"), values_of("option2")
    if v1 and v2:
        # Có đủ 2 thuộc tính: thuộc tính nào giống size thì là size
        if looks_like_size(v1) and not looks_like_size(v2):
            return "option2", "option1"
        return "option1", "option2"
    if v1:
        return (None, "option1") if looks_like_size(v1) else ("option1", None)
    if v2:
        return (None, "option2") if looks_like_size(v2) else ("option2", None)
    return None, None

# Lấy biến thể và hình ảnh từ dữ liệu chi tiết sản phẩm
def parse_variants_and_images(product: dict) -> tuple[list[tuple], list[tuple]]:
    options = product.get("configurable_products") or []
    if isinstance(options, dict):
        options = options.get("configurable_product_options") or []

    color_key, size_key = _detect_option_keys(product, options)

    variants = []
    seen_variants = set()
    color_images = []
    seen_color_urls = set()

    for opt in options:
        raw_color = str(opt.get(color_key) or "").strip() if color_key else ""
        raw_size = str(opt.get(size_key) or "").strip() if size_key else ""

        color = (raw_color or "Mặc định")[:50]
        size = (raw_size or "FREE")[:10]
        
        if (size, color) not in seen_variants:
            seen_variants.add((size, color))
            raw_sku = (opt.get("sku") or "").strip()[:35]
            if not raw_sku:
                raw_sku = f"SP{product['id']}-{slugify(size)}-{slugify(color)}"[:35]

            inv = (opt.get("inventory_status") or "").lower()
            stock = 0 if inv == "out_of_stock" else random.choice(DEFAULT_STOCK)
            variants.append((size, color, raw_sku, stock))

        # Lấy ảnh riêng theo màu
        if color != "Mặc định":
            opt_imgs = opt.get("images") or []
            if not opt_imgs and opt.get("thumbnail_url"):
                opt_imgs = [{"large_url": opt.get("thumbnail_url")}]

            for img in opt_imgs:
                url = (img.get("large_url") or img.get("base_url")) if isinstance(img, dict) else None
                if url and (color, url) not in seen_color_urls:
                    seen_color_urls.add((color, url))
                    color_images.append((url, False, color))

    if not variants:
        raw_sku = (product.get("sku") or f"SP{product['id']}-FREE")[:35]
        variants.append(("FREE", "Mặc định", raw_sku, random.choice(DEFAULT_STOCK)))

    variants = normalize_and_sort_variants(variants)

    # Lấy bộ ảnh chung của sản phẩm 
    general_imgs = product.get("images") or []
    general_urls = [
        (img.get("base_url") or img.get("large_url"))
        for img in general_imgs
        if isinstance(img, dict) and (img.get("base_url") or img.get("large_url"))
    ]
    if not general_urls:
        general_urls = [FALLBACK_IMG]

    # Nối thêm danh sách ảnh đã gắn nhãn màu vào sau
    final_images = [(general_urls[0], True, None)]
    for u in general_urls[1:]:
        final_images.append((u, False, None))
    final_images.extend(color_images)

    return variants, final_images


async def crawl_tiki_products(max_crawl_products: int, max_pages: int) -> list[dict]:
    client = TikiClient(proxy=None)
    try:
        product_ids = await collect_product_ids(client, max_crawl_products, max_pages)
        products_data = []
        for i, (pid, local_cat) in enumerate(product_ids.items(), 1):
            data = await fetch_product_detail(client, pid)
            if not data:
                continue

            base_price = safe_price(data.get("original_price")) or safe_price(data.get("price"))
            if not base_price:
                continue
            # Không crawl phần giảm giá hiện tại của Tiki nữa; ưu đãi chuyển sang voucher theo hạng
            sale_price = None

            variants, images = parse_variants_and_images(data)
            total_stock = sum(v[3] for v in variants)
            if total_stock == 0:
                status = "out_of_stock"
            else:
                status = "hidden" if random.random() < 0.05 else "active"

            products_data.append({
                "name": data.get("name") or "Sản phẩm",
                "description": strip_html(data.get("description") or ""),
                "base_price": base_price,
                "sale_price": sale_price,
                "status": status,
                "local_category": local_cat,
                "variants": variants,
                "images": images,
            })

            if i % 20 == 0:
                print(f"  Đã crawl {i}/{len(product_ids)} sản phẩm từ Tiki...")
        return products_data
    finally:
        await client.close()

# Mở rộng danh sách sản phẩm nếu không đủ sản phầm
def expand_products_if_needed(crawled: list[dict], target_total: int) -> list[dict]:
    if not crawled or len(crawled) >= target_total:
        return crawled[:target_total]

    result = list(crawled)
    batch_num = 2
    while len(result) < target_total:
        for item in crawled:
            if len(result) >= target_total:
                break
            cloned = dict(item)
            cloned["name"] = f"{item['name']} (Mẫu {batch_num})"
            result.append(cloned)
        batch_num += 1
    return result

# Chèn danh mục, sản phẩm, biến thể và hình ảnh vào cơ sở dữ liệu
def insert_catalog(
    cur,
    products_data: list[dict],
    days_back: int = DEFAULT_DAYS_BACK,
    ref_time: datetime.datetime | None = None,
) -> list[dict]:
    # 1. Categories
    cat_data = [(name, slugify(name), True) for name in CATEGORY_VI]
    batch_insert(
        cur,
        "INSERT INTO categories (name, slug, is_active) VALUES %s ON CONFLICT (slug) DO NOTHING",
        cat_data,
    )
    cur.execute("SELECT category_id, name FROM categories")
    cat_id_map = {name: cid for cid, name in cur.fetchall()}

    # 2. Products
    prod_rows = []
    meta = []
    for p in products_data:
        local_cat = p["local_category"]
        if local_cat not in cat_id_map:
            continue
        created_at = random_datetime(days_back, ref_time=ref_time)
        prod_rows.append((
            cat_id_map[local_cat],
            p["name"][:255],
            p["description"],
            p["base_price"],
            None,
            p["status"],
            created_at,
            created_at, 
        ))
        meta.append(p)

    if not prod_rows:
        return []

    inserted_prods = execute_values(
        cur,
        """INSERT INTO products
             (category_id, name, description, base_price, sale_price, status, created_at, updated_at)
           VALUES %s RETURNING product_id""",
        prod_rows,
        fetch=True,
    )
    new_pids = [r[0] for r in inserted_prods]

    # 3. Variants và Images
    variant_rows = []
    variant_meta = []
    image_rows = []
    used_skus = set()

    for idx_p, (real_pid, p) in enumerate(zip(new_pids, meta), 1):
        effective_price = p["base_price"]
        normalized_variants = normalize_and_sort_variants([tuple(v) for v in p["variants"]])
        for idx_v, (size, color, raw_sku, stock) in enumerate(normalized_variants, 1):
            # Gắn thêm hậu tố real_pid để đảm bảo SKU không bao giờ trùng UNIQUE dù nhân bản nhiều lần
            sku = f"{raw_sku}-{real_pid}-{idx_v}"[:50]
            while sku in used_skus:
                sku = f"{sku}-{random.randint(10, 99)}"[:50]
            used_skus.add(sku)

            variant_rows.append((real_pid, size, color, sku, stock))
            variant_meta.append({
                "product_id": real_pid,
                "product_name": p["name"][:255],
                "variant_info": f"{color} - {size}",
                "unit_price": effective_price,
                "stock": stock,
            })

        for url, is_primary, color in p["images"]:
            image_rows.append((real_pid, url, is_primary, color))

    inserted_variants = execute_values(
        cur,
        """INSERT INTO product_variants
             (product_id, size, color, sku, stock_quantity)
           VALUES %s RETURNING variant_id""",
        variant_rows,
        fetch=True,
    )
    for (vid,), vmeta in zip(inserted_variants, variant_meta):
        vmeta["variant_id"] = vid

    if image_rows:
        batch_insert(
            cur,
            """INSERT INTO product_images
                 (product_id, image_url, is_primary, color)
               VALUES %s""",
            image_rows,
        )

    print(
        f"Đã nạp {len(new_pids)} products, "
        f"{len(variant_meta)} variants, {len(image_rows)} images."
    )
    return variant_meta


def load_or_crawl_products(
    max_crawl_products: int,
    max_pages: int,
    use_cache: bool = True,
    refresh: bool = False,
) -> list[dict]:
    if use_cache and not refresh and SNAPSHOT_PATH.exists():
        with SNAPSHOT_PATH.open("r", encoding="utf-8") as f:
            cached = json.load(f)
        if isinstance(cached, list) and cached:
            print(f"Đọc {len(cached)} sản phẩm từ snapshot: {SNAPSHOT_PATH.name}")
            return cached[:max_crawl_products] if max_crawl_products > 0 else cached

    crawled = asyncio.run(crawl_tiki_products(max_crawl_products, max_pages))
    if crawled and use_cache:
        SNAPSHOT_PATH.parent.mkdir(parents=True, exist_ok=True)
        with SNAPSHOT_PATH.open("w", encoding="utf-8") as f:
            json.dump(crawled, f, ensure_ascii=False, indent=2)
        print(f"Đã lưu snapshot {len(crawled)} sản phẩm vào {SNAPSHOT_PATH.name}")
    return crawled


def gen_products(
    cur,
    target_products: int = DEFAULT_TARGET_PRODUCTS,
    max_crawl_products: int = DEFAULT_MAX_CRAWL_PRODUCTS,
    max_pages: int = DEFAULT_MAX_PAGES,
    days_back: int = DEFAULT_DAYS_BACK,
    use_cache: bool = True,
    refresh: bool = False,
    seed: int = DEFAULT_SEED,
    ref_time: datetime.datetime | None = None,
    reset_sequences: bool = False,
) -> list[dict]:
    random.seed(seed)
    if reset_sequences:
        cur.execute(
            "TRUNCATE TABLE categories, products, product_variants, product_images RESTART IDENTITY CASCADE"
        )
    crawled = load_or_crawl_products(
        max_crawl_products=max_crawl_products,
        max_pages=max_pages,
        use_cache=use_cache,
        refresh=refresh,
    )
    final_products = expand_products_if_needed(crawled, target_products)
    random.seed(seed)
    return insert_catalog(cur, final_products, days_back=days_back, ref_time=ref_time)