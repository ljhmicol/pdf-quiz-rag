import { useState } from 'react'

const TYPE_LABEL = { mcq: '객관식', ox: 'OX', short: '서술형' }
const TYPE_COLOR = {
  mcq: 'bg-sky-100 text-sky-700',
  ox: 'bg-emerald-100 text-emerald-700',
  short: 'bg-fuchsia-100 text-fuchsia-700',
}

export default function QuestionCard({ q, index }) {
  const [revealed, setRevealed] = useState(false)

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-400">Q{index + 1}</span>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TYPE_COLOR[q.type]}`}>
            {TYPE_LABEL[q.type] ?? q.type}
          </span>
        </div>
        <span className="whitespace-nowrap rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-700">
          p.{q.page}
        </span>
      </div>

      <p className="mt-3 font-medium text-slate-800">{q.question}</p>

      {q.type === 'mcq' && q.options?.length > 0 && (
        <ul className="mt-2 space-y-1">
          {q.options.map((opt, i) => (
            <li key={i} className="text-sm text-slate-600">
              {i + 1}. {opt}
            </li>
          ))}
        </ul>
      )}

      <button
        onClick={() => setRevealed((r) => !r)}
        className="mt-3 rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-200"
      >
        {revealed ? '정답 가리기' : '정답 보기'}
      </button>

      {revealed && (
        <div className="mt-3 rounded-lg bg-slate-50 p-3">
          <p className="text-sm font-semibold text-emerald-700">정답: {q.answer}</p>
          <p className="mt-1 text-sm text-slate-600">{q.explanation}</p>
          <p className="mt-2 border-l-2 border-slate-200 pl-3 text-xs italic text-slate-500">
            “{q.evidence}” (p.{q.page})
          </p>
          {!q.verified && (
            <p className="mt-1 text-xs font-medium text-amber-600">
              ⚠ 근거 자동 검증 실패 — 원문과 직접 대조해 주세요.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
