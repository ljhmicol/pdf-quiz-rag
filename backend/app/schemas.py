from typing import Literal, Optional
from pydantic import BaseModel, Field


class SummaryPoint(BaseModel):
    point: str = Field(..., description="핵심 요약 문장")
    page: int = Field(..., description="근거 페이지 번호 (1-based)")
    evidence: str = Field(..., description="원문 근거 문장/구절")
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
    summary: list[SummaryPoint]
    questions: list[QuestionItem]
    mock_mode: bool = False


class ErrorResponse(BaseModel):
    detail: str
