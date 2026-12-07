import asyncio
import json
import random
from urllib.parse import unquote
from curl_cffi.requests import AsyncSession

BASE_HEADERS = {
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
    "Referer": "https://tiki.vn/",
    "Sec-Fetch-Dest": "empty",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "same-origin",
    "x-source": "local",
}

class TikiClient:
    def __init__(self, proxy: str | None = None, min_delay: float = 1.2, max_delay: float = 2.5):
        self.proxy = proxy
        self.min_delay = min_delay
        self.max_delay = max_delay
        self._initialized = False
        self._client = self._new_session()

    def _new_session(self) -> AsyncSession:
        return AsyncSession(
            impersonate="chrome",
            headers=dict(BASE_HEADERS),
            timeout=25,
            proxy=self.proxy,
        )
        
    # Khởi tạo cookie trang chủ Tiki
    async def _init_session(self, force: bool = False):
        if self._initialized and not force:
            return
        if force:
            await self._client.close()
            self._client = self._new_session()

        try:
            await self._client.get("https://tiki.vn/")
            tokens_cookie = self._client.cookies.get("TOKENS")
            if tokens_cookie:
                token_data = json.loads(unquote(tokens_cookie))
                guest_token = token_data.get("guest_token")
                if guest_token:
                    self._client.headers.update({"x-guest-token": guest_token})
            await asyncio.sleep(random.uniform(1.0, 1.8))
        except Exception as e:
            print(f"Không khởi tạo được cookie trang chủ: {e}")
        self._initialized = True

    async def _sleep(self):
        await asyncio.sleep(random.uniform(self.min_delay, self.max_delay))

    # Gọi API và trả về JSON, với retry khi lỗi
    async def get_json(
        self,
        url: str,
        params: dict | None = None,
        referer: str | None = None,
        max_retries: int = 3,
    ):
        await self._init_session()
        req_headers = {"Referer": referer} if referer else None

        for attempt in range(max_retries):
            try:
                r = await self._client.get(url, params=params, headers=req_headers)
                if r.status_code == 200:
                    return r.json()

                print(f"[HTTP {r.status_code}] Lỗi khi gọi {url} (lần {attempt + 1}/{max_retries})")
                if r.status_code in (403, 429) or r.status_code >= 500:
                    await asyncio.sleep(2 ** attempt + random.uniform(1.0, 2.0))
                    await self._init_session(force=True)
                    continue
                return None
            except Exception as e:
                print(f"Request Error: {e} (lần {attempt + 1}/{max_retries})")
                await asyncio.sleep(2 ** attempt + random.random())
        return None

    async def close(self):
        await self._client.close()