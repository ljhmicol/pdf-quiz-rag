"""피드백/대기리스트/운영 통계. QuotaStore와 같은 이유로 메모리 전용, 단일 프로세스
전용 MVP 저장소다 (재시작하면 사라지고, Fly 머신이 여러 대면 머신별로 따로 쌓인다)."""
import datetime
import json
import logging

logger = logging.getLogger("examlens.admin")

_MAX_ITEMS = 100


def _now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


class FeedbackStore:
    def __init__(self) -> None:
        self._items: list[dict] = []

    def add(self, satisfaction: str, message: str) -> dict:
        item = {"satisfaction": satisfaction, "message": message, "created_at": _now_iso()}
        self._items.append(item)
        del self._items[:-_MAX_ITEMS]
        logger.info(json.dumps({"event": "feedback", **item}, ensure_ascii=False))
        return item

    def recent(self) -> list[dict]:
        return list(reversed(self._items))


class WaitlistStore:
    def __init__(self) -> None:
        self._items: list[dict] = []

    def add(self, contact: str) -> dict:
        item = {"contact": contact, "created_at": _now_iso()}
        self._items.append(item)
        del self._items[:-_MAX_ITEMS]
        logger.info(json.dumps({"event": "waitlist", **item}, ensure_ascii=False))
        return item

    def recent(self) -> list[dict]:
        return list(reversed(self._items))


class StatsStore:
    """오늘 하루치 분석 성공/에러/고유 IP. 날짜가 바뀌면 자동으로 0부터 다시 센다."""

    def __init__(self) -> None:
        self._date = self._today()
        self._analyze_count = 0
        self._error_count = 0
        self._unique_ips: set[str] = set()

    @staticmethod
    def _today() -> str:
        return datetime.date.today().isoformat()

    def _roll_if_new_day(self) -> None:
        today = self._today()
        if today != self._date:
            self._date = today
            self._analyze_count = 0
            self._error_count = 0
            self._unique_ips = set()

    def record_analyze_attempt(self, ip: str, status_code: int) -> None:
        self._roll_if_new_day()
        self._unique_ips.add(ip)
        if status_code < 400:
            self._analyze_count += 1
        else:
            self._error_count += 1

    def snapshot(self) -> dict:
        self._roll_if_new_day()
        return {
            "date": self._date,
            "analyze_count": self._analyze_count,
            "unique_ip_count": len(self._unique_ips),
            "error_count": self._error_count,
        }


feedback_store = FeedbackStore()
waitlist_store = WaitlistStore()
stats_store = StatsStore()


async def notify_discord(satisfaction: str, message: str) -> None:
    """선택 기능: DISCORD_WEBHOOK_URL이 설정된 경우에만 보낸다.
    실패하거나 느려도 피드백 제출 자체를 막으면 안 되므로 항상 삼킨다."""
    from .config import settings

    if not settings.DISCORD_WEBHOOK_URL:
        return

    import httpx

    label = "👍 좋아요" if satisfaction == "good" else "👎 아쉬워요"
    content = f"**[ExamLens 피드백] {label}**\n{message or '(내용 없음)'}"
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            await client.post(settings.DISCORD_WEBHOOK_URL, json={"content": content})
    except Exception:
        logger.warning("discord webhook send failed", exc_info=True)
