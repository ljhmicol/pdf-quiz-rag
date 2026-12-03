FROM python:3.12-slim

# 파이썬 로그가 버퍼에 갇혀 fly logs에 안 보이는 것을 막는다.
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# requirements를 먼저 복사해 의존성 레이어를 캐시한다. 앱 코드만 바뀌면
# 무거운 설치 단계를 다시 돌지 않는다.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

EXPOSE 8000

# 반드시 0.0.0.0에 바인딩한다. 127.0.0.1로 두면 컨테이너 밖(= Fly 프록시)에서
# 접근할 수 없어 헬스체크가 조용히 실패한다.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
