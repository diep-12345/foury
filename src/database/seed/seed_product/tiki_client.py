# scripts/seed_products/tiki_client.py
import asyncio
import random
import httpx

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
    def __init__(self, proxy: str | None = None, min_delay=0.6, max_delay=1.4):
        self.proxy = proxy
        self.min_delay = min_delay
        self.max_delay = max_delay
        self._client = httpx.AsyncClient(
            headers=HEADERS,
            timeout=25,
            proxy=proxy,
            follow_redirects=True,
        )

    async def _sleep(self):
        await asyncio.sleep(random.uniform(self.min_delay, self.max_delay))

    async def get_json(self, url: str, params: dict, max_retries=3):
        """GET có retry exponential backoff cho 403/429/5xx."""
        for attempt in range(max_retries):
            try:
                r = await self._client.get(url, params=params)
                if r.status_code == 200:
                    return r.json()
                if r.status_code in (403, 429) or r.status_code >= 500:
                    await asyncio.sleep(2 ** attempt + random.random())
                    continue
                # 404 hoặc lỗi khác -> không retry
                return None
            except httpx.RequestError:
                await asyncio.sleep(2 ** attempt + random.random())
        return None

    async def close(self):
        await self._client.aclose()