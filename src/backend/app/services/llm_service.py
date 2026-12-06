
import os
import requests


class LLMService:
    def __init__(self):
        self.timeout = 30

        self.providers = [
            {
                "name": "Groq",
                "url": "https://api.groq.com/openai/v1/chat/completions",
                "key": os.getenv("GROQ_API_KEY"),
                "model": os.getenv(
                    "GROQ_MODEL",
                    "llama-3.3-70b-versatile"
                ),
                "type": "openai"
            },
            {
                "name": "Gemini",
                "url": (
                    "https://generativelanguage.googleapis.com/"
                    "v1beta/openai/chat/completions"
                ),
                "key": os.getenv("GEMINI_API_KEY"),
                "model": os.getenv(
                    "GEMINI_MODEL",
                    "gemini-2.5-flash"
                ),
                "type": "openai"
            },
            {
                "name": "OpenRouter",
                "url": "https://openrouter.ai/api/v1/chat/completions",
                "key": os.getenv("OPENROUTER_API_KEY"),
                "model": os.getenv(
                    "OPENROUTER_MODEL",
                    "openai/gpt-4o-mini"
                ),
                "type": "openai"
            }
        ]

    def _call_provider(
        self,
        provider: dict,
        messages: list,
        system_prompt: str
    ) -> str:

        headers = {
            "Authorization": f"Bearer {provider['key']}",
            "Content-Type": "application/json"
        }

        if provider["name"] == "OpenRouter":
            headers["HTTP-Referer"] = "https://solea.local"
            headers["X-Title"] = "Solea Fashion Assistant"

        formatted_messages = [
            {
                "role": "system",
                "content": system_prompt
            }
        ]

        for message in messages:
            role = message.get("role")
            content = message.get("content", "")

            if role not in ("user", "assistant"):
                continue

            # Gemini/OpenAI-compatible API thường yêu cầu
            # lịch sử hội thoại bắt đầu bằng tin nhắn user.
            formatted_messages.append({
                "role": role,
                "content": content
            })

        # Loại bỏ các tin nhắn assistant đứng đầu lịch sử.
        while (
            len(formatted_messages) > 1
            and formatted_messages[1]["role"] == "assistant"
        ):
            formatted_messages.pop(1)

        if len(formatted_messages) == 1:
            raise ValueError("Không có nội dung người dùng để gửi AI")

        payload = {
            "model": provider["model"],
            "messages": formatted_messages,
            "temperature": 0.7,
            "max_tokens": 1000
        }

        response = requests.post(
            provider["url"],
            headers=headers,
            json=payload,
            timeout=self.timeout
        )

        response.raise_for_status()

        result = response.json()

        content = (
            result.get("choices", [{}])[0]
            .get("message", {})
            .get("content")
        )

        if not isinstance(content, str) or not content.strip():
            raise ValueError("AI không trả về nội dung hợp lệ")

        return content.strip()

    def generate(
        self,
        messages: list,
        system_prompt: str = "Bạn là trợ lý AI hữu ích."
    ) -> str:

        errors = []

        for provider in self.providers:
            if not provider["key"]:
                continue

            try:
                print(f"[LLM] Đang thử nhà cung cấp: {provider['name']}")

                result = self._call_provider(
                    provider=provider,
                    messages=messages,
                    system_prompt=system_prompt
                )

                print(f"[LLM] Sử dụng thành công: {provider['name']}")

                return result

            except requests.RequestException as error:
                print(
                    f"[LLM] {provider['name']} gặp lỗi kết nối/API: "
                    f"{type(error).__name__}"
                )
                errors.append(provider["name"])

            except (ValueError, KeyError, IndexError) as error:
                print(
                    f"[LLM] {provider['name']} trả về dữ liệu không hợp lệ: "
                    f"{type(error).__name__}"
                )
                errors.append(provider["name"])

        if not any(provider["key"] for provider in self.providers):
            raise RuntimeError("Chưa cấu hình API key cho nhà cung cấp AI")

        raise RuntimeError(
            "Tất cả nhà cung cấp AI đều không khả dụng"
        )


llm_service = LLMService()
