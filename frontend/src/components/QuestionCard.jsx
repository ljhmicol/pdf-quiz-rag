import { useState } from 'react'

const TYPE_LABEL = { mcq: '객관식', ox: 'OX', short: '서술형' }

function normalize(s) {
  return (s ?? '').toString().trim().toLowerCase()
}

function Evidence({ q }) {
  return (
    <div className="mt-3 rounded-lg bg-canvas p-3">
      <p className="text-[13px] leading-relaxed text-gray-700">{q.explanation}</p>
      <p className="mt-2 border-l-2 border-line pl-2.5 text-xs italic leading-snug text-gray-400">
        “{q.evidence}” (p.{q.page})
      </p>
      {!q.verified && (
        <p className="mt-1.5 text-xs font-medium text-wrong">
          ⚠ 근거 자동 검증 실패 — 원문과 직접 대조해 주세요.
        </p>
      )}
    </div>
  )
}

function McqBody({ q, answer, onAnswer }) {
  const answered = answer.status === 'answered'

  const pick = (idx) => {
    if (answered) return
    const isCorrect = normalize(q.options[idx]) === normalize(q.answer)
    onAnswer({ status: 'answered', selected: idx, isCorrect })
  }

  return (
    <div className="mt-3 space-y-2">
      {q.options?.map((opt, idx) => {
        const isCorrectOption = normalize(opt) === normalize(q.answer)
        const isPicked = answer.selected === idx

        let style = 'border-line bg-white text-gray-700 hover:border-ink/30'
        if (answered && isCorrectOption) {
          style = 'border-correct-border bg-correct-bg text-emerald-900'
        } else if (answered && isPicked && !isCorrectOption) {
          style = 'border-wrong-border bg-wrong-bg text-red-900'
        } else if (answered) {
          style = 'border-line bg-white text-gray-400'
        }

        return (
          <button
            key={idx}
            onClick={() => pick(idx)}
            disabled={answered}
            className={`flex w-full items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-colors ${style} ${
              answered ? 'cursor-default' : 'cursor-pointer'
            }`}
          >
            <span
              className={`flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] font-bold ${
                answered && isCorrectOption
                  ? 'bg-correct text-white'
                  : answered && isPicked
                    ? 'bg-wrong text-white'
                    : 'bg-canvas text-gray-500'
              }`}
            >
              {idx + 1}
            </span>
            {opt}
          </button>
        )
      })}
      {answered && <Evidence q={q} />}
    </div>
  )
}

function OxBody({ q, answer, onAnswer }) {
  const answered = answer.status === 'answered'

  const pick = (val) => {
    if (answered) return
    const isCorrect = normalize(val) === normalize(q.answer)
    onAnswer({ status: 'answered', selected: val, isCorrect })
  }

  const btnStyle = (val) => {
    const isCorrectVal = normalize(val) === normalize(q.answer)
    if (!answered) return 'border-line bg-white text-gray-700 hover:border-ink/30'
    if (isCorrectVal) return 'border-correct-border bg-correct-bg text-emerald-900'
    if (answer.selected === val) return 'border-wrong-border bg-wrong-bg text-red-900'
    return 'border-line bg-white text-gray-400'
  }

  return (
    <div className="mt-3">
      <div className="flex gap-3">
        {['O', 'X'].map((val) => (
          <button
            key={val}
            onClick={() => pick(val)}
            disabled={answered}
            className={`flex h-14 w-20 items-center justify-center rounded-xl border text-2xl font-extrabold transition-colors ${btnStyle(val)} ${
              answered ? 'cursor-default' : 'cursor-pointer'
            }`}
          >
            {val}
          </button>
        ))}
      </div>
      {answered && <Evidence q={q} />}
    </div>
  )
}

function ShortBody({ q, answer, onAnswer }) {
  const [draft, setDraft] = useState(answer.shortText || '')
  const revealed = answer.shortRevealed
  const graded = answer.status === 'answered'

  const reveal = () => {
    onAnswer({ shortText: draft, shortRevealed: true })
  }

  const selfGrade = (isCorrect) => {
    onAnswer({ status: 'answered', isCorrect })
  }

  return (
    <div className="mt-3">
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        disabled={revealed}
        placeholder="답을 간단히 적어보세요 (선택)"
        rows={2}
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-[13.5px] text-gray-800 placeholder:text-gray-400 focus:border-ink/40 focus:outline-none disabled:bg-canvas disabled:text-gray-500"
      />

      {!revealed && (
        <button
          onClick={reveal}
          className="mt-2.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-fg transition-colors hover:bg-brand-hover"
        >
          모범 답안 확인
        </button>
      )}

      {revealed && (
        <div className="mt-3 rounded-lg bg-canvas p-3">
          <p className="text-xs font-semibold text-gray-500">모범 답안</p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-gray-800">{q.answer}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-gray-600">{q.explanation}</p>
          <p className="mt-2 border-l-2 border-line pl-2.5 text-xs italic leading-snug text-gray-400">
            “{q.evidence}” (p.{q.page})
          </p>
          {!q.verified && (
            <p className="mt-1.5 text-xs font-medium text-wrong">
              ⚠ 근거 자동 검증 실패 — 원문과 직접 대조해 주세요.
            </p>
          )}

          {!graded ? (
            <div className="mt-3 flex items-center gap-2">
              <p className="mr-1 text-xs font-medium text-gray-500">내 답, 맞았나요?</p>
              <button
                onClick={() => selfGrade(true)}
                className="rounded-full border border-correct-border bg-correct-bg px-3 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
              >
                맞았어요
              </button>
              <button
                onClick={() => selfGrade(false)}
                className="rounded-full border border-wrong-border bg-wrong-bg px-3 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
              >
                틀렸어요
              </button>
            </div>
          ) : (
            <p
              className={`mt-3 text-xs font-bold ${answer.isCorrect ? 'text-correct' : 'text-wrong'}`}
            >
              {answer.isCorrect ? '✓ 맞았다고 표시함' : '✕ 틀렸다고 표시함'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default function QuestionCard({ q, index, answer, onAnswer }) {
  const answered = answer.status === 'answered'

  return (
    <div
      className={`rounded-xl border bg-white p-4 transition-colors ${
        answered
          ? answer.isCorrect
            ? 'border-correct-border'
            : 'border-wrong-border'
          : 'border-line'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-400">Q{index + 1}</span>
          <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-semibold text-gray-500">
            {TYPE_LABEL[q.type] ?? q.type}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {answered && (
            <span
              className={`text-[11px] font-bold ${answer.isCorrect ? 'text-correct' : 'text-wrong'}`}
            >
              {answer.isCorrect ? '정답' : '오답'}
            </span>
          )}
          <span className="whitespace-nowrap rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-semibold text-gray-500">
            p.{q.page}
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-[14.5px] font-medium leading-relaxed text-ink">{q.question}</p>

      {q.type === 'mcq' && <McqBody q={q} answer={answer} onAnswer={onAnswer} />}
      {q.type === 'ox' && <OxBody q={q} answer={answer} onAnswer={onAnswer} />}
      {q.type === 'short' && <ShortBody q={q} answer={answer} onAnswer={onAnswer} />}
    </div>
  )
}
