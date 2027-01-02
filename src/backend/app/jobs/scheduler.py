import asyncio
import logging
from datetime import datetime, timedelta, timezone

from app.database import SessionLocal
from app.services.membership_service import review_membership_tiers

logger = logging.getLogger(__name__)

VN_TZ = timezone(timedelta(hours=7))

# Kiểm tra mỗi 6 giờ. Việc xét hạng an toàn khi gọi lặp lại:
# mỗi user chỉ được xét 1 lần/năm (last_tier_reviewed_at).
CHECK_INTERVAL_SECONDS = 6 * 60 * 60


def run_review_if_due():
    now = datetime.now(VN_TZ)

    if now.month != 1:
        return None

    db = SessionLocal()

    try:
        return review_membership_tiers(db, now)
    finally:
        db.close()


async def membership_review_loop():
    while True:
        try:
            result = await asyncio.to_thread(run_review_if_due)

            if result and result.get("reviewed_count"):
                logger.info("Tự động xét hạng thành viên: %s", result)

        except asyncio.CancelledError:
            raise

        except Exception:
            logger.exception("Lỗi khi tự động xét hạng thành viên.")

        await asyncio.sleep(CHECK_INTERVAL_SECONDS)