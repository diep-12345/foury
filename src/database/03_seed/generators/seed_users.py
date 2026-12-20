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
    random_after,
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
    ("UPDATE_VOUCHER", "vouchers", {"is_active": True, "usage_limit": 100}, {"is_active": False, "usage_limit": 100}),
]


def ensure_membership_tiers(cur) -> int:
    """Đảm bảo 4 hạng thành viên (Đồng -> Bạc -> Vàng -> Kim cương) luôn tồn tại sau khi truncate."""
    cur.execute("""
        INSERT INTO membership_tiers (code, name, tier_level, min_spent, min_orders, description)
        VALUES
            ('bronze',  'Đồng',      1, 0,        0,  'Hạng mặc định khi đăng ký tài khoản'),
            ('silver',  'Bạc',       2, 2000000,  2,  'Tích lũy từ 2.000.000đ và tối thiểu 2 đơn giao thành công'),
            ('gold',    'Vàng',      3, 5000000,  5,  'Tích lũy từ 5.000.000đ và tối thiểu 5 đơn giao thành công'),
            ('diamond', 'Kim cương', 4, 10000000, 10, 'Tích lũy từ 10.000.000đ và tối thiểu 10 đơn giao thành công')
        ON CONFLICT (code) DO NOTHING
    """)
    cur.execute("SELECT tier_id FROM membership_tiers WHERE code = 'bronze' LIMIT 1")
    row = cur.fetchone()
    if not row:
        raise RuntimeError("Không thể khởi tạo hạng thành viên mặc định 'bronze'.")
    return row[0]


def gen_users(
    cur,
    num_users: int = 500,
    num_admins: int = 5,
    addresses_per_user: int = 2,
    num_admin_logs: int = 100,
    days_back: int = 730,
) -> dict[str, list[int]]:

    ensure_membership_tiers(cur)
    users_data = []
    shared_password_hash = fake_bcrypt_hash()
    seq_idx = 1  

    # 1. Tạo danh sách Admins
    for i in range(1, num_admins + 1):
        created_at = random_datetime(days_back)
        users_data.append((
            f"admin{i}@shop.vn",
            True,
            random_vn_phone(index=seq_idx),
            shared_password_hash,
            f"Quản Trị Viên {i}",
            None,
            "admin",
            True,               
            created_at,
            created_at,         
            0,
        ))
        seq_idx += 1

    # 2. Tạo danh sách Users (5% bị khóa để test phân quyền)
    for i in range(1, num_users + 1):
        full_name = fake.name()
        created_at = random_datetime(days_back)
        is_active = (i % 20 != 0)
        updated_at = created_at if is_active else random_after(created_at, min_hours=24, max_hours=720)

        users_data.append((
            random_email(full_name, index=seq_idx),
            True,
            random_vn_phone(index=seq_idx),
            shared_password_hash,
            full_name,
            f"https://i.pravatar.cc/150?u={seq_idx}" if i % 10 != 0 else None,
            "user",
            is_active,
            created_at,
            updated_at,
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
            is_active,
            created_at,
            updated_at,
            token_version
        )
        VALUES %s
    """, users_data)

    # Phân tách danh sách ID vừa tạo theo vai trò
    cur.execute("SELECT user_id, role, is_active, full_name, phone, created_at FROM users ORDER BY user_id")
    rows = cur.fetchall()
    admin_rows = [(r[0], r[5]) for r in rows if r[1] == "admin"]
    admin_ids = [r[0] for r in admin_rows]
    user_rows = [r for r in rows if r[1] == "user"]
    user_ids = [r[0] for r in user_rows if r[2]]  # Chỉ trả về user đang active để đặt đơn mới

    # 3. Sinh địa chỉ nhận hàng
    addr_data = []
    for uid, _, _, u_fullname, u_phone, _ in user_rows:
        for j in range(addresses_per_user):
            province, ward, street_address = random_vn_address()
            addr_data.append((
                uid,
                u_fullname if j == 0 else fake.name(),
                u_phone if j == 0 else random_vn_phone(),
                province,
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
            ward,
            street_address,
            is_default
        )
        VALUES %s
    """, addr_data)

    # 4. Sinh nhật ký quản trị (admin_logs)
    logs_data = []
    if admin_rows and num_admin_logs > 0:
        for _ in range(num_admin_logs):
            action, target_table, old_obj, new_obj = random.choice(ADMIN_LOG_TEMPLATES)
            chosen_admin_id, admin_created = random.choice(admin_rows)
            log_time = random_after(admin_created, min_hours=1, max_hours=720)
            logs_data.append((
                chosen_admin_id,
                action,
                target_table,
                random.randint(1, max(1, num_users)),
                json.dumps(old_obj, ensure_ascii=False),
                json.dumps(new_obj, ensure_ascii=False),
                log_time,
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
        f"Đã nạp {len(admin_ids)} admins, {len(user_rows)} users "
        f"({len(user_ids)} active), {len(addr_data)} addresses và {len(logs_data)} admin_logs."
    )
    return {"admin_ids": admin_ids, "user_ids": user_ids}