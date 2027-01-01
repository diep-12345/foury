import unittest

from fastapi.testclient import TestClient

from app.main import app


class SecurityHeadersTests(unittest.TestCase):
    def test_frame_embedding_is_denied(self):
        response = TestClient(app).get("/")

        self.assertEqual(response.headers["x-frame-options"], "DENY")
        self.assertIn(
            "frame-ancestors 'none'",
            response.headers["content-security-policy"],
        )


if __name__ == "__main__":
    unittest.main()
