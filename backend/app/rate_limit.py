"""Cost defense: per-IP daily request cap, shared between the middleware (which spends
quota) and the routes (which report the remaining balance).

The counter deliberately lives in one module-level store rather than on the middleware
instance, so `GET /api/quota` and the analyze response can read the same numbers the
middleware enforces. In-memory and single-instance by design -- this is an MVP."""
import datetime
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from .config import settings

# 쿼터를 소모하는 경로. /api/quota는 조회만 하므로 여기에 넣지 않는다
# (넣으면 배지를 띄우는 것만으로 사용자의 무료 횟수가 깎인다).
_LIMITED_PATHS = {"/api/analyze"}


class QuotaStore:
    """{ip: (날짜, 사용 횟수)}. 날짜가 바뀌면 자동으로 0부터 다시 센다."""

    def __init__(self) -> None:
        self._store: dict[str, tuple[str, int]] = {}

    @staticmethod
    def _today() -> str:
        return datetime.date.today().isoformat()

    def used(self, ip: str) -> int:
        date, count = self._store.get(ip, (self._today(), 0))
        return count if date == self._today() else 0

    def remaining(self, ip: str) -> int:
        return max(0, settings.DAILY_LIMIT - self.used(ip))

    def consume(self, ip: str) -> bool:
        """한 번 사용 처리. 한도를 이미 다 썼으면 아무것도 쓰지 않고 False."""
        if self.remaining(ip) <= 0:
            return False
        self._store[ip] = (self._today(), self.used(ip) + 1)
        return True


quota_store = QuotaStore()


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


class DailyIpRateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.url.path not in _LIMITED_PATHS:
            return await call_next(request)

        ip = client_ip(request)
        if not quota_store.consume(ip):
            return JSONResponse(
                status_code=429,
                content={
                    "detail": f"오늘 무료 생성 횟수({settings.DAILY_LIMIT}회)를 모두 사용했습니다. 내일 다시 이용할 수 있어요.",
                    "remaining_quota": 0,
                    "daily_limit": settings.DAILY_LIMIT,
                },
            )

        return await call_next(request)
