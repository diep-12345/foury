import unicodedata

from sqlalchemy import func


VIETNAMESE_ACCENT_CHARS = (
    "áàảãạăắằẳẵặâấầẩẫậđ"
    "éèẻẽẹêếềểễệ"
    "íìỉĩị"
    "óòỏõọôốồổỗộơớờởỡợ"
    "úùủũụưứừửữự"
    "ýỳỷỹỵ"
)
VIETNAMESE_ASCII_CHARS = (
    "a" * 17 + "d" + "e" * 11 + "i" * 5
    + "o" * 17 + "u" * 11 + "y" * 5
)


def normalize_search_text(value: str) -> str:
    normalized = unicodedata.normalize("NFD", value.lower())
    normalized = "".join(
        char for char in normalized
        if not unicodedata.combining(char)
    )
    return "".join(
        char for char in normalized.replace("đ", "d")
        if not char.isspace()
    )


def normalized_text_column(column):
    normalized = func.translate(
        func.lower(column),
        VIETNAMESE_ACCENT_CHARS,
        VIETNAMESE_ASCII_CHARS,
    )
    return func.regexp_replace(normalized, r"\s+", "", "g")


def escape_ilike_pattern(value: str) -> str:
    """Escape SQL ILIKE wildcard characters so they are matched literally."""
    return (
        value
        .replace("\\", "\\\\")
        .replace("%", "\\%")
        .replace("_", "\\_")
    )


def ilike_contains(column, value: str):
    escaped = escape_ilike_pattern(value)
    return normalized_text_column(column).ilike(
        f"%{escaped}%",
        escape="\\",
    )
