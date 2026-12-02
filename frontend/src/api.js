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

  const res = await fetch('/api/analyze', {
    method: 'POST',
    body: form,
  })

  if (!res.ok) throw await readError(res)

  return res.json()
}

export async function fetchQuota() {
  const res = await fetch('/api/quota')
  if (!res.ok) throw await readError(res)
  return res.json()
}
