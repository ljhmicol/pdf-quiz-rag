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

    # 하루 무료 생성 횟수(IP 기준). 0이면 무제한 -- 학원별 단독 납품(B2B) 배포나
    # 시연 녹화에서는 이 한도가 의미 없으므로 0으로 두고 미들웨어가 통째로 우회한다.
    # 새 이름은 DAILY_LIMIT이고, 이전 이름인 DAILY_LIMIT_PER_IP도 하위 호환으로 인정한다.
    DAILY_LIMIT: int = int(os.getenv("DAILY_LIMIT") or os.getenv("DAILY_LIMIT_PER_IP") or "3")
    MAX_CHUNKS_IN_CONTEXT: int = int(os.getenv("MAX_CHUNKS_IN_CONTEXT", "12"))
    NUM_PAGE_BUCKETS: int = int(os.getenv("NUM_PAGE_BUCKETS", "6"))
    ALLOWED_ORIGINS: list[str] = [
        o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()
    ]
    # Vercel은 푸시마다 프리뷰 도메인이 새로 생기므로, 고정 목록만으로는 프리뷰가 CORS에
    # 막힌다. 프리뷰도 허용하려면 정규식을 지정한다 (예: https://.*\.vercel\.app).
    ALLOWED_ORIGIN_REGEX: str | None = os.getenv("ALLOWED_ORIGIN_REGEX", "").strip() or None

    # 프록시(Fly.io) 뒤에서만 클라이언트 IP 헤더를 신뢰한다. 로컬에서는 꺼 두어야
    # 누구나 X-Forwarded-For를 위조해 요청 한도를 우회하는 일을 막을 수 있다.
    TRUST_PROXY: bool = _bool("TRUST_PROXY", default=False)

    # 비워두면 기능이 꺼진다: 피드백이 와도 디스코드 알림을 보내지 않는다.
    DISCORD_WEBHOOK_URL: str = os.getenv("DISCORD_WEBHOOK_URL", "").strip()

    # 비워두면 /api/admin/stats 자체를 404로 막는다 (빈 문자열끼리 비교해 통과하는 사고 방지).
    ADMIN_SECRET: str = os.getenv("ADMIN_SECRET", "").strip()


settings = Settings()
