"""In-memory cache of rendered PDF page images, keyed by analysis session.

The frontend stores only the `session_id` (never image bytes) in localStorage, so a page
reload can still ask for the original slide. The cache is deliberately bounded and
process-local: restarting the server invalidates every session, and the API answers 404
so the UI can say the session expired."""
import uuid
from collections import OrderedDict

import fitz  # pymupdf

# 렌더 품질/용량 균형. 110 DPI면 슬라이드 1장이 대략 80~150KB.
RENDER_DPI = 110
# 세션 하나가 캐싱할 최대 페이지 수. 요약 대표 페이지만 담으므로 넉넉하다.
MAX_PAGES_PER_SESSION = 15
# 유지할 최근 세션 수. 초과하면 가장 오래 쓰인 세션부터 버린다.
MAX_SESSIONS = 20


class PageImageCache:
    def __init__(self, max_sessions: int = MAX_SESSIONS) -> None:
        self._max_sessions = max_sessions
        # {session_id: {page_num: jpeg_bytes}} — LRU 순서를 OrderedDict로 유지
        self._sessions: "OrderedDict[str, dict[int, bytes]]" = OrderedDict()

    def put(self, images: dict[int, bytes]) -> str:
        session_id = uuid.uuid4().hex
        self._sessions[session_id] = images
        self._sessions.move_to_end(session_id)
        while len(self._sessions) > self._max_sessions:
            self._sessions.popitem(last=False)
        return session_id

    def get(self, session_id: str, page_num: int) -> bytes | None:
        pages = self._sessions.get(session_id)
        if pages is None:
            return None
        # 조회된 세션은 최근 사용으로 갱신해 활성 세션이 먼저 밀려나지 않게 한다.
        self._sessions.move_to_end(session_id)
        return pages.get(page_num)

    def has_session(self, session_id: str) -> bool:
        return session_id in self._sessions

    def pages_of(self, session_id: str) -> list[int]:
        return sorted((self._sessions.get(session_id) or {}).keys())


page_image_cache = PageImageCache()


def render_pages(pdf_bytes: bytes, page_numbers: list[int]) -> dict[int, bytes]:
    """요청한 1-based 페이지들을 JPEG로 렌더링. 개별 페이지 실패는 건너뛴다
    (이미 성공한 분석 결과를 이미지 때문에 실패시키지 않는다)."""
    wanted = sorted(set(page_numbers))[:MAX_PAGES_PER_SESSION]
    if not wanted:
        return {}

    images: dict[int, bytes] = {}
    doc = None
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        for page_num in wanted:
            if page_num < 1 or page_num > doc.page_count:
                continue
            try:
                pix = doc.load_page(page_num - 1).get_pixmap(dpi=RENDER_DPI)
                images[page_num] = pix.tobytes("jpeg")
            except Exception:
                continue
    except Exception:
        return images
    finally:
        if doc is not None:
            try:
                doc.close()
            except Exception:
                pass
    return images
