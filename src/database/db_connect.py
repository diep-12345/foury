import os
from dotenv import load_dotenv, find_dotenv
import psycopg2

# Nạp thông tin từ .env
load_dotenv(find_dotenv())

DB_CONFIG = {
    "dbname": os.getenv("DB_NAME"),
    "user": os.getenv("DB_USER"),
    "password": os.getenv("DB_PASSWORD"),
    "host": os.getenv("DB_HOST", "localhost"),
    "port": os.getenv("DB_PORT", "15432"),
}

def get_connection():
    return psycopg2.connect(**DB_CONFIG)