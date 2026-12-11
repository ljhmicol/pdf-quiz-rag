"""LLM abstraction: Gemini / OpenAI over plain httpx REST calls (no vendor SDK), plus a
deterministic MOCK_MODE generator so the full pipeline (and the frontend) can be
exercised with zero API keys."""
import json
import re
import httpx
from .config import settings

SYSTEM_INSTRUCTION = (
    "너는 대학생 전공 강의록을 분석하는 RAG 학습 도우미다. "
    "주어진 컨텍스트(각 조각 앞에 [p.N] 형식의 페이지 번호가 붙어 있다)만 근거로 사용해 "
    "주제별 벼락치기 노트와 예상 문제를 생성하라. "
    "컨텍스트에 없는 내용은 절대 만들어내지 마라(hallucination 금지). "
    "반드시 아래 JSON 스키마만 출력하라. 다른 설명, 마크다운, 코드블록 기호는 출력하지 마라.\n\n"
    "{\n"
    '  "summaries": [ {"topic": "주제명", "page_start": 11, "page_end": 12, '
    '"key_points": ["상세 불릿 1", "상세 불릿 2", "상세 불릿 3"], '
    '"exam_tip": "출제 포인트 한 줄", "diagram": "graph TD\\n  A[\\"...\\"] --> B[\\"...\\"]" 또는 null, '
    '"evidence": "page_start 페이지 원문에서 그대로 가져온 구절"} , ... (4~6개) ],\n'
    '  "questions": [ {"type": "mcq|ox|short", "question": "...", "options": ["...","...","...","..."] (mcq만, 아니면 null), '
    '"answer": "...", "explanation": "...", "page": 1, "evidence": "원문 근거 구절"} , ... (정확히 10개, 유형을 섞어서) ]\n'
    "}\n\n"
    "page / page_start / page_end 값은 반드시 컨텍스트에 실제로 등장한 [p.N] 중 하나여야 한다. "
    "evidence는 해당 페이지 원문에서 그대로 가져온 짧은 구절이어야 한다.\n\n"
    "다음 규칙을 반드시 지켜라:\n"
    "1) 컨텍스트는 문서 전체(초반~후반)에서 구간별로 고르게 추출되었다. summaries와 questions도 "
    "특정 한두 페이지에 몰리지 않고, 가능한 한 서로 다른 페이지/구간에 걸쳐 분산되도록 구성하라.\n"
    "2) 표지, 목차/차례, 학습 목표, 참고문헌/References, 감사 인사 같은 안내성 내용만으로는 "
    "요약이나 문제를 만들지 마라. 실제 개념을 설명하는 본문 내용만 사용하라.\n"
    "3) questions 10개는 반드시 서로 다른 개념/주제에서 출제하라. 같은 개념을 OX와 서술형처럼 "
    "여러 유형으로 중복 출제하지 마라. 각 문제는 서로 겹치지 않는 고유한 개념을 다뤄야 한다.\n"
    "4) type이 'short'(서술형)인 문제는 단순 용어 암기형(예: '~의 이름을 쓰시오', '~은 무엇인가')이 "
    "아니라, 원리·동작 과정·차이점·장단점 중 하나를 2~3문장으로 설명하도록 요구하는 "
    "대학 시험 수준의 서술형 문제여야 한다. answer도 그 수준에 맞는 2~3문장 모범답안으로 작성하라.\n"
    "5) summaries는 PDF 전체 내용을 4~6개의 핵심 주제로 묶은 '시험 직전 벼락치기 노트'다. "
    "각 주제의 key_points는 3~4개이며, 한 줄 정의 나열이 아니라 개념의 원리·동작 과정·"
    "다른 개념과의 비교·장단점까지 담은 상세한 불릿이어야 한다. "
    "exam_tip은 시험에 자주 나오는 출제 포인트나 학생이 헷갈리기 쉬운 함정을 한 줄로 집어준다.\n"
    "6) diagram은 흐름, 비교, 계층 구조, 알고리즘 동작 과정처럼 '그림으로 그리면 이해가 쉬운' "
    "주제 2~3개에만 Mermaid 코드로 채우고, 그림이 어울리지 않는 주제는 반드시 null로 둬라. "
    "Mermaid 문법 규칙(어기면 렌더링이 실패한다):\n"
    "   - 'graph TD' 또는 'flowchart LR' 중 하나로만 시작한다.\n"
    '   - 모든 노드 텍스트는 반드시 큰따옴표로 감싼다: A["텍스트"] 형태. '
    "A[텍스트]처럼 따옴표 없이 쓰지 마라.\n"
    "   - 노드 텍스트 안에 괄호 ( ), 중괄호, 대괄호, 세미콜론, 따옴표, 줄바꿈을 넣지 마라.\n"
    "   - 노드 id는 A, B, C 같은 알파벳만 쓴다. 한글 id를 쓰지 마라.\n"
    "   - 화살표는 --> 와 -->|\"라벨\"| 만 쓴다.\n"
    "   - style, classDef, click, subgraph 같은 부가 문법은 쓰지 마라.\n"
    "   - 노드는 3~6개로 간단하게 유지한다.\n"
    "7) 수학/과학 수식·기호는 코딩 표기나 한글 음독 대신 반드시 읽기 쉬운 유니코드 수학 기호로 "
    "작성하라. 예: ax2 -> ax², >= -> ≥, <= -> ≤, != -> ≠, 루트 m -> √m, "
    "알파 <= x <= 베타 -> α ≤ x ≤ β. 위첨자(²³), 그리스 문자(α β γ θ π), 비교/연산 기호(≥ ≤ ≠ ± × ÷)는 "
    "전부 유니코드 문자 그대로 출력하고, 아스키 근사 표기나 LaTeX 문법(^2, \\\\alpha, \\\\geq 등)은 쓰지 마라."
)


# 프롬프트로 지시해도 모델이 ^2 / >= / '알파' / '루트 m' 같은 코딩식·한글 음독
# 표기를 계속 내보내므로, 파싱 직후 문자열을 훑어 유니코드 기호로 정리한다.
_SYMBOL_REPLACEMENTS = (
    (">=", "≥"),
    ("<=", "≤"),
    ("!=", "≠"),
)

_SUPERSCRIPT = str.maketrans("0123456789n", "⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ")

# x^2, x^{2}, x^10, x^n -> x², x², x¹⁰, xⁿ. 중괄호와 여러 자리 지수까지 받는다.
_CARET_EXPONENT_PATTERN = re.compile(r"\^\{?(\d+|n)\}?")

# x**2 -> x². 앞에 피연산자가 있을 때만 바꿔서, 마크다운 강조(**2단원**)는 건드리지 않는다.
_STAR_EXPONENT_PATTERN = re.compile(r"(?<=[A-Za-z0-9)])\*\*(\d+|n)")

# '루트 m', '루트2' -> '√m', '√2'. 뒤에 수식 피연산자가 올 때만 바꾼다.
_ROOT_PATTERN = re.compile(r"루트\s*([a-zA-Z0-9(αβγ])")

# '알파벳', '알파고'처럼 수식과 무관한 일반 단어는 건드리지 않는다.
_ALPHA_PATTERN = re.compile(r"알파(?!벳|고)")

# '베타 테스트', '베타버전', '베타 버전'도 마찬가지로 제외한다.
_BETA_PATTERN = re.compile(r"베타(?!\s*(?:테스트|버전))")

# 원본 PDF에서 ² / ³가 일반 숫자로 추출되면 LLM도 캐럿(^) 없이 'ax2', 'b2',
# '(α + β)2'처럼 그대로 베껴 쓴다. 이 경우를 잡기 위한 보강 규칙이다.
# 바로 앞 글자가 소문자 알파벳/그리스 문자/닫는 괄호일 때만 -- 'Q2'(대문자),
# 'p.2'(마침표) 같은 번호 표기는 건드리지 않는다.
# 바로 뒤에 글자가 더 이어지면 제외 -- 'B2B'처럼 숫자 뒤에 알파벳이 오면
# 지수가 아니라 약어이므로 그대로 둔다. 'Q2', 'p.2', '2b'', '2αβ'는 모두
# 앞/뒤 조건 중 하나 이상에 걸려 치환되지 않는다.
_BARE_EXPONENT_PATTERN = re.compile(r"(?<=[a-zα-ωΑ-Ω)])([23])(?![0-9A-Za-zα-ωΑ-Ω])")


def _to_superscript(match: re.Match) -> str:
    return match.group(1).translate(_SUPERSCRIPT)


def _normalize_math_text(text: str) -> str:
    for old, new in _SYMBOL_REPLACEMENTS:
        text = text.replace(old, new)
    text = _CARET_EXPONENT_PATTERN.sub(_to_superscript, text)
    text = _STAR_EXPONENT_PATTERN.sub(_to_superscript, text)
    text = _ALPHA_PATTERN.sub("α", text)
    text = _BETA_PATTERN.sub("β", text)
    text = _BARE_EXPONENT_PATTERN.sub(_to_superscript, text)
    text = _ROOT_PATTERN.sub(r"√\1", text)
    return text


def normalize_math_symbols(value):
    """dict/list/str를 재귀적으로 훑어 모든 문자열 값의 수식 표기를 정리한다.
    문자열이 아닌 값(페이지 번호, None 등)은 그대로 둔다."""
    if isinstance(value, str):
        return _normalize_math_text(value)
    if isinstance(value, list):
        return [normalize_math_symbols(v) for v in value]
    if isinstance(value, dict):
        return {k: normalize_math_symbols(v) for k, v in value.items()}
    return value


def build_context_block(chunks: list[dict]) -> str:
    parts = []
    for c in chunks:
        parts.append(f"[p.{c['page']}]\n{c['text']}")
    return "\n\n---\n\n".join(parts)


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.lower().startswith("json"):
            text = text[4:]
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise ValueError("JSON object not found in LLM response")
    candidate = text[start : end + 1]
    return json.loads(candidate)


async def _call_gemini(prompt: str) -> str:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
        "generationConfig": {"temperature": 0.3, "responseMimeType": "application/json"},
    }
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(url, json=payload)
        resp.raise_for_status()
        data = resp.json()
    return data["candidates"][0]["content"]["parts"][0]["text"]


async def _call_openai(prompt: str) -> str:
    url = "https://api.openai.com/v1/chat/completions"
    headers = {"Authorization": f"Bearer {settings.OPENAI_API_KEY}"}
    payload = {
        "model": settings.OPENAI_MODEL,
        "temperature": 0.3,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": SYSTEM_INSTRUCTION},
            {"role": "user", "content": prompt},
        ],
    }
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
    return data["choices"][0]["message"]["content"]


def _mock_generate(chunks: list[dict]) -> dict:
    """Deterministic fake output built straight from the real chunks, so MOCK_MODE still
    exercises real page numbers / evidence text / the verification step."""
    usable = [c for c in chunks if len(c["text"]) > 10] or chunks

    # 주제 수는 4~5개. 각 주제는 연속한 청크 두 개를 묶어 페이지 범위를 만든다.
    # diagram은 일부러 일부만 채워서(나머지는 null) 프론트엔드의 렌더링 경로와
    # null 분기를 MOCK_MODE에서도 둘 다 타게 한다.
    mock_diagrams = [
        'graph TD\n  A["입력 데이터"] --> B["전처리"]\n  B --> C["알고리즘 적용"]\n  C --> D["결과 출력"]',
        None,
        'flowchart LR\n  A["방법 A"] -->|"장점"| B["빠른 속도"]\n  A -->|"단점"| C["많은 메모리"]\n  D["방법 B"] -->|"장점"| E["적은 메모리"]',
        None,
        None,
    ]

    summaries = []
    n_topics = min(5, max(1, len(usable) // 2)) if len(usable) >= 2 else 1
    for t in range(n_topics):
        first = usable[min(t * 2, len(usable) - 1)]
        second = usable[min(t * 2 + 1, len(usable) - 1)]
        snippet = first["text"][:40].strip().replace("\n", " ")
        page_start = min(first["page"], second["page"])
        page_end = max(first["page"], second["page"])
        summaries.append(
            {
                "topic": f"(MOCK) 주제 {t + 1}: {snippet}",
                "page_start": page_start,
                "page_end": page_end,
                "key_points": [
                    f"(MOCK) 핵심 개념: {first['text'][:70].strip()}",
                    f"(MOCK) 원리와 동작 과정: {second['text'][:70].strip()}",
                    "(MOCK) 비교/장단점: 실제 모드에서는 LLM이 다른 개념과의 차이와 트레이드오프를 설명합니다.",
                ],
                "exam_tip": f"(MOCK) p.{page_start}~{page_end} 범위에서 정의와 복잡도를 바꿔 묻는 함정이 자주 나옵니다.",
                "diagram": mock_diagrams[t % len(mock_diagrams)],
                "evidence": first["text"][:80].strip(),
            }
        )

    types = ["mcq", "ox", "short"] * 4
    questions = []
    for i in range(10):
        c = usable[i % len(usable)]
        qtype = types[i]
        ev = c["text"][:70].strip()
        base = {
            "type": qtype,
            "page": c["page"],
            "evidence": ev,
        }
        if qtype == "mcq":
            base.update(
                question=f"(MOCK) p.{c['page']} 내용 중 다음 설명과 가장 관련 있는 것은?",
                options=["관련 있음 (정답)", "관련 없음 A", "관련 없음 B", "관련 없음 C"],
                answer="관련 있음 (정답)",
                explanation=f"p.{c['page']}의 원문 근거에 따라 해당 보기가 정답이다.",
            )
        elif qtype == "ox":
            base.update(
                question=f"(MOCK) p.{c['page']}에 따르면 위 근거 내용은 본문과 일치한다. (O/X)",
                options=None,
                answer="O",
                explanation=f"p.{c['page']} 원문에서 그대로 확인되는 내용이다.",
            )
        else:
            base.update(
                question=f"(MOCK) p.{c['page']}에서 다루는 핵심 개념을 서술하라.",
                options=None,
                answer=f"{ev[:30]}... (핵심 개념 서술)",
                explanation=f"p.{c['page']} 원문 근거를 바탕으로 서술형 정답을 구성한다.",
            )
        questions.append(base)
    return {"summaries": summaries, "questions": questions}


async def generate_summary_and_questions(chunks: list[dict]) -> dict:
    if settings.MOCK_MODE:
        return normalize_math_symbols(_mock_generate(chunks))

    context = build_context_block(chunks)
    prompt = (
        f"다음은 강의록 PDF에서 추출한 컨텍스트다.\n\n{context}\n\n"
        "위 컨텍스트만 근거로 주제별 벼락치기 노트 4~6개와 예상 문제 10개(객관식/OX/서술형 섞어서)를 "
        "앞서 안내한 JSON 스키마로만 출력하라."
    )

    async def _call():
        if settings.LLM_PROVIDER == "openai":
            if not settings.OPENAI_API_KEY:
                raise RuntimeError("OPENAI_API_KEY가 설정되지 않았습니다.")
            return await _call_openai(prompt)
        if not settings.GEMINI_API_KEY:
            raise RuntimeError("GEMINI_API_KEY가 설정되지 않았습니다.")
        return await _call_gemini(prompt)

    last_err = None
    for attempt in range(2):
        try:
            raw = await _call()
            return normalize_math_symbols(_extract_json(raw))
        except Exception as e:  # retry once on parse/transient failure
            last_err = e
            continue
    raise RuntimeError(f"LLM 응답을 처리하지 못했습니다: {last_err}")
