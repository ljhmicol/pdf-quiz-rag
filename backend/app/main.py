import secrets

from fastapi import FastAPI, UploadFile, File, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from .admin_store import feedback_store, waitlist_store, stats_store, notify_discord
from .config import settings
from .page_images import page_image_cache, render_pages
from .rate_limit import DailyIpRateLimitMiddleware, quota_store, client_ip
from .pdf_utils import extract_pages, PdfExtractionError
from .chunking import chunk_pages
from .retrieval import select_context_chunks
from .llm import generate_summary_and_questions
from .verify import verify_citation
from .mermaid import sanitize_mermaid
from .schemas import (
    AnalyzeResponse,
    SummaryTopic,
    QuestionItem,
    QuotaResponse,
    FeedbackRequest,
    WaitlistRequest,
    AdminStatsResponse,
)

app = FastAPI(title="PDF Quiz RAG MVP", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_origin_regex=settings.ALLOWED_ORIGIN_REGEX,
    # 이 API는 쿠키나 인증 헤더를 쓰지 않는다. credentials를 켜 두면 브라우저가
    # ALLOWED_ORIGINS="*" 조합을 거부해 버리므로 꺼 두는 쪽이 안전하다.
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(DailyIpRateLimitMiddleware)

MAX_UPLOAD_BYTES = int(settings.MAX_UPLOAD_MB * 1024 * 1024)


@app.get("/health")
async def health():
    return {"status": "ok", "mock_mode": settings.MOCK_MODE, "llm_provider": settings.LLM_PROVIDER}


@app.get("/api/quota", response_model=QuotaResponse)
async def quota(request: Request):
    """남은 무료 생성 횟수 조회. 조회 자체는 쿼터를 소모하지 않는다."""
    ip = client_ip(request)
    return QuotaResponse(
        remaining_quota=quota_store.remaining(ip),
        daily_limit=settings.DAILY_LIMIT,
        used=quota_store.used(ip),
    )


@app.get("/api/sessions/{session_id}/pages/{page_num}")
async def session_page_image(session_id: str, page_num: int):
    """분석 당시 캐싱해둔 원본 슬라이드 JPEG. 쿼터를 소모하지 않는다.

    StreamingResponse가 아니라 평범한 Response로 돌려준다 -- BaseHTTPMiddleware가
    스트리밍 본문을 버퍼링하면서 깨뜨리는 문제를 피하기 위함이다."""
    jpeg = page_image_cache.get(session_id, page_num)
    if jpeg is None:
        if not page_image_cache.has_session(session_id):
            raise HTTPException(
                status_code=404, detail="세션이 만료되어 원본 슬라이드를 볼 수 없습니다."
            )
        raise HTTPException(status_code=404, detail="해당 페이지의 원본 슬라이드가 없습니다.")

    return Response(
        content=jpeg,
        media_type="image/jpeg",
        headers={"Cache-Control": "private, max-age=3600"},
    )


@app.post("/api/feedback")
async def submit_feedback(payload: FeedbackRequest):
    """쿼터를 소모하지 않는다 (의견 제출이 무료 생성 횟수를 깎으면 안 된다)."""
    item = feedback_store.add(payload.satisfaction, payload.message.strip())
    await notify_discord(payload.satisfaction, payload.message.strip())
    return {"ok": True, "created_at": item["created_at"]}


@app.post("/api/waitlist")
async def submit_waitlist(payload: WaitlistRequest):
    item = waitlist_store.add(payload.contact.strip())
    return {"ok": True, "created_at": item["created_at"]}


@app.get("/api/admin/stats", response_model=AdminStatsResponse)
async def admin_stats(request: Request):
    """X-Admin-Key가 ADMIN_SECRET과 일치할 때만 응답한다.
    ADMIN_SECRET이 비어있으면(미설정) 무조건 404 -- 빈 문자열끼리 비교해 통과하는
    사고를 막기 위함. 키가 틀렸을 때도 401이 아니라 404라, 엔드포인트 존재 여부를
    외부에 노출하지 않는다."""
    provided = request.headers.get("x-admin-key", "")
    if not settings.ADMIN_SECRET or not secrets.compare_digest(provided, settings.ADMIN_SECRET):
        raise HTTPException(status_code=404)

    snap = stats_store.snapshot()
    return AdminStatsResponse(
        **snap,
        feedback=feedback_store.recent(),
        waitlist=waitlist_store.recent(),
    )


async def _read_upload_limited(file: UploadFile) -> bytes:
    chunks = []
    total = 0
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"파일이 너무 큽니다. 최대 {settings.MAX_UPLOAD_MB}MB까지 업로드할 수 있습니다.",
            )
        chunks.append(chunk)
    return b"".join(chunks)


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze(request: Request, file: UploadFile = File(...)):
    filename = file.filename or "upload.pdf"
    content_type_ok = (file.content_type or "").lower() in ("application/pdf", "application/x-pdf")
    ext_ok = filename.lower().endswith(".pdf")
    if not (content_type_ok or ext_ok):
        raise HTTPException(status_code=400, detail="PDF 파일만 업로드할 수 있습니다.")

    pdf_bytes = await _read_upload_limited(file)
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="빈 파일입니다.")
    if not ext_ok and not pdf_bytes[:5].startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="PDF 파일만 업로드할 수 있습니다.")

    try:
        pages = extract_pages(pdf_bytes)
    except PdfExtractionError as e:
        raise HTTPException(status_code=422, detail=str(e))

    pages_by_no = {p["page"]: p["text"] for p in pages}
    chunks = chunk_pages(pages)
    if not chunks:
        raise HTTPException(status_code=422, detail="PDF에서 분석 가능한 텍스트를 찾지 못했습니다.")

    context_chunks = select_context_chunks(chunks, settings.MAX_CHUNKS_IN_CONTEXT, settings.NUM_PAGE_BUCKETS)

    try:
        raw = await generate_summary_and_questions(context_chunks)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"문제 생성 중 오류가 발생했습니다: {e}")

    summary_items = []
    for s in raw.get("summaries", []):
        try:
            page_start = int(s.get("page_start"))
            page_end = int(s.get("page_end", page_start))
        except (TypeError, ValueError):
            continue
        if page_end < page_start:
            page_start, page_end = page_end, page_start

        key_points = [str(k).strip() for k in (s.get("key_points") or []) if str(k).strip()]
        if not key_points:
            continue

        evidence = str(s.get("evidence", ""))
        # 요약 카드도 문제와 동일하게 근거를 원문과 대조한다. 주제는 범위를 가지므로
        # page_start~page_end 중 한 페이지에서라도 근거가 확인되면 verified로 본다.
        verified = any(
            verify_citation(p, evidence, pages_by_no) for p in range(page_start, page_end + 1)
        )
        pages_label = f"p.{page_start}" if page_start == page_end else f"p.{page_start}~{page_end}"

        summary_items.append(
            SummaryTopic(
                topic=str(s.get("topic", "")).strip() or f"주제 ({pages_label})",
                pages=pages_label,
                page_start=page_start,
                page_end=page_end,
                key_points=key_points,
                exam_tip=str(s.get("exam_tip", "")).strip(),
                diagram=sanitize_mermaid(s.get("diagram")),
                evidence=evidence,
                verified=verified,
            )
        )

    question_items = []
    for q in raw.get("questions", []):
        try:
            page = int(q.get("page"))
        except (TypeError, ValueError):
            continue
        evidence = str(q.get("evidence", ""))
        verified = verify_citation(page, evidence, pages_by_no)
        qtype = q.get("type") if q.get("type") in ("mcq", "ox", "short") else "short"
        question_items.append(
            QuestionItem(
                type=qtype,
                question=str(q.get("question", "")),
                options=q.get("options"),
                answer=str(q.get("answer", "")),
                explanation=str(q.get("explanation", "")),
                page=page,
                evidence=evidence,
                verified=verified,
            )
        )

    if not question_items:
        raise HTTPException(status_code=502, detail="생성된 문제가 없습니다. 다시 시도해주세요.")

    # 요약 카드가 참조하는 페이지만 이미지로 렌더링해 세션 캐시에 넣는다.
    # pdf_bytes는 이 핸들러를 벗어나면 사라지므로 반드시 여기서 처리해야 한다.
    wanted_pages = sorted({p for s in summary_items for p in range(s.page_start, s.page_end + 1)})
    images = render_pages(pdf_bytes, wanted_pages)
    session_id = page_image_cache.put(images)

    return AnalyzeResponse(
        filename=filename,
        page_count=len(pages),
        summaries=summary_items,
        questions=question_items,
        mock_mode=settings.MOCK_MODE,
        remaining_quota=quota_store.remaining(client_ip(request)),
        daily_limit=settings.DAILY_LIMIT,
        session_id=session_id,
        preview_pages=sorted(images.keys()),
    )
