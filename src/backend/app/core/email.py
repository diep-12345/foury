
import os

from email.message import EmailMessage
from aiosmtplib import send


async def send_verification_email(
    recipient: str,
    verification_url: str
):
    message = EmailMessage()

    message["From"] = os.getenv("MAIL_FROM")
    message["To"] = recipient
    message["Subject"] = "Xác thực tài khoản - Soléa"

    message.set_content(
        f"""
Xin chào!

Cảm ơn bạn đã đăng ký tài khoản tại Soléa.

Vui lòng nhấn vào đường link bên dưới để xác thực email:

{verification_url}

Link có hiệu lực trong 15 phút và chỉ được sử dụng một lần.

Nếu bạn không thực hiện đăng ký, vui lòng bỏ qua email này.

Trân trọng,
Soléa
"""
    )

    await send(
        message,
        hostname=os.getenv("MAIL_SERVER", "smtp.gmail.com"),
        port=int(os.getenv("MAIL_PORT", 587)),
        username=os.getenv("MAIL_USERNAME"),
        password=os.getenv("MAIL_PASSWORD"),
        start_tls=True
    )


async def send_password_reset_email(
    recipient: str,
    reset_url: str
):
    message = EmailMessage()

    message["From"] = os.getenv("MAIL_FROM")
    message["To"] = recipient
    message["Subject"] = "Khôi phục mật khẩu - Soléa"

    message.set_content(
        f"""
Xin chào!

Soléa nhận được yêu cầu khôi phục mật khẩu cho tài khoản của bạn.

Vui lòng nhấn vào đường link bên dưới để đặt lại mật khẩu:

{reset_url}

Link có hiệu lực trong 15 phút và chỉ được sử dụng một lần.

Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.

Trân trọng,
Soléa
"""
    )

    await send(
        message,
        hostname=os.getenv("MAIL_SERVER", "smtp.gmail.com"),
        port=int(os.getenv("MAIL_PORT", 587)),
        username=os.getenv("MAIL_USERNAME"),
        password=os.getenv("MAIL_PASSWORD"),
        start_tls=True
    )
