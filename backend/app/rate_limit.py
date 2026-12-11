"""Cost defense: per-IP daily request cap, shared between the middleware (which reserves
and settles quota) and the routes (which report the remaining balance).

Quota is reserved when the request arrives and refunded unless the response is a success,
so a failed generation never costs the user one of their few daily runs. Reserving up
front (rather than charging at the end) keeps concurrent requests from all passing the
limit check and overspending the LLM budget.

The counter deliberately lives in one module-level store rather than on the middleware
instance, so `GET /api/quota` and the analyze response can read the same numbers the
middleware enforces. In-memory and single-instance by design -- this is an MVP."""
import datetime
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from .admin_store import stats_store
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
        """한 번 사용 처리(예약). 한도를 이미 다 썼으면 아무것도 쓰지 않고 False."""
        if self.remaining(ip) <= 0:
            return False
        self._store[ip] = (self._today(), self.used(ip) + 1)
        return True

    def refund(self, ip: str) -> None:
        """예약했던 1회를 되돌린다. 생성에 실패한 요청은 무료 횟수를 깎지 않는다.
        날짜가 바뀐 뒤의 환불은 그날 카운터를 음수로 만들지 않도록 무시한다."""
        date, count = self._store.get(ip, (self._today(), 0))
        if date != self._today() or count <= 0:
            return
        self._store[ip] = (date, count - 1)


quota_store = QuotaStore()


def client_ip(request: Request) -> str:
    """요청자의 실제 IP.

    프록시 뒤(Fly.io)에서는 TCP 피어가 항상 프록시라서 그대로 쓰면 모든 사용자가
    한 바구니를 공유해 버린다. 그렇다고 헤더를 무조건 믿으면 반대로 누구나
    X-Forwarded-For를 위조해 IP당 한도를 무한히 늘릴 수 있다. 그래서
    settings.TRUST_PROXY가 켜져 있을 때만 헤더를 본다.

    X-Forwarded-For는 '클라이언트가 보낸 값 + 프록시가 덧붙인 실제 피어' 형태라
    맨 앞이 아니라 **맨 뒤** 항목을 쓴다. 앞쪽은 전부 위조 가능한 값이다.
    Fly-Client-IP는 Fly가 직접 채우는 단일 값이라 더 안전해서 우선한다."""
    peer = request.client.host if request.client else "unknown"
    if not settings.TRUST_PROXY:
        return peer

    fly_ip = (request.headers.get("fly-client-ip") or "").strip()
    if fly_ip:
        return fly_ip

    xff = request.headers.get("x-forwarded-for") or ""
    parts = [p.strip() for p in xff.split(",") if p.strip()]
    if parts:
        return parts[-1]

    return peer


class DailyIpRateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.url.path not in _LIMITED_PATHS:
            return await call_next(request)

        ip = client_ip(request)

        # DAILY_LIMIT=0은 "무제한"을 뜻한다. 학원별 단독 납품(B2B) 배포나 시연
        # 녹화에서는 쿼터 자체가 의미 없으므로 예약/환불 없이 그대로 통과시킨다.
        # 통계(분석 성공/에러 수)는 여전히 기록한다.
        if settings.DAILY_LIMIT <= 0:
            response = await call_next(request)
            stats_store.record_analyze_attempt(ip, response.status_code)
            return response

        # 들어올 때 1회를 '예약'한다. 요청 처리 중에 차감이 끝나 있어야 동시에 들어온
        # 요청들이 한도 검사를 모두 통과해 LLM을 초과 호출하는 일을 막을 수 있다.
        if not quota_store.consume(ip):
            stats_store.record_analyze_attempt(ip, 429)
            return JSONResponse(
                status_code=429,
                content={
                    "detail": f"오늘 무료 생성 횟수({settings.DAILY_LIMIT}회)를 모두 사용했습니다. 내일 다시 이용할 수 있어요.",
                    "remaining_quota": 0,
                    "daily_limit": settings.DAILY_LIMIT,
                },
            )

        try:
            response = await call_next(request)
        except Exception:
            # 핸들러가 터진 경우에도 사용자의 무료 횟수를 깎지 않는다.
            quota_store.refund(ip)
            stats_store.record_analyze_attempt(ip, 500)
            raise

        # 생성에 성공한 요청만 무료 횟수를 소모한다. LLM 오류(502)는 물론,
        # 잘못된 파일 형식(400)·용량 초과(413)·텍스트 추출 실패(422)처럼
        # 애초에 LLM을 부르지도 않은 실패도 모두 환불한다.
        if response.status_code >= 400:
            quota_store.refund(ip)

        stats_store.record_analyze_attempt(ip, response.status_code)
        return response
