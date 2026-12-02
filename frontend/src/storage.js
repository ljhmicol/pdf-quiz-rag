/** 작업 상태를 localStorage에 보관한다.
 *  이미지 바이너리는 절대 넣지 않는다 -- result에는 session_id(포인터)만 들어 있다. */
const KEY = 'examlens.session.v1'
const VERSION = 1

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw)
    if (!parsed || parsed.version !== VERSION) return null

    const { result, answers } = parsed
    // 깨진/부분 저장분으로 대시보드를 그리지 않도록 최소 형태를 검증한다.
    if (!result || !Array.isArray(result.questions) || result.questions.length === 0) return null
    if (!Array.isArray(result.summaries)) return null

    return { result, answers: answers && typeof answers === 'object' ? answers : {} }
  } catch {
    return null
  }
}

export function saveState({ result, answers }) {
  try {
    if (!result) return
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, result, answers: answers ?? {} }))
  } catch {
    // 용량 초과 / 프라이빗 모드 등 -- 저장 실패는 조용히 넘긴다.
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
