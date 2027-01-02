import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi import HTTPException

from app.services import auth_service


class LoginLockTests(unittest.TestCase):
    def test_fifth_wrong_password_locks_account(self):
        user = SimpleNamespace(
            email="test@example.com",
            password_hash="hash",
            failed_login_attempts=4,
            login_locked_until=None,
            is_email_verified=True,
            token_version=0,
            role="user",
            user_id=1,
        )
        db = Mock()

        with (
            patch.object(auth_service, "get_user_by_email", return_value=user),
            patch.object(auth_service.password_hash, "verify", return_value=False),
        ):
            with self.assertRaises(HTTPException) as context:
                auth_service.login_user(
                    db,
                    SimpleNamespace(email=user.email, password="wrong"),
                )

        self.assertEqual(context.exception.status_code, 423)
        self.assertEqual(user.failed_login_attempts, 5)
        self.assertIsNotNone(user.login_locked_until)
        db.commit.assert_called_once()

    def test_locked_account_cannot_login_before_expiry(self):
        user = SimpleNamespace(
            email="test@example.com",
            password_hash="hash",
            failed_login_attempts=5,
            login_locked_until=datetime.now(timezone.utc) + timedelta(minutes=10),
        )
        db = Mock()

        with patch.object(auth_service, "get_user_by_email", return_value=user):
            with self.assertRaises(HTTPException) as context:
                auth_service.login_user(
                    db,
                    SimpleNamespace(email=user.email, password="any"),
                )

        self.assertEqual(context.exception.status_code, 423)


if __name__ == "__main__":
    unittest.main()
