from typing import Literal, Optional
from pydantic import BaseModel, Field


class SummaryTopic(BaseModel):
    """주제별 벼락치기 노트 한 장. page_start/page_end는 검증·정렬용 정수이고,
    pages는 프론트엔드가 그대로 쓰는 표시용 문자열("p.11~12")이다."""

    topic: str = Field(..., description="주제명")
    pages: str = Field(..., description="표시용 페이지 범위 (예: p.11~12)")
    page_start: int = Field(..., description="주제 시작 페이지 (1-based)")
    page_end: int = Field(..., description="주제 종료 페이지 (1-based)")
    key_points: list[str] = Field(..., description="핵심 개념/원리/비교를 담은 상세 불릿 3~4개")
    exam_tip: str = Field(..., description="출제 포인트 또는 헷갈리기 쉬운 함정 1줄")
    diagram: Optional[str] = Field(default=None, description="Mermaid 다이어그램 코드 (없으면 null)")
    evidence: str = Field(..., description="원문 근거 구절 (page_start 페이지에서 발췌)")
    verified: bool = Field(default=False, description="근거가 원문 페이지에서 실제로 확인되었는지 여부")


class QuestionItem(BaseModel):
    type: Literal["mcq", "ox", "short"] = Field(..., description="문제 유형: 객관식/OX/서술형")
    question: str
    options: Optional[list[str]] = Field(default=None, description="mcq일 때만 4개 선택지")
    answer: str = Field(..., description="정답")
    explanation: str = Field(..., description="정답 해설")
    page: int = Field(..., description="근거 페이지 번호 (1-based)")
    evidence: str = Field(..., description="원문 근거 문장/구절")
    verified: bool = Field(default=False)


class AnalyzeResponse(BaseModel):
    filename: str
    page_count: int
    summaries: list[SummaryTopic]
    questions: list[QuestionItem]
    mock_mode: bool = False
    remaining_quota: int = Field(..., description="오늘 남은 무료 생성 횟수")
    daily_limit: int = Field(..., description="하루 무료 생성 한도")
    session_id: str = Field(
        ..., description="원본 슬라이드 이미지 조회용 세션 id (서버 메모리 캐시, 재시작 시 만료)"
    )
    preview_pages: list[int] = Field(
        default_factory=list, description="이 세션에서 원본 슬라이드를 볼 수 있는 페이지 번호 목록"
    )


class QuotaResponse(BaseModel):
    remaining_quota: int
    daily_limit: int
    used: int


class ErrorResponse(BaseModel):
    detail: str


class FeedbackRequest(BaseModel):
    satisfaction: Literal["good", "bad"] = Field(..., description="좋아요/아쉬워요")
    message: str = Field(default="", max_length=1000, description="자유 의견 (버그/제안 등)")


class FeedbackItem(BaseModel):
    satisfaction: Literal["good", "bad"]
    message: str
    created_at: str


class WaitlistRequest(BaseModel):
    contact: str = Field(default="", max_length=200, description="이메일 또는 연락처 (선택)")


class WaitlistItem(BaseModel):
    contact: str
    created_at: str


class AdminStatsResponse(BaseModel):
    date: str
    analyze_count: int = Field(..., description="오늘 분석 성공 횟수")
    unique_ip_count: int = Field(..., description="오늘 분석을 시도한 고유 IP 수")
    error_count: int = Field(..., description="오늘 /api/analyze 에러 응답 수 (429 포함)")
    feedback: list[FeedbackItem]
    waitlist: list[WaitlistItem]
