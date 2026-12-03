import os
from email.message import EmailMessage
from aiosmtplib import SMTP

from .. import config


async def send_otp_email(to_email: str, otp: str) -> bool:
    """Send OTP via Gmail. Returns True if sent, False otherwise."""
    if not config.SMTP_USER or not config.SMTP_PASSWORD:
        print(f"[otp] Skipping email (SMTP not configured). OTP: {otp}")
        return False

    msg = EmailMessage()
    msg["From"] = config.EMAIL_FROM
    msg["To"] = to_email
    msg["Subject"] = "SermonNotes Login Code"

    body = f"""Your SermonNotes login code is: {otp}

Valid for 10 minutes.
"""

    msg.set_content(body)

    try:
        async with SMTP(
            hostname=config.SMTP_HOST,
            port=config.SMTP_PORT,
            use_tls=True,
        ) as smtp:
            await smtp.login(config.SMTP_USER, config.SMTP_PASSWORD)
            await smtp.send_message(msg)
        print(f"[otp] Email sent to {to_email}")
        return True
    except Exception as e:
        print(f"[otp] Failed to send email: {e}")
        return False
