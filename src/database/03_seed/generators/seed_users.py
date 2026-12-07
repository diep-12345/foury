"""Sinh dữ liệu đầy đủ cho 3 bảng: 'users', 'user_addresses', và 'admin_logs'."""
import json
import random
import sys
from pathlib import Path

DB_DIR = Path(__file__).resolve().parents[2] 
if str(DB_DIR) not in sys.path:
    sys.path.insert(0, str(DB_DIR))

from utils import (
    fake,
    batch_insert,
    random_datetime,
    random_vn_phone,
    random_email,
    random_vn_address,
    fake_bcrypt_hash,
)

# Các mẫu hành động quản trị sát với nghiệp vụ TMĐT
ADMIN_LOG_TEMPLATES = [
    ("UPDATE_ORDER_STATUS", "orders", {"status": "pending"}, {"status": "confirmed"}),
    ("UPDATE_ORDER_STATUS", "orders", {"status": "shipping"}, {"status": "delivered"}),
    ("UPDATE_PRODUCT_PRICE", "products", {"sale_price": 350000}, {"sale_price": 299000}),
    ("UPDATE_STOCK", "product_variants", {"stock_quantity": 5}, {"stock_quantity": 50}),
    ("HIDE_REVIEW", "reviews", {"status": "visible"}, {"status": "hidden"}),
    ("APPROVE_RETURN", "return_requests", {"status": "pending"}, {"status": "approved"}),
]


def gen_users(
    cur,
    num_users: int = 500,
    num_admins: int = 5,
    addresses_per_user: int = 2,
    num_admin_logs: int = 100,
    days_back: int = 730,
) -> dict[str, list[int]]:

    users_data = []
    shared_password_hash = fake_bcrypt_hash()
    seq_idx = 1  

    # 1. Tạo danh sách Admins
    for i in range(1, num_admins + 1):
        users_data.append((
            f"admin{i}@shop.vn",
            True,
            random_vn_phone(index=seq_idx),
            shared_password_hash,
            f"Quản Trị Viên {i}",
            None,
            "admin",
            random_datetime(days_back),
            0,
        ))
        seq_idx += 1

    # 2. Tạo danh sách Users
    for i in range(1, num_users + 1):
        full_name = fake.name()
        users_data.append((
            random_email(full_name, index=seq_idx),
            True,
            random_vn_phone(index=seq_idx),
            shared_password_hash,
            full_name,
            f"https://i.pravatar.cc/150?u={seq_idx}" if i % 10 != 0 else None,
            "user",
            random_datetime(days_back),
            0,
        ))
        seq_idx += 1

    batch_insert(cur, """
        INSERT INTO users (
            email,
            is_email_verified,
            phone,
            password_hash,
            full_name,
            avatar_url,
            role,
            created_at,
            token_version
        )
        VALUES %s
    """, users_data)

    # Phân tách danh sách ID vừa tạo theo vai trò
    cur.execute("SELECT user_id, role FROM users ORDER BY user_id")
    rows = cur.fetchall()
    admin_ids = [r[0] for r in rows if r[1] == "admin"]
    user_ids = [r[0] for r in rows if r[1] == "user"]

    # 3. Sinh địa chỉ nhận hàng
    addr_data = []
    for uid in user_ids:
        for j in range(addresses_per_user):
            province, district, ward, street_address = random_vn_address()
            addr_data.append((
                uid,
                fake.name(),
                random_vn_phone(),
                province,
                district,
                ward,
                street_address,
                j == 0,
            ))

    batch_insert(cur, """
        INSERT INTO user_addresses (
            user_id,
            receiver_name,
            receiver_phone,
            province,
            district,
            ward,
            street_address,
            is_default
        )
        VALUES %s
    """, addr_data)

    # 4. Sinh nhật ký quản trị (admin_logs)
    logs_data = []
    if admin_ids and num_admin_logs > 0:
        for _ in range(num_admin_logs):
            action, target_table, old_obj, new_obj = random.choice(ADMIN_LOG_TEMPLATES)
            logs_data.append((
                random.choice(admin_ids),
                action,
                target_table,
                random.randint(1, max(1, num_users)),
                json.dumps(old_obj, ensure_ascii=False),
                json.dumps(new_obj, ensure_ascii=False),
                random_datetime(days_back),
            ))

        batch_insert(cur, """
            INSERT INTO admin_logs (
                admin_id,
                action,
                target_table,
                target_id,
                old_data,
                new_data,
                created_at
            )
            VALUES %s
        """, logs_data)

    print(
        f"Đã nạp {len(admin_ids)} admins, {len(user_ids)} users, "
        f"{len(addr_data)} addresses và {len(logs_data)} admin_logs."
    )
    return {"admin_ids": admin_ids, "user_ids": user_ids}