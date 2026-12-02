export async function analyzePdf(file) {
  const form = new FormData()
  form.append('file', file)

  const res = await fetch('/api/analyze', {
    method: 'POST',
    body: form,
  })

  if (!res.ok) {
    let detail = `요청이 실패했습니다. (HTTP ${res.status})`
    try {
      const data = await res.json()
      if (data?.detail) detail = data.detail
    } catch {
      // ignore json parse failure, keep default message
    }
    throw new Error(detail)
  }

  return res.json()
}
