
import asyncio
import os
from pathlib import Path

from dotenv import load_dotenv

# Nạp file .env ở thư mục gốc repository
load_dotenv(
    dotenv_path=Path(__file__).resolve().parents[3] / ".env"
)

from app.core.email import send_verification_email


async def main():
    keys = [
        "MAIL_USERNAME",
        "MAIL_PASSWORD",
        "MAIL_FROM",
        "MAIL_SERVER",
        "MAIL_PORT"
    ]

    print("Kiểm tra cấu hình:")
    for key in keys:
        value = os.getenv(key)
        print(f"{key}: {'Đã có' if value else 'CHƯA CÓ'}")

    recipient = os.getenv("MAIL_USERNAME")

    try:
        await send_verification_email(
            recipient=recipient,
            verification_url="http://localhost:5173/verify-email?token=test123"
        )
        print("Gui email thanh cong!")

    except Exception as e:
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    asyncio.run(main())
