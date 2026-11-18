
from fastapi import APIRouter, Depends
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.core.security import bearer_scheme, get_current_user
from app.database import get_db

from app.schemas.user import (
    UserRegister,
    UserLogin,
    UserResponse,
    TokenResponse,
    EmailRequest
)

from app.services.auth_service import (
    register_user,
    login_user,
    logout_user,
    verify_email,
    resend_verification_email
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


# 1. Đăng ký tài khoản
@router.post("/register", response_model=UserResponse)
async def register(
    data: UserRegister,
    db: Session = Depends(get_db)
):
    return await register_user(db, data)


# 2. Xác thực email
@router.get("/verify-email")
def verify(
    token: str,
    db: Session = Depends(get_db)
):
    return verify_email(db, token)


# 3. Gửi lại email xác thực
@router.post("/resend-verification")
async def resend(
    data: EmailRequest,
    db: Session = Depends(get_db)
):
    return await resend_verification_email(db, data.email)


# 4. Đăng nhập
@router.post("/login", response_model=TokenResponse)
def login(
    data: UserLogin,
    db: Session = Depends(get_db)
):
    return login_user(db, data)


# 5. Đăng xuất
@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return logout_user(
        db,
        credentials.credentials,
        current_user
    )
