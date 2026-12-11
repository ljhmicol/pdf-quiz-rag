import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import branding from '../branding.config.js'
import { apiUrl } from '../api.js'

// B2B(학원 납품) 모드에서는 "슬라이드" 대신 "페이지"라는 표현을 쓴다.
const SLIDE_LABEL = branding.IS_B2B_MODE ? '원본 페이지' : '원본 슬라이드'

/** 요약 카드의 '원본 슬라이드' 버튼 + 모달.
 *  이미지 바이너리는 localStorage에 넣지 않고, sessionId로 매번 서버에서 받아온다.
 *  서버 재시작 등으로 세션이 만료되면 404가 오고, 그 안내를 그대로 보여준다. */
export default function SlidePreview({ sessionId, pages, label }) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const [state, setState] = useState('loading') // loading | ready | error
  const [message, setMessage] = useState('')

  const available = pages ?? []
  const pageNum = available[index]

  useEffect(() => {
    if (!open || !pageNum) return
    let cancelled = false
    setState('loading')
    setMessage('')

    // fetch로 먼저 상태코드를 확인한다. <img onError>만으로는 만료(404)와
    // 다른 실패를 구분해 안내 문구를 띄울 수 없다.
    fetch(apiUrl(`/api/sessions/${sessionId}/pages/${pageNum}`))
      .then(async (res) => {
        if (cancelled) return
        if (!res.ok) {
          let detail = `${SLIDE_LABEL}를 불러올 수 없습니다.`
          try {
            const body = await res.json()
            if (body?.detail) detail = body.detail
          } catch {
            // keep default message
          }
          setState('error')
          setMessage(detail)
          return
        }
        setState('ready')
      })
      .catch(() => {
        if (!cancelled) {
          setState('error')
          setMessage(`${SLIDE_LABEL}를 불러올 수 없습니다. 서버 연결을 확인해 주세요.`)
        }
      })

    return () => {
      cancelled = true
    }
  }, [open, sessionId, pageNum])

  if (!sessionId || available.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIndex(0)
          setOpen(true)
        }}
        className="no-print flex-none whitespace-nowrap rounded-full border border-line bg-white px-2 py-0.5 text-[11px] font-semibold text-gray-500 transition-colors hover:border-ink/30 hover:text-ink"
      >
        {SLIDE_LABEL}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`${SLIDE_LABEL} — p.${pageNum}${label ? ` · ${label}` : ''}`}
        maxWidth="max-w-3xl"
      >
        {state === 'error' ? (
          <div className="rounded-xl border border-wrong-border bg-wrong-bg p-5 text-center">
            <p className="text-[13.5px] font-semibold text-red-800">{message}</p>
            <p className="mt-1 text-[12.5px] text-red-700">
              PDF를 다시 업로드하면 {SLIDE_LABEL}를 볼 수 있습니다.
            </p>
          </div>
        ) : (
          <div>
            {state === 'loading' && (
              <div className="flex h-48 items-center justify-center">
                <div className="h-6 w-6 animate-spin rounded-full border-[3px] border-line border-t-ink" />
              </div>
            )}
            <img
              src={apiUrl(`/api/sessions/${sessionId}/pages/${pageNum}`)}
              alt={`${SLIDE_LABEL} p.${pageNum}`}
              className={`mx-auto w-full rounded-lg border border-line ${state === 'ready' ? '' : 'hidden'}`}
            />
          </div>
        )}

        {available.length > 1 && (
          <div className="mt-3 flex items-center justify-center gap-2">
            {available.map((p, i) => (
              <button
                key={p}
                onClick={() => setIndex(i)}
                className={[
                  'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  i === index
                    ? 'border-brand bg-brand text-brand-fg'
                    : 'border-line bg-white text-gray-600 hover:border-ink/30',
                ].join(' ')}
              >
                p.{p}
              </button>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}
