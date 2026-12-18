import random
import re
import string
import unicodedata
import datetime
from faker import Faker
from psycopg2.extras import execute_values

Faker.seed(42)
random.seed(42)

# Faker tiếng Việt
fake = Faker('vi_VN')


# Đầu số di động VN
VN_PHONE_PREFIXES = [
    '032','033','034','035','036','037','038','039',
    '052','056','058','059',
    '070','076','077','078','079',
    '081','082','083','084','085','086','087','088','089',
    '090','091','092','093','094','095','096','097','098','099',
]

VN_LOCATIONS = {
    'Hà Nội': {
        'Quận Hoàn Kiếm': ['Phường Hàng Bạc', 'Phường Hàng Bông', 'Phường Tràng Tiền', 'Phường Cửa Nam'],
        'Quận Đống Đa': ['Phường Láng Hạ', 'Phường Ô Chợ Dừa', 'Phường Trung Liệt', 'Phường Khâm Thiên'],
        'Quận Cầu Giấy': ['Phường Dịch Vọng', 'Phường Trung Hòa', 'Phường Nghĩa Tân', 'Phường Mai Dịch'],
        'Quận Ba Đình': ['Phường Điện Biên', 'Phường Kim Mã', 'Phường Ngọc Hà', 'Phường Giảng Võ'],
        'Quận Hai Bà Trưng': ['Phường Bách Khoa', 'Phường Minh Khai', 'Phường Lê Đại Hành', 'Phường Vĩnh Tuy'],
        'Quận Thanh Xuân': ['Phường Nhân Chính', 'Phường Khương Trung', 'Phường Thanh Xuân Trung'],
        'Quận Hà Đông': ['Phường Mộ Lao', 'Phường Văn Quán', 'Phường Quang Trung'],
    },
    'Hồ Chí Minh': {
        'Quận 1': ['Phường Bến Nghé', 'Phường Bến Thành', 'Phường Đa Kao', 'Phường Tân Định'],
        'Quận 3': ['Phường Võ Thị Sáu', 'Phường 1', 'Phường 5', 'Phường 9'],
        'Quận 7': ['Phường Tân Phong', 'Phường Tân Phú', 'Phường Phú Mỹ'],
        'Quận Bình Thạnh': ['Phường 19', 'Phường 22', 'Phường 25', 'Phường 26'],
        'Quận Tân Bình': ['Phường 2', 'Phường 4', 'Phường 12', 'Phường 14'],
        'Quận Phú Nhuận': ['Phường 7', 'Phường 9', 'Phường 11', 'Phường 15'],
        'Thành phố Thủ Đức': ['Phường Thảo Điền', 'Phường An Phú', 'Phường Linh Trung', 'Phường Hiệp Bình Chánh'],
    },
    'Đà Nẵng': {
        'Quận Hải Châu': ['Phường Thạch Thang', 'Phường Hải Châu 1', 'Phường Hòa Thuận Đông'],
        'Quận Thanh Khê': ['Phường Vĩnh Trung', 'Phường Tân Chính', 'Phường Chính Gián'],
        'Quận Sơn Trà': ['Phường An Hải Bắc', 'Phường Phước Mỹ', 'Phường Mân Thái'],
    },
    'Hải Phòng': {
        'Quận Ngô Quyền': ['Phường Lạch Tray', 'Phường Cầu Đất', 'Phường Gia Viên'],
        'Quận Lê Chân': ['Phường An Biên', 'Phường Trần Nguyên Hãn', 'Phường Kênh Dương'],
    },
    'Cần Thơ': {
        'Quận Ninh Kiều': ['Phường Tân An', 'Phường Xuân Khánh', 'Phường An Hòa'],
        'Quận Cái Răng': ['Phường Lê Bình', 'Phường Hưng Phú', 'Phường Hưng Thạnh'],
    },
    'Bình Dương': {
        'Thành phố Thủ Dầu Một': ['Phường Phú Cường', 'Phường Hiệp Thành', 'Phường Chánh Nghĩa'],
        'Thành phố Dĩ An': ['Phường Dĩ An', 'Phường Đông Hòa', 'Phường An Bình'],
    },
    'Đồng Nai': {
        'Thành phố Biên Hòa': ['Phường Tân Hiệp', 'Phường Quyết Thắng', 'Phường Trảng Dài'],
    },
    'Khánh Hòa': {
        'Thành phố Nha Trang': ['Phường Lộc Thọ', 'Phường Phước Tiến', 'Phường Vĩnh Hải'],
    },
}

# Giữ lại các list phẳng để tương thích ngược nếu module khác có import
VN_CITIES = list(VN_LOCATIONS.keys())
VN_DISTRICTS = [d for districts in VN_LOCATIONS.values() for d in districts.keys()]
VN_WARDS = [w for districts in VN_LOCATIONS.values() for wards in districts.values() for w in wards]

# Tên đường
VN_STREETS = [
    'Nguyễn Trãi', 'Trần Hưng Đạo', 'Lê Lợi', 'Hai Bà Trưng',
    'Lý Tự Trọng', 'Nguyễn Huệ', 'Điện Biên Phủ', 'Võ Văn Tần',
    'Phan Đình Phùng', 'Bà Triệu', 'Trường Chinh', 'Giải Phóng',
    'Nguyễn Văn Linh', 'Lê Văn Việt', 'Đinh Tiên Hoàng', 'Pasteur',
    'Nguyễn Thị Minh Khai', 'Cách Mạng Tháng 8', 'Hoàng Diệu',
    'Lê Duẩn', 'Nguyễn Tri Phương', 'Xô Viết Nghệ Tĩnh',
    'Phạm Văn Đồng', 'Quang Trung', 'Tôn Đức Thắng',
]

# Miền email
EMAIL_DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com']


def remove_vn_accents(text: str) -> str:
    # Bỏ dấu tiếng Việt để tạo username
    text = text.replace('đ', 'd').replace('Đ', 'D')
    nfkd = unicodedata.normalize('NFD', text)
    return ''.join(c for c in nfkd if unicodedata.category(c) != 'Mn')


def random_vn_phone(index: int | None = None) -> str:
    # Sinh SĐT 10 số
    if index is not None:
        prefix = VN_PHONE_PREFIXES[index % len(VN_PHONE_PREFIXES)]
        suffix = f"{(index // len(VN_PHONE_PREFIXES)) % 10_000_000:07d}"
    else:
        prefix = random.choice(VN_PHONE_PREFIXES)
        suffix = ''.join(random.choices(string.digits, k=7))
    return prefix + suffix

def random_email(full_name: str = None, index: int | None = None) -> str:
    # Sinh email từ họ tên
    if not full_name:
        full_name = fake.name()
    uname = remove_vn_accents(full_name).lower()
    parts = [p for p in uname.split() if p] or ['user']
    username = '.'.join(parts)
    username = ''.join(c for c in username if c.isalnum() or c == '.')
    tag = str(index) if index is not None else str(random.randint(10, 9999))
    return f"{username}.{tag}@{random.choice(EMAIL_DOMAINS)}"


def random_vn_address() -> tuple[str, str, str, str]:
    # Sinh địa chỉ
    # Tăng trọng số cho Hà Nội và TP.HCM
    cities = list(VN_LOCATIONS.keys())
    weights = [0.35 if c in ('Hà Nội', 'Hồ Chí Minh') else 0.05 for c in cities]
    province = random.choices(cities, weights=weights, k=1)[0]

    districts_map = VN_LOCATIONS[province]
    district = random.choice(list(districts_map.keys()))
    ward = random.choice(districts_map[district])

    house = random.randint(1, 999)
    if random.random() < 0.3:  # 30% có ngõ/hẻm
        alley_label = 'ngõ' if province == 'Hà Nội' else 'hẻm'
        house = f"{house}/{random.randint(1, 50)} {alley_label} {random.randint(1, 30)}"
    street_address = f"Số {house} đường {random.choice(VN_STREETS)}"

    return (province, district, ward, street_address)


def fake_bcrypt_hash() -> str:
    # Sinh chuỗi giả có 60 ký tự
    alphabet = string.ascii_letters + string.digits + './'
    body = ''.join(random.choices(alphabet, k=53))
    return f"$2b$12${body}"

def make_sku(product_id: int, size: str, color: str) -> str:
    # Sinh mã SKU chuẩn cho bảng product_variants
    clean_color = remove_vn_accents(color).upper().replace(' ', '')[:4]
    clean_size = size.upper().replace(' ', '')
    return f"SP{product_id:05d}-{clean_color}-{clean_size}"

def batch_insert(cur, sql, data_list, batch_size=1000):
    # Insert nhiều dòng 1 lượt, chia theo batch để tránh quá tải.
    for i in range(0, len(data_list), batch_size):
        batch = data_list[i:i + batch_size]
        execute_values(cur, sql, batch)
        
def batch_insert_returning(cur, sql, data_list, batch_size=2000) -> list:
    """Insert theo batch và trả về toàn bộ kết quả của mệnh đề RETURNING."""
    results = []
    for i in range(0, len(data_list), batch_size):
        batch = data_list[i:i + batch_size]
        rows = execute_values(cur, sql, batch, page_size=batch_size, fetch=True)
        results.extend(rows)
    return results


def random_datetime(
    days_back: int = 730,
    ref_time: datetime.datetime | None = None,
) -> datetime.datetime:
    # Sinh ngày ngẫu nhiên trong N ngày về trước (so với ref_time nếu có, ngược lại so với hiện tại).
    if ref_time is not None:
        if ref_time.tzinfo is None:
            ref_time = ref_time.replace(tzinfo=datetime.timezone.utc)
        total_seconds = max(1, days_back * 86400)
        return ref_time - datetime.timedelta(seconds=random.randint(0, total_seconds))
    dt = fake.date_time_between(start_date=f'-{days_back}d', end_date='now')
    return dt.replace(tzinfo=datetime.timezone.utc)

def weighted_choice(dist: list[tuple]):
    # Chọn ngẫu nhiên 1 giá trị từ danh sách có trọng số.
    values = [item[0] for item in dist]
    weights = [item[1] for item in dist]
    return random.choices(values, weights=weights, k=1)[0]

def random_after(
    base_time: datetime.datetime,
    min_hours: int = 1,
    max_hours: int = 168,
    ref_time: datetime.datetime | None = None,
) -> datetime.datetime:
    # Sinh thời gian ngẫu nhiên sau base_time, nhưng không quá ref_time (hoặc hiện tại).
    if ref_time is not None:
        now = ref_time if ref_time.tzinfo is not None else ref_time.replace(tzinfo=datetime.timezone.utc)
    else:
        now = datetime.datetime.now(datetime.timezone.utc)
    if base_time.tzinfo is None:
        base_time = base_time.replace(tzinfo=datetime.timezone.utc)
    delta_seconds = random.randint(min_hours * 3600, max(min_hours * 3600 + 1, max_hours * 3600))
    candidate = base_time + datetime.timedelta(seconds=delta_seconds)
    upper_bound = now - datetime.timedelta(seconds=random.randint(30, 600))
    return min(candidate, upper_bound) if upper_bound > base_time else base_time

def make_voucher_code(index: int, prefix: str = "SALE") -> str:
    # Sinh mã giảm giá duy nhất
    rand_tag = ''.join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"{prefix.upper()}{index:03d}-{rand_tag}"

def to_bank_account_name(full_name: str) -> str:
    nfd = unicodedata.normalize("NFD", full_name)
    no_diacritics = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    no_diacritics = no_diacritics.replace("Đ", "D").replace("đ", "d")
    return no_diacritics.upper().strip()
