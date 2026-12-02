"""Page-aware chunking: never merges text across pages, so every chunk keeps a single
trustworthy page number for citation. Long pages are split into ~CHUNK_SIZE pieces with
overlap; short pages stay whole."""

CHUNK_SIZE = 800
CHUNK_OVERLAP = 120

# 요약/문제 출제 대상에서 제외할 안내성 페이지(표지, 목차, 학습 목표, 참고문헌 등) 판별.
MIN_CONTENT_CHARS = 40
_BOILERPLATE_MAX_CHARS = 400
_BOILERPLATE_KEYWORDS = [
    "목차", "차례", "학습목표", "학습 목표", "학습개요", "학습 개요",
    "contents", "table of contents", "agenda", "outline",
    "references", "bibliography", "참고문헌", "참고 문헌",
    "감사합니다", "thank you", "q&a", "질문",
]


def is_boilerplate_page(text: str) -> bool:
    """텍스트가 너무 짧거나(표지/구분 슬라이드), 목차/학습목표/참고문헌 같은 키워드가
    페이지 앞부분을 차지하면서 전체 분량도 짧으면 안내성 페이지로 간주해 제외한다.
    본문 중간에 "References" 등을 인용만 하는 긴 페이지는 걸러지지 않도록
    키워드 매치와 짧은 분량 조건을 함께 요구한다."""
    stripped = text.strip()
    if len(stripped) < MIN_CONTENT_CHARS:
        return True
    if len(stripped) >= _BOILERPLATE_MAX_CHARS:
        return False
    head = stripped[:250].lower()
    return any(kw in head for kw in _BOILERPLATE_KEYWORDS)


def chunk_pages(pages: list[dict]) -> list[dict]:
    chunks = []
    for p in pages:
        text = p["text"]
        page_no = p["page"]
        if not text or is_boilerplate_page(text):
            continue
        if len(text) <= CHUNK_SIZE:
            chunks.append({"page": page_no, "text": text})
            continue
        start = 0
        while start < len(text):
            end = min(start + CHUNK_SIZE, len(text))
            piece = text[start:end].strip()
            if piece:
                chunks.append({"page": page_no, "text": piece})
            if end == len(text):
                break
            start = end - CHUNK_OVERLAP
    return chunks
