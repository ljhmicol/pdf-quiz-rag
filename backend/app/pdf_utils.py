"""PDF text extraction, page metadata kept intact."""
import fitz  # pymupdf


class PdfExtractionError(Exception):
    pass


def extract_pages(pdf_bytes: bytes) -> list[dict]:
    """Return [{"page": 1-based int, "text": str}, ...]. Raises PdfExtractionError on failure."""
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as e:
        raise PdfExtractionError(f"PDF를 열 수 없습니다. 파일이 손상되었거나 PDF 형식이 아닙니다: {e}")

    if doc.page_count == 0:
        doc.close()
        raise PdfExtractionError("PDF에 페이지가 없습니다.")

    pages = []
    total_chars = 0
    for i in range(doc.page_count):
        try:
            page = doc.load_page(i)
            text = page.get_text("text") or ""
        except Exception:
            text = ""
        text = text.strip()
        total_chars += len(text)
        pages.append({"page": i + 1, "text": text})
    doc.close()

    if total_chars < 20:
        raise PdfExtractionError(
            "PDF에서 텍스트를 추출할 수 없습니다. 스캔 이미지로만 구성된 PDF일 수 있습니다 (OCR 미지원)."
        )
    return pages
