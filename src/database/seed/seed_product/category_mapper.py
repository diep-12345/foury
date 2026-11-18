
TIKI_CATEGORY_IDS = {
    "Áo":       [933, 934, 935], 
    "Quần":     [27600],   
    "Chân váy": [5404],           
    "Đầm - Váy liền": [941],              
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