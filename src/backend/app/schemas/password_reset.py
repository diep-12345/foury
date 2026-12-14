
from pydantic import BaseModel, EmailStr, Field


# Dữ liệu yêu cầu khôi phục mật khẩu
class ForgotPasswordRequest(BaseModel):
    email: EmailStr


# Dữ liệu đặt lại mật khẩu
class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=20)
    new_password: str = Field(min_length=8)


# Phản hồi chung
class PasswordResetResponse(BaseModel):
    message: str
