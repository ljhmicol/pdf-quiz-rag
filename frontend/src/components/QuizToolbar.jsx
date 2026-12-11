const FILTERS = [
  { key: 'all', label: '전체 보기' },
  { key: 'wrong', label: '틀린 문제만' },
]

export default function QuizToolbar({ filter, onFilterChange, onReset, wrongCount, onPrintExam, onPrintAnswer }) {
  return (
    <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => onFilterChange(f.key)}
            className={[
              'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
              filter === f.key
                ? 'border-brand bg-brand text-brand-fg'
                : 'border-line bg-white text-gray-600 hover:border-ink/30',
            ].join(' ')}
          >
            {f.label}
            {f.key === 'wrong' && wrongCount > 0 ? ` (${wrongCount})` : ''}
          </button>
        ))}
      </div>

      <div className="flex gap-1.5">
        <button
          onClick={onPrintExam}
          className="rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold text-gray-600 transition-colors hover:border-ink/30"
        >
          시험지 출력
        </button>
        <button
          onClick={onPrintAnswer}
          className="rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold text-gray-600 transition-colors hover:border-ink/30"
        >
          정답·해설지 출력
        </button>
        <button
          onClick={onReset}
          className="flex items-center gap-1 rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold text-gray-600 transition-colors hover:border-ink/30"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5">
            <path
              d="M4 4v5h5M20 20v-5h-5M4.5 9A8 8 0 0 1 19 7.5M19.5 15A8 8 0 0 1 5 16.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          다시 풀기
        </button>
      </div>
    </div>
  )
}
