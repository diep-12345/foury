import asyncio
import json
import random
from urllib.parse import unquote
from curl_cffi.requests import AsyncSession

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
    "Referer": "https://tiki.vn/",
}

class TikiClient:
    def __init__(self, proxy: str | None = None, min_delay=0.8, max_delay=1.6):
        self.proxy = proxy
        self.min_delay = min_delay
        self.max_delay = max_delay
        self._initialized = False
        self._client = AsyncSession(
            impersonate="chrome",
            headers=HEADERS,
            timeout=25,
            proxy=proxy,
        )
        
    # Khởi tạo cookie trang chủ Tiki
    async def _init_session(self):
        if self._initialized:
            return
        try:
            await self._client.get("https://tiki.vn/")
            tokens_cookie = self._client.cookies.get("TOKENS")
            if tokens_cookie:
                token_data = json.loads(unquote(tokens_cookie))
                guest_token = token_data.get("guest_token")
                if guest_token:
                    self._client.headers.update({"x-guest-token": guest_token})
            await asyncio.sleep(1.0)
        except Exception as e:
            print(f"Không khởi tạo được cookie trang chủ: {e}")
        self._initialized = True

    async def _sleep(self):
        await asyncio.sleep(random.uniform(self.min_delay, self.max_delay))

    # Gọi API và trả về JSON, với retry khi lỗi
    async def get_json(self, url: str, params: dict | None = None, max_retries=3):
        await self._init_session()

        for attempt in range(max_retries):
            try:
                r = await self._client.get(url, params=params)
                if r.status_code == 200:
                    return r.json()
                
                print(f"[HTTP {r.status_code}] Lỗi khi gọi {url} (lần {attempt + 1}/{max_retries})")
                if r.status_code in (403, 429) or r.status_code >= 500:
                    await asyncio.sleep(2 ** attempt + random.random())
                    continue
                return None
            except Exception as e:
                print(f"Request Error: {e} (lần {attempt + 1}/{max_retries})")
                await asyncio.sleep(2 ** attempt + random.random())
        return None

    async def close(self):
        await self._client.close()