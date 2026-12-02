"""Cost defense: simple in-memory per-IP daily request cap. Resets at local-date change.
Not distributed/persistent by design -- this is a single-instance MVP."""
import datetime
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from .config import settings

_LIMITED_PATHS = {"/api/analyze"}


class DailyIpRateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app):
        super().__init__(app)
        self._store: dict[str, tuple[str, int]] = {}

    async def dispatch(self, request: Request, call_next):
        if request.url.path not in _LIMITED_PATHS:
            return await call_next(request)

        ip = request.client.host if request.client else "unknown"
        today = datetime.date.today().isoformat()
        date, count = self._store.get(ip, (today, 0))
        if date != today:
            date, count = today, 0

        if count >= settings.DAILY_LIMIT_PER_IP:
            return JSONResponse(
                status_code=429,
                content={
                    "detail": f"하루 요청 한도({settings.DAILY_LIMIT_PER_IP}회)를 초과했습니다. 내일 다시 시도해주세요."
                },
            )

        self._store[ip] = (date, count + 1)
        return await call_next(request)
