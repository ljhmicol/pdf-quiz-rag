function QuotaBadge({ quota }) {
  if (!quota) return null
  const { remaining_quota: remaining, daily_limit: limit } = quota
  const exhausted = remaining <= 0

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        exhausted ? 'border-wrong-border bg-wrong-bg text-red-700' : 'border-line bg-canvas text-gray-600',
      ].join(' ')}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${exhausted ? 'bg-wrong' : 'bg-correct'}`} />
      무료 {remaining}/{limit}회 남음
    </span>
  )
}

export default function Navbar({ filename, onNewUpload, quota }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-sm font-bold text-white">
            E
          </span>
          <span className="text-[15px] font-bold tracking-tight text-ink">ExamLens</span>
        </div>

        <div className="flex items-center gap-2.5">
          <QuotaBadge quota={quota} />

          {filename && (
            <span className="hidden max-w-[200px] truncate rounded-full border border-line bg-canvas px-3 py-1 text-xs font-medium text-gray-600 md:inline-block">
              {filename}
            </span>
          )}

          {onNewUpload && (
            <button
              onClick={onNewUpload}
              className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-gray-800"
            >
              새 PDF 업로드
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
