import { useEffect } from 'react'

export default function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(onDone, 2200)
    return () => clearTimeout(t)
  }, [toast, onDone])

  if (!toast) return null

  const isError = toast.kind === 'error'

  return (
    <div className="no-print pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2">
      <div
        className={[
          'rounded-full px-4 py-2 text-[13px] font-semibold shadow-lg',
          isError ? 'bg-wrong text-white' : 'bg-brand text-brand-fg',
        ].join(' ')}
      >
        {toast.message}
      </div>
    </div>
  )
}
