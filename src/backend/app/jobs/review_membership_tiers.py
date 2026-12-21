
import logging
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

from app.database import SessionLocal
from app.services.membership_service import review_membership_tiers


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s"
)

logger = logging.getLogger(__name__)


def main():
    db = SessionLocal()

    try:
        now = datetime.now(timezone(timedelta(hours=7)))

        if now.month != 1:
            logger.info("Không phải tháng 1, bỏ qua xét hạng.")
            return

        logger.info("Bắt đầu xét hạng thành viên.")

        result = review_membership_tiers(db)

        logger.info(
            "Kết quả xét hạng: %s",
            result
        )

    except HTTPException as exc:
        logger.error("Không thể xét hạng: %s", exc.detail)
        raise

    except Exception:
        logger.exception("Lỗi khi xét hạng thành viên.")
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()
