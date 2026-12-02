"""Hallucination control: every page/evidence pair the LLM returns is checked back
against the actual extracted PDF text before it reaches the client. A citation that
points at a nonexistent page, or whose evidence text cannot be found (near-verbatim) on
that page, is flagged verified=False rather than silently trusted."""
import re

_WS_RE = re.compile(r"\s+")


def _normalize(s: str) -> str:
    return _WS_RE.sub(" ", s).strip().lower()


def verify_citation(page: int, evidence: str, pages_by_no: dict[int, str]) -> bool:
    if page not in pages_by_no:
        return False
    page_text = _normalize(pages_by_no[page])
    ev = _normalize(evidence)
    if not ev:
        return False
    if ev in page_text:
        return True
    # fuzzy fallback: require most of the evidence's distinct words to appear on the page
    words = [w for w in ev.split(" ") if len(w) > 1]
    if not words:
        return False
    hits = sum(1 for w in set(words) if w in page_text)
    return hits / len(set(words)) >= 0.6
