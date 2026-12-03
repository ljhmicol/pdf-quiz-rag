/** API 베이스 주소.
 *  로컬에서는 비워 두면 상대 경로가 되어 Vite dev 프록시(vite.config.js)가 처리하고,
 *  배포 시에는 VITE_API_BASE_URL에 Fly.io 주소를 넣어 절대 경로로 호출한다.
 *  이미지 <img src>까지 포함해 모든 API 호출이 반드시 이 함수를 거쳐야 한다. */
const BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export const apiUrl = (path) => `${BASE}${path}`

async function readError(res) {
  let detail = `요청이 실패했습니다. (HTTP ${res.status})`
  let payload = null
  try {
    payload = await res.json()
    if (payload?.detail) detail = payload.detail
  } catch {
    // ignore json parse failure, keep default message
  }
  const err = new Error(detail)
  if (payload && typeof payload.remaining_quota === 'number') {
    err.quota = { remaining_quota: payload.remaining_quota, daily_limit: payload.daily_limit }
  }
  return err
}

export async function analyzePdf(file) {
  const form = new FormData()
  form.append('file', file)

  const res = await fetch(apiUrl('/api/analyze'), {
    method: 'POST',
    body: form,
  })

  if (!res.ok) throw await readError(res)

  return res.json()
}

export async function fetchQuota() {
  const res = await fetch(apiUrl('/api/quota'))
  if (!res.ok) throw await readError(res)
  return res.json()
}

export async function submitFeedback(satisfaction, message) {
  const res = await fetch(apiUrl('/api/feedback'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ satisfaction, message }),
  })
  if (!res.ok) throw await readError(res)
  return res.json()
}

export async function submitWaitlist(contact) {
  const res = await fetch(apiUrl('/api/waitlist'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contact }),
  })
  if (!res.ok) throw await readError(res)
  return res.json()
}
