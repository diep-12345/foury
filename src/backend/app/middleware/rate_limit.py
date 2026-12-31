import re
import time
from collections import defaultdict
from dataclasses import dataclass

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse


LOGIN_PATH = "/api/auth/login"
CHAT_MESSAGE_PATH = re.compile(r"^/chat/sessions/[^/]+/messages$")
PRODUCT_VIEW_PATH = re.compile(r"^/api/products/[0-9]+/view$")
PRODUCT_INTENT_PATH = "/api/products/intents"


@dataclass
class RateLimitRule:
    limit: int
    window_seconds: int


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app):
        super().__init__(app)
        self.rules = {
            "login": RateLimitRule(limit=10, window_seconds=60),
            "chat": RateLimitRule(limit=30, window_seconds=60),
            "product_view": RateLimitRule(limit=30, window_seconds=60),
            "product_intent": RateLimitRule(limit=20, window_seconds=60),
        }
        self.requests: dict[tuple[str, str], list[float]] = defaultdict(list)

    @staticmethod
    def _client_key(request) -> str:
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            return forwarded_for.split(",", 1)[0].strip()
        return request.client.host if request.client else "unknown"

    def _rule_for(self, request):
        if request.method == "POST" and request.url.path == LOGIN_PATH:
            return "login"
        if request.method == "POST" and CHAT_MESSAGE_PATH.fullmatch(
            request.url.path
        ):
            return "chat"
        if request.method == "POST" and PRODUCT_VIEW_PATH.fullmatch(
            request.url.path
        ):
            return "product_view"
        if request.method == "POST" and request.url.path == PRODUCT_INTENT_PATH:
            return "product_intent"
        return None

    async def dispatch(self, request, call_next):
        rule_name = self._rule_for(request)
        if rule_name is None:
            return await call_next(request)

        rule = self.rules[rule_name]
        now = time.monotonic()
        key = (rule_name, self._client_key(request))
        timestamps = self.requests[key]
        cutoff = now - rule.window_seconds

        while timestamps and timestamps[0] <= cutoff:
            timestamps.pop(0)

        if len(timestamps) >= rule.limit:
            retry_after = max(
                1,
                int(rule.window_seconds - (now - timestamps[0])) + 1,
            )
            return JSONResponse(
                status_code=429,
                content={
                    "detail": (
                        "Bạn đã gửi quá nhiều yêu cầu. "
                        "Vui lòng thử lại sau."
                    )
                },
                headers={"Retry-After": str(retry_after)},
            )

        timestamps.append(now)
        return await call_next(request)
