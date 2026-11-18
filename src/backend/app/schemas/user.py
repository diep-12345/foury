
import re

from pydantic import BaseModel, EmailStr, Field, field_validator


def validate_vietnam_phone(phone: str) -> str:
    # Kiểm tra định dạng số điện thoại di động Việt Nam
    pattern = r"^(03|05|07|08|09)\d{8}$"

    if not re.fullmatch(pattern, phone):
        raise ValueError(
            "Số điện thoại không đúng định dạng"
        )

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


class UserRegister(BaseModel):
    email: EmailStr
    phone: str

    password: str = Field(min_length=8)
    full_name: str = Field(min_length=2, max_length=100)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value):
        return validate_vietnam_phone(value)

class EmailRequest(BaseModel):
    email: EmailStr

class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    user_id: int
    email: str
    phone: str
    full_name: str
    role: str
    avatar_url: str | None = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    role: str


class UserUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    phone: str
    avatar_url: str | None = None

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value):
        return validate_vietnam_phone(value)


class PasswordChange(BaseModel):
    old_password: str
    new_password: str = Field(min_length=8)

class UserRoleUpdate(BaseModel):
    role: str = Field(pattern="^(user|admin)$")