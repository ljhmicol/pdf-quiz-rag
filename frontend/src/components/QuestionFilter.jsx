const OPTIONS = [
  { key: 'all', label: '전체' },
  { key: 'mcq', label: '객관식' },
  { key: 'ox', label: 'OX' },
  { key: 'short', label: '서술형' },
]

export default function QuestionFilter({ value, onChange }) {
  return (
    <div className="mb-4 flex gap-2">
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={[
            'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors',
            value === o.key ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-100',
            'border border-slate-200',
          ].join(' ')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
