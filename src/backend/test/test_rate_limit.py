import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.middleware.rate_limit import RateLimitMiddleware


class RateLimitTests(unittest.TestCase):
    def test_login_is_limited_with_429(self):
        app = FastAPI()
        app.add_middleware(RateLimitMiddleware)

        @app.post("/api/auth/login")
        def login():
            return {"ok": True}

        client = TestClient(app)

        for _ in range(10):
            response = client.post("/api/auth/login")
            self.assertEqual(response.status_code, 200)

        response = client.post("/api/auth/login")
        self.assertEqual(response.status_code, 429)
        self.assertIn("Retry-After", response.headers)

    def test_chat_message_is_limited_with_429(self):
        app = FastAPI()
        app.add_middleware(RateLimitMiddleware)

        @app.post("/chat/sessions/1/messages")
        def send_message():
            return {"ok": True}

        client = TestClient(app)

        for _ in range(30):
            response = client.post("/chat/sessions/1/messages")
            self.assertEqual(response.status_code, 200)

        response = client.post("/chat/sessions/1/messages")
        self.assertEqual(response.status_code, 429)


if __name__ == "__main__":
    unittest.main()
