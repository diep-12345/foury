
import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.database import test_connection
from app.routers.auth import router as auth_router
from app.routers.users import router as users_router
from app.middleware.error_handler import register_exception_handlers
from app.routers import admin
from app.routers import categories
from app.routers import products
from app.routers import cart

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
    title="Soléa API",
    description="Backend for Soléa",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(admin.router)
app.include_router(categories.router)
app.include_router(products.router)
app.include_router(cart.router)

@app.get("/")
def home():
    return {"message": "Soléa API is running!"}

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