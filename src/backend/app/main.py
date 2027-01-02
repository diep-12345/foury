from pathlib import Path
from fastapi.staticfiles import StaticFiles
import os

from fastapi import FastAPI, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi.middleware.cors import CORSMiddleware
from app.database import test_connection
from app.routers.auth import router as auth_router
from app.routers.users import router as users_router
from app.middleware.error_handler import register_exception_handlers
from app.middleware.rate_limit import RateLimitMiddleware
from app.routers import admin
from app.routers import reports
from app.routers import categories
from app.routers import products
from app.routers import product_interactions
from app.routers import recommendations
from app.routers import cart
from app.routers import reviews
from app.routers import blogs
from app.routers import chatbot
from app.routers import orders
from app.routers import addresses
from app.routers import returns
from app.routers import vouchers
from app.routers import upload
DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

cors_origins_env = os.getenv("CORS_ORIGINS", "")
cors_origins = [
    origin.strip()
    for origin in cors_origins_env.split(",")
    if origin.strip()
] or DEFAULT_CORS_ORIGINS

app = FastAPI(
    title="Foury API",
    description="Backend for Foury",
    version="1.0.0"
)

UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app.mount(
    "/uploads",
    StaticFiles(directory=UPLOAD_DIR),
    name="uploads"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RateLimitMiddleware)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Content-Security-Policy"] = (
            "frame-ancestors 'none';"
        )
        return response


app.add_middleware(SecurityHeadersMiddleware)

register_exception_handlers(app)
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(admin.router)
app.include_router(reports.router)
app.include_router(categories.router)
app.include_router(product_interactions.router)
app.include_router(products.router)
app.include_router(recommendations.router)
app.include_router(cart.router)
app.include_router(reviews.router)
app.include_router(blogs.router)
app.include_router(chatbot.router)
app.include_router(orders.router)
app.include_router(addresses.router)
app.include_router(returns.router)
app.include_router(vouchers.router)
app.include_router(upload.router)
@app.get("/")
def home():
    return {"message": "Foury API is running!"}

@app.get("/health/db")
def check_database():
    try:
        test_connection()
        return {
            "status": "success",
            "message": "Connected to PostgreSQL!"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))