import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi import HTTPException

from app.core import security


class CurrentUserSecurityTests(unittest.TestCase):
    def setUp(self):
        self.credentials = SimpleNamespace(credentials="token")
        self.db = Mock()

    def test_inactive_user_returns_403(self):
        user = SimpleNamespace(
            is_active=False,
            token_version=3,
        )

        with (
            patch.object(security, "SECRET_KEY", "secret"),
            patch.object(
                security.jwt,
                "decode",
                return_value={"sub": "12", "token_version": 3},
            ),
            patch.object(
                security,
                "is_token_revoked",
                return_value=False,
            ),
            patch.object(
                security,
                "get_user_by_id",
                return_value=user,
            ),
        ):
            with self.assertRaises(HTTPException) as context:
                security.get_current_user(
                    credentials=self.credentials,
                    db=self.db,
                )

        self.assertEqual(context.exception.status_code, 403)
        self.assertEqual(context.exception.detail, "Tài khoản đã bị khóa")

    def test_active_user_is_returned(self):
        user = SimpleNamespace(
            is_active=True,
            token_version=3,
        )

        with (
            patch.object(security, "SECRET_KEY", "secret"),
            patch.object(
                security.jwt,
                "decode",
                return_value={"sub": "12", "token_version": 3},
            ),
            patch.object(
                security,
                "is_token_revoked",
                return_value=False,
            ),
            patch.object(
                security,
                "get_user_by_id",
                return_value=user,
            ),
        ):
            result = security.get_current_user(
                credentials=self.credentials,
                db=self.db,
            )

        self.assertIs(result, user)


if __name__ == "__main__":
    unittest.main()
