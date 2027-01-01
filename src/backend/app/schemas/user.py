
import re

from pydantic import BaseModel, EmailStr, Field, field_validator


# ==============================
# 1. VALIDATE SỐ ĐIỆN THOẠI
# ==============================

def validate_vietnam_phone(phone: str) -> str:
    # Kiểm tra định dạng số điện thoại di động Việt Nam
    pattern = r"^(03|05|07|08|09)\d{8}$"

    if not re.fullmatch(pattern, phone):
        raise ValueError("Số điện thoại không đúng định dạng")

    # Không chấp nhận số điện thoại gồm toàn một chữ số
    if len(set(phone)) == 1:
        raise ValueError("Số điện thoại không hợp lệ")

    # Không chấp nhận một số mẫu thường dùng để nhập thử
    invalid_numbers = {
        "0123456789",
        "1234567890",
        "0987654321",
        "0000000000",
    }

    if phone in invalid_numbers:
        raise ValueError("Vui lòng nhập số điện thoại hợp lệ")

    return phone


# ==============================
# 2. VALIDATE MẬT KHẨU
# ==============================

def validate_password(password: str) -> str:
    # Ít nhất 8 ký tự
    if len(password) < 8:
        raise ValueError("Mật khẩu phải có ít nhất 8 ký tự")

    # Phải có ít nhất một chữ thường
    if not re.search(r"[a-z]", password):
        raise ValueError("Mật khẩu phải có ít nhất một chữ thường")

    # Phải có ít nhất một chữ in hoa
    if not re.search(r"[A-Z]", password):
        raise ValueError("Mật khẩu phải có ít nhất một chữ in hoa")

    # Phải có ít nhất một chữ số
    if not re.search(r"\d", password):
        raise ValueError("Mật khẩu phải có ít nhất một chữ số")

    # Phải có ít nhất một ký tự đặc biệt
    if not re.search(r"[^a-zA-Z0-9]", password):
        raise ValueError("Mật khẩu phải có ít nhất một ký tự đặc biệt")

    # Không cho phép các chuỗi số dễ đoán
    weak_sequences = {
        "12345", "23456", "34567", "45678",
        "56789", "67890", "54321", "65432",
        "76543", "87654", "98765", "09876"
    }

    if any(sequence in password for sequence in weak_sequences):
        raise ValueError("Mật khẩu không được chứa chuỗi số dễ đoán")

    # Không cho phép 5 ký tự giống nhau liên tiếp
    if re.search(r"(.)\1{4,}", password):
        raise ValueError(
            "Mật khẩu không được chứa 5 ký tự giống nhau liên tiếp"
        )

    return password


# ==============================
# 3. ĐĂNG KÝ
# ==============================

class UserRegister(BaseModel):
    email: EmailStr
    phone: str
    password: str
    full_name: str = Field(min_length=2, max_length=100)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value):
        return validate_vietnam_phone(value)

    @field_validator("password")
    @classmethod
    def check_password(cls, value):
        return validate_password(value)


# ==============================
# 4. EMAIL
# ==============================

class EmailRequest(BaseModel):
    email: EmailStr


# ==============================
# 5. ĐĂNG NHẬP
# ==============================

class UserLogin(BaseModel):
    email: EmailStr
    password: str


# ==============================
# 6. THÔNG TIN NGƯỜI DÙNG
# ==============================

class UserResponse(BaseModel):
    user_id: int
    email: str
    phone: str
    full_name: str
    role: str
    avatar_url: str | None = None
    is_active: bool = True
    tier_id: int | None = None
    tier_code: str | None = None
    tier_name: str | None = None
    tier_level: int | None = None
    total_spent: float = 0
    completed_orders_count: int = 0
    order_count: int = 0

    model_config = {"from_attributes": True}


# ==============================
# 7. TOKEN
# ==============================

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    role: str


# ==============================
# 8. CẬP NHẬT THÔNG TIN
# ==============================

class UserUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    phone: str
    avatar_url: str | None = None

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value):
        return validate_vietnam_phone(value)


# ==============================
# 9. ĐỔI MẬT KHẨU
# ==============================

class PasswordChange(BaseModel):
    old_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, value):
        return validate_password(value)


# ==============================
# 10. PHÂN QUYỀN NGƯỜI DÙNG
# ==============================

class UserRoleUpdate(BaseModel):
    role: str = Field(pattern="^(user|admin)$")


class UserStatusUpdate(BaseModel):
    is_active: bool
