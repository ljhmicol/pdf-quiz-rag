import { useEffect } from 'react'

/** 공용 모달: 어두운 배경 + ESC/바깥 클릭으로 닫힘.
 *  다이어그램 확대와 원본 슬라이드 미리보기가 같이 쓴다. */
export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-4xl' }) {
  useEffect(() => {
    if (!open) return

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)

    // 모달이 열려 있는 동안 배경 스크롤을 잠근다.
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      // 배경 자신이 클릭 대상일 때만 닫는다 (내부 SVG 자식 클릭으로 닫히면 안 됨).
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className={`flex max-h-[90vh] w-full ${maxWidth} flex-col rounded-2xl border border-line bg-white shadow-xl`}>
        <div className="flex flex-none items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h3 className="truncate text-sm font-bold text-ink">{title}</h3>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="flex h-7 w-7 flex-none items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-canvas hover:text-ink"
          >
            <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>

        <p className="flex-none border-t border-line px-4 py-2 text-center text-[11px] text-gray-400">
          ESC 키 또는 바깥 영역을 클릭하면 닫힙니다
        </p>
      </div>
    </div>
  )
}
