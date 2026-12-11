import branding from '../branding.config.js'

const TYPE_LABEL = { mcq: '객관식', ox: 'OX', short: '서술형' }
const CIRCLED_NUMBERS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨']

function normalize(s) {
  return (s ?? '').toString().trim().toLowerCase()
}

/** 인쇄 전용 시험지(mode="exam") / 정답·해설지(mode="answer").
 *  화면에서는 항상 display:none이고, @media print에서 .active일 때만 보인다
 *  (index.css 참고). 화면용 QuestionCard와는 완전히 분리된 레이아웃이라
 *  풀이 상태(정답 체크, 색상)가 섞여 들어가지 않는다. */
export default function PrintSheet({ mode, active, questions, filename }) {
  const isAnswerSheet = mode === 'answer'

  return (
    <div className={`print-sheet${active ? ' active' : ''}`}>
      <header className="print-sheet-header">
        <div>
          <p className="print-sheet-academy">{branding.ACADEMY_NAME}</p>
          <h1 className="print-sheet-title">{isAnswerSheet ? '정답 및 해설지' : '시험지'}</h1>
        </div>
        <div className="print-sheet-meta">
          <p>교재: {filename || '-'}</p>
          {isAnswerSheet ? (
            <p>출력일: {new Date().toLocaleDateString('ko-KR')}</p>
          ) : (
            <>
              <p>이름: ________________</p>
              <p>날짜: ________________</p>
            </>
          )}
        </div>
      </header>

      <ol className="print-sheet-questions">
        {(questions ?? []).map((q, i) => (
          <li key={i} className="print-sheet-question">
            <p className="print-sheet-qtext">
              <span className="print-sheet-qnum">{i + 1}.</span> {q.question}
              <span className="print-sheet-qtype">[{TYPE_LABEL[q.type] ?? q.type}]</span>
            </p>

            {q.type === 'mcq' && (
              <ol className="print-sheet-options">
                {q.options?.map((opt, idx) => {
                  const isAnswer = isAnswerSheet && normalize(opt) === normalize(q.answer)
                  return (
                    <li key={idx} className={isAnswer ? 'print-sheet-correct' : ''}>
                      {CIRCLED_NUMBERS[idx] ?? `${idx + 1}.`} {opt}
                      {isAnswer ? ' ✓' : ''}
                    </li>
                  )
                })}
              </ol>
            )}

            {q.type === 'ox' && (
              <p className="print-sheet-ox">{isAnswerSheet ? `정답: ${q.answer}` : '( O / X )'}</p>
            )}

            {q.type === 'short' &&
              (isAnswerSheet ? (
                <p className="print-sheet-answer">모범 답안: {q.answer}</p>
              ) : (
                <div className="print-sheet-blanks">
                  <div className="print-sheet-blank-line" />
                  <div className="print-sheet-blank-line" />
                  <div className="print-sheet-blank-line" />
                </div>
              ))}

            {isAnswerSheet && (
              <div className="print-sheet-explanation">
                <p>{q.explanation}</p>
                <p className="print-sheet-evidence">“{q.evidence}” (p.{q.page})</p>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
