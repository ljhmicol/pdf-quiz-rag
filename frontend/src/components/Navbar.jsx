import branding from '../branding.config.js'

function QuotaBadge({ quota }) {
  if (branding.IS_B2B_MODE || !quota) return null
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

export default function Navbar({ filename, onNewUpload, quota, examMode, onToggleExamMode }) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-white/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2">
          {branding.LOGO_IMAGE_SRC ? (
            <img src={branding.LOGO_IMAGE_SRC} alt={branding.ACADEMY_NAME} className="h-7 w-7 rounded-lg object-contain" />
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-sm font-bold text-brand-fg">
              {branding.LOGO_TEXT}
            </span>
          )}
          <span className="text-[15px] font-bold tracking-tight text-ink">{branding.ACADEMY_NAME}</span>
        </div>

        <div className="flex items-center gap-2.5">
          {onToggleExamMode && (
            <button
              onClick={onToggleExamMode}
              aria-pressed={examMode}
              className={[
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                examMode
                  ? 'border-brand bg-brand text-brand-fg'
                  : 'border-line bg-white text-gray-600 hover:border-ink/30',
              ].join(' ')}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${examMode ? 'bg-white' : 'bg-gray-300'}`}
              />
              <span className="hidden sm:inline">시험 모드 (요약 숨기기)</span>
              <span className="sm:hidden">시험 모드</span>
            </button>
          )}

          <QuotaBadge quota={quota} />

          {filename && (
            <span className="hidden max-w-[180px] truncate rounded-full border border-line bg-canvas px-3 py-1 text-xs font-medium text-gray-600 lg:inline-block">
              {filename}
            </span>
          )}

          {onNewUpload && (
            <button
              onClick={onNewUpload}
              className="rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-fg transition-colors hover:bg-brand-hover"
            >
              새 PDF 업로드
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
