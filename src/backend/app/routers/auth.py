
from fastapi import APIRouter, Depends
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.core.security import bearer_scheme, get_current_user
from app.database import get_db
from app.schemas.user import (
    UserRegister,
    UserLogin,
    UserResponse,
    TokenResponse
)
from app.services.auth_service import (
    register_user,
    login_user,
    logout_user
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


# 1. Đăng ký tài khoản
@router.post("/register", response_model=UserResponse)
def register(
    data: UserRegister,
    db: Session = Depends(get_db)
):
    return register_user(db, data)


# 2. Đăng nhập
@router.post("/login", response_model=TokenResponse)
def login(
    data: UserLogin,
    db: Session = Depends(get_db)
):
    return login_user(db, data)


# 3. Đăng xuất
@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(
        bearer_scheme
    ),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return logout_user(
        db,
        credentials.credentials,
        current_user
    )
