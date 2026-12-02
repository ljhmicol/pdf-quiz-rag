"""Server-side safety net for LLM-generated Mermaid code.

The frontend already fails soft (it hides a diagram that will not render), but rejecting
obviously-broken or out-of-contract code here means the browser never even tries, and the
`diagram` field keeps a narrow, predictable shape."""
import re

_ALLOWED_HEADERS = ("graph td", "graph lr", "graph bt", "graph rl", "flowchart td", "flowchart lr")
# 프롬프트에서 금지한 부가 문법. 하나라도 있으면 통째로 버린다.
_BANNED = ("style ", "classdef", "class ", "click ", "subgraph", "linkstyle", "%%{")
_MAX_LINES = 20


def sanitize_mermaid(raw) -> str | None:
    """렌더링 가능성이 희박한 코드는 None으로 떨어뜨린다. 통과한 코드는 원문 그대로 반환."""
    if not raw or not isinstance(raw, str):
        return None

    code = raw.strip()
    # LLM이 ```mermaid 펜스를 붙여 보내는 경우가 있어 벗겨준다.
    if code.startswith("```"):
        code = re.sub(r"^```[a-zA-Z]*\s*", "", code)
        code = re.sub(r"```\s*$", "", code).strip()
    if not code:
        return None

    lines = [ln for ln in (l.rstrip() for l in code.splitlines()) if ln.strip()]
    if len(lines) < 2 or len(lines) > _MAX_LINES:
        return None

    header = lines[0].strip().lower()
    if not any(header.startswith(h) for h in _ALLOWED_HEADERS):
        return None

    lowered = code.lower()
    if any(b in lowered for b in _BANNED):
        return None

    # 노드 라벨은 반드시 큰따옴표로 감싸도록 요구했다. A[텍스트] 처럼 따옴표 없는
    # 라벨은 괄호/특수문자에서 파싱 에러를 내므로 거른다.
    if re.search(r"[\[\(]\s*(?!\")[^\"\]\)]*[\]\)]", "\n".join(lines[1:])):
        return None

    return "\n".join(lines)
