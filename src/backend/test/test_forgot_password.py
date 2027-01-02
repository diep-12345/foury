import os
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi import HTTPException

from app.services import auth_service


class ForgotPasswordTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.db = Mock()
        self.user = SimpleNamespace(
            user_id=123,
            email="user@example.com",
        )

        self.count_requests_patch = patch.object(
            auth_service.reset_repo,
            "count_recent_reset_requests",
            return_value=0,
        )
        self.create_request_patch = patch.object(
            auth_service.reset_repo,
            "create_password_reset_request",
        )
        self.invalidate_tokens_patch = patch.object(
            auth_service.reset_repo,
            "invalidate_old_password_reset_tokens",
        )
        self.get_user_patch = patch.object(
            auth_service,
            "get_user_by_email",
            return_value=self.user,
        )

        self.count_requests_patch.start()
        self.create_request_patch.start()
        self.invalidate_tokens_patch.start()
        self.get_user_patch.start()

    def tearDown(self):
        self.get_user_patch.stop()
        self.invalidate_tokens_patch.stop()
        self.create_request_patch.stop()
        self.count_requests_patch.stop()

    async def test_smtp_failure_returns_503(self):
        with (
            patch.dict(
                os.environ,
                {
                    "FRONTEND_RESET_PASSWORD_URL":
                        "http://localhost:5173/reset-password",
                },
            ),
            patch.object(
                auth_service,
                "send_password_reset_email",
                side_effect=RuntimeError("smtp failure"),
            ),
        ):
            with self.assertRaises(HTTPException) as context:
                await auth_service.forgot_password(
                    self.db,
                    " Test@Example.COM ",
                )

        self.assertEqual(context.exception.status_code, 503)
        self.assertEqual(
            auth_service.reset_repo.invalidate_old_password_reset_tokens.call_count,
            2,
        )
        self.db.commit.assert_called()

    async def test_missing_reset_url_returns_500(self):
        with patch.dict(
            os.environ,
            {"FRONTEND_RESET_PASSWORD_URL": ""},
        ):
            with self.assertRaises(HTTPException) as context:
                await auth_service.forgot_password(
                    self.db,
                    " Test@Example.COM ",
                )

        self.assertEqual(context.exception.status_code, 500)
        self.assertEqual(
            auth_service.reset_repo.invalidate_old_password_reset_tokens.call_count,
            2,
        )

    async def test_successful_send_returns_generic_message(self):
        with (
            patch.dict(
                os.environ,
                {
                    "FRONTEND_RESET_PASSWORD_URL":
                        "http://localhost:5173/reset-password",
                },
            ),
            patch.object(
                auth_service,
                "send_password_reset_email",
            ) as send_email,
        ):
            result = await auth_service.forgot_password(
                self.db,
                " Test@Example.COM ",
            )

        self.assertIn("Nếu email được đăng ký", result["message"])
        send_email.assert_awaited_once()
        self.assertEqual(
            send_email.await_args.kwargs["recipient"],
            "user@example.com",
        )


if __name__ == "__main__":
    unittest.main()
