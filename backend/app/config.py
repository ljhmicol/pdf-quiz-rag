import os
from dotenv import load_dotenv

load_dotenv()


def _bool(name: str, default: bool = False) -> bool:
    v = os.getenv(name)
    if v is None:
        return default
    return v.strip().lower() in ("1", "true", "yes", "on")


class Settings:
    LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "").strip()

    # MOCK_MODE=true/false는 명시적 강제값. MOCK_MODE=auto(기본값)면 선택된
    # LLM_PROVIDER의 API 키가 비어있을 때만 자동으로 mock으로 동작한다.
    # -> ".env에 API 키만 넣으면 바로 실행된다"는 요구를 코드가 그대로 만족한다.
    _mock_raw: str = os.getenv("MOCK_MODE", "auto").strip().lower()
    if _mock_raw in ("auto", ""):
        MOCK_MODE: bool = not (
            (LLM_PROVIDER == "openai" and OPENAI_API_KEY) or (LLM_PROVIDER != "openai" and GEMINI_API_KEY)
        )
    else:
        MOCK_MODE: bool = _mock_raw in ("1", "true", "yes", "on")

    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    MAX_UPLOAD_MB: float = float(os.getenv("MAX_UPLOAD_MB", "10"))

    # 하루 무료 생성 횟수(IP 기준). 새 이름은 DAILY_LIMIT이고, 이전 이름인
    # DAILY_LIMIT_PER_IP도 하위 호환으로 계속 인정한다.
    DAILY_LIMIT: int = int(os.getenv("DAILY_LIMIT") or os.getenv("DAILY_LIMIT_PER_IP") or "3")
    MAX_CHUNKS_IN_CONTEXT: int = int(os.getenv("MAX_CHUNKS_IN_CONTEXT", "12"))
    NUM_PAGE_BUCKETS: int = int(os.getenv("NUM_PAGE_BUCKETS", "6"))
    ALLOWED_ORIGINS: list[str] = [
        o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()
    ]


settings = Settings()
