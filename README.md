# 강의록 RAG 예상문제 생성기 (PDF → 요약 + 예상 문제 MVP)

대학생 전공 PDF 강의록을 업로드하면, 주제별 벼락치기 노트와 **페이지 출처 + 원문 근거**가 달린
예상 문제(객관식/OX/서술형) 10개를 생성해주는 1인 사이드 프로젝트용 RAG 학습 도우미.
로그인/회원가입/결제 없이 바로 업로드 → 결과 확인까지 되는 단일 화면 MVP.

GitHub: https://github.com/ljhmicol/pdf-quiz-rag

## 아키텍처

```
[React(Vite) + Tailwind]  --drag&drop PDF-->  [FastAPI /api/analyze]
                                                     |
                                PyMuPDF로 페이지별 텍스트 추출 (fitz)
                                                     |
                                   페이지 메타데이터 유지 청킹 (chunking.py)
                                                     |
                           TF-IDF 벡터화 + numpy 코사인 유사도로 대표 청크 선별 (retrieval.py)
                                                     |
                          LLM 호출 (Gemini/OpenAI REST, httpx) 또는 MOCK_MODE 생성기 (llm.py)
                                                     |
                         구조화 JSON 파싱 (Pydantic 스키마) → 근거 문장 원문 대조 검증 (verify.py)
                                                     |
                                 검증된 JSON 응답 (verified: true/false 포함)
                                                     |
        [2단 대시보드] 주제별 벼락치기 노트(+Mermaid 다이어그램) / 인터랙티브 퀴즈
```

- Frontend: React (Vite) + Tailwind CSS (`frontend/`)
- Backend: Python FastAPI (`backend/`)
- LLM: `LLM_PROVIDER` 환경변수로 `gemini` / `openai` 선택, 둘 다 벤더 SDK 없이 `httpx` REST 직접 호출로 구현 (의존성 최소화)
- 임베딩: 별도 임베딩 API를 호출하지 않고, **순수 numpy 기반 TF-IDF + 코사인 유사도**로 검색 단계를 구현. 비용 0원, 설치 실패 리스크 0(예: `faiss-cpu` 휠 문제 회피), MOCK_MODE에서도 실제 검색 로직을 100% 그대로 실행 가능.

## 청킹(Chunking) 전략

- PyMuPDF로 **페이지 단위**로 텍스트를 먼저 추출한다 (`pdf_utils.py`).
- 페이지 경계를 절대 넘지 않는 청킹을 수행한다 (`chunking.py`): 한 페이지가 800자 이하면 그대로 1개 청크, 넘으면 800자 단위 + 120자 오버랩으로 분할. 분할된 조각도 모두 같은 페이지 번호를 유지한다.
- 이렇게 하면 모든 청크가 **정확히 하나의 페이지 번호**에 귀속되어, 이후 어떤 생성 결과도 틀린 페이지로 잘못 매칭될 가능성이 구조적으로 차단된다.
- 안내성 페이지 필터링(`chunking.py`의 `is_boilerplate_page`): 텍스트가 너무 짧거나(표지, 구분 슬라이드), 앞부분에 "목차/차례/학습 목표/Contents/References/참고문헌/Q&A/감사합니다" 같은 키워드가 있으면서 전체 분량도 짧은 페이지는 청킹 대상에서 제외한다. 본문 중간에 "References"를 인용만 하는 긴 페이지는 걸러지지 않도록 키워드 매치와 짧은 분량(400자 미만) 조건을 함께 요구한다.
- 검색 단계(`retrieval.py`, `select_context_chunks`)는 **페이지 구간별 균등 샘플링** 방식이다. 전체 콘텐츠 페이지를 페이지 순서대로 `NUM_PAGE_BUCKETS`개(기본 6개) 구간으로 나누고, 구간마다 `MAX_CHUNKS_IN_CONTEXT ÷ 구간 수`만큼 할당량을 먼저 고정한 뒤, 구간 내부에서는 그 구간을 대표하는 청크를 TF-IDF 코사인 유사도로 고른다.
  - **배경**: 처음엔 문서 전체에 대한 TF-IDF top-K만 썼는데, 37페이지 실제 테스트에서 특정 키워드가 몰린 2~3페이지(예: p.12~14)로 요약/문제가 쏠리는 문제가 나왔다. 구간별 할당량을 먼저 고정하면 이 쏠림이 구조적으로 불가능해진다.
  - 한 구간이 비어 있으면(안내성 페이지 필터링 등으로) 남은 할당량은 다음 구간으로 넘어가고, 그래도 다 못 채우면 전체 청크에서 보충한다.

## 할루시네이션 제어 방식

1. **프롬프트 단계**: LLM에게 전달하는 컨텍스트의 각 청크 앞에 `[p.N]` 마커를 실제로 삽입해, 모델이 "컨텍스트에 없는 내용은 만들지 말라"는 지시와 함께 반드시 그 토큰을 그대로 인용하도록 유도한다 (`llm.py`의 `SYSTEM_INSTRUCTION`, `build_context_block`).
2. **구조화 출력**: 모든 노트/문제 항목은 페이지 번호(정수, 1-based)와 `evidence`(원문에서 그대로 가져온 짧은 구절)를 포함하는 고정 JSON 스키마로만 응답하도록 강제한다. 노트는 `page_start`/`page_end` 정수를 받아 표시용 `pages`("p.11~12") 문자열을 서버에서 만들고, 검증에는 정수를 쓴다 — LLM이 만든 자유 문자열을 파싱하지 않기 때문에 범위가 깨질 여지가 없다. 응답은 Pydantic 모델(`schemas.py`)로 파싱하며, 코드블록 기호가 섞여 와도 `{`~`}` 구간만 잘라 파싱하고 실패 시 1회 재시도한다.
3. **사후 검증 (핵심)**: LLM이 "컨텍스트에서 인용했다"고 주장하는 것을 그대로 믿지 않는다. `verify.py`가 응답에 포함된 `(page, evidence)` 쌍을 **원본 PDF에서 실제로 추출한 해당 페이지 텍스트**와 직접 대조한다.
   - 정규화(공백/대소문자 정리) 후 완전 포함(substring) 검사를 1차로 시도.
   - 실패 시 evidence의 단어 집합 중 60% 이상이 해당 페이지 원문에 등장하는지 보는 퍼지 매칭을 2차로 적용.
   - 두 검사 모두 실패하면 해당 항목은 버려지지 않고 그대로 반환되지만 `verified: false` 플래그가 붙고, 프론트엔드 카드에 "⚠ 근거 자동 검증 실패" 경고가 표시된다. 즉, 모델이 틀린 근거를 지어내도 **사용자에게 숨기지 않고 드러낸다**.
4. **MOCK_MODE**도 동일한 검증 파이프라인을 그대로 통과한다 — 가짜 생성기가 실제 청크 텍스트에서 `page`/`evidence`를 가져오므로, API 키 없이도 검증 로직 자체를 end-to-end로 테스트할 수 있다.
5. **문제 품질 규칙 (프롬프트)**: `SYSTEM_INSTRUCTION`에 아래 규칙을 명시해 37페이지 실제 테스트에서 드러난 품질 이슈를 해결했다.
   - 표지/목차/학습 목표/참고문헌/Q&A 같은 안내성 내용만으로는 요약·문제를 만들지 말 것 (1차는 `chunking.py` 필터링, 2차는 프롬프트 레벨에서 재차 금지).
   - 10개 문제는 서로 다른 개념에서 출제하고, 같은 개념을 OX/서술형 등 여러 유형으로 중복 출제하지 말 것.
   - `type: "short"`(서술형)는 단순 용어 암기("~의 이름을 쓰시오")가 아니라 원리·동작 과정·차이점·장단점을 2~3문장으로 설명하는 대학 시험 수준으로 출제할 것.

6. **주제별 노트 스키마**: `summaries[]`는 `topic` / `pages`(표시용) / `page_start`·`page_end`(검증용 정수) / `key_points[3~4]` / `exam_tip` / `diagram`(nullable) / `evidence` / `verified` 구조다. 노트도 문제와 똑같이 `evidence`를 원문과 대조하며, 주제는 범위를 가지므로 `page_start~page_end` 중 한 페이지에서라도 근거가 확인되면 `verified: true`로 본다.
7. **Mermaid 다이어그램 2중 방어**: 그림이 어울리는 주제 2~3개에만 Mermaid 코드를 만들게 하고(나머지는 `null`), 프롬프트에서 노드 라벨을 반드시 큰따옴표로 감싸고 괄호·특수문자·`style`/`subgraph` 같은 부가 문법을 금지한다.
   - 1차(서버, `mermaid.py`): 허용된 헤더(`graph TD` 등)·금지 문법·따옴표 없는 라벨을 검사해 렌더링이 실패할 코드는 아예 `null`로 떨어뜨린다.
   - 2차(프론트, `Diagram.jsx`): `mermaid.render()`의 parse/render 예외를 try/catch로 잡아 실패 시 해당 다이어그램 영역만 조용히 숨긴다. 즉 LLM이 깨진 문법을 만들어도 화면은 깨지지 않는다.

## 비용 방어

- `rate_limit.py`: IP 기준 **하루 3회**(`DAILY_LIMIT`) 요청 제한 미들웨어. 날짜가 바뀌면 자동 리셋. `/api/analyze`에만 적용하고, `/health`와 `/api/quota`는 제외한다 — 남은 횟수를 조회하는 것만으로 무료 횟수가 깎이면 안 되기 때문이다.
- **예약 후 정산(reserve-then-settle)**: 요청이 들어오면 1회를 먼저 예약하고, 응답이 2xx가 아니면 환불한다. 즉 **생성에 성공한 요청만** 무료 횟수를 소모한다 — LLM 오류(502)는 물론 잘못된 파일 형식(400)·용량 초과(413)·텍스트 추출 실패(422)도 깎지 않는다.
  - 처음엔 진입 시점에 무조건 차감했는데, Gemini가 실패해 502가 나도 하루 3회 중 1회가 그대로 날아갔다(실제 로그에서 확인).
  - 차감을 라우트 끝으로 미루지 않고 '예약 + 환불' 구조를 택한 이유: 끝에서 차감하면 동시에 들어온 요청들이 한도 검사를 모두 통과해 LLM을 한도 이상으로 호출할 수 있다. 예약은 그 창을 닫으면서도 실패한 요청에 비용을 물리지 않는다.
- 카운터는 미들웨어 인스턴스가 아니라 모듈 레벨 `quota_store`(`QuotaStore`)에 두어, 미들웨어가 집행하는 수치와 `GET /api/quota` / 분석 응답의 `remaining_quota`가 같은 출처를 보게 했다.
- 원본 슬라이드 이미지는 분석 시점에 요약이 참조하는 페이지만 110 DPI JPEG로 렌더링해 **서버 메모리**에 담고(`page_images.py`), 세션당 최대 15페이지 · 최근 20개 세션만 LRU로 유지한다. 프론트엔드는 `localStorage`에 이미지 바이너리를 넣지 않고 `session_id`만 저장하므로 저장 용량 한도에 걸리지 않는다. 서버가 재시작되면 세션이 사라지고, 이미지 API는 404 + "세션이 만료되어 원본 슬라이드를 볼 수 없습니다"로 응답한다.
- `/api/sessions/{id}/pages/{n}`은 쿼터를 소모하지 않는다. 또한 `StreamingResponse`가 아니라 평범한 `Response`로 JPEG를 반환한다 — `BaseHTTPMiddleware`가 스트리밍 본문을 버퍼링하며 깨뜨리는 문제를 피하기 위함이다.
- 업로드 용량은 `Content-Length` 헤더를 신뢰하지 않고, 스트림을 직접 읽으며 누적 바이트 수가 10MB(`MAX_UPLOAD_MB`)를 넘는 즉시 끊는다.
- MOCK_MODE에서는 LLM API를 전혀 호출하지 않아 개발/데모 중 비용이 0원이다.

## 주요 기능

- 드래그 앤 드롭 + 클릭 업로드, 클라이언트/서버 양쪽에서 PDF 형식·10MB 용량 검증
- 단계별 로딩 표시: "PDF 분석 중..." → "문제 생성 중..."
- 주제별 벼락치기 노트 카드: 주제명 + 페이지 범위 배지 + 상세 불릿(개념/원리/비교) + Mermaid 다이어그램 + '출제 포인트' 박스 + 검증 실패 경고
- 인터랙티브 퀴즈: 객관식 보기 즉시 채점, OX 버튼 즉시 채점, 서술형 모범답안 확인 후 자가 채점, [전체/틀린 문제만] 필터 + 다시 풀기
- 남은 무료 횟수 배지(`무료 2/3회 남음`), 0회면 업로드 비활성화 + 안내 메시지
- **새로고침 복원**: 분석 결과와 풀이 상태(선택한 답/정답 여부/서술형 입력)를 `localStorage`에 자동 저장해 F5에도 그대로 복원. 덮어쓰기는 '새 PDF 업로드' 또는 명시적 초기화 때만 일어난다.
- **다이어그램 확대**: 요약 카드의 Mermaid에 호버 시 '클릭해서 확대' 힌트, 클릭하면 모달로 크게 보기 (ESC/바깥 클릭으로 닫힘)
- **원본 슬라이드 미리보기**: 페이지 배지 옆 `원본 슬라이드` 버튼 → 해당 PDF 페이지를 JPEG로 모달 표시. 그림·표가 많아 텍스트만으로 부족한 슬라이드를 원본으로 확인할 수 있다.
- **시험 모드**: 좌측 요약 패널을 숨기고 문제 풀이 패널을 중앙에 넓게 배치 (진행률 카드는 우측으로 이동)
- **노트 복사 / 인쇄**: 노션에 바로 붙여넣기 좋은 마크다운으로 클립보드 복사(+토스트 알림), `window.print()` + `@media print`로 조작용 UI를 뺀 인쇄/PDF 저장
- 에러 처리: PDF가 아닌 파일, 10MB 초과, 텍스트 추출 실패(스캔 이미지 PDF 등), 429 한도 초과를 모두 사용자 친화적 메시지로 표시

## 디렉토리 구조

```
backend/
  app/
    main.py          FastAPI 앱, /health, /api/quota, /api/analyze,
                     /api/sessions/{id}/pages/{n}
    config.py        .env 기반 설정
    pdf_utils.py      PyMuPDF 페이지별 텍스트 추출
    chunking.py       페이지 경계 유지 청킹 + 안내성 페이지(표지/목차/참고문헌) 필터링
    retrieval.py       페이지 구간별 균등 샘플링 + numpy TF-IDF 코사인 유사도 검색
    llm.py             Gemini/OpenAI REST 호출 + MOCK_MODE 생성기
    verify.py          근거 문장 원문 대조 검증
    rate_limit.py       IP 일일 요청 제한 미들웨어 + 공용 QuotaStore
    mermaid.py          LLM이 만든 Mermaid 코드의 서버측 문법 검증/차단
    page_images.py      원본 슬라이드 JPEG 렌더링 + LRU 세션 캐시(최근 20개)
    schemas.py          Pydantic 응답 스키마
  requirements.txt
  .env.example
frontend/
  src/
    App.jsx
    api.js
    storage.js         localStorage 저장/복원 (이미지 없이 session_id만)
    notesMarkdown.js   노트 -> 마크다운 변환
    components/ (Navbar, UploadZone, LoadingSteps, ProgressCard, SummaryList,
                 Diagram, SlidePreview, Modal, Toast, QuizToolbar, QuestionCard)
```

## 로컬 실행

사전 준비: `backend/.env`에 `GEMINI_API_KEY` 또는 `OPENAI_API_KEY`를 넣고 `MOCK_MODE=false`로 바꾸면 실제 LLM 호출. 키 없이 그냥 써보려면 `MOCK_MODE=true`(기본값) 그대로 두면 된다.

PowerShell(윈도우 기본 터미널) 기준 — `&&`가 아니라 `;` 사용, 두 서버는 각각 다른 터미널 창에서 실행:

```powershell
# 1) 백엔드 (터미널 1)
cd backend; venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# 2) 프론트엔드 (터미널 2, npm install은 이미 완료됨)
cd frontend; npm run dev
```

브라우저에서 `http://localhost:5173` 접속. Vite dev 서버가 `/api`, `/health`를 `http://127.0.0.1:8000`으로 프록시한다 (`vite.config.js`).

### 검증 내역 (이 리포지토리에서 실행 확인됨)

- `backend`: venv 생성, `pip install -r requirements.txt` 성공
- `GET /health` → `{"status":"ok","mock_mode":true,"llm_provider":"gemini"}` 200 OK
- PyMuPDF로 2페이지 테스트 PDF 생성 → `POST /api/analyze` → 요약 2건 + 문제 10건(mcq/ox/short 혼합), 모든 `page`/`evidence` 쌍 `verified:true` 확인
- `frontend`: `npm install`, `npm run build` 성공(타입/빌드 에러 없음), `npm run dev` 기동 후 `/`, `/health` 프록시 모두 200 확인
- **실제 Gemini API 키 연동 테스트**: `MOCK_MODE=false`로 전환 후 실제 호출 확인. 기본 모델명이던 `gemini-2.0-flash`가 이미 퇴역해 404가 나는 것을 발견해 `gemini-3.5-flash-lite`로 교체(`GEMINI_MODEL` 환경변수로 다른 모델 지정 가능).
- **37페이지 합성 PDF로 검색/필터링 품질 테스트**: 표지·목차·학습목표·본문 31페이지·참고문헌·Q&A·감사 슬라이드를 섞은 테스트 PDF로 확인.
  - 안내성 페이지 6개(표지/목차/학습목표/참고문헌/Q&A/감사) 전부 청킹 대상에서 정확히 제외됨.
  - `select_context_chunks(top_k=12, num_buckets=6)` 결과가 6구간에 걸쳐 정확히 2개씩(`[2,2,2,2,2,2]`) 균등 분배됨 — 쏠림 없음.
  - 실제 Gemini 응답의 summary/question 페이지도 p.7~p.33 전체에 분산(예: `[7,9,11,15,22,26,31,33]`), 안내성 페이지는 결과에 전혀 등장하지 않음.
  - 생성된 10문제가 서로 다른 개념(정렬 복잡도/이진 탐색/BFS·DFS/분할 정복/퀵 정렬/큐/DP 피보나치/그리디 vs DP/BST/LCS)에서 출제됨, 중복 없음.
  - 서술형 3문제 모두 "~차이점을 설명하시오", "~이유를 설명하시오" 형태로 출제 — 단순 용어 암기형 없음.

- **주제별 노트 / Mermaid / 쿼터 업그레이드 검증**:
  - `MOCK_MODE=true`: 10페이지 PDF → `summaries` 5건(각 `key_points` 3개, 다이어그램 2건·`null` 3건), 전부 `verified:true`.
  - `sanitize_mermaid()` 단위 테스트 10케이스 통과 — 정상 코드(`graph TD`, `flowchart LR`, ```mermaid 펜스)는 PASS, 따옴표 없는 라벨·`sequenceDiagram`·`style`·`subgraph`·1줄 코드·`None`은 모두 REJECTED.
  - 쿼터: 1~3번째 `POST /api/analyze` 200, 4번째 429 + 안내 메시지, `GET /api/quota`는 `{"remaining_quota":0,"daily_limit":3,"used":3}`로 일치. `/api/quota` 조회 자체는 횟수를 소모하지 않음(3/3 유지) 확인.
  - **실제 Gemini 호출**: `summaries` 5건이 `p.1~3 / p.4~5 / p.6 / p.7~8 / p.9~10`으로 문서 전체에 분산, `key_points`는 전부 3개이고 복잡도·트레이드오프를 담은 상세 불릿으로 생성됨, 다이어그램은 2건만 생성되고 3건은 `null`, 전부 `verified:true`, `remaining_quota` 2/3 정상 반영.
  - 실제 생성된 Mermaid 코드 2건을 `mermaid.parse()`로 재검증 — 문법 통과 확인(의도적으로 깨뜨린 코드만 `Parse error on line 2`로 분리됨).
  - `frontend`: `npm run build` 에러 없음(mermaid는 동적 import라 메인 번들 240kB 유지, 청크 크기 경고만 발생).

- **사용성 업그레이드 검증** (localStorage / 다이어그램 모달 / 원본 슬라이드 / 시험 모드 / 노트 복사·인쇄):
  - `PageImageCache` LRU 단위 테스트: 최근 읽은 세션은 유지되고 가장 오래 안 쓴 세션이 축출됨, 없는 세션/페이지는 `None` 반환 확인.
  - 이미지 API: `GET /api/sessions/{id}/pages/1` → 200 `image/jpeg` 29,445 bytes, JPEG 매직바이트(`FF D8 FF`)·트레일러(`FF D9`) 정상. 존재하지 않는 세션 → 404 "세션이 만료되어 원본 슬라이드를 볼 수 없습니다.", 세션에 없는 페이지 → 404(다른 메시지). 이미지 조회를 반복해도 `/api/quota`는 변화 없음(쿼터 비소모) 확인.
  - Vite 프록시 경유로도 동일하게 200 + 유효한 JPEG 통과 — 평범한 `Response` 선택이 `BaseHTTPMiddleware`와 충돌하지 않음을 확인.
  - `storage.js` 가드 11케이스 통과: 정상 라운드트립, `session_id`만 저장(이미지 바이너리 없음), 깨진 JSON·버전 불일치·`questions`가 배열 아님·빈 `questions`·`summaries`가 배열 아님은 모두 `null`로 떨어져 저장분을 무시함.
  - `notesMarkdown.js`: H1 + 주제별 `##` 4개(summaries 수와 일치) + `p.1~2` 코드 배지 + ```mermaid 펜스 + `> **출제 포인트**` 인용 + 불릿 12개 생성 확인.
  - `frontend`: `npm run build` 에러 없음, dev 서버에서 신규 모듈 9개 전부 200으로 트랜스폼, `@media print`의 `no-print`가 CSS에 컴파일됨.
  - **브라우저에서 직접 확인하지 못한 항목**: 모달의 ESC/바깥 클릭 동작, F5 복원 체감, 인쇄 미리보기 레이아웃, 클립보드 복사 토스트 — 로직 단위로는 검증했지만 실제 렌더링은 브라우저 확인이 필요하다.

- **쿼터 버그 수정 검증** (실패한 생성이 무료 횟수를 깎던 문제):
  - `QuotaStore` 예약/환불 단위 테스트: 예약 후 환불하면 원복, 한도 소진 시 추가 예약 거부, 과도한 환불도 음수나 한도 초과를 만들지 않음, 기록 없는 IP 환불은 무해.
  - 통합 테스트(`/api/quota`로 전후 비교): 잘못된 파일(400)·텍스트 없는 PDF(422) → `used:0` 유지(환불됨), 정상 PDF(200) → `used:1` 차감.
  - **원래 버그 재현 후 수정 확인**: `GEMINI_MODEL`을 없는 모델로 지정해 LLM 실패(502)를 유도 → 수정 전에는 1회가 차감됐으나 수정 후 `used:0` 유지.
  - 한도 자체는 그대로: 3회 연속 200 이후 4·5번째 요청 429, 429가 환불을 유발해 한도가 풀리는 일도 없음.

## 배포 (Fly.io + Vercel)

백엔드는 Fly.io(도쿄 `nrt`), 프론트엔드는 Vercel에 올린다.

### 백엔드 — Fly.io

```powershell
cd backend
fly launch --no-deploy            # fly.toml이 이미 있으므로 그대로 쓰기를 선택
fly secrets set GEMINI_API_KEY=발급받은키 MOCK_MODE=false ALLOWED_ORIGINS=https://내앱.vercel.app
fly deploy
```

- `Dockerfile`은 `python:3.12-slim` 기반이다. PyMuPDF는 manylinux 휠에 MuPDF가 포함돼 있어 별도 시스템 패키지가 필요 없다.
- 컨테이너는 반드시 `0.0.0.0:8000`에 바인딩한다 — `127.0.0.1`로 두면 Fly 프록시가 접근하지 못해 헬스체크가 조용히 실패한다.
- `.dockerignore`가 `venv/`와 `.env`를 제외한다. 가상환경은 Windows 바이너리라 리눅스 이미지에서 쓸 수도 없고, 시크릿은 이미지에 굽지 않고 `fly secrets`로 주입한다.
- `auto_stop_machines` + `min_machines_running = 0`이라 요청이 없으면 머신이 자고, 요청이 오면 깨어난다.

### 프론트엔드 — Vercel

저장소를 Vercel에 연결하고 **Root Directory를 `frontend`로** 지정한 뒤, 환경변수 한 줄만 넣으면 된다.

```
VITE_API_BASE_URL=https://내앱.fly.dev
```

- 모든 API 호출(`analyze`, `quota`, 원본 슬라이드 `fetch`와 `<img src>` 포함)이 `api.js`의 `apiUrl()`을 거친다. 값이 비어 있으면 상대 경로가 되어 로컬 Vite 프록시가 그대로 동작하므로, 로컬 개발은 설정 없이 기존과 똑같다.
- Vercel 프리뷰 배포는 푸시마다 도메인이 바뀌어 `ALLOWED_ORIGINS` 고정 목록으로는 CORS에 막힌다. 프리뷰까지 열려면 백엔드에 `ALLOWED_ORIGIN_REGEX=https://.*\.vercel\.app`를 설정한다.

### 프록시 뒤에서의 요청 제한

Fly 프록시 뒤에서는 TCP 피어가 항상 프록시라, 그대로 쓰면 모든 사용자가 하루 3회를 공유해 버린다. 그래서 `TRUST_PROXY=true`(fly.toml에서 자동 설정)일 때만 클라이언트 IP 헤더를 본다.

- `Fly-Client-IP`를 우선 쓴다. Fly가 직접 채우는 단일 값이라 클라이언트가 끼어들 수 없다.
- `X-Forwarded-For`를 쓸 때는 맨 앞이 아니라 **맨 뒤** 항목을 쓴다. 이 헤더는 '클라이언트가 보낸 값 + 프록시가 덧붙인 실제 피어' 형태라 앞쪽은 전부 위조 가능하다. 흔히 보는 "첫 번째 항목을 써라"는 조언을 그대로 따르면 누구나 가짜 IP를 끼워넣어 한도를 무한히 늘릴 수 있다.
- 로컬에서는 `TRUST_PROXY=false`라 헤더를 아예 무시한다.

### 배포 환경에서 알아둘 점

쿼터 카운터와 원본 슬라이드 세션 캐시는 둘 다 **프로세스 메모리**에 있다. `min_machines_running = 0`이라 유휴 상태에서 머신이 잠들면 둘 다 초기화된다. 즉 운영에서는 "하루 3회"가 사실상 "머신이 깨어 있는 동안 3회"로 동작하고, 잠든 뒤에는 이전 세션의 원본 슬라이드가 만료되어 404 안내가 뜬다(이미 처리된 경로라 화면이 깨지지는 않는다). 영속이 필요해지면 Redis 같은 외부 저장소로 옮겨야 한다.

- **배포 설정 검증**:
  - `client_ip()` 단위 테스트 7케이스 통과: `TRUST_PROXY=false`면 위조된 `X-Forwarded-For`/`Fly-Client-IP`를 무시하고 피어 IP 사용, `true`면 `Fly-Client-IP` 우선, XFF는 **마지막** 항목 사용, 헤더 없음/빈 값은 피어로 폴백.
  - 실서버 통합 테스트(`TRUST_PROXY=true`): 한 IP가 3회를 소진한 뒤 `X-Forwarded-For: 9.9.9.9, 203.0.113.9`처럼 앞에 가짜 IP를 끼워 보내도 **429**(우회 실패), 반면 말단 IP가 다른 진짜 사용자는 정상적으로 3회를 보유.
  - 프론트엔드: `grep -rn "['\"\`]/api/" src/` 결과가 전부 `apiUrl(...)` 경유임을 확인(하드코딩 경로 0건, `<img src>` 포함 4곳).
  - `npm run build` 2회 모두 에러 없음 — 환경변수 없이 빌드하면 상대 경로 유지, `VITE_API_BASE_URL`을 주면 번들에 절대 URL이 실제로 박히는 것까지 확인.
  - 도커 이미지 빌드 자체는 로컬에 Docker가 없어 실행하지 못했다. `fly deploy` 시 처음 빌드된다.

## 환경변수 (`backend/.env`)

| 변수 | 설명 | 기본값 |
|---|---|---|
| `LLM_PROVIDER` | `gemini` 또는 `openai` | `gemini` |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | 선택한 provider의 API 키 | (빈값) |
| `GEMINI_MODEL` | 사용할 Gemini 모델명. Google이 모델을 자주 퇴역시키므로 404가 나면 [모델 목록](https://ai.google.dev/gemini-api/docs/models)에서 `generateContent`를 지원하는 최신 모델명으로 교체 | `gemini-3.5-flash-lite` |
| `MOCK_MODE` | `auto`(기본): 키가 없으면 mock, 키를 넣으면 자동으로 실제 LLM 호출. `true`/`false`로 명시하면 강제 적용 | `auto` |
| `MAX_UPLOAD_MB` | 업로드 최대 용량(MB) | `10` |
| `DAILY_LIMIT` | IP당 하루 무료 생성 한도 (이전 이름 `DAILY_LIMIT_PER_IP`도 하위 호환 인정) | `3` |
| `MAX_CHUNKS_IN_CONTEXT` | LLM에 전달할 최대 청크 수 | `12` |
| `NUM_PAGE_BUCKETS` | 균등 샘플링용 페이지 구간 수 (문서를 이 수만큼 구간으로 나눠 구간별로 청크를 고르게 뽑음) | `6` |

---

## 바로 실행하기 (PowerShell, 두 터미널)

```powershell
cd backend; venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
cd frontend; npm run dev
```

`backend/.env`에 `GEMINI_API_KEY`(또는 `OPENAI_API_KEY`)만 넣으면 `MOCK_MODE=auto`가 자동으로 실제 LLM 호출로 전환됨. 키 없이 그대로 두면 mock으로 바로 동작.
