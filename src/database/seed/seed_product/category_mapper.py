
TIKI_CATEGORY_IDS = {
    "Áo": [
        (933, "ao-thun-nu"),
        (934, "ao-so-mi-nu"),
        (935, "ao-kieu-nu"),
    ],
    "Quần": [
        (27600, "quan-nu"),
    ],
    "Chân váy": [
        (5404, "chan-vay-nu"),
    ],
    "Đầm - Váy liền": [
        (941, "dam-vay-lien"),
    ],
}

KEYWORD_TO_LOCAL = [
    ("chân váy", "Chân váy"),
    ("đầm",     "Đầm - Váy liền"),
    ("quần",    "Quần"),
    ("áo",      "Áo"),
]

def map_category_name(tiki_category_name: str) -> str | None:
    name = (tiki_category_name or "").lower()
    for kw, local in KEYWORD_TO_LOCAL:
        if kw in name:
            return local
    return None