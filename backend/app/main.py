from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .rate_limit import DailyIpRateLimitMiddleware
from .pdf_utils import extract_pages, PdfExtractionError
from .chunking import chunk_pages
from .retrieval import select_context_chunks
from .llm import generate_summary_and_questions
from .verify import verify_citation
from .schemas import AnalyzeResponse, SummaryPoint, QuestionItem

app = FastAPI(title="PDF Quiz RAG MVP", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(DailyIpRateLimitMiddleware)

MAX_UPLOAD_BYTES = int(settings.MAX_UPLOAD_MB * 1024 * 1024)


@app.get("/health")
async def health():
    return {"status": "ok", "mock_mode": settings.MOCK_MODE, "llm_provider": settings.LLM_PROVIDER}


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
async def analyze(file: UploadFile = File(...)):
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
    for s in raw.get("summary", []):
        try:
            page = int(s.get("page"))
        except (TypeError, ValueError):
            continue
        evidence = str(s.get("evidence", ""))
        verified = verify_citation(page, evidence, pages_by_no)
        summary_items.append(
            SummaryPoint(point=str(s.get("point", "")), page=page, evidence=evidence, verified=verified)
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

    return AnalyzeResponse(
        filename=filename,
        page_count=len(pages),
        summary=summary_items,
        questions=question_items,
        mock_mode=settings.MOCK_MODE,
    )
